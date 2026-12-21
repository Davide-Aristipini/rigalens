"""Provider contract tests. All network exchanges, including DNS, are fakes."""

import asyncio
import ipaddress
import json
import logging

import httpx
import pytest

from app.providers import ProviderClient, ProviderError, _http


LOCAL = {
    "ollama": "http://host.docker.internal:11434",
    "lmstudio": "http://localhost:1234",
    "compatible": "http://[::1]:8001",
}
CLOUD = {
    "openai": "https://api.openai.com",
    "gemini": "https://generativelanguage.googleapis.com",
    "anthropic": "https://api.anthropic.com",
}
PROVIDERS = [*CLOUD, *LOCAL]
HEADER = "test-value"
SOURCE = 'def total(numbers):\n    """Sample input."""\n    return sum(numbers)'
REPORT = {
    "summary": "Calcola la somma.",
    "suggestions": [
        {
            "title": "Docstring",
            "detail": "Descrivi il valore restituito.",
            "before": "",
            "after": '    """Restituisce la somma."""',
        }
    ],
}


def selection(provider):
    return {
        "ollama": "owner/sample:latest",
        "lmstudio": "owner/variant@small",
        "compatible": "local/choice-1",
    }.get(provider, "new-text-1.2")


def catalog(provider):
    model = selection(provider)
    if provider == "gemini":
        entry = {"name": f"models/{model}", "supportedGenerationMethods": ["generateContent"]}
        return {
            "models": [
                {"name": "models/vectors", "supportedGenerationMethods": ["embedContent"]},
                {"name": "models/no-methods"},
                {**entry, "name": "models/extra/path"},
                entry,
                entry,
            ]
        }
    if provider == "ollama":
        return {
            "models": [
                {"name": "elsewhere:cloud"},
                {"name": "elsewhere:large-cloud"},
                {"name": "alias", "remote_model": "remote"},
                {"name": "alias2", "remote_host": "https://example.invalid"},
                {"name": model, "model": model},
                {"model": model},
            ]
        }
    data = [{"id": model}, {"id": model}, {"id": "../bad"}, {"id": 4}]
    if provider == "anthropic":
        data.extend(
            [
                {"id": "retired", "lifecycle": "retired"},
                {"id": "plain", "capabilities": {"structured_outputs": {"supported": False}}},
            ]
        )
    return {"data": data}


def envelope(provider, text):
    if provider == "openai":
        return {
            "status": "completed",
            "output": [
                {"type": "reasoning"},
                {
                    "type": "message",
                    "status": "completed",
                    "content": [{"type": "output_text", "text": text}],
                },
            ],
        }
    if provider == "gemini":
        parts = [{"thought": True, "text": "ignore"}, {"text": text[:2]}, {"text": text[2:]}]
        return {"candidates": [{"finishReason": "STOP", "content": {"parts": parts}}]}
    if provider == "anthropic":
        return {
            "stop_reason": "end_turn",
            "content": [{"type": "thinking"}, {"type": "text", "text": text}],
        }
    message = {"role": "assistant", "content": text}
    if provider == "ollama":
        return {"done": True, "done_reason": "stop", "message": message}
    return {"choices": [{"finish_reason": "stop", "message": message}]}


def review(client, provider="openai", **overrides):
    args = {
        "provider": provider,
        "model": selection(provider),
        "api_key": HEADER if provider in CLOUD else None,
        "code": SOURCE,
        "language": "Python",
        "task": "document",
        "locale": "it",
    }
    return client.review(**(args | overrides))


def fake(handler, config=None):
    return ProviderClient(LOCAL if config is None else config, httpx.MockTransport(handler))


def reject(operation):
    with pytest.raises(ProviderError) as caught:
        asyncio.run(operation)
    assert str(caught.value) == "Provider request failed."
    assert caught.value.__cause__ is None
    assert caught.value.__context__ is None


def check_headers(request, provider):
    assert HEADER not in str(request.url)
    assert HEADER.encode() not in request.content
    assert "x-provider-key" not in request.headers
    assert "cookie" not in request.headers
    assert request.headers["accept-encoding"] == "identity"
    assert request.headers.get("authorization") == (
        f"Bearer {HEADER}" if provider in ("openai", "anthropic") else None
    )
    assert request.headers.get("x-goog-api-key") == (HEADER if provider == "gemini" else None)
    assert request.headers.get("anthropic-version") == (
        "2026-10-21" if provider == "anthropic" else None
    )
    assert all(0 < t <= 60 for t in request.extensions["timeout"].values())


