# Redistribution review

**Status: private evaluation.** Apache License 2.0 is a candidate for the original application code, subject to a rights-holder decision. No open source license has been granted by this document. Do not redistribute this checkout or publish container images until the relevant permissions and notice requirements are settled.

## Scope and evidence

The review covers the browser lockfile, Python dependency metadata, installed license files, original visual assets, synthetic examples and the boundaries of optional downloads. Package metadata is evidence of declared terms. It cannot certify rights to every embedded resource, trademark or third-party binary.

| Component | Evidence and terms | Action |
| --- | --- | --- |
| Original application, documentation, examples and SVG mark | Created for the development build. No third-party dataset, benchmark archive or trained model is included. | Confirm ownership, contribution terms, proposed license and final brand with the rights holder. |
| Screenshots, walkthrough, social card | Captured or rendered from the running app with synthetic content. The UI uses the fonts and icons listed below. | Keep attribution and regenerate after a rename. |
| Angular, RxJS, TypeScript support and PDF generation | The [npm lock](../frontend/package-lock.json) declares MIT, Apache-2.0, BSD-3-Clause, 0BSD and MIT with Zlib terms among the runtime packages. | Preserve original notices and license texts. Review the generated site after every dependency change. |
| [Lucide](https://lucide.dev/license) | ISC; MIT terms also apply to Feather-derived icons. | Keep both notices supplied by the package. |
| [Inter](https://github.com/rsms/inter/blob/master/LICENSE.txt) and [JetBrains Mono](https://github.com/JetBrains/JetBrainsMono/blob/master/OFL.txt) | Unmodified Latin WOFF2 font files from Fontsource, SIL OFL 1.1. | Preserve each copyright and license; respect reserved names. |
| [WebLLM](https://github.com/mlc-ai/web-llm) and MLC JS dependencies | Package declarations: Apache-2.0. Some MLC packages do not ship a separate license text. | The build includes the common license. Verify any additional upstream notices, including embedded WebAssembly, before publication. |
| Python 3.13 and libraries | [Runtime lock](../backend/requirements.lock): FastAPI and Pydantic MIT, Uvicorn and HTTPX BSD-3-Clause, ReportLab BSD, Pillow MIT-CMU, `typing-extensions` PSF-2.0, other MIT/BSD/Apache-2.0 dependencies and `certifi` MPL-2.0. | Keep installed distribution notices. Preserve MPL file-level obligations and source availability. Review packaged fonts and the native components of wheels before distributing images. |
| Build and test tooling | Development-only npm dependencies include MPL-2.0 (Lightning CSS), CC-BY-4.0 (caniuse-lite) and BlueOak-1.0.0. Development tools are outside the installed site. | Review separately if shipping build environments, test browsers or tool archives. |
| Runtime containers | Derived locally from pinned upstream images. These include CPython, system libraries and notices, or nginx plus native libraries and BusyBox. BusyBox has GPL obligations, including corresponding source requirements for binary redistribution. | No images are published. Before binary distribution, inventory every native component and prepare notices, source availability and any required offers. |

`npm run build` runs [a notice collector](../frontend/src/notices.mjs) that includes runtime license texts in `dist/codesentry/browser/third-party-notices.txt`, including both font licenses. Runtime packages without a recognized license file block this step, except the declared MLC Apache-2.0 packages. Existing third-party licenses remain attached to their own works.

## Optional model downloads

The [base model card](https://huggingface.co/Qwen/Qwen2.5-Coder-0.5B-Instruct) declares Apache-2.0. The separate [converted artifact](https://huggingface.co/mlc-ai/Qwen2.5-Coder-0.5B-Instruct-q4f32_1-MLC) and [compiled library repository](https://github.com/mlc-ai/binary-mlc-llm-libs) need independent terms and provenance review. This build links to pinned upstream revisions and requires a separate user opt-in. It does not host, bundle, proxy or mirror those artifacts. Do not republish or relicense model files on the strength of the base card alone.

## Name and release gate

The name **CodeSentry** is used by existing code analysis products and projects. A [GrammaTech product announcement](https://grammatech.com/learn/grammatech-introduces-three-new-editions-of-codesentry-binary-software-composition-analysis-platform) identifies CodeSentry as a registered trademark. There is also an [existing code review project](https://github.com/huangang/codesentry). No affiliation is implied. Resolve the name before public distribution. A free repository slug does not establish trademark clearance.

After review, add the approved license text and any required NOTICE file, confirm the distribution scope, regenerate branded assets and recheck all release artifacts. See [Apache 2.0](https://www.apache.org/licenses/LICENSE-2.0) and the [Mozilla Public License FAQ](https://www.mozilla.org/en-US/MPL/2.0/FAQ/) for the respective terms.
