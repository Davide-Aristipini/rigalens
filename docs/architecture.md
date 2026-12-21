# Architecture

The Angular application can run as a static site or as the UI for a single-user local installation. The deployment determines which connections are available. The user chooses where each review runs.

```text
Browser
  Angular workspace
    Demo          -> bundled sample and report
    Browser AI    -> WebLLM on the device (WebGPU)
                     model files fetched on opt-in
    Local mode    -> same-origin /api/ requests
                      |
Local installation    v
  nginx (127.0.0.1:8080) -> FastAPI (internal port 8000)
                              |-> selected cloud API or configured model server
                              |-> optional report history
                              |-> JSON and PDF formatting
```

## Deployment and frontend

The [website](hosting.md) is a static documentation build. Its 26 English and Italian pages can be crawled independently of Angular. Links to the sandbox carry only a language, a built-in example ID or the Browser AI mode in the hash. User input and reports are never part of these links.

The static build serves `local.json` with `{"local":false}` and has no API proxy. The local Compose UI serves `{"local":true}` at runtime. The frontend also checks for a loopback hostname before offering local mode or a key field. These checks guide the UI; the API enforces its own request rules.

The Angular 22 application uses standalone components and hash routes. The landing page (`#/`) leads to a dashboard (`#/dashboard`), the editor (`#/workspace`), reports (`#/reports`), settings (`#/settings`) and setup instructions (`#/setup`). `Studio` coordinates signals for mode, editor state, model selection, in-flight work, reports, language and theme. Each mode has a separate in-memory `ReviewBook`. The dashboard computes counts only from the active book. The local companion is the only service that handles temporary keys.

Demo pairs each read-only sample with a prepared report. Browser AI loads WebLLM model files only after the user opts in and performs inference on the device. Both paths support browser-side export without the local API.

## Local API

nginx serves the UI and proxies `/api/` on the same origin. The Python 3.13 ASGI application is `app` in `backend/app/main.py`. It accepts loopback hosts (`localhost`, `127.0.0.1`, `[::1]`), ignores forwarded host claims and does not enable CORS.

Every `POST` and `DELETE` requires `X-Review-Client: local`. When an `Origin` is present on these requests, it must match the allowed local origin. These browser protections do not authenticate a local process. Keep the service bound to loopback.

| Method and path | Request | Successful response |
| --- | --- | --- |
| `GET /api/health` | None | Service health |
| `GET /api/openapi.json` | None | OpenAPI 3.1 schema, including the bounded JSON request bodies |
| `GET /api/config` | None | `history` flag and `providers` array |
| `POST /api/models` | JSON with `provider` | `models` array of identifiers |
| `POST /api/review` | JSON with `provider`, `model`, `code`, `language`, `task`, `locale` | One report |
| `GET /api/history` | None | Array of saved reports |
| `DELETE /api/history` | None | `204` with no body |
| `POST /api/export/json` | One report | JSON download |
| `POST /api/export/pdf` | One report | PDF download |

`code` is limited to 12,000 characters. `language` is a short programming language label. `task` is `explain`, `document`, `refactor` or `review`. `locale` selects English (`en`) or Italian (`it`) for the response.

Only `/api/models` and `/api/review` accept `X-Provider-Key`, and only for a cloud provider. The UI keeps the key in memory for up to 10 minutes. The backend uses it for the current request. Keys do not belong in URLs, JSON payloads, logs or persistent settings.

## From request to report

1. The backend validates the request. The provider ID selects a fixed cloud destination or a backend-configured local base URL. A review cannot supply its own destination.
2. `ProviderClient` in `backend/app/providers/` handles model discovery and generation. Its HTTP client disables redirects and environment-derived proxy settings. `REQUEST_TIMEOUT_SECONDS` defaults to `60`.
3. The provider adapter returns a summary and suggestions. The backend adds report metadata and returns the result. Error responses use a fixed `detail` message to avoid echoing input, credentials or upstream errors.
4. The UI renders generated content as text. A user can inspect suggested changes and export a report. Generated snippets are untrusted and require review before use.

### Report fields

| Field | Contents |
| --- | --- |
| `id`, `created_at` | String identifier and ISO 8601 timestamp in UTC |
| `provider`, `model`, `language`, `task` | Strings identifying the review context |
| `summary` | Text overview |
| `suggestions` | Array of objects with `title`, `detail`, `before` and `after` strings |

Server history defaults to `HISTORY_ENABLED=false`. When enabled, reports go to `HISTORY_PATH` (default `/data/history.json`), limited to 50 reports and 8 MiB, using atomic file replacement and a single process. The report has no raw input or credential field, but generated text can quote the source. Apply the same access controls to history and exports as to the source itself. If saving fails, the API still returns a completed review with `X-History-Saved: false`. Export it before leaving the page.

The application emits structured events with an allowlisted action, status and elapsed time. No raw path, host, user ID, source, credential, prompt, response body or exception text is part of the event. Compose disables container log retention, and nginx access logging is off.

See [provider configuration](providers.md) for server addresses and [privacy](../PRIVACY.md) for download, retention and deletion details.
