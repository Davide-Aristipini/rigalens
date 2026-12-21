import json
import logging

import pytest


@pytest.mark.asyncio
async def test_loopback_schema_has_streamed_inputs_and_no_secrets(local_http):
    response = await local_http.get("/api/openapi.json")
    assert response.status_code == 200
    assert response.headers["cache-control"] == "no-store"
    spec = response.json()
    assert spec["openapi"].startswith("3.1")
    assert "host.docker.internal" not in response.text
    assert spec["components"]["securitySchemes"]["TemporaryCloudKey"]["in"] == "header"
    for path in ("/api/review", "/api/models", "/api/export/json", "/api/export/pdf"):
        operation = spec["paths"][path]["post"]
        assert operation["parameters"][0]["name"] == "X-Review-Client"
        ref = operation["requestBody"]["content"]["application/json"]["schema"]["$ref"]
        schema = spec["components"]["schemas"][ref.split("/")[-1]]
        assert schema["additionalProperties"] is False
        assert "api_key" not in schema["properties"]
    assert "application/pdf" in spec["paths"]["/api/export/pdf"]["post"]["responses"]["200"]["content"]
    assert spec["components"]["schemas"]["ReviewRequest"]["properties"]["code"]["maxLength"] == 12_000
    assert (await local_http.get("/api/openapi.json", headers={"Host": "invalid.example"})).status_code == 400


@pytest.mark.asyncio
async def test_structured_events_never_include_request_input(caplog, local_http, review_body):
    caplog.set_level(logging.INFO, logger="codesentry.events")
    await local_http.post("/api/review", json=review_body)
    await local_http.get("/api/ignored-fixture")
    events = [json.loads(r.getMessage()) for r in caplog.records if r.name == "codesentry.events"]
    assert [r["status"] for r in events] == [200, 404]
    assert [r["action"] for r in events] == ["review", "unmatched"]
    for event in events:
        assert event.keys() == {"event", "action", "status", "duration_ms"}
        assert event["event"] == "request"
        assert isinstance(event["duration_ms"], int)
