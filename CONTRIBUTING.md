# Contributing

RigaLens welcomes reproducible bug reports, improvements to the examples, translations and tested changes to the workspace. Contributions are covered by the [project license](LICENSE). Include only material you are entitled to contribute.

Read the [code of conduct](CODE_OF_CONDUCT.md). For a suspected vulnerability or an exposed credential, follow the [security policy](SECURITY.md) before sharing any details.

## Propose a change

- **Bug:** Identify the mode, version, steps, expected result and observed result. Use a bundled sample or a minimal example you wrote for the report.
- **Feature:** Describe the task someone is trying to complete, where they get stuck and how a reviewer could tell the change works.
- **Documentation:** Identify the page and section. For provider behavior, cite a public page from the provider's own documentation.

Check for related work first. Discuss changes to data storage, provider destinations or dependencies before implementing them. Only include material you have permission to share.

## Work locally

The [architecture guide](docs/architecture.md) describes the two deployment types and the local API. Use synthetic data and mocked provider responses for development and tests. No real API key is needed.

### Backend

Use Python 3.13 with a virtual environment in `backend/.venv`. Activate it, then run these commands from `backend/`:

```sh
python -m pip install --upgrade pip
python -m pip install --only-binary=:all: --require-hashes -r requirements.lock
python -m pip install -r requirements-dev.txt
python -m pip check
python -m pytest -q
```

The container runtime uses the hash-pinned `requirements.lock`. When changing a dependency, review its license and transitive dependencies, then regenerate the lock from `backend/` with `uv pip compile --no-header --python-version 3.13 --universal --generate-hashes --no-emit-index-url --no-emit-trusted-host --only-binary=:all: --output-file requirements.lock requirements.txt`. If a restricted Windows environment prevents pytest from creating its default temporary directory, pass `--basetemp` with a **new, unused** directory under a writable location. Pytest clears the supplied directory before use.

For provider changes, cover success, malformed responses, timeouts and cancellation. Check that errors and logs never echo the request body or credentials.

### Frontend

With a Node.js version compatible with Angular 22, run these commands from `frontend/`:

```sh
npm ci --ignore-scripts
npm test
npm run build
npx playwright install chromium
npm run e2e
```

The default browser suite covers three Chromium viewport sizes. For Firefox and WebKit as well, run `npx playwright install firefox webkit` and `npm run e2e:all`. Use `npm start` for UI development. For local API integration, use the loopback Compose UI. The static development UI alone does not enable provider keys.

For UI changes, check keyboard navigation, narrow screens, both themes, and English and Italian text. Verify that cancelling a request leaves the workspace usable. Keep the read-only examples available without downloading a model.

### Website

The documentation site is built from `frontend/site/`. Each content change needs English and Italian versions. Run `npm run site:build`, `npm run site:test` and `npm run site:preview` from `frontend/`. The preview uses [a project subpath](http://127.0.0.1:4180/rigalens/). See [hosting and SEO](docs/hosting.md) for release checks. Keep deployment separate from pull requests.

### Containers and repository checks

Follow [the local privacy checks](tools/README.md) to enable the staged snapshot hook with `git config --local core.hooksPath .githooks`. Use the verified Gitleaks CLI on `PATH`.

Build all three Compose variants from the root, run their privacy checks and use the matching smoke test. Keep port 8080 free for each run. `python deploy/check_history.py` starts a disposable project from the default local images, injects a synthetic model into its isolated container, checks exports and history, and removes only its own test project and volume. See [the application workflow](.github/workflows/ci.yml) for the full sequence.

## Prepare a review

1. Keep the change focused. Include a regression test for a bug fix and update any affected documentation, especially the [privacy notice](PRIVACY.md).
2. Review the diff for credentials, private code, personal paths and generated files. Use Gitleaks 8.30.1 on `PATH` for the repository's secret checks. Keep the hooks and build scans enabled.
3. Use the pull request template to explain the behavior, checks run and any gaps. Describe changes to network requests, storage, permissions or costs. Use only synthetic examples in screenshots and test evidence.

If a check fails, investigate before requesting review. A passing secret scan cannot establish that a file is safe to share.
