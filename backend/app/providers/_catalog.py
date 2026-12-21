"""Model discovery, preserving the provider's order and bounding pagination."""

import re

from ._http import LOCAL, Upstream

_PATHS = {"gemini": "/v1beta/models", "ollama": "/api/tags"}
_MAX_PAGES = 10
_MAX_ENTRIES = 1000
_SEGMENT = re.compile(r"[A-Za-z0-9][A-Za-z0-9._:@+-]*")
_CLOUD_TAG = re.compile(r"(?:^|[:@/-])cloud(?:$|[:@/-])", re.IGNORECASE | re.ASCII)


def model_id(provider: str, value: object) -> str | None:
    if not isinstance(value, str) or len(value) > 160 or ".." in value:
        return None
    if provider == "gemini":
        # This is the only identifier used in a path. Allow one segment and
        # keep the resource prefix and method suffix under application control.
        name = value.removeprefix("models/")
        return name if re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9._-]*", name) else None
    if provider in LOCAL and _CLOUD_TAG.search(value):
        return None
    if not all(_SEGMENT.fullmatch(segment) for segment in value.split("/")):
        return None
    return value


def _remote(entry: dict) -> bool:
    markers = ("remote_host", "remote_model", "remote", "is_remote", "cloud", "is_cloud")
    return any(entry.get(k) for k in markers) or bool(_CLOUD_TAG.search(entry.get("model") or ""))


def _eligible(provider: str, entry: dict) -> bool:
    if provider == "gemini":
        methods = entry.get("supportedGenerationMethods")
        return isinstance(methods, list) and "generateContent" in methods
    if provider == "anthropic":
        capabilities = entry.get("capabilities") or {}
        structured = capabilities.get("structured_outputs") or {}
        return entry.get("lifecycle") != "retired" and structured.get("supported") is not False
    return True


def _cursor(provider: str, page: dict) -> tuple[str, str] | None:
    if provider == "gemini":
        token = page.get("nextPageToken")
        if token is not None and token != "":
            return "pageToken", token
    if provider == "anthropic" and page.get("has_more", False) is not False:
        if page["has_more"] is not True:
            raise ValueError
        return "after_id", page["last_id"]
    return None


async def discover(server: Upstream, provider: str, key: str | None) -> list[str]:
    path = _PATHS.get(provider, "/v1/models")
    field = "models" if provider in ("gemini", "ollama") else "data"
    params = {"gemini": {"pageSize": "100"}, "anthropic": {"limit": "100"}}.get(provider, {})
    seen = set()
    names = {}
    blocked = set()
    remaining = _MAX_ENTRIES
    for _ in range(_MAX_PAGES):
        page = await server.request(path, params=params)
        entries = page[field]
        if not isinstance(entries, list) or len(entries) > remaining:
            raise ValueError
        remaining -= len(entries)
        for entry in entries:
            if not isinstance(entry, dict):
                raise ValueError
            raw = entry.get("name") if field == "models" else entry.get("id")
            if provider == "ollama" and not raw:
                raw = entry.get("model")
            if isinstance(raw, str) and key and key in raw:
                raise ValueError
            name = model_id(provider, raw)
            if name is None or not _eligible(provider, entry):
                continue
            if provider in LOCAL and _remote(entry):
                blocked.add(name)
            else:
                names[name] = None

        cursor = _cursor(provider, page)
        if cursor is None:
            return [name for name in names if name not in blocked]
        param, token = cursor
        # Never follow a URL from a response. Only the opaque cursor changes.
        if not isinstance(token, str) or not re.fullmatch(r"[A-Za-z0-9._~+/=-]{1,1024}", token):
            raise ValueError
        if token in seen or (key and key in token):
            raise ValueError
        seen.add(token)
        params[param] = token
    raise ValueError