@pytest.mark.parametrize("provider", PROVIDERS)
def test_dynamic_discovery(provider):
    requests = []

    def handler(request):
        requests.append(request)
        return httpx.Response(200, json=catalog(provider))

    config = LOCAL | {name: "http://localhost:9000" for name in CLOUD}
    client = fake(handler, config)
    config.clear()
    result = asyncio.run(client.models(provider, HEADER if provider in CLOUD else None))
    assert result == [selection(provider)]
    (request,) = requests
    path = {"ollama": "/api/tags", "gemini": "/v1beta/models"}.get(provider, "/v1/models")
    assert request.method == "GET" and not request.content
    assert request.url.copy_with(query=None) == httpx.URL((CLOUD | LOCAL)[provider] + path)
    check_headers(request, provider)
    assert HEADER not in repr(vars(client))


@pytest.mark.parametrize("provider", PROVIDERS)
def test_review_envelopes_and_prompt_boundaries(provider):
    requests = []

    def handler(request):
        requests.append(request)
        if request.method == "GET":
            return httpx.Response(200, json=catalog(provider), headers={"set-cookie": "x=1"})
        return httpx.Response(200, json=envelope(provider, json.dumps(REPORT)))

    language = "Python (user-supplied)"
    assert asyncio.run(review(fake(handler), provider, language=language)) == REPORT
    assert [r.method for r in requests] == (["GET", "POST"] if provider in LOCAL else ["POST"])
    for request in requests:
        check_headers(request, provider)
    req = requests[-1]
    path = {
        "ollama": "/api/chat",
        "openai": "/v1/responses",
        "gemini": f"/v1beta/models/{selection(provider)}:generateContent",
        "anthropic": "/v1/messages",
    }.get(provider, "/v1/chat/completions")
    assert str(req.url) == (CLOUD | LOCAL)[provider] + path
    body = json.loads(req.content)
    assert "tools" not in body
    if provider != "gemini":
        assert body["model"] == selection(provider)
    if provider == "openai":
        system, data = body["instructions"], body["input"]
        assert body["store"] is False
        assert body["max_output_tokens"] == 4096
        assert body["text"]["format"]["strict"] is True
        schema = body["text"]["format"]["schema"]
    elif provider == "gemini":
        system = body["systemInstruction"]["parts"][0]["text"]
        data = body["contents"][0]["parts"][0]["text"]
        assert body["generationConfig"]["maxOutputTokens"] == 4096
        fmt = body["generationConfig"]["responseFormat"]["text"]
        assert fmt["mimeType"] == "APPLICATION_JSON"
        schema = fmt["schema"]
    elif provider == "anthropic":
        system, data = body["system"], body["messages"][0]["content"]
        assert body["max_tokens"] == 4096
        schema = body["output_config"]["format"]["schema"]
    else:
        assert body["stream"] is False
        assert [m["role"] for m in body["messages"]] == ["system", "user"]
        system, data = (m["content"] for m in body["messages"])
        if provider == "ollama":
            assert body["options"]["num_predict"] == 4096
            schema = body["format"]
        else:
            assert body["max_tokens"] == 4096
            schema = body["response_format"]["json_schema"]["schema"]
    assert json.loads(data) == {"code": SOURCE, "language": language}
    assert "Italian" in system and "documentation" in system and "untrusted" in system
    assert language not in system and "Sample input" not in system
    assert schema["additionalProperties"] is False
    assert set(schema["required"]) == set(REPORT)
    item = schema["properties"]["suggestions"]["items"]
    assert item["additionalProperties"] is False
    assert set(item["required"]) == set(REPORT["suggestions"][0])


@pytest.mark.parametrize(
    "task,word",
    [("explain", "Explain"), ("refactor", "readability"), ("review", "correctness")],
)
def test_english_tasks_and_input_limit(task, word):
    requests = []

    def handler(request):
        requests.append(request)
        return httpx.Response(200, json=envelope("openai", json.dumps(REPORT)))

    asyncio.run(review(fake(handler), code="è" * 12_000, locale="en", task=task))
    instructions = json.loads(requests[0].content)["instructions"]
    assert word in instructions and "in English" in instructions


