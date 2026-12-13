# Obsidian integration release checklist

Supersedes older draft status notes for this integration. See final-verification.md for procedures and staging-access.md for historical evidence. Recheck every release against the exact commit.

- [x] Three-way source reconciliation of 0f3b138 and e065a4b against b2b64db. Keep the original Figma blobs, header, styles and shortcuts. Enter targets both models, held left/right plus Enter selects a model. Buttons retain conversation and pipeline actions.
- [x] Node 24 workbench contract tests (22 passed). File edits validate the entire project before replacing the previous source. Export uses this source. Editing stops an active preview. No package installation or shell.
- [ ] Run Node 22/26 builds, audit, regression and Chromium/Firefox checks. Verify the merged UI at phone and desktop widths including overlays, saved files and the tool controls. Exercise manual approval, cancellation and restart.
- [ ] Verify dummy provider discovery, key deletion, bounded streams, inspector redaction, tool calls and artifact persistence. Require separate approval before live inference.
- [ ] Rebuild compatible isolated assets before protected staging checks. Verify four exact-origin preflights, manifest integrity, headers, Python/NumPy, PDF text, SQL engines, diagrams, OCR, opener and storage isolation. Run 49103309276 predates this integration.
- [ ] Keep PDF extraction on the data host. No active PDF or Office embedding in chat. Test hostile file types and oversized imports.
- [ ] React remains gated. Run 49105220203 was a synthetic loopback fixture only. Treat all project files as disclosed to the bundler and dependency fetches as external. Prefer reviewed self-hosted assets and fixed dependencies on a credential-free origin. Verify CSP, network destinations, consent, timeout, stop, cleanup and isolation before enabling hosted projects.
- [ ] Node remains gated. Reproduce actual index.js output and cancellation on an approved separate host with service workers, cross-origin isolation and compatible nested frames. Do not repeat the two failed top-level COEP variants. A credentialless iframe would need explicit support at the embedding boundary. WASI commands are a possible constrained alternative, not proof of Node compatibility.
- [x] Offline geometry parser and projection tests. Verify canvas output, rotation and cleanup on both browsers for the new head.
- [ ] Evaluate allowlisted packages and terminal commands, Python wheel budgets, approved agent workbench actions, richer offline map and 3D formats. Require synthetic browser cases and resource limits for each.
- [ ] Obtain approval before main or production changes.

References: https://sandpack.codesandbox.io/docs/guides/hosting-the-bundler , https://github.com/codesandbox/sandpack/blob/main/website/docs/src/pages/resources/faq.mdx , https://webcontainers.io/enterprise , https://webcontainers.io/guides/configuring-headers , https://webcontainers.io/guides/browser-support , https://github.com/wasmerio/wasmer-sdk
