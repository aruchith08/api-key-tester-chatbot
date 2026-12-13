# Browser verification (CI)
The locked CI run 49081116555 at b92cbf3 passed quick checks, main app build, TypeScript, 1,251 regression assertions, both workbench builds and both npm audits. Live provider stages were not run.

A new Chromium job provisions the pinned Pyodide core npm assets and uses a separate temporary Playwright installation (no dependency changes to the main app). App dev origin, Python host and two workbench preview origins are distinct loopback ports. No real API keys or production deployment. The controlled cross-origin endpoint records requests; the worker test requires no request to reach it. Data workbench runs under enforcing preview CSP. Test results must be read from CI, not inferred from this document.

Remaining gates: production hosting and verified HTTP headers; OCR language files; reviewed Python wheels; Sandpack bundler and actual React preview; WebContainer licensing and actual Node execution; browser coverage, manual UI checks and live provider verification. The browser job tests the Node disabled gate, not actual Node execution. Do not merge just because build checks are green. No changes to Sunday.
