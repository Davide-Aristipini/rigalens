# Beta checklist

Working version: `1.0.0-beta.1`. Source and project pages are maintained separately from release tags.

## Implemented and checked locally

- [x] Static demo with synthetic examples, dashboard, editor, comparisons, PDF/JSON and EN/IT themes.
- [x] Optional WebLLM worker, hardware check, explicit consent, interruptible loading and fallback. Test these controls without downloading a model.
- [x] Local companion, dynamic provider discovery, per-request cloud authorization, key expiry, deletion and optional history.
- [x] Run API, component, multi-browser, responsive, offline and privacy regression suites.
- [x] Build local, development and static variants; run health and policy probes and a disposable history integration test.
- [x] Check browser artifacts, saved image layers, third-party notices and distribution constraints.
- [x] Capture the interface with synthetic content and document installation, privacy, development and provider setup.
- [x] Build the RigaLens website with localized URLs, installation, usage, tutorials, worked examples and a privacy guide.
- [x] Verify all 26 content pages, sitemap and language pairs, static sandbox isolation and navigation with JavaScript disabled.
- [x] Document the [source license and third-party notices](docs/licensing.md).
- [x] Enable GitHub private vulnerability reporting and route security issues to the [private form](SECURITY.md).
- [x] Publish the project website and verify the sitemap, language links, static-only demo and guide URLs over HTTPS.

## Before any release

- [ ] Recheck distribution rights if bundling images, binaries or trained models.
- [ ] With explicit consent, evaluate WebLLM inference, GPU memory pressure, interrupted transfers and cache reuse on supported devices.
- [ ] Validate provider compatibility on target installations. Existing automated tests use simulated responses. Do not put keys in CI.
- [ ] Recheck reporting and Actions permissions before a tagged release.
- [ ] Run the full release checks on the final revision and obtain separate approval for a release.
