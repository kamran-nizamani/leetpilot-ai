# Personal practice

## Problem entry

Use permitted content only. For a custom problem supply title, statement, constraints, a plain Python signature (valid function name and distinct, nonreserved parameters; `__debug__` cannot be bound) and 1–12 checked examples. Example for the signature `add(a, b)`:

```json
[{"args":[2,5],"expected":7},{"args":[-1,1],"expected":0}]
```

Arguments support JSON lists, safe integers, strings, Booleans and null. Results use exact comparison. No floats, classes, trees or linked-list adapters. Custom expectations are supplied by you. Only the built-in catalog provides independent reference functions and deterministic generated inputs.

## Learning and review

- Original exercises have three local hints each. Custom hints and Generate or Explain require Ollama and a personal-practice confirmation. In Settings choose English or English plus Roman Urdu for model responses. Authored offline hints are in English.
- Generate proposes a function. Explain reviews the current code. Generation and repair request isolated verification when available. A stopped request can leave a generated draft in History. Inspect the newest attempt before retrying.
- Review compares the changed block against the prior version. Save your edits as a separate snapshot. Save, copy or download also work with execution turned off. History displays persisted snapshots, including repeated work on one problem.
- A local check can miss bugs and a model can be wrong. Review independently, submit manually only if permitted and use Confirm acceptance for that exact accepted version. This is a user declaration. No platform-verification integration is enabled. Edited versions need their own evidence.

## GitHub dry run and connection

1. Save a draft, open Sync and enter the intended owner/repo and branch. Preview files works locally even with GitHub disabled. Verify the directory, exact Python code and metadata. Drafts use local-practice, confirmed versions use problems. Each code hash gets its own directory with a README, solution.py and metadata.json.
2. Live practice sync is optional and currently Windows-only. Use a separate initialized private repository you own. The owner must be kamran-nizamani. Use a fine-grained token limited to that one repository with Metadata read and Contents read/write. Never paste a token into a browser or chat.
3. From the project directory run `powershell.exe -NoProfile -File scripts/credential.ps1 save` in your own terminal. It prompts without echo and stores the result protected with Windows DPAPI. If your policy disallows scripts, leave sync off. Do not run the internal read action manually.
4. Set LEETPILOT_GITHUB=1 in .env, restart in personal mode, choose Connect GitHub and review the destination. Connecting resumes previously approved queued jobs. Repository selection covers the first 100 accessible owner-private repositories. Branch names support letters, digits, dot, dash and underscore without slashes. The app never creates the branch.
5. Only user-confirmed records may be queued. Approve the preview, then refresh the queue to inspect the returned GitHub link. The worker checks the destination, creates one tree and commit, and advances the branch without force. Existing differing files cause Needs review. On desktop, an existing queued, synced or cancelled job can be reused only when the newly approved preview exactly matches its original payload. A changed verification result or provenance can change metadata without changing the code directory; the queue reports a conflict instead of accepting the new preview as the old job. Review the existing job or choose a separate branch for the changed record. The root README remains untouched. A combined repository index is deferred.
6. Errors keep the local snapshot. Resolve authentication, missing branch or file conflicts before retrying. Rate limits delay retries. Five transient attempts end in Failed. Pending jobs survive service restarts and resume only after connection. Cancel pending work before disconnecting if you no longer want it.
7. Disconnect & forget removes the local credential. Revoke the token on GitHub separately. Removing local history never deletes remote files.

## Local protocol

GET /health reports the version and preview flag. The UI uses JSON POST /v1/pair with a one-use code. Later requests carry the returned bearer session and the exact paired Origin. The server binds only to 127.0.0.1 on 48627. Restarting revokes sessions. Request bodies are capped at 96,000 bytes and a single running model or runner job is allowed. See backend/service.js for request dispatch and backend/domain.js for problem validation.

| Group | POST names below /v1/ |
|---|---|
| Session | pair, unpair, newcode, status |
| Practice | validate, plan, save, assist, verify, confirm, open, history, export, delete |
| Sync | preview, connect, disconnect, enqueue, jobs, retry, cancel |

In case of an expired pairing code, obtain a new one in a paired window or restart personal mode. Use a fresh tab if a preview session has expired.
