# Dedicated ARH runtime (Phase 2 draft)

Do not host this directory at the ARH application origin or share cookies, API routes, storage, or authentication with it. Use a dedicated origin (prefer a different registrable domain in production); configure the app build with VITE_ARH_RUNTIME_URL=https://your-runtime-host.example/ and configure the runtime's frame-ancestors to the exact app origin. No default or same-origin fallback exists. The local server binds loopback only and serves only the runtime and vetted static assets. It is not a production server.

## Local setup

1. Obtain the pinned Pyodide 314.0.8 full distribution from https://pyodide.org/en/314.0.8/usage/downloading-and-deploying.html. Verify the archive's trusted provenance/checksum before extracting. Place the contents (including pyodide.mjs, pyodide.asm.mjs, pyodide.asm.wasm, pyodide-lock.json, python_stdlib.zip and required bundled wheels) under runtime-host/pyodide/. No automatic external downloads or PyPI fallback.
2. Run node runtime-host/serve.mjs from the repository. Default parent is http://localhost:5173; runtime URL is http://127.0.0.1:8788/. Override ARH_PARENT_ORIGIN and ARH_RUNTIME_PORT as needed.
3. Set VITE_ARH_RUNTIME_URL=http://127.0.0.1:8788/ in the app's .env.local and start Vite. Each approved execution creates a fresh frame and worker. If the host is absent, execution fails closed; normal chat and inert text artifacts still work.

## Production gate

Provision a dedicated static host, no cookies or server-side endpoints, no reflected content, no analytics, and no credentials. Apply an enforcing CSP HTTP response header to **every** resource, especially python-worker.js. Use the policies in serve.mjs as the baseline; set the exact production frame-ancestors. No third-party script, fetch, WebSocket, or child worker destinations. No external redirects. Do not loosen CSP to make unsupported packages work. Only bundled packages are supported; previous micropip downloads (e.g. docx/reportlab) may not work until reviewed wheels are vendored. Verify WebAssembly and package loading in the browser.

The worker may fetch static resources on its own runtime origin. This is not a claim of zero network activity, memory isolation or resistance to browser vulnerabilities; requests to the static origin may be logged. Never send secrets in code. The worker can forge output; a success result is not proof of model correctness. Size/time checks limit exported data and elapsed execution, not peak WASM memory. Do not deploy or enable for untrusted tasks until tests pass.

## Required adversarial browser checks

Use a clean browser profile and dummy data only. Seed localStorage, sessionStorage and IndexedDB in the app with unique fake markers. In approved Python use the JS bridge to attempt to read each from the worker, contact the app's origin, contact an external URL and open a WebSocket to it. Confirm the fake markers never appear and cross-origin requests are denied in the network panel. Verify that only the dedicated static host is contacted. Test correct Python output, a bundled numpy import, generated CSV, malformed and oversized messages, wrong origin/source/id, decline confirmation, cancel, infinite loop timeout, frame cleanup, reload and missing/identical-origin configuration. Verify CSP headers on the worker response itself. Test on Chrome, Firefox and mobile before enabling. These are acceptance checks, not results.

References: Pyodide 314.0.8 deployment/loading packages documentation; MDN Content-Security-Policy (worker response headers and sandbox).
