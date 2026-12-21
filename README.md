<p align="center">
  <img src="frontend/public/mark.svg" width="64" alt="">
</p>

<h1 align="center">RigaLens</h1>
<p align="center"><strong>Smarter code reviews. Safer software.</strong></p>

<p align="center">
  <a href="https://github.com/Davide-Aristipini/rigalens/actions/workflows/ci.yml"><img alt="Application and containers" src="https://github.com/Davide-Aristipini/rigalens/actions/workflows/ci.yml/badge.svg?branch=main"></a>
  <a href="https://github.com/Davide-Aristipini/rigalens/actions/workflows/secrets.yml"><img alt="Privacy checks" src="https://github.com/Davide-Aristipini/rigalens/actions/workflows/secrets.yml/badge.svg?branch=main"></a>
  <a href="https://github.com/Davide-Aristipini/rigalens/actions/workflows/pages.yml"><img alt="Website deployment" src="https://github.com/Davide-Aristipini/rigalens/actions/workflows/pages.yml/badge.svg?branch=main"></a>
</p>

<p align="center">
  <a href="https://davide-aristipini.github.io/rigalens/">Website</a> ·
  <a href="https://davide-aristipini.github.io/rigalens/app/#/workspace?lang=en">Try the sandbox</a> ·
  <a href="https://davide-aristipini.github.io/rigalens/guides/">Guides</a> ·
  <a href="https://davide-aristipini.github.io/rigalens/examples/">Examples</a> ·
  <a href="docs/guida.it.md">Guida in italiano</a>
</p>

RigaLens is an open source AI code review workspace. Inspect a suggested change line by line, compare two reviews and export a report. Start with a built-in example, use WebLLM on your device or connect a local FastAPI companion to Ollama, LM Studio or a cloud provider.

**Beta · 1.0.0-beta.1.** [Take the first review walkthrough](https://davide-aristipini.github.io/rigalens/guides/how-to-use-rigalens/) or [install with Docker](https://davide-aristipini.github.io/rigalens/guides/install-rigalens-docker/). The hosted demo uses synthetic examples and works without an account or API key.

![Overview with a TypeScript example and a prepared review](docs/images/overview.png)

## Quick start

Install Git and Docker Desktop or Docker Engine with Compose v2 or newer:

```sh
git clone https://github.com/Davide-Aristipini/rigalens.git
cd rigalens
docker compose up -d
docker compose ps
```

Open **[http://127.0.0.1:8080](http://127.0.0.1:8080)** once the containers are healthy. Initial builds need network access for public packages and base images. No account, API key, model download or `.env` file is required to run the demo.

1. Select **Try the sandbox**. Change the sample to `metrics.py` to see why an empty list matters.
2. Read the review, inspect the suggested edit and export a JSON or PDF report.
3. Open **Reports** to compare prepared examples. Switch between English and Italian, or change the theme from the header.

The [dashboard](docs/images/dashboard.png) counts reviews, suggestions and languages in the current mode. Switch modes to separate prepared examples, on-device results and local reports. Switching modes replaces the editor contents with a safe sample; copy any work you need first.

Stop with `docker compose down`. See [installation and troubleshooting](docs/installation.md) for static, development and local model setups, [the user guide](docs/usage.md) for the review workflow and [website deployment](docs/hosting.md) for the bilingual site.

![Recorded walkthrough of the local demo, sample selection and comparison](docs/images/walkthrough.gif)

## Three ways to review

| Mode | Input and output | Requirements |
| --- | --- | --- |
| **Demo** | Three read-only synthetic samples, precomputed summaries and before/after suggestions | A browser. The loaded demo works offline. |
| **Browser AI** | Short snippets, text explanations, documentation, refactoring or review | WebGPU, sufficient memory and an explicit model download. No provider key. |
| **Self-hosted** | Your snippet, a model you choose, and structured suggestions when supported | Local Compose stack plus a model server or your own cloud provider account. |

![The review workspace](docs/images/workspace.png)

Use the editor for small, authorized examples. The app does not execute submitted code, modify files, crawl repositories or contact review targets. Always check AI suggestions before applying them. AI output can be inaccurate.

## Providers

| Provider | How to connect |
| --- | --- |
| Ollama, LM Studio, OpenAI-compatible servers | Run a trusted local server and load a model. Choose the provider in the local UI and request the model list. |
| OpenAI, Google Gemini, Anthropic Claude | Use the local UI. Choose the provider first, enter your own temporary key, then load the available models. The provider may charge your account. |
| WebLLM | Choose **Browser AI**, review compatibility and download requirements, then opt in. |

The backend discovers model IDs at runtime. Availability and structured output support vary. See [provider requirements, official references and configuration](docs/providers.md).

## Architecture

```text
Angular 22 + TypeScript
  ├─ prepared examples, comparison, PDF and JSON in the browser
  ├─ optional WebLLM worker → WebGPU
  └─ local mode → nginx → FastAPI / Python 3.13
                          ├─ selected local or cloud provider
                          └─ optional JSON history
```

The static build runs without a server-side application. The local stack binds the UI to loopback and keeps the API on a private container network. Read the [architecture and API guide](docs/architecture.md).

![Comparing two reports in dark mode](docs/images/reports.png)

## Privacy

- The demo uses precomputed examples. The app keeps editor content and results in page memory. It has no analytics.
- Browser AI downloads model and runtime files after consent. Model artifacts can persist in browser caches. Code stays on the device in this mode.
- Cloud requests go through the local companion to the selected provider. The temporary key expires after ten minutes. Use **Forget API Key** to clear it earlier. The public static configuration has no key entry.
- Disk history is **off by default**. When enabled on your own installation, saved reports can contain source excerpts. Protect downloaded reports too.

Read [Privacy](PRIVACY.md) and [Security](SECURITY.md) before processing sensitive material.

## FAQ

**Does the demo review arbitrary code?** The demo pairs fixed examples with prepared reviews. Choose Browser AI or a local installation for your own code.

**Can I use a laptop without WebGPU?** Yes. Demo and the local companion do not need WebGPU.

**Why is my provider missing?** Cloud and local server connections appear only on the loopback Compose installation. A static build cannot connect to your account.

**How do I change settings?** Use the page controls for language, theme and review options. For server settings, use [.env.example](.env.example) as a reference. Never add keys to it.

**Where can I see the code changes without using AI?** Read the [TypeScript checkout](https://davide-aristipini.github.io/rigalens/examples/typescript-cart-total-integer-cents/), [Python average](https://davide-aristipini.github.io/rigalens/examples/python-average-empty-list/) or [JavaScript leaderboard](https://davide-aristipini.github.io/rigalens/examples/javascript-sort-numbers-without-mutation/) walkthrough.

## Development and roadmap

See [Contributing](CONTRIBUTING.md) for local tests, the [interface guide](docs/design.md) for reusable patterns, [Roadmap](ROADMAP.md) for planned work and [Changelog](CHANGELOG.md) for the current scope. Priorities include validating real-device inference, testing model interoperability and completing release checks. Please follow the [Code of Conduct](CODE_OF_CONDUCT.md).

## License

The original source is available under [Apache License 2.0](LICENSE). See [NOTICE](NOTICE) and [third-party licensing](docs/licensing.md) for attribution and the separate terms of external packages and optional models.
