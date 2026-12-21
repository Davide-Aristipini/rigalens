# Privacy notice

**The hosted demo does not store user content.** It serves a static application with read-only examples and an optional browser model. It has no review backend, provider key entry or server-side report history.

GitHub Pages hosts the [website](https://davide-aristipini.github.io/rigalens/) and its sandbox. Its [privacy statement](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement) applies to ordinary web requests. The site has no tracking SDK or cookie banner because it sets no cookies or tracking identifiers of its own.

Before entering code, check the selected mode. Remove credentials, personal information and any material you do not have permission to share with the recipient.

## Where your code goes

| Mode | Who processes the code? | What crosses the network? |
| --- | --- | --- |
| Demo | The browser displays a bundled example and its prepared report. | The browser requests the application files. No model request is needed. |
| Browser AI | WebLLM runs the model on your device using WebGPU. The snippet and generated report stay in the browser. | After you opt in, the browser can fetch model and runtime files. The app does not send your snippet to the download hosts. |
| Self-hosted, local model server | Your local backend sends the review to the configured server. | The server receives the prompt, including your code. Check whether the selected model runs on that machine or forwards work elsewhere. |
| Self-hosted, cloud provider | Your local backend sends the review to the selected provider. | The provider authenticates the request and receives the model selection, code and review instructions. Its data policies and charges apply. |

## Browser downloads and storage

The site host and any external file hosts can receive ordinary request information such as your IP address, browser headers, the file requested and the time of the request. Each host controls its own access logs.

Browser AI is optional. Its download can be large and may include model weights, a tokenizer and runtime code. WebLLM can cache these files in browser storage for later use. **The model cache can survive closing the tab.** To remove it, clear the site's stored data and cache in your browser. The next use may require another download. You can use the examples without downloading a model.

## Self-hosted requests and keys

Only the local installation offers provider connections. Loading a model list sends the provider selection to the local backend. It does not send the editor contents. A review also sends your chosen model, code, programming language, task and response language.

For a cloud provider, the page keeps the key in memory for up to **10 minutes**. You can forget it sooner. Changing provider or mode also clears it. The page passes the key through the local proxy to the backend for model discovery and reviews. The backend uses it to authenticate with the selected provider. The app does not save it in browser storage, history or server configuration. Local model connections accept no key.

Forgetting a key does not revoke it at the provider. Cancelling a request may leave work already received by the provider in progress. Check the [provider's data terms](docs/providers.md#cloud-providers) before submitting code.

## Reports and deletion

- **On the page:** The app keeps the editor contents and results in memory. Each mode has its own reports. Changing modes resets the editor to a built-in sample, forgets the temporary key and stops active browser inference. Close the tab when finished, especially on a shared device.
- **Local history:** Saving reports on the backend is off by default (`HISTORY_ENABLED=false`). When enabled, the backend writes reports to `HISTORY_PATH` (default `/data/history.json`). It does not save a separate copy of the input. Summaries and before/after suggestions can reproduce your code, including sensitive text.
- **Exports:** The static app creates PDF and JSON files in the browser. Local API exports send the report to your own backend for formatting. Downloaded files remain wherever you save them.

Clear saved reports while history is enabled. Turning history off alone does not erase existing files. Delete exports and any backup copies separately. Clearing local data does not delete records held by a provider or a separately configured model server. If you shared a key by mistake, follow the [exposure steps](SECURITY.md#if-a-key-was-exposed).