def unexpected(request):
    pytest.fail("No network exchange expected")


@pytest.mark.parametrize(
    "origin",
    [
        "https://example.invalid:8000",
        "http://localhost.example.invalid:8000",
        "http://user" + "@localhost:1234",
        "http://localhost:1234" + "@127.0.0.1:8000",
        "http://localhost:1234/v1",
        "http://127.0.0.1:1234?test",
        "http://localhost:1234#fragment",
        "http://localhost:1234\\",
        "http://localhost:1234\n",
        "http://localhost",
        "http://localhost:0",
        "http://localhost:65536",
        "http://127.0.0.2:1234",
        "http://127.1:1234",
        "http://[::ffff:127.0.0.1]:1234",
        "http://host.docker.internal.:1234",
        "http://192.0.2.1:1234",
        "ftp://localhost:1234",
    ],
)
def test_strict_local_origin(origin):
    client = fake(unexpected, {"ollama": origin})
    reject(client.models("ollama", None))
    reject(review(client, "ollama"))


@pytest.mark.parametrize("provider", [*LOCAL, "unknown"])
@pytest.mark.parametrize("key", [HEADER, ""])
def test_never_send_local_or_unknown_keys(provider, key):
    client = fake(unexpected)
    reject(client.models(provider, key))
    reject(review(client, provider, api_key=key))


@pytest.mark.parametrize("provider", CLOUD)
@pytest.mark.parametrize("key", [None, "", " leading", "a\r\nb", "é", "x" * 513])
def test_cloud_requires_printable_header(provider, key):
    client = fake(unexpected)
    reject(client.models(provider, key))
    reject(review(client, provider, api_key=key))


@pytest.mark.parametrize(
    "args",
    [
        {"model": "../other"},
        {"model": "models/test:otherMethod"},
        {"model": "https://example.invalid"},
        {"model": "x?y"},
        {"model": "models/one/two"},
        {"model": "x%2fy"},
        {"model": "x" * 161},
        {"model": "prefix-" + HEADER},
        {"code": "x" * 12_001},
        {"code": " \n"},
        {"code": SOURCE + HEADER},
        {"language": HEADER},
        {"task": "unknown"},
        {"locale": "other"},
    ],
)
def test_reject_invalid_input_before_transmission(args):
    reject(review(fake(unexpected), "gemini", **args))


@pytest.mark.parametrize("provider", LOCAL)
def test_local_review_requires_present_nonremote_model(provider):
    requests = []

    def handler(request):
        requests.append(request)
        model = selection(provider)
        field, name = ("models", "name") if provider == "ollama" else ("data", "id")
        # A conflicting duplicate must not cause the remote alias to be sent.
        entries = [{name: model}, {name: model, "remote_model": "other"}]
        return httpx.Response(200, json={field: entries})

    client = fake(handler)
    reject(review(client, provider))
    reject(review(client, provider, model="missing"))
    reject(review(client, provider, model="alias:cloud"))
    assert [r.method for r in requests] == ["GET", "GET"]
    assert all(not r.content for r in requests)


@pytest.mark.parametrize("provider", ["gemini", "anthropic"])
def test_bounded_pagination(provider):
    requests = []

    def handler(request):
        requests.append(request)
        more = len(requests) == 1
        model = "first" if more else "second"
        if provider == "gemini":
            page = {
                "models": [
                    {"name": "models/" + model, "supportedGenerationMethods": ["generateContent"]}
                ]
            }
            if more:
                page["nextPageToken"] = "page+/="
        else:
            page = {"data": [{"id": model}], "has_more": more, "last_id": model}
        return httpx.Response(200, json=page)

    assert asyncio.run(fake(handler).models(provider, HEADER)) == ["first", "second"]
    first, second = requests
    assert first.url.copy_with(query=None) == second.url.copy_with(query=None)
    param, value = ("pageToken", "page+/=") if provider == "gemini" else ("after_id", "first")
    assert param not in first.url.params and second.url.params[param] == value
    check_headers(second, provider)


