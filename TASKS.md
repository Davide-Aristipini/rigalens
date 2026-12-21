# Beta checklist

Working version: `1.0.0-beta.1`. Keep private while the release gates below are open.

## Implemented and checked locally

- [x] Static demo with synthetic examples, dashboard, editor, comparisons, PDF/JSON and EN/IT themes.
- [x] Optional WebLLM worker, hardware check, explicit consent, interruptible loading and fallback. Test these controls without downloading a model.
- [x] Local companion, dynamic provider discovery, per-request cloud authorization, key expiry, deletion and optional history.
- [x] Run API, component, multi-browser, responsive, offline and privacy regression suites.
- [x] Build local, development and static variants; run health and policy probes and a disposable history integration test.
- [x] Check browser artifacts, saved image layers, third-party notices and distribution constraints.
- [x] Capture the interface with synthetic content and document installation, privacy, development and provider setup.

## Before any release

- [ ] Resolve the [name conflict and distribution rights](docs/licensing.md). Obtain approval for a source license and any third-party notices.
- [ ] With explicit consent, evaluate WebLLM inference, GPU memory pressure, interrupted transfers and cache reuse on supported devices.
- [ ] Validate provider compatibility on target installations. Existing automated tests use simulated responses. Do not put keys in CI.
- [ ] Confirm the private security reporting route. Review Actions settings and cost limits before enabling the workflows.
- [ ] Run the full release checks on the final revision. Confirm visibility, release and static hosting separately. No public deployment is configured.
