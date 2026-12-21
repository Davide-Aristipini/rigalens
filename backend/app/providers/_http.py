"""Single-origin HTTP transport and the provider error boundary."""

import asyncio
import ipaddress
import json
import logging
import re
import socket
from collections.abc import AsyncIterator, Awaitable, Callable
from contextlib import asynccontextmanager
from contextvars import ContextVar
from functools import wraps

import httpx

from ..origins import local_origin

LOCAL = frozenset({"ollama", "lmstudio", "compatible"})
_CLOUD = {
    "openai": "https://api.openai.com",
    "gemini": "https://generativelanguage.googleapis.com",
    "anthropic": "https://api.anthropic.com",
}
_DOCKER_NETWORKS = tuple(
    map(ipaddress.ip_network, ("10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16", "fc00::/7"))
)
_DEADLINE = 60.0
_LIST_BYTES = 512 * 1024
_REVIEW_BYTES = 128 * 1024


class ProviderError(Exception):
    """Public failure, deliberately independent of the upstream response."""


class ProviderTimeout(ProviderError, TimeoutError):
    """Transport timeout without the original network details."""


# HTTP/1.1 debug traces can contain arbitrary response headers and error
# messages. Suppress them only for this task, without changing logging levels.
_private = ContextVar("provider_request", default=False)
_timeout = ContextVar("provider_timeout", default=_DEADLINE)


def _outside_provider(record: logging.LogRecord) -> bool:
    return not _private.get()


for _logger in ("httpcore.connection", "httpcore.http11"):
    logging.getLogger(_logger).addFilter(_outside_provider)


def protected[**P, T](fn: Callable[P, Awaitable[T]]) -> Callable[P, Awaitable[T]]:
    @wraps(fn)
    async def call(*args: P.args, **kwargs: P.kwargs) -> T:
        token = _private.set(True)
        limit = getattr(args[0], "timeout", None) or _DEADLINE
        deadline = _timeout.set(limit)
        failure = ProviderError
        try:
            # One deadline includes DNS, every page, and generation. External
            # cancellation (including disconnects) is a BaseException.
            async with asyncio.timeout(limit):
                return await fn(*args, **kwargs)
        except (TimeoutError, httpx.TimeoutException):
            failure = ProviderTimeout
        except Exception:
            # Neither provider bodies nor transport/validation errors are safe.
            pass
        finally:
            _private.reset(token)
            _timeout.reset(deadline)
        # Raise outside the handler so the error retains no original exception.
        del args, kwargs
        raise failure("Provider request failed.")

    return call


def local_origins(config: dict[str, str]) -> dict[str, httpx.URL]:
    # Match the entire original value before URL parsing can normalize it.
    # An invalid entry disables only that provider; discard its raw value.
    origins = {}
    for name in LOCAL:
        value = config.get(name)
        if isinstance(value, str):
            try:
                origins[name] = httpx.URL(local_origin(value))
            except ValueError:
                continue
    return origins


async def _pin(origin: httpx.URL) -> httpx.URL:
    if origin.host == "localhost":
        return origin.copy_with(host="127.0.0.1")
    if origin.host != "host.docker.internal":
        return origin

    # Pin a single validated IP for the whole operation, including the second
    # request after checking the local model catalog. Keep Host and TLS SNI.
    async with asyncio.timeout(5):
        records = await asyncio.get_running_loop().getaddrinfo(
            origin.host, origin.port, type=socket.SOCK_STREAM
        )
    addresses = [ipaddress.ip_address(record[4][0]) for record in records]
    if not addresses or any(
        not (ip.is_loopback or any(ip in net for net in _DOCKER_NETWORKS)) for ip in addresses
    ):
        raise ValueError
    return origin.copy_with(host=str(addresses[0]))


def _headers(provider: str, key: str | None) -> dict[str, str]:
    if provider in LOCAL:
        if key is not None:
            raise ValueError
        return {}
    if provider not in _CLOUD or not key or not re.fullmatch(r"[!-~]{1,512}", key):
        raise ValueError
    if provider == "gemini":
        return {"x-goog-api-key": key}
    headers = {"Authorization": f"Bearer {key}"}
    if provider == "anthropic":
        headers["anthropic-version"] = "2026-10-21"
    return headers


def _unique(pairs: list[tuple[str, object]]) -> dict:
    result = dict(pairs)
    if len(result) != len(pairs):
        raise ValueError
    return result


def _invalid_constant(_: str) -> None:
    raise ValueError


def json_object(text: str) -> dict:
    result = json.loads(text, object_pairs_hook=_unique, parse_constant=_invalid_constant)
    if not isinstance(result, dict):
        raise ValueError
    return result


async def _read(response: httpx.Response, limit: int) -> dict:
    headers = response.headers
    if response.status_code != 200:
        raise ValueError
    if headers.get("content-encoding", "identity").strip().lower() != "identity":
        raise ValueError
    if headers.get("content-type", "").split(";")[0].strip().lower() != "application/json":
        raise ValueError
    size = headers.get("content-length")
    if size is not None and (not re.fullmatch(r"[0-9]{1,10}", size) or int(size) > limit):
        raise ValueError
    data = bytearray()
    async for chunk in response.aiter_bytes():
        if len(chunk) > limit - len(data):
            raise ValueError
        data.extend(chunk)
    if size is not None and int(size) != len(data):
        raise ValueError
    obj = json_object(data.decode("utf-8"))
    if obj.get("error") is not None:
        raise ValueError
    return obj


class Upstream:
    def __init__(
        self,
        transport: httpx.AsyncBaseTransport,
        origin: httpx.URL,
        target: httpx.URL,
        auth: dict[str, str],
    ) -> None:
        self._transport = transport
        self._target = target
        self._hostname = origin.host
        self._headers = {
            "Host": origin.netloc.decode("ascii"),
            "Accept": "application/json",
            "Accept-Encoding": "identity",
            **auth,
        }

    async def request(
        self, path: str, *, params: dict[str, str] | None = None, body: dict | None = None
    ) -> dict:
        read_timeout = _timeout.get() if body is not None else 15.0
        timeout = httpx.Timeout(read_timeout, pool=5, connect=5, write=10)
        request = httpx.Request(
            "GET" if body is None else "POST",
            self._target.copy_with(path=path),
            params=params,
            headers=self._headers,
            json=body,
            extensions={"timeout": timeout.as_dict(), "sni_hostname": self._hostname},
        )
        # One transport exchange: no client redirect handling, cookie jar,
        # authentication retries or access logging of upstream URLs.
        response = await self._transport.handle_async_request(request)
        try:
            return await _read(response, _LIST_BYTES if body is None else _REVIEW_BYTES)
        finally:
            await response.aclose()


@asynccontextmanager
async def upstream(
    provider: str,
    key: str | None,
    origins: dict[str, httpx.URL],
    transport: httpx.MockTransport | None,
) -> AsyncIterator[Upstream]:
    headers = _headers(provider, key)
    if provider in LOCAL:
        origin = origins[provider]
        target = origin if isinstance(transport, httpx.MockTransport) else await _pin(origin)
    else:
        origin = target = httpx.URL(_CLOUD[provider])
    handler = transport if transport is not None else httpx.AsyncHTTPTransport(
        trust_env=False, retries=0
    )
    async with handler as connection:
        yield Upstream(connection, origin, target, headers)
