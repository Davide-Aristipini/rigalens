import logging

import httpx
import pytest


pytestmark = pytest.mark.asyncio

_VALUE = "synthetic-only-request-marker"
_HEADERS = {"X-Provider-Key": _VALUE}
_SOURCE = "private_input_marker()"


def _private_failure(response, status, caplog):
    assert response.status_code == status
    assert set(response.json()) == {"detail"}
    assert isinstance(response.json()["detail"], str)
    assert response.headers["cache-control"] == "no-store"
    output = response.text + str(response.headers) + caplog.text
    assert _VALUE not in output
    assert _SOURCE not in output


@pytest.mark.parametrize("field", ["model", "language", "code"])
async def test_key_cannot_be_repeated_in_input(
    field, companion, browser, review_body, fake_provider, caplog,
):
    caplog.set_level(logging.DEBUG)
    server = companion(history_enabled=True)
    body = {**review_body, "provider": "openai", field: f"prefix-{_VALUE}"}
    async with browser(server.api) as http:
        response = await http.post("/api/review", json=body, headers=_HEADERS)
    _private_failure(response, 400, caplog)
    fake_provider.review.assert_not_called()
    assert not server.path.exists()


@pytest.mark.parametrize("field", ["summary", "title", "detail", "before", "after"])
async def test_upstream_key_echo_blocked_before_delivery_or_storage(
    field, companion, browser, review_body, provider_output, caplog,
):
    caplog.set_level(logging.DEBUG)
    server = companion(history_enabled=True)
    target = provider_output if field == "summary" else provider_output["suggestions"][0]
    target[field] = f"credential: {_VALUE}."
    async with browser(server.api) as http:
        response = await http.post(
            "/api/review", json={**review_body, "provider": "anthropic"}, headers=_HEADERS,
        )
        assert (await http.get("/api/history")).json() == []
    _private_failure(response, 502, caplog)
    assert not server.path.exists()


async def test_key_in_models_never_returned(local_http, fake_provider, caplog):
    caplog.set_level(logging.DEBUG)
    fake_provider.models.return_value = ["model", f"prefix-{_VALUE}"]
    response = await local_http.post("/api/models", json={"provider": "openai"}, headers=_HEADERS)
    _private_failure(response, 502, caplog)


@pytest.mark.parametrize("path", ["models", "review"])
@pytest.mark.parametrize("exc_type,status", [
    (RuntimeError, 502), (ValueError, 502), (TimeoutError, 504), (httpx.ReadTimeout, 504),
])
async def test_provider_failures_are_static_and_never_logged(
    path, exc_type, status, companion, browser, review_body, fake_provider, caplog,
):
    caplog.set_level(logging.DEBUG)
    getattr(fake_provider, path).side_effect = exc_type(f"{_VALUE}: {_SOURCE}")
    server = companion(history_enabled=True)
    body = {"provider": "gemini"}
    if path == "review":
        body = {**review_body, **body, "code": _SOURCE}
    async with browser(server.api) as http:
        response = await http.post(f"/api/{path}", json=body, headers=_HEADERS)
    _private_failure(response, status, caplog)
    assert not server.path.exists()


async def test_unexpected_error_does_not_reach_asgi_tracebacks(companion, browser, caplog):
    caplog.set_level(logging.DEBUG)
    server = companion()
    server.factory.side_effect = RuntimeError(f"{_VALUE}: {_SOURCE}")
    async with browser(server.api) as http:
        response = await http.post("/api/models", json={"provider": "openai"}, headers=_HEADERS)
    _private_failure(response, 500, caplog)


async def test_no_validation_details_or_header_values_in_output(
    local_http, review_body, fake_provider, caplog,
):
    caplog.set_level(logging.DEBUG)
    for data in (
        {**review_body, "code": _SOURCE, "provider": "openai", "api_key": _VALUE},
        {**review_body, "language": {"untrusted": _VALUE}, "code": _SOURCE},
    ):
        response = await local_http.post("/api/review", json=data, headers=_HEADERS)
        _private_failure(response, 422, caplog)
    response = await local_http.post(
        "/api/review", content=f'{{"code":"{_SOURCE}', headers={**_HEADERS, "Content-Type": "application/json"},
    )
    _private_failure(response, 422, caplog)
    fake_provider.review.assert_not_called()


@pytest.mark.parametrize("invalid", [
    None, [{"name": _VALUE}], ("model",), [" "], ["bad\nname"], [1], ["m" * 257], ["m"] * 2049,
])
async def test_invalid_model_lists(local_http, fake_provider, invalid, caplog):
    fake_provider.models.return_value = invalid
    response = await local_http.post("/api/models", json={"provider": "ollama"})
    _private_failure(response, 502, caplog)


@pytest.mark.parametrize("invalid", [
    None, {}, {"summary": "ok"}, {"summary": "ok", "suggestions": "not a list"},
    {"summary": "ok", "suggestions": [{"title": "incomplete"}]},
    {"summary": _SOURCE, "suggestions": [], "api_key": _VALUE},
    {"summary": " ", "suggestions": []}, {"summary": "a" * 12_001, "suggestions": []},
    {"summary": "a", "suggestions": [{"title": "t", "detail": "d", "before": "", "after": ""}] * 25},
    {"summary": "a", "suggestions": [
        {"title": "t", "detail": "d", "before": "x" * 12_000, "after": "y" * 12_000}
    ] * 3},
])
async def test_invalid_provider_review_response(
    invalid, companion, browser, fake_provider, review_body, caplog,
):
    server = companion(history_enabled=True)
    fake_provider.review.return_value = invalid
    async with browser(server.api) as http:
        response = await http.post("/api/review", json=review_body)
    _private_failure(response, 502, caplog)
    assert not server.path.exists()
