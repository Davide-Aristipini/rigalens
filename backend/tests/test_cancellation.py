import asyncio
import json

import pytest


pytestmark = pytest.mark.asyncio


def _post(api, path, body, *, complete=True):
    events = asyncio.Queue()
    events.put_nowait({
        "type": "http.request", "body": json.dumps(body).encode(), "more_body": not complete,
    })
    sent = []

    async def send(message):
        sent.append(message)

    scope = {
        "type": "http", "asgi": {"version": "3.0"}, "http_version": "1.1",
        "scheme": "http", "method": "POST", "path": f"/api/{path}", "query_string": b"",
        "headers": [
            (b"host", b"127.0.0.1:8000"), (b"x-review-client", b"local"),
            (b"content-type", b"application/json"),
        ],
    }
    return asyncio.create_task(api(scope, events.get, send)), events, sent


@pytest.mark.parametrize("path", ["models", "review"])
@pytest.mark.parametrize("reason,status", [("disconnect", 499), ("timeout", 504), ("cancel", None)])
async def test_inflight_request_stops_the_provider(
    path, reason, status, companion, fake_provider, review_body,
):
    started = asyncio.Event()
    cancelled = asyncio.Event()

    async def wait(*_):
        started.set()
        try:
            await asyncio.Event().wait()
        except asyncio.CancelledError:
            cancelled.set()
            raise

    getattr(fake_provider, path).side_effect = wait
    server = companion(history_enabled=True, request_timeout_seconds=0.05 if reason == "timeout" else 10)
    body = review_body if path == "review" else {"provider": "ollama"}
    initial_tasks = asyncio.all_tasks()
    async with asyncio.timeout(2):
        task, events, sent = _post(server.api, path, body)
        await started.wait()
        if reason == "disconnect":
            events.put_nowait({"type": "http.disconnect"})
        if reason == "cancel":
            task.cancel()
            with pytest.raises(asyncio.CancelledError):
                await task
            assert sent == []
        else:
            await task
            assert sent[0]["status"] == status
            assert set(json.loads(sent[1]["body"])) == {"detail"}
    assert cancelled.is_set()
    assert not server.path.exists()
    assert not asyncio.all_tasks() - initial_tasks


@pytest.mark.parametrize("disconnect,status", [(True, 499), (False, 408)])
async def test_incomplete_upload_is_bounded(disconnect, status, companion, fake_provider, review_body):
    server = companion(history_enabled=True, request_timeout_seconds=0.05)
    async with asyncio.timeout(2):
        task, events, sent = _post(server.api, "review", review_body, complete=False)
        if disconnect:
            events.put_nowait({"type": "http.disconnect"})
        await task
    assert sent[0]["status"] == status
    assert not server.path.exists()
    fake_provider.review.assert_not_called()


async def test_success_and_failure_both_stop_disconnect_watcher(companion, fake_provider, review_body):
    server = companion()
    initial = asyncio.all_tasks()
    for failure, status in ((None, 200), (ValueError(), 502)):
        fake_provider.review.side_effect = failure
        task, _, sent = _post(server.api, "review", review_body)
        await asyncio.wait_for(task, timeout=2)
        assert sent[0]["status"] == status
        assert not asyncio.all_tasks() - initial


async def test_provider_cancellation_propagates(companion, fake_provider, review_body):
    server = companion(history_enabled=True)
    fake_provider.review.side_effect = asyncio.CancelledError()
    task, _, sent = _post(server.api, "review", review_body)
    with pytest.raises(asyncio.CancelledError):
        await asyncio.wait_for(task, timeout=2)
    assert sent == []
    assert not server.path.exists()
