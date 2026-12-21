# Interface guide

The [mark](../frontend/public/mark.svg) places code strokes inside a magnifying glass. It doubles as the favicon. The [English](images/social-preview.png) and [Italian](images/social-preview-it.png) social cards use the same mark, typography and blue line motif at 1280 × 640.

## UI building blocks

- **Typography:** self-hosted Inter for controls and prose; JetBrains Mono for code, paths and keyboard shortcuts. Native fallbacks cover characters outside the included Latin subset.
- **Color:** [global CSS variables](../frontend/src/styles.css) define surfaces, content, borders and focus states. The light theme uses `#101728` ink and `#3058E8` blue. The dark theme uses `#F2F5FC` ink and `#91ACFF` accents on `#111724` panels. A warning, change or error also has text or an icon.
- **Components:** `cs-icon`, `.button`, `.icon-button`, `.panel`, `.wrap` and `.eyebrow` are shared primitives. Reuse the mode selector, editor, code copy control, browser consent panel and report view for new review workflows.
- **Layout:** the overview includes an interactive read-only example. The dashboard summarizes only the current mode. On narrow screens the editor and report stack, while individual code blocks scroll horizontally.
- **Behavior:** keep theme and language changes in memory. Add both English and Italian text for every control, status and error. Use native buttons, links, select inputs and disclosure elements. Moving through the app must remain possible without a pointer. The editor supports Ctrl+Enter or Command+Enter.
- **Safety:** label prepared content as Demo. Never present model-generated code as an applied fix. Do not add a model download to startup or place a provider key in component state, diagnostics or browser storage.

Check at least 320, 390, 768 and 1440 CSS pixels in both themes. Verify keyboard focus, readable contrast and that longer translations do not hide controls.
