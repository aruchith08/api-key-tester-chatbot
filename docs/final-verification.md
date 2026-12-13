# Final ARH verification checklist

> Integration update. See [release gates](../docs/integration-gates.md) for current status. Earlier draft and setup notes below are historical where they conflict. Workbench dependencies are locked. [Run 49115781431](https://github.com/aruchith08/api-key-tester-chatbot/actions/runs/49115781431) passed both builds and browsers on 482c680 before the geometry changes. This does not certify hosting or live providers.

PR #1 was merged at a8f50f4. Subsequent work continues on arh/runtime-expansion. Restrict verification to protected staging and require separate approval for any further merge or production deployment. Use fake keys for isolation tests; real provider calls are optional, explicitly approved and billed to the connected key.

## Setup and build
- Main repo: npm ci (existing lockfile), npm run build, npm test.
- Workbench: npm ci, npm test, npm audit and both mode-specific builds. Review lockfile updates separately. Resolve incompatibilities without disabling security constraints.
- Provision Python and OCR assets per runtime-host/README.md and workbench/README.md. Configure three distinct runtime origins and verify response headers. Keep external Sandpack and WebContainers disabled in the reviewed web build. Verify QuickJS under the enforced web CSP.
- Test all three hosts separately; data host must deny external connections. Do not rely on Vite dev server for CSP.

## Main app regression
- Key detection, verification, model discovery, vault and existing chat with direct mode; no execution by default.
- Dual AI-to-AI and compare modes, mobile layout, no cross-session credential mixing.
- Agent mode: text artifact, project artifact, valid and invalid filenames, save/download/delete/reload and no API secrets in artifacts.
- Capability Lab: explicit individual requests only; test cancellation, disconnect, model/key change, report export; test failure/unsupported states. Do not equate JSON text with native schema mode or a token event with incremental streaming.
- Confirm previews use inert HTML, Word text and no executable links; inspect generated HTML/SVG and document inputs.

## Runtime integration
- Python: valid arithmetic, CSV, bundled package, missing package, cancelled approval, infinite loop timeout, unavailable host, malformed bridge output; fake marker isolation tests per host README.
- React: import sample project, preview counter, edit and export; cross-origin parent/opener and storage checks. Node: sample script, stop/timeout and disabled licensing gate. No dependency installs or servers in this draft.
- PDF: embedded text, malformed file, cap; Mermaid: flowchart and rejected directives; SQL: SELECT 42 on both engines, aggregate sample CSV on DuckDB; OCR: known-text PNG and missing asset error.
- Check that downloads and outputs match input, tabs switch cleanly, workers stop, low-memory devices remain usable, no external requests in data mode.
- Explicitly record actual results with browser, commit, date, provider/model, pass/fail and limitations. See the recorded limited local contract checks below; no full checkout build or real provider verification was possible.

Remaining scope: optional map/3D visualization, autonomous tools for the workbench, native Gemini/Anthropic tool-call adapters, full Node terminal and package lifecycle; not represented as implemented.

## Batch integration notes
- All new npm dependencies are isolated in workbench/package.json; the root package and lockfile are unchanged. Workbench dependency installation, lockfile generation and audit are intentionally pending; pinning declared versions does not prove transitive dependency integrity.
- React and Node workbench inputs remain manual; no arbitrary command execution is exposed from chat. No external service is enabled by default.

## One-command verification

Run `node scripts/verify-runtime-expansion.mjs --quick` for dependency-free contract and HTTP-header tests. Run `node scripts/verify-runtime-expansion.mjs --install --resolve-workbench` once to install locked dependencies, resolve the missing workbench lockfile explicitly, build both workbench modes, type-check the app, run regressions and audit dependencies. Subsequent runs can omit --resolve-workbench after reviewing and committing the workbench lockfile. The script strips ARH_TEST_* and VITE_ARH_* process environment variables; use a clean checkout without local secret-bearing .env files. It writes a local JSON report under .arh-verification/ and exits nonzero if any check fails or is blocked. The report is not proof of browser isolation; complete the manual browser and asset tests above. Dependency installation requires npm registry access and runs standard package lifecycle scripts; review dependencies first.

## Recorded limited verification — 2026-12-13

Commit tested: d6066cfa76f41d176a3c26a5297b469ca08776b4. Node.js v22.16.0. Seven project-contract tests and four runtime-host HTTP-contract tests passed (11 total, 0 failures). Four source/test files were copied into a temporary local directory and their Git blob hashes independently matched the branch: workbench/src/project.js (920a975355a21e5896e3971cfe7069c86d9f6152), workbench/tests/project.test.mjs (efbf5852a2d40115b7e4ecb3b5a3a1c14119ab84), runtime-host/serve.mjs (97f6f185b77bd60d7c7296e899d172f4fae63ef9), runtime-host/host.test.mjs (d46fde401a8631f94d3e09bb519ace5c91d662d1). The host tests used inert static fixtures for HTML and worker assets, and exercised actual loopback HTTP responses, not Python execution or browser enforcement. GitHub and npm DNS resolution failed in the terminal; full checkout, dependency installation, TypeScript/build, WASM execution, live provider and browser isolation tests are still pending. No API calls or deployment performed.
