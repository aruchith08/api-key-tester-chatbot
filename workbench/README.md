# ARH standalone workbench (draft)

> Integration update. See [release gates](../docs/integration-gates.md) for current status. Earlier draft and setup notes below are historical where they conflict. Workbench dependencies are locked. [Run 49115781431](https://github.com/aruchith08/api-key-tester-chatbot/actions/runs/49115781431) passed both builds and browsers on 482c680 before the geometry changes. This does not certify hosting or live providers.

Data mode accepts local GeoJSON points, lines and polygon outlines or a simple OBJ wireframe. Preview manually after review. Geometry stays local with no tiles or material fetches. Limits are 512 KiB, 8,000 vertices, 4,000 paths and 24,000 references. OBJ supports v/f/l with positive indices. GeoJSON uses longitude/latitude without antimeridian wrapping. Clear discards the source and canvas.

A separate build, origin and package from the credential-bearing app, and separate from Sunday. Never deploy it under the main app's domain or give it access to credentials, cookies, APIs, or personal data. Open it in a new tab with noopener/noreferrer. Project files are intentionally transferred by download/import, not shared browser storage or automatic uploads.

Install dependencies in this directory, generate and review package-lock.json, audit dependencies and build before deployment. Use npm ci with the reviewed lockfile. Set VITE_ARH_WORKBENCH_MODE=web. Configure VITE_ARH_SANDPACK_BUNDLER_URL to a reviewed separate HTTPS Sandpack bundler. Sandpack's preview can contact its bundler, package/CDN services and external destinations; this is not an offline sandbox. Never use secrets. For Node, only set VITE_ARH_WEBCONTAINER_ENABLED=true after license review and verified COOP/COEP deployment. The external Node candidate executes index.js only when enabled. Use a separate origin from the Python runtime.

Run npm run dev inside workbench, then open http://127.0.0.1:8789. In the main app build set VITE_ARH_WEB_WORKBENCH_URL to that URL (production HTTPS). Verify that the opened tab has no opener, no credential storage and no automatic file transfer. Test import/export, path validation, React counter, preview cancellation, Node output/timeout and tab navigation. Test browser compatibility and security before enabling.

## Local JavaScript

On the Node.js tab, use Review and run JavaScript or enter `run js` in the project terminal. Each run requires explicit approval of a fresh module snapshot. A dedicated worker loads the pinned synchronous QuickJS WebAssembly build. Only project .js and .json files are included, excluding package.json and package-lock.json. Use relative CommonJS require paths. Workspace JS is interpreted inside the guest. Host functions, browser APIs, Node built-ins, installation scripts and network imports are unavailable.

Each worker is discarded after one run. The guest heap limit is 16 MiB, stack limit 256 KiB, execution deadline one second, outer deadline ten seconds including loading, and output cap 65,536 UTF-16 code units. The heap limit excludes worker and WebAssembly engine overhead. Queued promises are unsupported. Test with npm test and the browser suite. Staging must serve the complete hashed worker dependency graph, WebAssembly MIME type, web CSP and isolation headers.

## Data mode

Build separately with VITE_ARH_WORKBENCH_MODE=data, on a dedicated origin different from web, Python and ARH. Set VITE_ARH_DATA_WORKBENCH_URL in ARH. Enforce the data-mode CSP from vite.config.js on production HTTP responses including all worker resources; no external network access. Do not use the development server for security verification. Use npm run build && npm run preview (with a distinct port), verify the headers. All files are selected manually; results can be downloaded and attached to chat if desired.

PDF.js extracts up to 30 pages/64 KB text. Mermaid renders strict diagrams as image blobs (never inserts SVG into ARH); no custom diagram config. DuckDB handles a local CSV up to 5 MB and PGlite handles a fresh in-memory Postgres database, with result caps and worker cancellation. SQL result materialization is not a hard memory limit: use LIMIT; memory stress tests remain required. OCR requires reviewed assets copied locally: tesseract.js/dist/worker.min.js -> public/ocr/worker.min.js; all matching tesseract.js-core wasm and wasm.js variants -> public/ocr/core/; verified English eng.traineddata.gz -> public/ocr/lang/. No CDN fallback. Do not relax the data CSP if a package fails. Verify correct assets, build, runtime tests and dependency audit before release.

Acceptance fixtures: 2-page embedded-text PDF; malformed PDF; small Mermaid flowchart and injected config rejection; SELECT 42 for both SQL engines; CSV aggregation in DuckDB; known text in a small PNG; cancellation and timeout; external fetch attempts fail; one runtime active at a time. These are not completed test results.

For separate web/data builds, use separate working directories or save the two distinct build outputs before changing environment mode. Example env files: workbench/.env.example and docs/runtime-environment.example. Data preview on port 8790: npm run preview -- --port 8790. Never point both application links to the same production origin. Sandpack bundler compatibility with cross-origin isolation is an explicit test gate.

## Interactive React

Choose **Review and run React** for interactive JSX or TSX. The lightweight single-component preview is still available. The interactive renderer uses a pinned React 19.3.1 reconciler in a disposable QuickJS worker. Sucrase compiles local files in the worker and strips types without type checking. Only QuickJS evaluates the resulting project JavaScript. No remote bundler, package registry, shared credentials or general browser API is involved.

- Entry resolution prefers App.jsx, then App.tsx, then App.js. Import relative JS, JSX, TS, TSX and JSON modules. Use a default component export.
- Components can use synchronous state, hooks, fragments, lists and click callbacks. The worker serializes an element tree and numeric callback IDs. The host checks the tree a second time and creates only allowed elements and text in a script-disabled iframe. Project markup, HTML strings, URLs, CSS and other props are never forwarded. This is a custom React renderer. Browser DOM access, arbitrary npm packages, network requests, asynchronous tasks and compatibility with React DOM are outside its contract.
- Offline packages lets you enable or remove Day.js 1.11.23. The project stores this exact version in arh.dependencies.json. The approved package is bundled at build time. Unrecognized versions or additional package names block execution. Nothing runs when importing a project.
- By default a change ends the session. The approval dialog can authorize subsequent direct file edits until Stop. Edits restart the worker and reset component state. Imports, terminal mutations, proposal application, dependency changes and tab changes stop the session.
- Limits include 256 KiB of serialized modules, a 32 MiB guest heap, a 512 KiB guest stack, 500 output nodes, depth 24 and 64 KiB of output. A one-second guest render deadline and a separate worker watchdog bound each action. The worker closes after five idle minutes. Compiler and WebAssembly overhead are outside the guest heap limit.

## Local Git history and agent tasks

Use **Search project** to open a matching filename or select a line. Searches are literal, case insensitive and limited to 50 results. To prepare an agent task, choose 1–12 files, describe the task and explicitly allow new files if needed. Inspect the selected JSON before exporting. The 128 KiB limit covers the complete request. The credential scan is heuristic. Remove secrets yourself and share only what you intend. The workbench does not send project data to providers.

Paste the returned proposal while the task is active. Only selected files can be modified or deleted. Scoped proposals cannot modify package manifests or the dependency lock. Creation requires the separate checkbox. Preparing a proposal does not execute it. Review before and after text, then confirm the entire change. One-step undo is available while the resulting workspace remains unchanged. Cancel to discard a task. Manual proposal review outside a task is project-wide.

**Git history and bundle** records up to eight in-memory snapshots totaling 4 MiB. Choose a branch suffix and record all files with a message. Restore requires confirmation and stops execution. The bundle contains a linear history of regular, non-executable text files under refs/heads/arh/ followed by the chosen suffix. This includes committed files later deleted. Empty directories and original permissions are omitted. The synthetic author is ARH Workspace. No remote or credentials are configured. Export before changing projects, switching runtimes or reloading.

Verify the download in a fresh SHA-1 Git repository. For the default branch suffix, run these commands in a new empty directory containing the bundle.

```sh
git init --object-format=sha1
git bundle verify arh-workspace.bundle
git fetch ./arh-workspace.bundle refs/heads/arh/workspace:refs/heads/review
git fsck --strict
git log --stat review
```

This creates an independent history. For edits against an existing repository use the checkpoint patch instead. No GitHub push, merge or remote synchronization is performed.
