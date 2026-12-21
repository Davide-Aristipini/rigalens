"""Stateless, per-request access to the configured model providers."""

import httpx

from ._catalog import discover, model_id
from ._http import LOCAL, ProviderError, local_origins, protected, upstream
from ._review import build_review, read_review

__all__ = ["ProviderClient", "ProviderError"]


class ProviderClient:
    def __init__(
        self, local_urls: dict[str, str], transport: httpx.MockTransport | None = None,
        *, timeout: float | None = None,
    ) -> None:
        self._origins = local_origins(local_urls)
        self._transport = transport
        self.timeout = timeout

    @protected
    async def models(self, provider: str, api_key: str | None) -> list[str]:
        async with upstream(provider, api_key, self._origins, self._transport) as server:
            return await discover(server, provider, api_key)

    @protected
    async def review(
        self,
        provider: str,
        model: str,
        api_key: str | None,
        code: str,
        language: str,
        task: str,
        locale: str,
    ) -> dict:
        async with upstream(provider, api_key, self._origins, self._transport) as server:
            selected = model_id(provider, model)
            if not selected or (api_key and any(api_key in s for s in (model, code, language))):
                raise ValueError
            path, body = build_review(provider, selected, code, language, task, locale)
            # The UI's selection can be stale or bypassed. Verify the local alias
            # on the very same origin before sending any source to that server.
            if provider in LOCAL and selected not in await discover(server, provider, None):
                raise ValueError
            result = await server.request(path, body=body)
            return read_review(provider, result, api_key)
