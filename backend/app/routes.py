"""HTTP endpoints for the loopback companion."""

from __future__ import annotations

import asyncio
from fastapi import FastAPI, Request, Response

from .http import Failure, read_json
from .pdf import TooManyPages, render_pdf
from .schemas import PROVIDERS, Capabilities, ModelsRequest, Report, ReviewRequest
from .service import ReviewService


def register_routes(api: FastAPI, service: ReviewService) -> None:
    cfg = service.settings
    timeout = cfg.request_timeout_seconds
    history = service.history

    @api.get("/api/health")
    async def health() -> dict[str, str]:
        return {"status": "ok"}

    @api.get("/api/config")
    async def config() -> Capabilities:
        return Capabilities(history=cfg.history_enabled, providers=list(PROVIDERS))

    @api.post("/api/models")
    async def models(request: Request) -> dict[str, list[str]]:
        body = await read_json(request, ModelsRequest, timeout)
        return {"models": await service.models(request, body)}

    @api.post("/api/review")
    async def review(request: Request, response: Response) -> Report:
        body = await read_json(request, ReviewRequest, timeout)
        report, save_failed = await service.review(request, body)
        if save_failed:
            response.headers["X-History-Saved"] = "false"
        return report

    @api.get("/api/history")
    async def list_history() -> list[Report]:
        try:
            return await asyncio.to_thread(history.get)
        except (OSError, ValueError):
            raise Failure(503) from None

    @api.delete("/api/history", status_code=204)
    async def clear_history() -> Response:
        try:
            await asyncio.to_thread(history.clear)
        except OSError:
            raise Failure(503) from None
        return Response(status_code=204)

    @api.post("/api/export/json")
    async def export_json(request: Request) -> Response:
        report = await read_json(request, Report, timeout)
        return Response(
            report.model_dump_json(indent=2), media_type="application/json",
            headers={"Content-Disposition": 'attachment; filename="codesentry-report.json"'},
        )

    @api.post("/api/export/pdf")
    async def export_pdf(request: Request) -> Response:
        report = await read_json(request, Report, timeout)
        try:
            data = await asyncio.to_thread(render_pdf, report)
        except TooManyPages:
            raise Failure(413) from None
        return Response(
            data, media_type="application/pdf",
            headers={"Content-Disposition": 'attachment; filename="codesentry-report.pdf"'},
        )