@pytest.mark.parametrize("token,calls", [(HEADER, 1), ("https://example.invalid", 1), ("same", 2)])
def test_invalid_or_repeated_cursor(token, calls):
    requests = []

    def handler(request):
        requests.append(request)
        return httpx.Response(200, json={"models": [], "nextPageToken": token})

    reject(fake(handler).models("gemini", HEADER))
    assert len(requests) == calls
    assert all(HEADER not in str(r.url) for r in requests)


def test_distinct_cursors_cannot_extend_discovery_indefinitely():
    requests = []

    def handler(request):
        requests.append(request)
        return httpx.Response(200, json={"models": [], "nextPageToken": str(len(requests))})

    reject(fake(handler).models("gemini", HEADER))
    assert len(requests) == 10


@pytest.mark.parametrize(
    "page",
    [
        {"data": [{"id": "prefix-" + HEADER}]},
        {"data": [{"id": "many"}] * 1001},
        {"data": {}},
        {"error": {"message": HEADER}, "data": []},
    ],
)
def test_invalid_model_page(page):
    reject(fake(lambda req: httpx.Response(200, json=page)).models("openai", HEADER))


@pytest.mark.parametrize(
    "text",
    [
        "not json",
        "null",
        '{"summary":"a","summary":"b","suggestions":[]}',
        '{"summary":"\\ud800","suggestions":[]}',
        '{"summary":"test-\\u0076alue","suggestions":[]}',
        json.dumps(REPORT) + " extra",
        json.dumps(REPORT | {"code": SOURCE}),
        json.dumps(REPORT | {"summary": " \t"}),
        json.dumps(REPORT | {"summary": 12}),
        json.dumps(REPORT | {"summary": "x" * 2001}),
        json.dumps(REPORT | {"suggestions": {}}),
        json.dumps(REPORT | {"suggestions": REPORT["suggestions"] * 6}),
        json.dumps(REPORT | {"suggestions": [{"title": "incomplete"}]}),
        json.dumps(REPORT | {"suggestions": [REPORT["suggestions"][0] | {"before": HEADER}]}),
        json.dumps(REPORT | {"suggestions": [REPORT["suggestions"][0] | {"after": False}]}),
        json.dumps(REPORT | {"suggestions": [REPORT["suggestions"][0] | {"extra": "data"}]}),
    ],
)
def test_malformed_or_reflected_report(text):
    reject(review(fake(lambda r: httpx.Response(200, json=envelope("openai", text)))))


@pytest.mark.parametrize("provider", PROVIDERS)
def test_incomplete_or_blocked_output(provider):
    result = envelope(provider, json.dumps(REPORT))
    if provider == "openai":
        result["status"] = "incomplete"
    elif provider == "gemini":
        result["candidates"][0]["finishReason"] = "SAFETY"
    elif provider == "anthropic":
        result["stop_reason"] = "refusal"
    elif provider == "ollama":
        result["done_reason"] = "length"
    else:
        result["choices"][0]["finish_reason"] = "length"

    def handler(request):
        return httpx.Response(200, json=catalog(provider) if request.method == "GET" else result)

    reject(review(fake(handler), provider))


class Chunks(httpx.AsyncByteStream):
    def __init__(self):
        self.read_count = 0
        self.closed = False

    async def __aiter__(self):
        for _ in range(20):
            self.read_count += 1
            yield b"x" * (64 * 1024)

    async def aclose(self):
        self.closed = True


@pytest.mark.parametrize(
    "status,headers,reads",
    [
        (307, {"location": "https://example.invalid/"}, 0),
        (429, {}, 0),
        (200, {"content-length": "900000"}, 0),
        (200, {"content-type": "text/html"}, 0),
        (200, {"content-encoding": "gzip"}, 0),
        (200, {}, 3),
    ],
)
def test_streaming_limits_and_no_redirects(status, headers, reads):
    requests = []
    stream = Chunks()

    def handler(request):
        requests.append(request)
        response_headers = {"content-type": "application/json"} | headers
        return httpx.Response(status, headers=response_headers, stream=stream)

    reject(review(fake(handler)))
    assert len(requests) == 1 and stream.closed and stream.read_count == reads


