"""Loopback-only ASGI boundary and deliberately non-reflecting HTTP errors."""

import asyncio
import json
import logging
import re
from collections.abc import Iterable
from time import monotonic

from starlette.datastructures import Headers, MutableHeaders
from starlette.requests import ClientDisconnect, Request
from starlette.responses import JSONResponse
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from .schemas import ModelsRequest, Payload, Report, ReviewRequest


_HOST = re.compile(r"(?:localhost|127\.0\.0\.1|\[::1\])(?::([1-9][0-9]{0,4}))?", re.ASCII | re.I)
_JSON = re.compile(r'application/json(?:[ \t]*;[ \t]*charset=(?:utf-8|"utf-8"))?', re.ASCII | re.I)
_KEY_PATHS = ("/api/models", "/api/review")
_EVENTS = logging.getLogger("codesentry.events")
_ACTIONS = frozenset({
    "health", "config", "models", "review", "list_history", "clear_history",
    "export_json", "export_pdf", "openapi",
})
# Allow fully escaped UTF-16 surrogate pairs in JSON while bounding streamed bodies.
_LIMITS = {ModelsRequest: 4096, ReviewRequest: 160 * 1024, Report: 1024 * 1024}
_DETAILS = {
    400: "Invalid request.",
    403: "Request forbidden.",
    404: "Not found.",
    405: "Method not allowed.",
    408: "Request timed out.",
    413: "Request too large.",
    415: "Expected JSON.",
    422: "Invalid request data.",
    499: "Client disconnected.",
    500: "Internal error.",
    502: "Provider unavailable or invalid response.",
    503: "History unavailable.",
    504: "Provider timed out.",
}


class Failure(Exception):
    def __init__(self, status: int) -> None:
        self.status = status
        super().__init__(status)


def error(status: int) -> JSONResponse:
    return JSONResponse({"detail": _DETAILS.get(status, "Request failed.")}, status_code=status)


def _single(headers: Headers, name: str) -> str | None:
    values = headers.getlist(name)
    if len(values) > 1:
        raise Failure(400)
    return values[0] if values else None


def _check(scope: Scope) -> None:
    headers = Headers(scope=scope)
    host = _single(headers, "host") or ""
    match = _HOST.fullmatch(host)
    if not match or int(match[1] or "0") > 65535 or scope["query_string"]:
        raise Failure(400)
    method = scope["method"]
    if method not in {"GET", "HEAD", "OPTIONS"}:
        if _single(headers, "x-review-client") != "local":
            raise Failure(403)
        origin = _single(headers, "origin")
        if origin is not None:
            scheme = scope["scheme"]
            if scheme not in {"http", "https"} or origin.lower() != f"{scheme}://{host.lower()}":
                raise Failure(403)
    if method in {"GET", "HEAD", "DELETE"}:
        if _single(headers, "content-length") not in (None, "0") or "transfer-encoding" in headers:
            raise Failure(400)

    key = _single(headers, "x-provider-key")
    if key is not None and (
        method != "POST" or scope["path"] not in _KEY_PATHS
        or not re.fullmatch(r"[\x21-\x2b\x2d-\x7e]{1,512}", key)
    ):
        raise Failure(400)
    if "authorization" in headers or "x-api-key" in headers:
        raise Failure(400)


class LocalOnly:
    """Keep failures inside the ASGI boundary, away from server traceback logging."""

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        started = False
        start = monotonic()

        async def send_private(message: Message) -> None:
            nonlocal started
            if message["type"] == "http.response.start":
                started = True
                headers = MutableHeaders(scope=message)
                headers["Cache-Control"] = "no-store"
                headers["X-Content-Type-Options"] = "nosniff"
                headers["Referrer-Policy"] = "no-referrer"
                # Construct events from a closed set of fields. No headers, user
                # identifiers, raw path, exception details, prompts or outputs.
                name = getattr(scope.get("route"), "name", None)
                status = message["status"]
                _EVENTS.log(logging.WARNING if status >= 500 else logging.INFO, json.dumps({
                    "event": "request",
                    "action": name if name in _ACTIONS else "unmatched",
                    "status": status,
                    "duration_ms": round((monotonic() - start) * 1000),
                }, separators=(",", ":")))
            await send(message)

        try:
            _check(scope)
            await self.app(scope, receive, send_private)
            return
        except ClientDisconnect:
            status = 499
        except Failure as exc:
            status = exc.status
        except Exception:
            status = 500
        if not started:
            await error(status)(scope, receive, send_private)


def _unique_fields(pairs: list[tuple[str, object]]) -> dict[str, object]:
    fields = dict(pairs)
    if len(fields) != len(pairs):
        raise ValueError("Duplicate JSON field")
    return fields


async def read_json[T: Payload](request: Request, schema: type[T], timeout: float) -> T:
    headers = request.headers
    if "content-encoding" in headers or not _JSON.fullmatch(_single(headers, "content-type") or ""):
        raise Failure(415)
    limit = _LIMITS[schema]
    length = _single(headers, "content-length")
    if length is not None:
        if not re.fullmatch(r"[0-9]{1,10}", length) or "transfer-encoding" in headers:
            raise Failure(400)
        if int(length) > limit:
            raise Failure(413)
    body = bytearray()
    try:
        async with asyncio.timeout(timeout):
            async for chunk in request.stream():
                if len(body) + len(chunk) > limit:
                    raise Failure(413)
                body.extend(chunk)
        if length is not None and int(length) != len(body):
            raise Failure(400)
        data = json.loads(body.decode("utf-8"), object_pairs_hook=_unique_fields)
        return schema.model_validate(data)
    except TimeoutError:
        raise Failure(408) from None
    except (ValueError, RecursionError):
        raise Failure(422) from None


def check_reflection(key: str | None, fields: Iterable[str], status: int) -> None:
    if key and any(key in field for field in fields):
        raise Failure(status)
