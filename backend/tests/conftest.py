from types import SimpleNamespace
from unittest.mock import Mock, create_autospec

import httpx
import pytest
import pytest_asyncio

from app.main import create_app
from app.providers import ProviderClient
from app.settings import Settings


@pytest.fixture
def review_body():
    return {
        "provider": "ollama",
        "model": "dynamic/name:latest",
        "code": "  def total(a, b):\n      return a + b\n",
        "language": "Python",
        "task": "review",
        "locale": "it",
    }


@pytest.fixture
def provider_output():
    return {
        "summary": "Una funzione che somma due valori.",
        "suggestions": [
            {
                "title": "Chiarezza",
                "detail": "Rendi espliciti i tipi.",
                "before": "return a + b",
                "after": "return left + right",
            }
        ],
    }


@pytest.fixture
def report_data(review_body, provider_output):
    return {
        "id": "test-report-1",
        "created_at": "2026-01-03T12:34:56.789Z",
        **{field: review_body[field] for field in ("provider", "model", "language", "task")},
        **provider_output,
    }


@pytest.fixture
def fake_provider(provider_output):
    client = create_autospec(ProviderClient, instance=True, spec_set=True)
    client.models.return_value = ["dynamic/name:latest", "new model"]
    client.review.return_value = provider_output
    return client


@pytest.fixture
def companion(tmp_path, fake_provider):
    def build(**changes):
        opts = {"history_path": tmp_path / "data" / "history.json", **changes}
        cfg = Settings(**opts)
        factory = Mock(return_value=fake_provider)
        api = create_app(cfg, client_factory=factory)
        return SimpleNamespace(api=api, path=cfg.history_path, settings=cfg, factory=factory)

    return build


@pytest.fixture
def browser():
    def build(api, *, tagged=True, base="http://localhost:8080"):
        headers = {"X-Review-Client": "local", "Origin": base} if tagged else {}
        return httpx.AsyncClient(
            transport=httpx.ASGITransport(app=api), base_url=base, headers=headers, trust_env=False
        )

    return build


@pytest_asyncio.fixture
async def local_http(companion, browser):
    async with browser(companion().api) as http:
        yield http