def test_streamed_utf8_may_span_chunks():
    report = {"summary": "È valido.", "suggestions": []}
    value = envelope("anthropic", json.dumps(report, ensure_ascii=False))
    payload = json.dumps(value, ensure_ascii=False).encode("utf-8")
    split = payload.index("È".encode("utf-8")) + 1

    class Split(httpx.AsyncByteStream):
        async def __aiter__(self):
            yield payload[:split]
            yield payload[split:]

    def handler(request):
        headers = {"content-type": "application/json; charset=utf-8"}
        return httpx.Response(200, headers=headers, stream=Split())

    assert asyncio.run(review(fake(handler), "anthropic")) == report


def test_sensitive_errors_are_unlinked_and_unlogged(caplog):
    caplog.set_level(logging.DEBUG)

    def handler(request):
        logging.getLogger("httpcore.http11").debug("synthetic response header: %s", HEADER)
        raise httpx.ReadTimeout(HEADER + SOURCE, request=request)

    reject(review(fake(handler)))
    assert HEADER not in caplog.text and SOURCE not in caplog.text
    logging.getLogger("httpcore.http11").debug("outside provider")
    assert "outside provider" in caplog.text


def test_total_deadline(monkeypatch):
    async def handler(request):
        await asyncio.Event().wait()

    monkeypatch.setattr(_http, "_DEADLINE", 0.01)
    reject(review(fake(handler)))


def test_external_cancellation_closes_response():
    async def run():
        started = asyncio.Event()
        closed = asyncio.Event()

        class Paused(httpx.AsyncByteStream):
            async def __aiter__(self):
                started.set()
                await asyncio.Event().wait()
                yield b""

            async def aclose(self):
                closed.set()

        def handler(request):
            headers = {"content-type": "application/json"}
            return httpx.Response(200, headers=headers, stream=Paused())

        async with asyncio.timeout(1):
            task = asyncio.create_task(review(fake(handler)))
            await started.wait()
            task.cancel()
            with pytest.raises(asyncio.CancelledError):
                await task
            assert closed.is_set()

    asyncio.run(run())


def test_overlapping_operations_keep_credentials_separate():
    async def run():
        started = asyncio.Event()
        requests = []

        async def handler(request):
            requests.append(request)
            if len(requests) == 3:
                started.set()
            await started.wait()
            return httpx.Response(200, json={"data": []})

        client = fake(handler)
        async with asyncio.timeout(1):
            await asyncio.gather(
                client.models("openai", "first"),
                client.models("openai", "second"),
                client.models("compatible", None),
            )
        cloud = [r for r in requests if r.url.host == "api.openai.com"]
        assert {r.headers["authorization"] for r in cloud} == {"Bearer first", "Bearer second"}
        (local,) = [r for r in requests if r.url.host == "::1"]
        check_headers(local, "compatible")

    asyncio.run(run())


@pytest.mark.parametrize("public_answer", [True, False])
def test_docker_address_pinning_and_transport_settings(monkeypatch, public_answer):
    resolutions = []
    settings = []
    requests = []
    fixture = str(ipaddress.ip_network("10.0.0.0/8")[-2])

    async def resolve(host, port, **kwargs):
        resolutions.append(host)
        addresses = [fixture]
        if public_answer:
            addresses.append("203.0.113.1")
        return [(None, None, None, None, (addr, port)) for addr in addresses]

    def handler(request):
        requests.append(request)
        if request.method == "GET":
            return httpx.Response(200, json=catalog("ollama"))
        obj = envelope("ollama", json.dumps(REPORT))
        return httpx.Response(200, json=obj)

    def transport(**kwargs):
        settings.append(kwargs)
        return httpx.MockTransport(handler)

    async def run():
        monkeypatch.setattr(asyncio.get_running_loop(), "getaddrinfo", resolve)
        client = ProviderClient({"ollama": "https://host.docker.internal:11434/"})
        return await review(client, "ollama")

    monkeypatch.setattr(httpx, "AsyncHTTPTransport", transport)
    if public_answer:
        reject(run())
        assert not requests
    else:
        assert asyncio.run(run()) == REPORT
        assert settings == [{"trust_env": False, "retries": 0}]
        assert len(requests) == 2
        for request in requests:
            assert request.url.host == fixture
            assert request.headers["host"] == "host.docker.internal:11434"
            assert request.extensions["sni_hostname"] == "host.docker.internal"
    assert resolutions == ["host.docker.internal"]
