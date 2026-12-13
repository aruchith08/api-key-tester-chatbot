# Isolated runtime release preparation (not a deployment)

ARH's application, Python host, web workbench and data workbench require four distinct HTTPS hostnames. Prefer different registrable domains from the credential-bearing app, without shared cookies, credentials, server APIs, analytics or user storage. These are deployment inputs, not a hosting provider selection.

## Prepare from a clean checkout

Install both committed lockfiles with npm ci, provision the reviewed pinned Pyodide core, NumPy wheels and local OCR assets using the commands in the ARH runtime verification workflow, then build both workbench modes into dist-web and dist-data. Keep Sandpack's external bundler and WebContainers disabled during this preparation. Set ARH_RELEASE_APP_ORIGIN, ARH_RELEASE_PYTHON_ORIGIN, ARH_RELEASE_WEB_ORIGIN and ARH_RELEASE_DATA_ORIGIN to the four exact production HTTPS origins. Run node scripts/prepare-runtime-release.mjs. CI exercises the same packaging procedure with reserved .example hostnames, not a real deployment.

The generated .arh-verification/runtime-release directory contains python/, web/, data/ and release-manifest.json. Upload each directory only to its designated independent static host. Never upload the parent directory, repository, node_modules, env files or manifest to a credential-bearing origin. The manifest records file sizes, SHA-256 hashes and required HTTP header policy; it is not itself a host configuration file. The CI artifact is the manifest only, not the complete release payload. Regenerate locally from the tested source and approved origins to obtain the files.

## Hosting gate

Install the manifest default headers on every response, including worker/wasm assets, and REPLACE (do not append) the Python worker CSP with the specified override. The Python host needs no generic X-Frame-Options DENY because it must be frameable by the exact app origin. Use correct MIME types for JS modules, wasm, wheels and gzip resources. Reject unexpected paths, API endpoints, write methods and redirects. Configure no credentials or cookies on runtime origins. Review asset licensing, provider storage/size limits, and retention before uploading. The web build contains no OCR assets; no external web execution is enabled. A hosting-provider-specific configuration and smoke tests must be reviewed before production use.

Verify actual HTTP headers and asset digests at the deployed origins, run the browser isolation and runtime tests against staging, and configure the application build-time VITE_ARH_RUNTIME_URL, VITE_ARH_WEB_WORKBENCH_URL and VITE_ARH_DATA_WORKBENCH_URL to the approved origins only after successful checks. Do not merge the draft PR until this is complete or the user explicitly accepts unavailable Python execution. No production changes are made by the packaging script.

Outstanding: actual Sandpack bundler execution, WebContainer licensing and execution, live provider checks, isolated Office previews, authenticated relay for CORS-restricted providers, device memory tests and final frontend redesign.

## Read-only staging HTTP verification

Once the three static hosts exist, use the trusted locally generated manifest and the same four explicitly approved ARH_RELEASE_*_ORIGIN values. Run `node scripts/verify-runtime-release.mjs .arh-verification/runtime-release/release-manifest.json`. It checks every listed asset and root entry for exact required headers, applicable MIME type, byte length and SHA-256, rejects redirects/cookies, and checks missing/API/config routes are denied. Only GET requests are used; no credentials, provider calls or deployment. Report: .arh-verification/staging-http-report.json. It may download the entire release (~195 MB); run on an appropriate connection. CI exercises synthetic responses only. Exact header matching is intentionally strict; alternate hosting policy needs review. Browser staging execution, DNS/hosting ownership, unlisted routes and real-device memory remain separate gates.
