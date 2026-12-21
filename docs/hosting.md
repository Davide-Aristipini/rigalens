# Static sandbox deployment review

The static site is an Angular build with hash navigation. It needs no server functions, secrets, analytics, public compute service or access to a maintainer account. No deployment is enabled in this beta.

## Candidate: GitHub Pages

For a public project, [Pages availability](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages) and [usage limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) should be reviewed again at release time. A public documentation site with interactive synthetic examples could fit. Never expose the local API, collect credentials, use the site for sensitive transactions or publish private material. A Pages site can be public even when its source is private. Private plan entitlements and Actions usage can differ. Do not activate hosting or a paid plan during evaluation.

## Candidate artifact

1. Use a clean checkout after the maintainer approves the name, license, visibility and deployment separately. Run `npm ci`, `npm test`, `npm run build` and `npm run e2e` from `frontend/`.
2. Audit only `frontend/dist/codesentry/browser/` as the site root. Check `local.json` is `{"local":false}`, the third-party notices are present, source maps are absent and no `/api/` proxy is configured. Run `python tools/scan_build.py --dist frontend/dist/codesentry/browser` from the repository root.
3. Use HTTPS and a dedicated origin. The relative base URL and hash routes work under a project subpath. Do not reuse the origin of a sensitive application. A static host with configurable security headers can apply the static container's policy, including restrictions on framing and connections. Pages has limited control over response headers.
4. Before activating any deployment, verify the hosted-mode checks at the intended base path, no third-party request before opt-in, no key field, no application writes and a working demo with WebGPU unavailable. Check current file-host paths and response headers for optional WebLLM downloads. Never upload weights or third-party model binaries with the site.

The [social preview](images/social-preview.png) is a separate repository setting. Upload it only after branding approval. See [GitHub's image guidance](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/customizing-your-repositorys-social-media-preview).
