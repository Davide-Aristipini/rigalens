# Choosing a model provider

Start with **Demo** to explore the workspace using a read-only sample and a prepared report. To review your own snippet, choose **Browser AI** or run the application locally. Check the [privacy notice](../PRIVACY.md) before sharing code.

## Browser AI

Browser AI runs [WebLLM](https://webllm.mlc.ai/docs/user/get_started.html) on your device. It needs a WebGPU-capable browser and enough memory and storage for the model shown in the app. No provider account or key is needed.

The beta selects [`Qwen2.5-Coder-0.5B-Instruct-q4f32_1-MLC`](https://huggingface.co/mlc-ai/Qwen2.5-Coder-0.5B-Instruct-q4f32_1-MLC/tree/2035ca7410922b3e36b92d6156be2e2bf1f95e62) from WebLLM 0.2.89. Allow about 300 MB for the first download and 1.1 GB of GPU memory plus browser overhead. The compatibility check tests WebGPU and buffer limits. Free GPU memory is not reliably exposed. A worker loads pinned model files from Hugging Face and a pinned WebAssembly library from GitHub after consent. Cancelling terminates the worker. Use a short example (at most 2,400 characters); token limits depend on the input. This small model returns a text explanation and can make mistakes. Structured changes are available in the prepared reports and supported server responses.

1. Select Browser AI and check the displayed requirements.
2. Start the download only if you accept the network and storage costs. The browser may fetch files from external hosts and [cache the model](https://webllm.mlc.ai/docs/user/advanced_usage.html#using-indexeddb-cache).
3. Wait until the model is ready, then try a small, non-sensitive snippet. If WebGPU is unavailable, the demo examples remain usable.

## Connecting a self-hosted installation

Open your own Compose installation at `http://127.0.0.1:8080`. The local option requires both a loopback address and the local installation's runtime configuration. The hosted demo has no provider settings for API keys.

1. Select local mode and open Settings. Choose a provider from the list.
2. For a cloud provider, use the key field on your own local page. For a local server, check the server configuration below.
3. Load the model list. This contacts the provider without sending the code in the editor.
4. Choose a model that supports text generation. In the workspace, select a task and run it on a small example you can safely share.

Model lists come from the selected provider. They vary by account, server configuration and installed models. A listed model may lack the generation or structured output capabilities needed for a review.

## Cloud providers

The local backend sends your key to the selected API for authentication and your code to that API when you request a review. Usage may incur charges on your account. Check the provider's current terms for your project and billing tier.

| Provider | API host | Official setup and model reference | Costs and data handling |
| --- | --- | --- | --- |
| OpenAI (`openai`) | `api.openai.com` | [API keys](https://help.openai.com/en/articles/4936850-where-do-i-find-my-openai-api-key) · [Models](https://developers.openai.com/api/reference/resources/models/methods/list) | [Pricing](https://developers.openai.com/api/docs/pricing) · [Data controls](https://developers.openai.com/api/docs/guides/your-data) |
| Google Gemini (`gemini`) | `generativelanguage.googleapis.com` | [API keys](https://ai.google.dev/gemini-api/docs/api-key) · [Models](https://ai.google.dev/api/models) | [Pricing](https://ai.google.dev/gemini-api/docs/pricing) · [API terms](https://ai.google.dev/gemini-api/terms) |
| Anthropic (`anthropic`) | `api.anthropic.com` | [API keys](https://platform.claude.com/docs/en/get-api-key) · [Models](https://platform.claude.com/docs/en/api/models/list) | [Pricing](https://platform.claude.com/docs/en/about-claude/pricing) · [Data retention](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention) |

Use the narrowest permissions that allow model listing and generation. The app holds the key in page memory for up to 10 minutes. Forget it when finished. Keep keys out of project files, environment variables, URLs, prompts and screenshots. Provider guides may describe other ways to configure their SDKs; this app takes keys only through the local interface or its [request header](architecture.md#local-api).

## Local model servers

Start your model server separately and make a text generation model available. The following settings belong to the backend. Use HTTP or HTTPS and an explicit port. Allowed hosts are `host.docker.internal`, `localhost`, `127.0.0.1` and `[::1]`. Leave off `/api`, `/v1`, credentials and query strings.

| Provider | Setting and default address in Compose | What to check |
| --- | --- | --- |
| Ollama (`ollama`) | `OLLAMA_URL=http://host.docker.internal:11434` | Use the [local API](https://docs.ollama.com/api/introduction) and check the [model list](https://docs.ollama.com/api/tags). Choose a locally installed model if the code must stay on the device. |
| LM Studio (`lmstudio`) | `LMSTUDIO_URL=http://host.docker.internal:1234` | [Start the server](https://lmstudio.ai/docs/developer/core/server) in the Developer tab and check which [models are visible](https://lmstudio.ai/docs/developer/openai-compat/models). |
| OpenAI-compatible (`compatible`) | `COMPATIBLE_URL=http://host.docker.internal:8001` | Check your server's support for [listing models](https://developers.openai.com/api/reference/resources/models/methods/list) and [chat completions](https://developers.openai.com/api/reference/resources/chat/subresources/completions/methods/create). |

These connections do not accept provider keys. Use a trusted, isolated server that the backend can reach without credentials. Keep its port private. A server on your machine can still call a cloud model or keep its own logs. Check its routing and retention settings.

## Troubleshooting

| Symptom | First checks |
| --- | --- |
| Local mode is missing | Confirm you opened the local Compose UI on loopback. A static build alone cannot enable local mode. |
| A local server works on the host but the list will not load | Inside a container, `localhost` means that container. Check that `host.docker.internal` resolves, that the port matches and that the server permits connections from the backend. Avoid exposing the service publicly. |
| A cloud list fails to load | Check key expiry in the app, account permissions, quota and billing with the provider. Keep the key out of diagnostic output. |
| Listing works but the review fails | Try a shorter snippet and a text model that can return structured suggestions. Check server capacity and the backend timeout (default 60 seconds). A retry can incur a second charge. |
