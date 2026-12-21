# Security and local runner

## Supported boundary

Use this preview on a trusted single-user workstation. Do not port-forward, proxy or publish the service. Temporary preview automatically authenticates the same-origin local browser and stores data only for that process. Do not enter secrets or private work there. Normal mode requires explicit one-use pairing. Only the short-lived browser session is stored in extension session storage. Revoke it using Unpair or stopping the service. Chrome matches loopback origins across ports. The extension policy further limits connections to the configured backend port.

## Python execution

Disabled by default. No Windows, macOS, generic subprocess or ordinary Docker fallback. **Never run runner/judge.py on the host.** It is guest-only. The Linux adapter requires an expert-reviewed, disposable local Docker engine with [gVisor configured as runsc](https://gvisor.dev/docs/user_guide/install/) and enforced resource limits. Docker socket access is a powerful host capability. Do not grant it on a shared production system.

1. In a dedicated Linux test VM, install and validate runsc and cgroup limits separately. Review the official Python 3 image. Pull a chosen supported tag and record its immutable python@sha256 digest from docker image inspect. Only an already installed digest with no declared volumes is accepted.
2. Set LEETPILOT_IMAGE to that digest in a private .env. Run `node --env-file=.env scripts/qa-runner.js` in the disposable test VM. Verify teardown, filesystem boundaries, network isolation and the configured runtime separately. Readiness detection only checks configuration. Do not enable it for untrusted submissions until your isolation review passes.
3. Start personal mode only after review. If the runtime is missing, checks show not_run. On unexpected failure inspect the local engine for leftover lp- containers before trying again. Remove the image setting to disable execution.

Each case uses an isolated process with stdin JSON, a static guest harness, non-root UID/GID 65534, no network, no mounts, read-only base, no capabilities, PID limit 16, 128 MiB memory, 0.5 CPU, 4 MiB scratch tmpfs, capped file descriptors, 16 KiB captured output and a five-second per-case deadline. Cleanup uses automatic removal plus an external removal attempt on termination. The trusted service compares returned JSON with its own expected values. A guest can still fabricate output. No local verdict constitutes acceptance.

The live runner suite has not been executed in the Windows development environment. Leave execution off until validated. Windows credential sync and the Linux runner currently require separate environments. Do not bridge them over the network.

Report security issues privately to the project owner. Exclude private code, credentials and session details.
