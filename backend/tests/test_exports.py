import base64
import json
import re
import zlib

import pytest

from app.pdf import _lines


def _pages(data):
    streams = re.findall(rb"\nstream\n(.*?)endstream", data, re.DOTALL)
    return [
        zlib.decompress(base64.a85decode(value, adobe=True) if value.endswith(b"~>") else value)
        for value in streams
    ]


def _attachment(response, kind):
    assert response.status_code == 200
    assert response.headers["content-type"] == f"application/{kind}"
    assert int(response.headers["content-length"]) == len(response.content)
    assert response.headers["content-disposition"] == f'attachment; filename="codesentry-report.{kind}"'
    assert response.headers["cache-control"] == "no-store"
    assert response.headers["x-content-type-options"] == "nosniff"


@pytest.mark.asyncio
async def test_json_is_lossless_utf8_and_does_not_save_history(companion, browser, report_data):
    server = companion(history_enabled=True)
    report_data["summary"] = "Validità 🔍 漢字 <b>test</b>"
    report_data["suggestions"][0]["before"] = "\tif a < b:" + "\r\n\t\tpass"
    report_data["created_at"] = "2026-01-03T12:34:56+00:00"
    async with browser(server.api) as http:
        response = await http.post("/api/export/json", json=report_data)
    _attachment(response, "json")
    assert json.loads(response.content) == report_data
    assert report_data["summary"].encode("utf-8") in response.content
    assert not server.path.parent.exists()


@pytest.mark.asyncio
async def test_pdf_plain_text_not_markup(companion, browser, report_data):
    server = companion(history_enabled=True)
    report_data["summary"] = '<img src="https://invalid.example/test"> & <b>literal</b> 🔍'
    report_data["suggestions"][0]["after"] = r"call(x) \ <tag> /end"
    async with browser(server.api) as http:
        response = await http.post("/api/export/pdf", json=report_data)
    _attachment(response, "pdf")
    data = response.content
    assert data.startswith(b"%PDF-") and data.rstrip().endswith(b"%%EOF")
    assert all(marker not in data for marker in (b"/URI", b"/JavaScript", b"/Launch", b"/EmbeddedFile"))
    pages = _pages(data)
    assert len(pages) == 1
    for literal in (
        b"CodeSentry AI", b"2026-01-03T12:34:56.789Z", b"Review", b"Python", b"ID: test-report-1",
        b"ollama / dynamic/name:latest", b"Summary", b"1. Chiarezza", b"Rendi espliciti i tipi.",
        b'<img src="https://invalid.example/test">', b"<b>literal</b>", rb"\\U0001f50d",
        b"Before", b"return a + b", b"After", rb"call\(x\) \\ <tag> /end",
    ):
        assert literal in pages[0]
    assert not server.path.parent.exists()


@pytest.mark.asyncio
async def test_pdf_multiple_pages_and_long_unbroken_lines(local_http, report_data):
    report_data["summary"] = "a" * 11_990 + "LAST_LINE"
    report_data["suggestions"][0]["before"] = "W" * 6000
    report_data["suggestions"][0]["after"] = ""
    response = await local_http.post("/api/export/pdf", json=report_data)
    _attachment(response, "pdf")
    pages = _pages(response.content)
    assert len(pages) >= 3
    for number, page in enumerate(pages, 1):
        assert f"(Page {number})".encode() in page
    content = b"\n".join(pages)
    assert b"LAST_LINE" in content
    assert b"(Before)" in content and b"(After)" not in content
    assert sum(len(s) for s in re.findall(rb"\((W+)\)", content)) == 6000


def test_text_wrapping_preserves_content_and_whitespace():
    text = "Sequence with words. " * 100
    lines = list(_lines(text, "Helvetica", 11, 140))
    assert all(line.endswith(" ") for line in lines)
    assert "".join(lines) == text
    code = "caffè\t→\r\n\n" + "x" * 500
    lines = list(_lines(code, "Courier", 10, 60))
    assert lines[:2] == ["caffè   \\u", "2192"]
    assert lines[2] == ""
    assert "".join(lines[3:]) == "x" * 500


@pytest.mark.asyncio
async def test_pdf_page_limit(local_http, report_data):
    report_data["summary"] = "start" + "\n" * 10_000
    response = await local_http.post("/api/export/pdf", json=report_data)
    assert response.status_code == 413
    assert response.json() == {"detail": "Request too large."}


@pytest.mark.asyncio
@pytest.mark.parametrize("kind", ["json", "pdf"])
@pytest.mark.parametrize("invalid", [
    {"id": "../download"}, {"id": "bad\r\nX-Injected: yes"}, {"id": "x" * 129},
    {"created_at": "2026-02-29T13:02:08Z"}, {"created_at": "2026-03-01T10:12:34"},
    {"created_at": "2026-03-01T10:12:34+02:00"}, {"provider": "unregistered"},
    {"task": "invalid"}, {"model": "x" * 257}, {"language": ""}, {"summary": " "},
    {"suggestions": [{"title": "test", "detail": "text", "before": "code"}]},
    {"suggestions": [{"title": "", "detail": "text", "before": "", "after": "code"}]},
    {"suggestions": [{"title": "test", "detail": "text", "before": "", "after": 123}]},
    {"suggestions": [{"title": "test", "detail": "text", "before": "", "after": "", "secret": "marker"}]},
    {"code": "marker"}, {"api_key": "marker"},
])
async def test_exports_validate_the_entire_report(kind, invalid, local_http, report_data):
    response = await local_http.post(f"/api/export/{kind}", json={**report_data, **invalid})
    assert response.status_code == 422
    assert response.json() == {"detail": "Invalid request data."}
    assert "content-disposition" not in response.headers
    assert "marker" not in response.text


@pytest.mark.asyncio
async def test_generated_report_round_trips_both_exports(local_http, review_body):
    report = (await local_http.post("/api/review", json=review_body)).json()
    pdf = await local_http.post("/api/export/pdf", json=report)
    raw = await local_http.post("/api/export/json", json=report)
    assert raw.json() == report
    assert report["id"].encode() in _pages(pdf.content)[0]
