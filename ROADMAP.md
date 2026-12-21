# Roadmap

These are proposed priorities for the development build. Publication is on hold. The list records open work and carries no release dates.

## Review the main workflows

- **Demo:** Extend the sample library with more original, safe examples and regression checks.
- **Browser AI:** Exercise unsupported devices, low memory, interrupted downloads and cached reloads. Confirm that people can return to the examples after a failure.
- **Local providers:** Extend mocked coverage with opt-in interoperability checks on supported runtime versions and structured-output models.
- **Accessibility:** Walk through setup, review, comparison and export using only the keyboard. Check focus, readable status updates and translated text at narrow widths.

## Review what leaves the device

- Trace requests in each mode using synthetic snippets. Compare the observed destinations and payloads with the [privacy notice](PRIVACY.md).
- Repeat storage, export and deletion checks after each persistence change. Document residual copies a user needs to remove.
- Review the secret checks against future frontend builds and updated container base images. Repeat the checks before distributing any artifact.

## Before considering publication

- Resolve the branding conflict around the working title **CodeSentry AI**.
- Complete the licensing review for project materials, dependencies and downloadable model assets.
- Confirm a private vulnerability reporting route and document the support scope.
- Record reproducible test results, remaining limitations and deployment boundaries for the exact build under review.
