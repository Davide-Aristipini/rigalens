import logging

import httpx
import pytest


pytestmark = pytest.mark.asyncio

_VALUE = "test-marker-must-not-be-logged"
_TAG = ("X-Review-Client", "local")
_KEY = ("X-Provider-Key", _VALUE)


@pytest.mark.parametrize("base", [
    "http://localhost", "http://localhost:8080", "http://127.0.0.1:8000", "http://[::1]:8080",
    "https://localhost:8080",
])
async def test_loopback_same_origin_and_non_browser_client(companion, browser, base):
    async with browser(companion().api, base=base, tagged=False) as http:
        for headers in ([_TAG], [_TAG, ("Origin", base)]):
            response = await http.post("/api/models", headers=headers, json={"provider": "ollama"})
            assert response.status_code == 200
            assert "access-control-allow-origin" not in response.headers


@pytest.mark.parametrize("host", [
    "", "example.test", "localhost.example.test", "127.0.0.2", "0.0.0.0", "localhost.",
    "[::]", "::1", "[::1]:99999", "127.0.0.1:0", "localhost:08080", "localhost@127.0.0.1",
    "localhost:80/path", "other, localhost", "localhost:8080 ", "localhost:port",
])
async def test_rejects_bad_host_even_with_forwarded_host(local_http, host):
    response = await local_http.get("/api/health", headers={
        "Host": host, "X-Forwarded-Host": "localhost:8080", "Forwarded": "host=localhost",
    })
    assert response.status_code == 400
    assert response.json() == {"detail": "Invalid request."}
    assert response.headers["cache-control"] == "no-store"


@pytest.mark.parametrize("origin", [
    "", "null", "http://localhost", "http://localhost:8000", "http://localhost:8080/",
    "https://localhost:8080", "http://127.0.0.1:8080", "http://localhost:8080.example.test",
    "http://user" + "@localhost:8080", "http://localhost:8080?ok", "http://localhost:8080#ok",
    "http://localhost:8080 http://other.test", "http://other.test",
])
async def test_strict_origin_even_with_forwarded_values(local_http, origin, fake_provider):
    headers = {"origin": origin, "X-Forwarded-Host": "other.test", "X-Forwarded-Proto": "https"}
    response = await local_http.post("/api/models", json={"provider": "ollama"}, headers=headers)
    assert response.status_code == 403
    assert (await local_http.delete("/api/history", headers=headers)).status_code == 403
    fake_provider.models.assert_not_called()


async def test_no_cors_and_ignores_forwarded_headers(local_http):
    response = await local_http.options(
        "/api/models",
        headers={"Origin": "https://other.test", "Access-Control-Request-Method": "POST"},
    )
    assert response.status_code == 405
    assert all(not name.startswith("access-control-") for name in response.headers)
    response = await local_http.post(
        "/api/models", json={"provider": "ollama"},
        headers={"X-Forwarded-Host": "other.test", "Forwarded": "host=other.test"},
    )
    assert response.status_code == 200


@pytest.mark.parametrize("method, path", [
    ("POST", "models"), ("POST", "review"), ("POST", "export/pdf"),
    ("POST", "export/json"), ("DELETE", "history"),
])
async def test_all_writes_require_exact_tag(method, path, companion, browser):
    async with browser(companion().api, tagged=False) as http:
        for headers in ({}, {"X-Review-Client": "Local"}, {"X-Review-Client": "local, local"}):
            response = await http.request(method, f"/api/{path}", headers=headers)
            assert response.status_code == 403
            assert response.json() == {"detail": "Request forbidden."}


@pytest.mark.parametrize("pair", [
    ("Host", "localhost:8080"), ("Origin", "http://localhost:8080"), _TAG, _KEY,
    ("Content-Type", "application/json"), ("Content-Length", "21"),
])
async def test_rejects_ambiguous_headers(pair, browser, companion, fake_provider):
    async with browser(companion().api, tagged=False) as http:
        headers = [pair, pair]
        if pair != _TAG:
            headers.append(_TAG)
        response = await http.post("/api/models", json={"provider": "openai"}, headers=headers)
    assert response.status_code == 400
    assert _VALUE not in response.text
    fake_provider.models.assert_not_called()


@pytest.mark.parametrize("method, path", [
    ("GET", "config"), ("GET", "history"), ("GET", "health"), ("DELETE", "history"),
    ("GET", "review"), ("POST", "export/pdf"), ("POST", "export/json"),
])
async def test_keys_only_accepted_by_two_post_routes(method, path, local_http):
    response = await local_http.request(method, f"/api/{path}", headers=[_KEY])
    assert response.status_code == 400
    assert _VALUE not in response.text + str(response.headers)


