import asyncio
import json
from datetime import UTC, datetime
from unittest.mock import patch
from uuid import UUID

import pytest

from app.main import app, create_app
from app.providers import ProviderClient
from app.settings import Settings


pytestmark = pytest.mark.asyncio

_CLOUD = ("openai", "gemini", "anthropic")
_LOCAL = ("ollama", "lmstudio", "compatible")
_SENTINEL = "request-only-test-value"


async def test_entry_point_config_and_disabled_docs(browser):
    async with browser(app, tagged=False) as http:
        response = await http.get("/api/health")
        assert response.status_code == 200
        assert response.json() == {"status": "ok"}
        for path in ("/", "/docs", "/openapi.json", "/redoc", "/api/health/"):
            response = await http.get(path)
            assert response.status_code == 404
            assert response.json() == {"detail": "Not found."}
            assert "location" not in response.headers
        response = await http.get("/api/models")
        assert response.status_code == 405
        assert response.json() == {"detail": "Method not allowed."}


async def test_default_provider_wiring_without_network(browser):
    api = create_app(Settings())
    with patch.object(ProviderClient, "models", autospec=True, return_value=["dynamic-model"]) as models:
        async with browser(api) as http:
            response = await http.post("/api/models", json={"provider": "ollama"})
    assert response.json() == {"models": ["dynamic-model"]}
    client, provider, key = models.await_args.args
    assert isinstance(client, ProviderClient)
    assert provider == "ollama"
    assert key is None


@pytest.mark.parametrize("enabled", [True, False])
async def test_config_exposes_only_capabilities(enabled, companion, browser):
    server = companion(history_enabled=enabled)
    async with browser(server.api, tagged=False) as http:
        response = await http.get("/api/config")
        assert response.json() == {"history": enabled, "providers": [*_CLOUD, *_LOCAL]}
        assert response.headers["cache-control"] == "no-store"
        assert response.headers["x-content-type-options"] == "nosniff"
        assert "set-cookie" not in response.headers
        assert not server.path.parent.exists()


@pytest.mark.parametrize("provider", _CLOUD + _LOCAL)
async def test_dynamic_models(provider, companion, browser, fake_provider):
    server = companion(ollama_url="http://localhost:12345")
    key = _SENTINEL if provider in _CLOUD else None
    headers = {"X-Provider-Key": key} if key else {}
    async with browser(server.api) as http:
        response = await http.post("/api/models", json={"provider": provider}, headers=headers)
    assert response.status_code == 200
    assert response.json() == {"models": fake_provider.models.return_value}
    server.factory.assert_called_once_with(server.settings.local_urls)
    fake_provider.models.assert_awaited_once_with(provider, key)
    assert "set-cookie" not in response.headers
    assert _SENTINEL not in response.text


@pytest.mark.parametrize("locale", ("en", "it"))
@pytest.mark.parametrize("task", ("review", "explain", "document", "refactor"))
async def test_review_contract(locale, task, local_http, review_body, fake_provider, provider_output):
    body = {**review_body, "task": task, "locale": locale, "language": "C++ / Python"}
    start = datetime.now(UTC)
    response = await local_http.post("/api/review", json=body)
    assert response.status_code == 200
    fake_provider.review.assert_awaited_once_with(
        "ollama", body["model"], None, body["code"], body["language"], task, locale
    )
    report = response.json()
    assert UUID(report.pop("id")).version == 4
    created = report.pop("created_at")
    assert created.endswith("Z")
    assert start <= datetime.fromisoformat(created) <= datetime.now(UTC)
    assert report == {
        **{k: body[k] for k in ("provider", "task", "language", "model")},
        **provider_output,
    }


async def test_accepts_12000_unicode_characters_in_escaped_json(local_http, review_body, fake_provider):
    code = "🔍" * 12_000
    response = await local_http.post(
        "/api/review", content=json.dumps({**review_body, "code": code}, ensure_ascii=True),
        headers={"Content-Type": "application/json; charset=utf-8"},
    )
    assert response.status_code == 200
    assert fake_provider.review.await_args.args[3] == code


@pytest.mark.parametrize("provider", _CLOUD)
async def test_cloud_key_used_once_without_fallback(provider, local_http, fake_provider, review_body):
    body = {**review_body, "provider": provider}
    response = await local_http.post("/api/review", json=body, headers={"X-Provider-Key": _SENTINEL})
    assert response.status_code == 200
    assert _SENTINEL not in response.text + str(response.headers)
    assert fake_provider.review.await_args.args[2] == _SENTINEL
    assert (await local_http.post("/api/review", json=body)).status_code == 400
    assert (await local_http.post("/api/models", json={"provider": provider})).status_code == 400
    fake_provider.review.assert_awaited_once()
    fake_provider.models.assert_not_called()
    response = await local_http.post("/api/review", json=review_body)
    assert response.status_code == 200
    assert fake_provider.review.await_args.args[2] is None


async def test_concurrent_requests_have_separate_keys(local_http, review_body, fake_provider):
    async def review(provider, model, key, *_):
        await asyncio.sleep(0)
        assert key == f"{_SENTINEL}:{model}"
        return {"summary": model, "suggestions": []}

    fake_provider.review.side_effect = review
    responses = await asyncio.gather(*(
        local_http.post(
            "/api/review", json={**review_body, "provider": "openai", "model": str(i)},
            headers={"X-Provider-Key": f"{_SENTINEL}:{i}"},
        )
        for i in range(10)
    ))
    assert [r.json()["summary"] for r in responses] == list(map(str, range(10)))
    assert all(_SENTINEL not in r.text for r in responses)


@pytest.mark.parametrize("provider", _LOCAL)
async def test_local_providers_reject_any_key(provider, local_http, fake_provider, review_body):
    for path, body in (("models", {}), ("review", review_body)):
        response = await local_http.post(
            f"/api/{path}", json={**body, "provider": provider}, headers={"X-Provider-Key": _SENTINEL}
        )
        assert response.status_code == 400
        assert _SENTINEL not in response.text
    fake_provider.models.assert_not_called()
    fake_provider.review.assert_not_called()


@pytest.mark.parametrize("invalid", [
    {"provider": "unexpected"}, {"provider": ""}, {"provider": "OPENAI"},
    {"model": " "}, {"model": "m" * 257}, {"model": "trailing "}, {"model": "bad\nname"},
    {"code": ""}, {"code": " \n\t  "}, {"code": 123}, {"code": "x" * 12_001}, {"code": "x\0"},
    {"language": None}, {"language": "a" * 65}, {"language": " "}, {"language": "C\r\nX:"},
    {"task": "execute"}, {"locale": "fr"}, {"api_key": _SENTINEL}, {"url": "http://example.test"},
])
async def test_rejects_invalid_review(invalid, local_http, fake_provider, review_body):
    response = await local_http.post("/api/review", json={**review_body, **invalid})
    assert response.status_code == 422
    assert response.json() == {"detail": "Invalid request data."}
    fake_provider.review.assert_not_called()


@pytest.mark.parametrize("invalid", [
    None, [], {}, {"provider": "invalid"}, {"provider": "ollama", "api_key": _SENTINEL},
    {"provider": "ollama", "base_url": "http://localhost:1000"},
])
async def test_rejects_invalid_models_request(invalid, local_http, fake_provider):
    response = await local_http.post(
        "/api/models", content=json.dumps(invalid), headers={"Content-Type": "application/json"}
    )
    assert response.status_code == 422
    assert response.json() == {"detail": "Invalid request data."}
    fake_provider.models.assert_not_called()
