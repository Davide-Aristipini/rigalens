FROM python:3.13-slim-bookworm@sha256:e7eb637a371cde6969075753238611dfda78dc9eeea4b5790708ebf4f1addee7 AS dependencies
WORKDIR /build
COPY requirements.lock ./
RUN python -m pip install --no-compile --no-cache-dir --disable-pip-version-check \
    --only-binary=:all: --require-hashes -r requirements.lock && python -m pip check
COPY runtime_files.py ./
RUN python runtime_files.py

FROM scratch AS runtime
COPY --from=dependencies /runtime/ /

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PYTHONUTF8=1 \
    LD_LIBRARY_PATH=/usr/local/lib \
    PATH=/usr/local/bin
WORKDIR /app
COPY app/ ./app/

USER 10001:10001
RUN ["/usr/local/bin/python", "-c", "import ssl, certifi, httpx; from app.main import app; ssl.create_default_context(cafile=certifi.where()); app.openapi()"]
EXPOSE 8000
HEALTHCHECK --interval=10s --timeout=4s --start-period=10s --retries=3 \
    CMD ["python", "-c", "from http.client import HTTPConnection; c = HTTPConnection('127.0.0.1', 8000, timeout=3); c.request('GET', '/api/health'); raise SystemExit(c.getresponse().status != 200)"]
ENTRYPOINT ["python", "-m", "uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--no-access-log", "--no-server-header", "--no-proxy-headers", "--log-level", "warning"]
CMD ["--workers", "1"]
