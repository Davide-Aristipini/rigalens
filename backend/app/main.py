"""ASGI entry point. All dependencies are injected at the application boundary."""

import logging

from fastapi import FastAPI, Request, Response
from fastapi.exceptions import RequestValidationError
from starlette.exceptions import HTTPException

from . import __version__
from .http import LocalOnly, error
from .openapi import install_schema
from .routes import register_routes
from .service import ClientFactory, ReviewService
from .settings import Settings


def create_app(settings: Settings | None = None, client_factory: ClientFactory | None = None) -> FastAPI:
    cfg = settings if settings is not None else Settings.from_env()
    api = FastAPI(
        title="CodeSentry AI local companion",
        description="Single-user loopback API. Do not send secrets in URLs or snippets.",
        version=__version__, docs_url=None, redoc_url=None, openapi_url="/api/openapi.json",
        redirect_slashes=False,
    )
    api.add_middleware(LocalOnly)

    @api.exception_handler(HTTPException)
    async def http_error(_: Request, exc: HTTPException) -> Response:
        return error(exc.status_code)

    @api.exception_handler(RequestValidationError)
    async def validation_error(_: Request, exc: RequestValidationError) -> Response:
        return error(422)

    register_routes(api, ReviewService(cfg, client_factory))
    install_schema(api)
    return api


def _discard_request_log(_: logging.LogRecord) -> bool:
    # Even rejected URLs may contain sensitive input.
    return False


for _logger in ("uvicorn.access", "uvicorn.asgi"):
    logging.getLogger(_logger).addFilter(_discard_request_log)

app = create_app()