@pytest.mark.parametrize("method", ["GET", "DELETE"])
async def test_body_rejected_on_bodyless_routes(method, local_http):
    response = await local_http.request(method, "/api/history", json={"api_key": _VALUE})
    assert response.status_code == 400
    assert _VALUE not in response.text


@pytest.mark.parametrize("value", [b"", b" ", b"two words", b"key,other", b"x\r\nbad",
                                   b"\x00", b"\xff", b"k" * 1025])
async def test_invalid_key_header_is_never_forwarded(value, local_http, fake_provider):
    response = await local_http.post(
        "/api/models", json={"provider": "gemini"}, headers={b"x-provider-key": value},
    )
    assert response.status_code == 400
    fake_provider.models.assert_not_called()


@pytest.mark.parametrize("header", ["Authorization", "X-API-Key"])
async def test_no_other_auth_headers(header, local_http, fake_provider):
    response = await local_http.post(
        "/api/models", json={"provider": "ollama"}, headers={header: _VALUE},
    )
    assert response.status_code == 400
    fake_provider.models.assert_not_called()


async def test_queries_and_urls_never_logged(companion, fake_provider, caplog):
    caplog.set_level(logging.DEBUG)
    # Invoke ASGI directly so the test client's own URL logging is out of scope.
    async with httpx.ASGITransport(app=companion().api) as transport:
        query = "models?key=" + _VALUE
        for path, status in ((query, 400), (_VALUE, 404)):
            request = httpx.Request("GET", f"http://localhost:8080/api/{path}")
            response = await transport.handle_async_request(request)
            assert response.status_code == status
            assert _VALUE.encode() not in await response.aread()
            assert _VALUE not in str(response.headers)
    logging.getLogger("uvicorn.access").info("POST /api/models?key=%s", _VALUE)
    logging.getLogger("uvicorn.asgi").info("scope with %s", _VALUE)
    assert _VALUE not in caplog.text
    fake_provider.models.assert_not_called()


@pytest.mark.parametrize("content", [
    b'{"provider":"openai","provider":"ollama"}', b'{"provider":"\\ud800"}',
    b"\xff", b"", b'{"provider":', b"[" * 1500 + b"]" * 1500,
])
async def test_malformed_bodies_fail_closed(local_http, content, fake_provider, caplog):
    caplog.set_level(logging.DEBUG)
    response = await local_http.post(
        "/api/models", content=content, headers=[_KEY, ("Content-Type", "application/json")],
    )
    assert response.status_code == 422
    assert response.json() == {"detail": "Invalid request data."}
    assert _VALUE not in caplog.text
    fake_provider.models.assert_not_called()


@pytest.mark.parametrize("headers", [
    {}, {"Content-Type": "text/plain"}, {"Content-Type": "application/x-www-form-urlencoded"},
    {"Content-Type": "application/json; charset=utf-16"},
    {"Content-Type": "application/json", "Content-Encoding": "gzip"},
])
async def test_only_plain_utf8_json(local_http, headers):
    response = await local_http.post("/api/models", content=b'{"provider":"ollama"}', headers=headers)
    assert response.status_code == 415


@pytest.mark.parametrize("headers,status", [
    ({"Content-Length": "-1"}, 400), ({"Content-Length": "abc"}, 400),
    ({"Content-Length": "10"}, 400), ({"Content-Length": "5000"}, 413),
    ({"Transfer-Encoding": "chunked", "Content-Length": "21"}, 400),
])
async def test_content_length_enforced(local_http, headers, status):
    response = await local_http.post("/api/models", json={"provider": "ollama"}, headers=headers)
    assert response.status_code == status


@pytest.mark.parametrize("path,limit", [
    ("models", 4096), ("review", 160 * 1024), ("export/json", 1024 * 1024),
    ("export/pdf", 1024 * 1024),
])
async def test_streaming_limits_without_content_length(path, limit, local_http, fake_provider):
    async def content():
        yield b" " * limit
        yield b"!"
        pytest.fail("The server kept reading after the limit")

    response = await local_http.post(
        f"/api/{path}", content=content(), headers={"Content-Type": "application/json"},
    )
    assert response.status_code == 413
    assert response.json() == {"detail": "Request too large."}
    fake_provider.models.assert_not_called()
    fake_provider.review.assert_not_called()
