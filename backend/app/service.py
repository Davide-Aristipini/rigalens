"""Request-scoped orchestration, validation and optional report persistence."""

import asyncio
from collections.abc import Callable, Coroutine
from datetime import UTC, datetime
from typing import Any
from uuid import uuid4

import httpx
from fastapi import Request
from pydantic import ValidationError

from .history import History
from .http import Failure, check_reflection
from .providers import ProviderClient
from .schemas import MODEL_LIST, ModelsRequest, Report, ReviewRequest, ReviewResult
from .settings import Settings

type ClientFactory = Callable[[dict[str, str]], ProviderClient]


async def _disconnected(request: Request) -> None:
    # Only start this watcher after the complete JSON body has been consumed.
    while (await request.receive())["type"] != "http.disconnect":
        await asyncio.sleep(0)


async def _call[T](request: Request, operation: Coroutine[Any, Any, T], timeout: float) -> T:
    work = asyncio.create_task(operation)
    disconnect = asyncio.create_task(_disconnected(request))
    try:
        done, _ = await asyncio.wait(
            (work, disconnect), timeout=timeout, return_when=asyncio.FIRST_COMPLETED
        )
        if disconnect in done:
            raise Failure(499)
        if work not in done:
            raise Failure(504)
        try:
            return work.result()
        except (TimeoutError, httpx.TimeoutException):
            raise Failure(504) from None
        except Exception:
            raise Failure(502) from None
    finally:
        for task in (work, disconnect):
            task.cancel()
        await asyncio.gather(work, disconnect, return_exceptions=True)


class ReviewService:
    def __init__(self, settings: Settings, factory: ClientFactory | None):
        self.settings = settings
        self.history = History(settings.history_path if settings.history_enabled else None)
        self.timeout = settings.request_timeout_seconds
        self._factory = factory or (lambda urls: ProviderClient(urls, timeout=self.timeout))

    def _key(self, request: Request, provider: str) -> str | None:
        key = request.headers.get("x-provider-key")
        local = provider in self.settings.local_urls
        if (local and key is not None) or (not local and key is None):
            raise Failure(400)
        return key

    async def models(self, request: Request, body: ModelsRequest) -> list[str]:
        key = self._key(request, body.provider)
        client = self._factory(self.settings.local_urls)
        result = await _call(request, client.models(body.provider, key), self.timeout)
        try:
            names = MODEL_LIST.validate_python(result, strict=True)
        except ValidationError:
            raise Failure(502) from None
        check_reflection(key, names, 502)
        return names

    async def review(self, request: Request, body: ReviewRequest) -> tuple[Report, bool]:
        key = self._key(request, body.provider)
        check_reflection(key, (body.model, body.code, body.language), 400)
        client = self._factory(self.settings.local_urls)
        operation = client.review(
            body.provider, body.model, key, body.code, body.language, body.task, body.locale
        )
        output = await _call(request, operation, self.timeout)
        try:
            result = ReviewResult.model_validate(output)
        except ValidationError:
            raise Failure(502) from None
        check_reflection(key, result.texts(), 502)
        report = Report(
            id=str(uuid4()),
            created_at=datetime.now(UTC).isoformat().replace("+00:00", "Z"),
            provider=body.provider, model=body.model, language=body.language, task=body.task,
            summary=result.summary, suggestions=result.suggestions,
        )
        if self.settings.history_enabled:
            try:
                await asyncio.to_thread(self.history.save, report.for_history(body.code))
            except (OSError, ValueError):
                # Preserve completed, potentially billable results on storage failure.
                return report, True
        return report, False
