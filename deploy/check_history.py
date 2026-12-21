"""Exercise a disposable Compose stack with a synthetic loopback model.

Run from the root after building the default images, with port 8080 free.
The random project name isolates the opt-in history volume from local data.
"""

import json
import subprocess
from http.client import HTTPConnection
from secrets import token_hex

PROJECT = "review-check-" + token_hex(8)
COMPOSE = ["docker", "compose", "-p", PROJECT, "-f", "compose.yaml", "-f", "-"]
OVERLAY = b"""
services:
  backend:
    image: codesentry-ai-backend
    environment:
      OLLAMA_URL: http://127.0.0.1:18181
      HISTORY_ENABLED: "true"
      HISTORY_PATH: /data/history.json
      REQUEST_TIMEOUT_SECONDS: "10"
  frontend:
    image: codesentry-ai-frontend
"""

# This test server is injected through stdin into the temporary backend only.
FIXTURE = b"""
import json
from http.server import BaseHTTPRequestHandler, HTTPServer

class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def reply(self, body):
        assert not self.headers.get("Authorization")
        assert not self.headers.get("X-Provider-Key")
        data = json.dumps(body).encode()
        self.send_response(200)
        self.send_header("Content-Type","application/json")
        self.send_header("Content-Length",str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        assert self.path == "/api/tags"
        self.reply({"models":[{"name":"synthetic-model"}]})

    def do_POST(self):
        assert self.path == "/api/chat"
        body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        assert body["model"] == "synthetic-model"
        assert "return 7" in body["messages"][-1]["content"]
        response = json.dumps({"summary":"A constant is returned.","suggestions":[]})
        self.reply({"done":True,"message":{"role":"assistant","content":response}})

with HTTPServer(("127.0.0.1",18181),Handler) as server:
    server.timeout = 20
    print("ready",flush=True)
    for i in range(3):
        server.handle_request()
"""


def api(method, name, data=None, expected=200):
    connection = HTTPConnection("127.0.0.1", 8080, timeout=15)
    headers = {"X-Review-Client": "local", "Origin": "http://127.0.0.1:8080"}
    if data is not None:
        headers["Content-Type"] = "application/json"
    try:
        connection.request(method, f"/api/{name}", json.dumps(data) if data else None, headers)
        response = connection.getresponse()
        assert response.status == expected, (method, name, response.status)
        assert response.getheader("X-History-Saved") is None
        assert response.getheader("Cache-Control") == "no-store"
        raw = response.read()
        if name == "export/pdf":
            return raw
        return json.loads(raw) if raw else None
    finally:
        connection.close()


def compose(*args):
    subprocess.run([*COMPOSE, *args], input=OVERLAY, check=True, timeout=150)


def exercise():
    assert api("GET", "config")["history"] is True
    assert api("GET", "history") == []
    assert api("POST", "models", {"provider": "ollama"}) == {"models": ["synthetic-model"]}
    query = {
        "provider": "ollama", "model": "synthetic-model", "code": "def constant(): return 7",
        "language": "Python", "task": "explain", "locale": "en",
    }
    report = api("POST", "review", query)
    assert report["summary"] == "A constant is returned."
    assert "code" not in report and query["code"] not in json.dumps(report)
    assert api("POST", "export/json", report) == report
    assert api("POST", "export/pdf", report).startswith(b"%PDF-")
    assert api("GET", "history") == [report]
    api("DELETE", "history", expected=204)
    assert api("GET", "history") == []


def main():
    try:
        compose("up", "--pull", "never", "--no-build", "--wait", "--wait-timeout", "90")
        # -f - is only needed for creation. A direct exec accepts the fixture on stdin.
        cid = subprocess.check_output([*COMPOSE, "ps", "-q", "backend"], input=OVERLAY).decode().strip()
        with subprocess.Popen(
            ["docker", "exec", "-i", cid, "python", "-u", "-"],
            stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
        ) as process:
            process.stdin.write(FIXTURE)
            process.stdin.close()
            try:
                assert process.stdout.readline().strip() == b"ready"
                exercise()
                assert process.wait(timeout=20) == 0
            finally:
                if process.poll() is None:
                    process.terminate()
        print("Loopback model, opt-in history, exports and deletion passed.")
    finally:
        compose("down", "--volumes")


if __name__ == "__main__":
    main()
