# ARH runtime expansion

> Integration update. See [release gates](../docs/integration-gates.md) for current status. Earlier draft and setup notes below are historical where they conflict. Workbench dependencies are locked. [Run 49115781431](https://github.com/aruchith08/api-key-tester-chatbot/actions/runs/49115781431) passed both builds and browsers on 482c680 before the geometry changes. This does not certify hosting or live providers.

ARH is a standalone bring-your-own-key product: verify a key, discover models and capabilities, and turn the key into a usable chatbot. No shared package, memory, deployment, code, or integration with Sunday is planned.

## Phase 1 — this draft
- Native IndexedDB saved artifact library, explicit user-controlled save/download/delete, bounded storage, no cloud sync.
- Provider-neutral tool dispatch, strict JSON and file validation, text artifact generation (including Mermaid source, not rendered diagrams).
- Python execution opt-in, stop/timeout termination, single active Python run, bounded output and generated files.
- Existing key detection, provider requests, Dual Arena and chat remain the primary product.
- Do not describe worker isolation as a security boundary: a same-origin worker can access origin resources and network. Treat generated code as untrusted; use Agent Mode only with trusted code until separate-origin isolation is delivered. Never place API keys in generated files or tool arguments. Browser storage is not an encrypted vault.

## Phase 2 — implementation draft, NOT browser verified
- Dedicated static runtime host under runtime-host/ with HTTP CSP and a one-run worker. The app requires VITE_ARH_RUNTIME_URL and exact origin/source/run ID. No same-origin fallback; manual approval before each Python run.
- Output validated in the bridge and the app. HTML/SVG blob types are inert; DOCX preview displays raw text; HTML preview disables scripts/forms/popups.
- Local host setup and security acceptance checks in runtime-host/README.md. Assets not vendored and host not deployed. Only bundled packages work; no automatic PyPI installation. The original worker is retired from app execution. Same-origin static fetches on the runtime host remain allowed. Full browser validation, including cancellation and denied external requests, is a release gate.

## Phases and release gates

| Phase | Technology | Scope | Acceptance gate |
| --- | --- | --- | --- |
| 2 | Separate-origin runtime | Host execution independently of the credential-bearing app; deny credentials, arbitrary network, and host access; explicit per-run permissions | Adversarial browser tests for network, storage, parent access, timeouts and cancellation |
| 3 | Sandpack | React/JS preview, code, console, export; separate origin | Build and render a small React project; malicious preview cannot access app secrets |
| 4 | PDF.js, Mermaid | PDF page/text inspection and safe diagrams | Strict rendering, file limits, inaccessible or malformed input reported |
| 5 | DuckDB-Wasm, PGlite | Local CSV/Parquet analytics and PostgreSQL SQL | Offline query fixtures, cancellation, bounded result sets, no external SQL network or extensions |
| 6 | Tesseract.js | Optional image OCR | Bounded images, opt-in worker, accurate sample extraction |
| 7 | WebContainers | Node/npm/terminal on supported browsers | Licensing checked, separate origin, COOP/COEP compatibility, package consent and isolation tests |
| 8 | Capability Lab | Distinguish native, runtime-extended, verified, unsupported and untested capabilities | User-initiated bounded probes with model/provider IDs, timestamps and billing warning |
| 9 | Three.js, Leaflet | Optional interactive artifacts | Sandboxed rendering and explicitly granted network use |

Dependency additions must be pinned with an updated npm lockfile and successful build; third-party runtime code must not be imported into the credential-bearing origin without review. No new external service or paid inference is required by Phase 1. Provider-native tool calling is currently implemented in the OpenAI-compatible path; Gemini/Anthropic adapters need separate protocol work and real-provider verification before advertising equivalent agent support. Direct Mode must never auto-execute generated code. Dual Arena stays unchanged until separately tested.

References: https://sandpack.codesandbox.io/docs/guides/hosting-the-bundler ; https://webcontainers.io/guides/quickstart ; https://pglite.dev/docs/filesystems ; https://duckdb.org/docs/stable/clients/wasm/overview ; https://mermaid.js.org/config/schema-docs/config.html

## Batch 3–5 implementation drafts (not installed or browser verified)

- Web workbench: Sandpack React project import/export and explicit preview; optional WebContainer Node.js entry-script execution, gated by licensing and cross-origin isolation. No npm install/terminal/server yet.
- Data workbench: PDF text extraction, Mermaid rendering, disposable DuckDB CSV queries and PGlite queries, English OCR. Separate origin, lazy modules and manual file input.
- Chat: inert .arhapp project export and links to configured workbenches; local capability probes for text, streaming events, JSON response text and native OpenAI-compatible tool calls. Reports never include credentials; no code executed in probes.
- These workbenches are manual import/export tools, not autonomous model tools yet. The app will not automatically transmit uploaded files or generated projects to another origin. Additional integration, actual browser verification and dependency locking remain outstanding.
- Optional Three.js/Leaflet visualizers are deferred; they are not required for core testing. Do not advertise a full terminal, native structured-output testing, or support for every model.

See docs/final-verification.md for a consolidated release gate.

## Provider response safety budgets
Bound successful decoded HTTP bodies and cumulative decoded SSE traffic to 32 MiB, unsuccessful bodies to 256 KiB. Reject an excessive Content-Length before consumption; count bytes independently for chunked/compressed data; retain HTTP status for oversized error bodies. Split UTF-8 decoding is incremental; cancel/release readers on failure or early exit. No automatic retry, relay or provider change. Test synthetic streams and direct transport with no live key. Budgets are conservative application limits (may reject very large legitimate multimodal payloads), not hard browser process memory limits. Existing 30s/120s timeout and linked cancellation remain.

### Inert code rendering
CodeBlock now uses only a known own Prism grammar and renders plain escaped React text on unknown language, highlighting exception or blocks over 100,000 characters. Never pass raw model-provided code through dangerouslySetInnerHTML on fallback. Browser regression fixtures cover inherited language names, unknown grammar and ordinary JavaScript, requiring literal markup text rather than created HTML elements. This is app-only security hardening, not a frontend redesign or a change to deployed runtime assets.
