# 0.1.0 · local preview results

Windows · 21 December 2026 · Node 24.14.0 · Playwright 1.62.1 · Chrome for Testing 150.0.7871.24 · SQLite via node:sqlite. The initial repository contained only a README. A fresh project had no baseline suite. The new core test first failed on a missing catalog module.

## Web deployment checks

The static build adds a separate Playwright workflow using the same response restrictions as the deployed site. It verifies five widths, two isolated browser profiles, draft retention across reloads, progressive hints, custom inputs, file preview, review and removal. It fails on an unexpected network request. It runs failing and passing Python solutions in WebAssembly, checks persisted results, and simulates browser AI and GitHub in an isolated profile. Real model weights and GitHub credentials are outside CI. The browser regression includes a custom exercise expecting null and nested null, rejects non-finite and unsupported results from actual WebAssembly execution, checks that the error survives a reload, and verifies ordinary None and incorrect answers separately. It also verifies that a submission using the judge's former fixed argument-helper name still receives the original case arguments, including a function with that name and a global assignment that previously caused a false pass. The helper name is selected to avoid identifiers in the supplied source, not a guarantee against adversarial manipulation of interpreter state. Example strings (including nested values) must be well-formed Unicode; older saved examples with isolated UTF-16 surrogates are refused by both runners before executing a submission. Actual Monty 1.7 tests also reproduce replacement of Python surrogate escape literals with U+FFFD. Browser verification conservatively rejects those escape spellings in source, including raw strings/comments, rather than awarding a false pass; ordinary U+FFFD, valid supplementary characters and Sindhi text remain supported. This is a guard for the observed conversion paths, not proof of full Python Unicode semantics. Older affected results should be rerun after correcting examples; history is not migrated.

## Reproduce

```sh
npm ci --offline --ignore-scripts
npm run check
npm test
npm run build
node backend/start.js --preview
```

With an empty temporary instance and a separate terminal, use Playwright 1.62.1 in NODE_PATH. Set LP_CHROME to a Chrome for Testing executable or install the Playwright Chromium build for the matching version. Run `npm run browser`. It creates an isolated temporary browser profile and local exercise data, saves screenshots in evidence and removes its test snapshot. Never point it at a personal instance. The retained evidence uses the original Peak Window example.

## Results and open gates

| Gate | Evidence | Remaining work |
|---|---|---|
| A01 | Node service and unpacked extension ran locally on Windows. | Clean Mac and Linux installation pending. |
| A02 | Browser form accepted an original problem. SQLite, history, export and delete exercised. | Only plain functions and JSON arguments. |
| A03 | Schema validation, simulated model responses and provider failure tested. | Ollama not reachable. No live generation claim. |
| A04 | Independent JavaScript solutions and negative controls checked 70 cases across 10 problems. | No Python execution claimed. |
| A05 | Disabled state, fixed sandbox options, simulated errors and cancellation tested. | No Docker daemon or runsc available. Real resource, filesystem, network and cleanup checks not run. |
| A06 | Two simulated repairs retained expected outputs. A third request was rejected. | Real model plus runner pending. |
| A07 | Context checks and missing consent reject inference before provider calls. | Manual context only. No active-tab inspection. |
| A08 | A new edit drops prior confirmation. Platform count stays zero. | No platform evidence integration. |
| A09 | Live local dry run showed the destination and three file bodies. | No combined index. |
| A10–A11 | Disk reopen, deduplication, HTTP errors, backoff, ambiguous writes and human edits exercised using test adapters. | Live recovery pending. |
| A12 | No real solution delivery attempted. | Requires explicit authorization for an isolated private repository. |
| A13 | Origin rejection, session revocation, deletion and export tested. | DPAPI and GitHub connect/disconnect not tested live. |
| A14 | Real unpacked MV3 worker and page, pairing, reload, hints and practice navigation succeeded. Page width checks at 320, 360, 390, 460, 768, 820, 1024 and 1366. | Browser toolbar interaction, full accessibility audit and use with assistive technology pending. |
| A15 | 46 Node tests passed, zero failed or skipped. Syntax, permission checks and build passed. No npm application dependencies. | No TypeScript check or full lint. Offline npm audit does not verify remote advisory freshness. Hosted CI status must be checked separately. |

## Release scope

This preview supports original exercises, personal practice import, a Python editor, local history, optional Ollama, a guarded guest adapter and preview-first sync. It is not production-certified. Use only local preview until live dependencies and the security checks required for your intended workflow have passed.

Before expanding access, verify real generation, disposable isolation, each credential action, a private test commit and recovery. Review licensing and distribution separately. Future candidates include managed indexes, GitHub App authorization, explicit tree or list serialization, additional language runtimes and spaced repetition. No remote deployment or Chrome Store submission is included.
