"""The only user-configurable upstreams are loopback and Docker host services."""

import re

_ORIGIN = re.compile(
    r"https?://(?:127\.0\.0\.1|localhost|\[::1\]|host\.docker\.internal)"
    r":([1-9][0-9]{0,4})/?",
    re.ASCII | re.IGNORECASE,
)


def local_origin(value: str) -> str:
    match = _ORIGIN.fullmatch(value)
    if not match or int(match[1]) > 65535:
        raise ValueError("Expected a loopback or Docker host origin with an explicit port")
    return value.lower().rstrip("/")
