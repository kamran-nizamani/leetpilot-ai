# Trust boundaries

One trusted desktop user controls a local database, loopback service, model installation and optional runner. Browser sites, pasted input, model text, Python submissions and remote responses are untrusted. Malware or another person with OS account access is outside this boundary.

- Restrict Host and Origin, require authenticated JSON mutations and deny remote resources in the panel. Never use client assertions for verified platform evidence. No content scripts, cookies from other sites, navigation automation or browser history.
- Treat problem data as inert JSON. Do not insert unescaped user or model HTML. Do not expose file or shell APIs. Disallow known assessment sources before inference. Manual declarations cannot detect every assessment.
- Accept only JSON values and compare outside the worker. No mounts, daemon access or host execution. Bound CPU, pids, time, memory, scratch space and output. Treat worker output as potentially forged even when it matches. Local checks cannot certify correctness.
- External sync must be opt-in, scoped, previewed and fail closed on conflicts. Keep metadata separate from the problem statement. Review code for private content before export.
- An offline model or absent isolated runtime must leave drafts intact. A new process must reconcile queued jobs before writing again.
