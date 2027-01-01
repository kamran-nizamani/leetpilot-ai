# LeetPilot AI

**[Open LeetPilot AI on Vercel](https://leetpilot-ai.vercel.app/)**

Practice Python in a Chrome side panel or on a local desktop page. Explore ten original exercises, step through a sliding window, reveal progressive hints, write a draft and compare revisions. The practice workspace runs without an API subscription.

**0.1.0 · preview** · Tested on Windows with Node.js 24.14.0 and an unpacked extension in Chrome for Testing. Ollama, the isolated Linux runner and live GitHub practice sync need separate validation. The project is independent of LeetCode and LeetHub.

## Web edition

The Vercel build serves the practice workspace as static files. No desktop service or browser extension is needed. Exercises, hints, the editor, manual entry, history, diff review and file export work on the web. Drafts use IndexedDB in the current browser profile. Export before clearing site data. Run tests uses a limited Python interpreter in a [Monty](https://pydantic.dev/docs/monty/) WebAssembly worker. Local results never indicate platform acceptance. The browser judge supports JSON-compatible results (null, booleans, finite numbers, strings and arrays); non-finite numbers or unsupported values report an error rather than being converted to null. Re-run older saved results for exercises expecting null. Generate and Explain use an installed Chrome language model or [WebLLM](https://webllm.mlc.ai/) on compatible WebGPU devices after consent. Qwen Coder requires approximately 1 GB of downloads and sufficient GPU memory.

Browser drafts retain the assisted origin and previous code when an AI-assisted draft is edited. Independent manual and assisted drafts with identical code remain separate local records; an unchanged save retains the existing record. Older drafts are not relabeled, and identical code still shares the same export directory, so a conflicting remote record requires review rather than being overwritten. New code saves reject unpaired Unicode surrogates before hashing or storage; well-formed text, including replacement characters and supplementary characters, is preserved. If an older browser record has different code under the same identity, saving returns a conflict instead of replacing or silently reusing it. Export or delete that draft explicitly if needed; existing data is not migrated or repaired automatically.

To sync, save and review a genuinely accepted solution. Confirm the exact version, open Sync and connect a fine-grained token restricted to a separate, initialized private practice repository with Contents read/write. Review the files, repository and branch before approving. The preview approval now binds all three; changing either destination or the files requires a new preview. Existing desktop jobs retain their original approved payload, and a fresh approval for the same exact destination and files may reuse that job without rewriting it. The approval is a local consistency check, not an independent authentication or tamper-proof token. The browser uploads approved files automatically and supports manual retry during this page session. Disconnect only after the current upload or connection check finishes; reconnecting cannot replace a session mid-upload. A reload cannot undo a GitHub write that already reached the server. Retrying an existing remote record checks the exact UTF-8 bytes of every proposed file (including any byte-order mark); altered or unreadable blobs require review rather than being accepted or overwritten. The adapter rejects malformed Unicode in approved file contents before uploading.

Run `npm ci --prefix web/runtime --ignore-scripts` followed by `npm run build:web` and serve only `dist/web` from a static server. Vercel uses the included vercel.json. Run `npm run test:web` with the browser test setup in docs/verification.md. The test uses an isolated loopback port and two browser profiles.

## Start

Use Node.js 24.14+ within 24.x. The application has no npm runtime dependencies. Unzip the full package, or use this branch.

```sh
git clone --branch feat/initial-mvp https://github.com/kamran-nizamani/leetpilot-ai.git
cd leetpilot-ai
node scripts/build.js
node backend/start.js --preview
```

Open [the local workspace](http://127.0.0.1:48627/). On Windows, **Preview.cmd** starts the same temporary session. The terminal must remain open. Stop it with Ctrl+C before starting a different mode.

| Mode | Windows | Linux or macOS | Storage |
|---|---|---|---|
| Preview | Preview.cmd | node backend/start.js --preview | Temporary SQLite, resets when the service stops. Local browser opens directly. No uploads or runner. |
| Personal | Start.cmd | node --env-file-if-exists=.env backend/start.js | SQLite in .data on this computer. Enter the one-time pairing code printed in your terminal. |

### Chrome side panel

1. Use a current Chromium browser compatible with Manifest V3 and sidePanel (Chrome 116+). Open `chrome://extensions`, enable Developer mode and select **Load unpacked**.
2. Select `dist/leetpilot-ai` in the full package, or the folder containing manifest.json in the extension-only ZIP. From a source checkout, build first. The extension needs the running local service.
3. Pin LeetPilot AI and use the toolbar button. Enter the one-time terminal code. If the browser page is already paired, **Settings → Pair another window** creates a new code. In preview mode use that browser button first.
4. Select a problem or use **New problem**. Use **Save draft** or Ctrl+S. Open **Review** for the diff, **History** for saved versions and **Sync** for file previews.

### First exercise

Peak Window uses [2, 1, 5, 4, 3, 2] and k = 3. The four windows sum to 8, 10, 12 and 9. Use the arrows next to the bars to follow the sum. The highest total comes from [5, 4, 3]. The expected table contains three examples and four reproducible cases. Scroll inside the table to see more. The starter function is intentionally incomplete.

## Optional services

- **Ollama.** Install [Ollama](https://ollama.com/download) and use a local model that supports structured output. Start the service with cloud features disabled (OLLAMA_NO_CLOUD=1). Run `ollama pull qwen2.5-coder:1.5b` independently to download the default small model if appropriate for your hardware. Inspect `ollama list`. Set LEETPILOT_MODEL in a private .env to the exact installed tag, for example qwen2.5-coder:7b on a larger machine. Restart in personal mode. Review the connection in Settings. Model quality, disk space and latency vary.
- **Python.** Personal mode only. See [isolation and verification](SECURITY.md). The editor and draft history remain available with execution disabled.
- **GitHub.** Preview is offline. Opt-in sync uses a separate private practice repository and a Windows user credential. See [practice and sync guide](docs/user-guide.md). No practice repo is created automatically.

## Development

```sh
npm ci --offline --ignore-scripts
npm run check
npm test
npm run build
```

Scripts also run directly using Node. Windows PowerShell wrappers are in scripts. The only additional test dependency is Playwright 1.62.1 with Chromium for unpacked extension QA. See [verification](docs/verification.md). Node 24's SQLite interface may emit an experimental API warning.

[Research](docs/research.md) · [Decisions](docs/decisions/architecture.md) · [Risks](docs/threat-model.md) · [Privacy](PRIVACY.md) · [Contributing](CONTRIBUTING.md) · [File list](docs/files.md)

No license has been selected. Do not use this tool during contests, interviews or assessments. It does not read a platform session, submit code, or claim official acceptance.
