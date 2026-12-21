import asyncio
import json
import logging
import os

import pytest

from app.history import MAX_BYTES


pytestmark = pytest.mark.asyncio


async def test_disabled_history_never_reads_writes_or_deletes(companion, browser, review_body):
    server = companion()
    async with browser(server.api) as http:
        assert (await http.post("/api/review", json=review_body)).status_code == 200
        assert (await http.get("/api/history")).json() == []
        assert not server.path.parent.exists()
        server.path.parent.mkdir()
        server.path.write_bytes(b"untouched")
        assert (await http.get("/api/history")).json() == []
        assert (await http.post("/api/review", json=review_body)).status_code == 200
        response = await http.delete("/api/history")
        assert response.status_code == 204 and not response.content
    assert server.path.read_bytes() == b"untouched"


async def test_history_newest_first_restart_and_clear(companion, browser, review_body):
    server = companion(history_enabled=True)
    async with browser(server.api) as http:
        assert (await http.get("/api/history")).json() == []
        one = (await http.post("/api/review", json=review_body)).json()
        two = (await http.post("/api/review", json={**review_body, "task": "refactor"})).json()
        assert one["id"] != two["id"]
        assert (await http.get("/api/history")).json() == [two, one]
    assert json.loads(server.path.read_bytes()) == [two, one]
    assert [*server.path.parent.iterdir()] == [server.path]
    if os.name == "posix":
        assert server.path.stat().st_mode & 0o077 == 0
    async with browser(companion(history_enabled=True).api) as http:
        assert (await http.get("/api/history")).json() == [two, one]
        for _ in range(2):
            response = await http.delete("/api/history")
            assert response.status_code == 204 and not response.content
            assert (await http.get("/api/history")).json() == []
    assert not server.path.exists()


async def test_only_validated_report_persisted_without_key_or_full_source(
    companion, browser, review_body, provider_output, caplog,
):
    caplog.set_level(logging.DEBUG)
    server = companion(history_enabled=True)
    marker = "per-request-synthetic-marker"
    code = "one_private_input()\r\ntwo_private_input()"
    provider_output["summary"] = f"Input: {code}\nEnd"
    provider_output["suggestions"][0]["before"] = code.replace("\r\n", "\n")
    provider_output["suggestions"][0]["after"] = f"{code} + extra"
    async with browser(server.api) as http:
        response = await http.post(
            "/api/review", json={**review_body, "provider": "openai", "code": f"  {code} \r\n"},
            headers={"X-Provider-Key": marker},
        )
        assert response.status_code == 200
        assert code in response.json()["summary"]
        history = (await http.get("/api/history")).json()
    persisted = server.path.read_text(encoding="utf-8")
    assert history == json.loads(persisted)
    assert history[0]["summary"] == "Input: …\nEnd"
    assert history[0]["suggestions"][0]["before"] == "…"
    assert history[0]["suggestions"][0]["after"] == "… + extra"
    assert "private_input" not in persisted + caplog.text
    assert marker not in persisted + response.text + caplog.text
    assert {"locale", "code", "api_key"}.isdisjoint(history[0])


async def test_concurrent_writes_do_not_lose_reports(companion, browser, review_body):
    server = companion(history_enabled=True)
    async with browser(server.api) as http:
        responses = await asyncio.gather(*(
            http.post("/api/review", json={**review_body, "model": f"dynamic-{i}"})
            for i in range(10)
        ))
        expected = {response.json()["id"] for response in responses}
        assert len(expected) == 10
        assert {report["id"] for report in (await http.get("/api/history")).json()} == expected


async def test_short_input_does_not_corrupt_unrelated_words(companion, browser, review_body, provider_output):
    provider_output["summary"] = "La variabile a compare."
    server = companion(history_enabled=True)
    async with browser(server.api) as http:
        response = await http.post("/api/review", json={**review_body, "code": "a"})
        history = (await http.get("/api/history")).json()
    assert history[0]["summary"] == "La variabile … compare."
    assert history[0]["model"] == response.json()["model"]


async def test_history_bounds_by_count_and_bytes(companion, browser, review_body, monkeypatch):
    server = companion(history_enabled=True)
    monkeypatch.setattr("app.history.MAX_REPORTS", 2)
    async with browser(server.api) as http:
        reports = [(await http.post("/api/review", json=review_body)).json()]
        single_size = server.path.stat().st_size
        for _ in range(2):
            reports.append((await http.post("/api/review", json=review_body)).json())
        assert (await http.get("/api/history")).json() == reports[:0:-1]
        await http.delete("/api/history")
        monkeypatch.setattr("app.history.MAX_BYTES", single_size + 20)
        await http.post("/api/review", json=review_body)
        latest = (await http.post("/api/review", json=review_body)).json()
        assert (await http.get("/api/history")).json() == [latest]
    assert server.path.stat().st_size <= single_size + 20


@pytest.mark.parametrize("content", [b"invalid sensitive-marker", b"{}", b'[{"code":"sensitive-marker"}]'])
async def test_corruption_not_exposed_or_overwritten(
    content, companion, browser, review_body, caplog,
):
    server = companion(history_enabled=True)
    server.path.parent.mkdir()
    server.path.write_bytes(content)
    async with browser(server.api) as http:
        response = await http.get("/api/history")
        assert response.status_code == 503
        assert response.json() == {"detail": "History unavailable."}
        result = await http.post("/api/review", json=review_body)
        assert result.status_code == 200
        assert result.headers["x-history-saved"] == "false"
        assert server.path.read_bytes() == content
        assert "sensitive-marker" not in caplog.text + response.text + result.text
        assert (await http.delete("/api/history")).status_code == 204
        assert (await http.get("/api/history")).json() == []


async def test_oversized_and_non_regular_history(companion, browser):
    server = companion(history_enabled=True)
    server.path.parent.mkdir()
    with server.path.open("wb") as file:
        file.truncate(MAX_BYTES + 1)
    async with browser(server.api) as http:
        assert (await http.get("/api/history")).status_code == 503
        assert (await http.delete("/api/history")).status_code == 204
        server.path.mkdir()
        assert (await http.get("/api/history")).status_code == 503
        assert (await http.delete("/api/history")).status_code == 503
        assert server.path.is_dir()


async def test_atomic_save_failure_keeps_previous_file_and_cleans_up(
    companion, browser, review_body, monkeypatch, caplog,
):
    def fail(*_):
        raise OSError("sensitive filesystem marker")

    server = companion(history_enabled=True)
    async with browser(server.api) as http:
        previous = (await http.post("/api/review", json=review_body)).json()
        with monkeypatch.context() as patch:
            patch.setattr("app.history.os.replace", fail)
            response = await http.post("/api/review", json=review_body)
        assert response.status_code == 200
        assert response.headers["x-history-saved"] == "false"
        assert "sensitive filesystem marker" not in caplog.text + response.text
        assert (await http.get("/api/history")).json() == [previous]
    assert [*server.path.parent.iterdir()] == [server.path]
