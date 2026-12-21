# Your first review with RigaLens

[Open the sandbox](https://davide-aristipini.github.io/rigalens/app/#/workspace?lang=en) · [Install locally](installation.md) · [Italian guide](guida.it.md)

## 1. Explore a prepared example

Select **Demo** in the workspace. The file picker above the editor offers `checkout.ts`, `metrics.py` and `leaderboard.js`. Pick `metrics.py` and press **Run demo**. The report is a prepared example. You can try it without installing a model or providing a key.

```py
def average(values):
    total = sum(values)
    return total / len(values)
```

Predict the result for `[2, 4]` and for `[]`. Read **Summary**, expand the first suggestion and compare **Before** with **After**. The suggested guard raises `ValueError` for an empty list. A caller that accepts missing data may need another policy, such as returning `None`. Verify the behavior at the call site.

![Source code and report in the workspace](images/workspace.png)

## 2. Compare results and export

Open **Reports**. Search by language or text, select a result and press **Compare**. Choose a different review in each of the A and B selectors. The demo compares different exercises. For a meaningful provider comparison, review the same code and task with two models in Local mode.

- **JSON** preserves text and structured suggestions for further processing.
- **PDF** is convenient for reading. Characters outside the standard font repertoire are shown as escapes.
- **Dashboard** summarizes the reports for the selected mode. Changing modes resets the editor. Copy any edits you want to keep first.

Reports can contain copies of your code. Check the content before sharing. The page keeps results in memory until you leave. The optional local history setting is described in the [privacy notice](../PRIVACY.md).

## 3. Use your own snippet

Use short examples you are authorized to share. Remove personal data and secrets.

**On your device:** Select **Browser AI**. Read the hardware check, memory and download information. If the device is compatible, consent and press **Download model**. You can cancel. Wait for the ready status. The browser model returns a text response. If WebGPU is unavailable, the prepared examples still work.

**With your own server:** Start the [Compose installation](installation.md), then open **Settings → Local**. Choose Ollama, LM Studio or your local OpenAI-compatible server. Start the model server separately and make a text model available. Click **Load models**, select a model, then **Open workspace**.

**With a cloud account:** Use the same local setup and choose OpenAI, Google Gemini or Anthropic. Check the recipient and costs. Enter a temporary key in the password field and press Enter. Leaving the field clears unsubmitted input. Load the models and select one. Use **Forget API Key** when finished. The page clears its key after ten minutes, on provider or mode changes, and when leaving the page. A key can be revoked only at its provider.

Enter the programming language and select **Code review**, **Explanation**, **Documentation** or **Refactoring**. Press **Run analysis**, Ctrl+Enter or Command+Enter. Review the output and run your own tests before adopting edits. Cancellation cannot recall data already sent to a provider.

For model requirements and common errors see [providers](providers.md). For annotated examples see the [example library](https://davide-aristipini.github.io/rigalens/examples/).
