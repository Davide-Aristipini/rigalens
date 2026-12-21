# Installation

## Local production build

Use Docker Desktop with Linux containers or Docker Engine with a current Compose plugin. You need network access for public base images, npm packages and Python wheels during the initial build. No API credentials, GPU or model are needed for startup. [Guida in italiano](guida.it.md).

Clone once with Git, then run the remaining commands from the repository root:

```sh
git clone https://github.com/Davide-Aristipini/rigalens.git
cd rigalens
```

```sh
docker compose up -d
docker compose ps
```

Wait for both services to be healthy. Open [the local UI](http://127.0.0.1:8080), [health check](http://127.0.0.1:8080/api/health) or [OpenAPI document](http://127.0.0.1:8080/api/openapi.json). The UI uses a relative base and hash routes. The local API is proxied on the same origin. Static and development variants use the same port, so run one variant at a time.

The default production build is intended for a **single user on a trusted host**. Only nginx binds a host port (`127.0.0.1:8080`); the backend is internal. Do not expose this service through a public proxy or share the Docker socket. Use the static variant for a public demo. Continue with the [first review walkthrough](usage.md).

After updating the checkout, rebuild with `docker compose up -d --build --wait`. Stop with `docker compose down`. The named history volume survives a normal shutdown.

## Optional configuration

No file is necessary. To override defaults, copy [.env.example](../.env.example) to `.env` beside `compose.yaml`. Put **only non-secret settings** in that file. Recreate the containers after changing it.

| Variable | Default | Meaning |
| --- | --- | --- |
| `HISTORY_ENABLED` | `false` | Set to `true` only to save local reports on disk. |
| `HISTORY_PATH` | `/data/history.json` | Use a regular file under the private `/data` volume. |
| `REQUEST_TIMEOUT_SECONDS` | `60` | Upstream request deadline, greater than zero and at most 600. Connection and catalog reads also have shorter limits. |
| `OLLAMA_URL` | `http://host.docker.internal:11434` | Ollama origin, without `/api`. |
| `LMSTUDIO_URL` | `http://host.docker.internal:1234` | LM Studio origin, without `/v1`. |
| `COMPATIBLE_URL` | `http://host.docker.internal:8001` | Trusted local OpenAI-compatible origin, without `/v1`. |

### Using a local model

Start your own runtime separately and load a model with structured text generation support. Confirm the runtime is reachable from the Docker network and accepts the configured hostname. In **Settings → Local**, choose the provider, click **Load models**, select an available model, then open the workspace. Test with a safe example. See [provider setup](providers.md) for compatibility and billing.

`host.docker.internal` maps to the host gateway. A model server bound only to host loopback may be unreachable from a Linux bridge. Configure the service and firewall to allow the Docker subnet only, or run the backend natively on the same host as the model. Never expose a model port publicly to fix a connection error.

### Storage

The API reads and writes history only while enabled. The browser requests it only in local mode. To remove saved reports, open **Local → Reports → Clear history** and confirm before disabling history. If the file becomes unreadable, stop the stack, protect or recover the volume and check permissions. Do not delete the volume as a routine upgrade step. The [privacy notice](../PRIVACY.md) covers browser caches and downloads separately.

## Static sandbox

```sh
docker compose -f compose.static.yaml up -d --build --wait
docker compose -f compose.static.yaml down
```

Run the first command to start and the second when finished. The static variant serves only the Angular build. It has no history volume or API proxy. After loading, the prepared reports and downloads work without network access. Reloading a closed page still requires the static files. Browser AI needs WebGPU and a separate explicit opt-in for its download. No public deployment is configured. See [hosting](hosting.md).

## Development

```sh
docker compose -f compose.dev.yaml up --build --watch
```

This mounts `backend/app` read-only and runs a reloading Python worker. Compose Watch rebuilds the frontend when the UI changes. Refresh the browser after the rebuild. Stop with Ctrl+C, then `docker compose -f compose.dev.yaml down`. For faster UI iteration, run `npm ci` and `npm start` under `frontend/`; this starts a static-mode Angular development server.

For native API work, create a Python 3.13 environment under `backend/.venv`, activate it and run these commands from `backend/`:

```sh
python -m pip install -r requirements-dev.txt
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --no-access-log --no-proxy-headers
```

Set the model origins explicitly in your process when using native loopback. The native API alone does not serve the Angular application. Use the default Compose stack for integrated local BYOK. Read [Contributing](../CONTRIBUTING.md) for tests.

## Troubleshooting

- **Port in use:** Stop the other project variant before starting the next one. Avoid changing the loopback binding to a public address.
- **Key field missing:** Open the loopback installation, select **Local** and a cloud provider. The static UI has no key field.
- **Provider errors:** Check the selected model, runtime availability, origin, provider quota and permissions. Log output deliberately omits request details. Never submit keys or private snippets in an issue.
- **PDF text:** The PDF exporters use standard fonts and escape unsupported Unicode code points. Use JSON for lossless text.
- **Unsupported GPU or interrupted download:** Switch to Demo. On a shared machine, clear site data to remove cached model artifacts.
