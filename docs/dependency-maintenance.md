# ARH dependency maintenance

Baseline: commit e23dea8, Actions run 49082546485, all three CI jobs and all 20 Chromium checks passed. Preserve this known-good baseline.

Policy: prefer current supported stable releases, not experimental or prerelease versions. Update compatible patches/minors in reviewable batches; major changes need migration notes and dedicated regression checks. No automatic merges, paid services or production changes. Keep both npm lockfiles committed. Security fixes take priority; never relax CSP or isolation to make an update pass.

Weekly Dependabot configuration covers main app, workbench and GitHub Actions; major upgrades are separate from grouped minor/patch updates. The scheduled read-only freshness inventory also tracks pinned Python/Playwright/OCR setup packages against npm latest tags. Dependabot and scheduled workflows take effect when the config is on the default branch, subject to repository settings. The draft branch triggers the inventory immediately on relevant changes. CI runs for dependency PRs into main; current draft branch uses push CI to avoid duplicate execution.

CI tooling updated to verified stable checkout v7.0.1, setup-node v7.2.0 and upload-artifact v7.0.2, pinned by commit SHA. Build checks retain Node 22 and add Node 26 LTS; browser checks move to Node 26. Compatibility must be verified before release. See https://nodejs.org/en/about/previous-releases and https://docs.github.com/en/code-security/how-tos/secure-your-supply-chain/secure-your-dependencies/configure-version-updates.

Pyodide 0.26.4 is a known older baseline. Upstream stable release 314.0.8 was observed on 2026-12-13; this requires a separate migration covering asset filenames, Python and WASM compatibility, package hashes, execution and browser isolation. Do not replace it blindly. The runtime pins are centralized in scripts/runtime-versions.json; changes require verifying provisioning and package layout. Version inventory is not a vulnerability scanner or proof that all packages are up-to-date. A registry failure is reported as unknown, not current. Regular security audits and real browser tests remain mandatory. No changes to Sunday.

## Batch 01 — compatible frontend updates

Baseline 2311939 passed inventory run 49083055448 and runtime run 49083055447 (20/20 browser checks, Node 22 and 26). The explicit candidate plan upgrades nine main-app direct dependencies and aligns both workbench React packages to 19.3.1. Candidate CI resolves exact locked versions in a disposable checkout, runs the existing full verification and browser suite, and emits only public manifests and lockfiles for review. No dependency changes enter the PR until the candidate passes and the exact manifests/lockfiles are committed. Major and pre-1.0 potentially breaking updates remain separate. No live provider calls or deployment.

## Batch 01 adopted; Batch 02a candidate

The exact candidate manifests and lockfiles from successful run 49083540954 were recovered in contiguous chunks, parsed and checked for matching manifest declarations and all eleven target versions, then committed at 5d9f54f. Both candidate npm audits reported zero vulnerabilities, all 20 Chromium checks passed. Full CI on committed locks remains mandatory.

Batch 02a upgrades TypeScript to 7.0.2 and Node type declarations to 26.6.12 in the disposable candidate job. Invoke the local compiler via npm exec --offline instead of assuming an internal JS compiler path. Preserve all existing type-check flags and the Node 22/26 runtime build matrix. Node 26 type declarations alone are not proof of Node 22 API compatibility. Tailwind 4 is split into Batch 02b because of documented utility, preflight and default-style changes that need independent visual regression verification; no CSS or frontend design changes in 02a. See https://www.typescriptlang.org/download/ and https://tailwindcss.com/docs/upgrade-guide.

## Batch 02b — Tailwind CSS 4 candidate

TypeScript 7 and Node 26 declarations were adopted at e7a9f8e after successful candidate run 49083932300. Runtime run 49084225871 passed both Node matrices, quick and browser jobs. This migration tests Tailwind 4.3.5 and the dedicated PostCSS plugin in a scratch CI checkout, retains the existing JavaScript configuration and custom colors, adds compatibility styling, and captures before/after screenshots and layout metadata at desktop and mobile sizes for single and dual chat. The automated pixel threshold is a conservative review gate, not proof of identical design. Candidate CSS and manifests are not adopted unless validated; manual visual review remains necessary for all UI states. Tailwind 4 requires modern browsers (see https://tailwindcss.com/docs/upgrade-guide). No deployment or Sunday changes.

### 02b first visual review
Candidate run 49084485950 passed all 1,251 regression assertions, 20 browser checks and both audits (zero vulnerabilities), but failed the visual threshold: desktop chat 1.623%, desktop dual 5.044%, mobile chat 0.053%, mobile dual 6.161%. All four retained control counts and no horizontal overflow. Downloaded artifact 16663767719 and inspected screenshots and layout metadata. The new v4 OKLCH palette visibly increased saturation of dual blue/pink buttons; the original RGB values are documented by Tailwind v3.4.17's src/public/colors.js (MIT). Preserve those 242 color tokens as explicit ARH design tokens in candidate CSS. No threshold change; existing 2% visual gate stays in place. Final candidate remains unadopted pending rerun and visual review.

### 02b second visual review
Run 49085668851 again passed functional and security checks; palette preservation reduced mobile chat to 0%, mobile dual to 0.085%, desktop chat to 1.612%, desktop dual to 3.476%. Downloaded artifact 16664037275 and inspected actual screenshots, pixel differences and layout JSON. Desktop dual controls shift vertically by approximately 0.67–2.08 CSS pixels; the desktop home composer also shifts. The remaining difference is concentrated around displaced text and panel edges, not missing controls or changed palette. Restore v3 fixed default typography line heights in the candidate theme to avoid inherited ratios changing nested arbitrary-size labels. This is a targeted hypothesis to be verified; retain the original 2% threshold. No adoption until candidate passes and screenshots are reviewed.

### 02b adopted with explicit cosmetic exception
Run 49086341068 passed all 1,251 regression assertions, 20 browser tests and both audits (zero vulnerabilities), but the former cosmetic threshold failed: desktop chat 1.608%, desktop dual 3.25%, mobile chat 0%, mobile dual 0.051%. No added horizontal overflow or changed visible-control counts. On 2026-12-13 the user explicitly authorized continuing despite cosmetic changes because a full frontend redesign is planned. Retain visual reporting as advisory; overflow and visible control regressions still fail the check. Adopt the exact tested candidate manifests, lockfile and CSS recovered from CI logs; the failed cosmetic gate is not retroactively reported as passed. No production release.

## Batch 03 — Pyodide 314 candidate

Tailwind 4.3.5 and its matching PostCSS plugin were adopted at 6a9f6ae with the user-approved cosmetic exception. Candidate 03 updates only the scratch runtime pin to 314.0.8. Both standard and candidate workflows now use a version-aware, allowlisted core asset copy script. Pyodide 314 uses Python 3.14 and pyodide.asm.mjs rather than pyodide.asm.js. See https://blog.pyodide.org/posts/314-release/ and https://pyodide.org/en/314.0.8/usage/downloading-and-deploying.html. Existing separate-origin CSP, wheel hash verification, timeouts and browser security tests are retained. A new browser check compares actual Python version to the installed release lock, requiring Python 3.14 for a 314 pin. The production/default runtime remains pinned to 0.26.4 until candidate verification passes; no network fallback or production hosting is introduced. Note upstream standard library and SSL changes; arbitrary third-party Python package compatibility is not assured.

### Batch 03 adopted
Candidate run 49087238757 passed 1,251 regression assertions, 21 Chromium checks, both zero-vulnerability npm audits, the exact Python version test, verified NumPy wheel download, worker isolation, timeout and recovery. Adopting its exact runtime pin 314.0.8, with unchanged security boundaries. Baseline run 49087238745 also passed. Full verification on the adopted pin is still required; production hosting remains outstanding.

## Batch 04a — Database engines

Candidate upgrade targets are DuckDB-Wasm 1.32.0 (stable, not the dev-tagged 1.33.1 build) and PGlite 0.6.3, based on registry inventory 49083055448. Keep the adopted Pyodide 314 pin unchanged. The candidate runs locked builds, strict type checking, regressions, security audits and 21 real Chromium checks including CSV aggregation, exact wide-integer/decimal serialization, local PostgreSQL execution and CSP. PGlite is pre-1.0 and may introduce breaking changes; adopt only the verified lockfile. PDF.js and Tesseract major upgrades remain separate for clearer diagnosis. No frontend redesign or production deployment.

### Batch 04a adopted

Candidate run 49087451821 passed all 1,251 regression assertions, 21 browser checks, both npm audits (zero reported vulnerabilities), CSV aggregation, exact wide integer/decimal output, and local PGlite execution. Adopted its verified manifests and lockfiles at 37bf101. Runtime verification 49087451851 also passed the adopted Pyodide 314 baseline on Node 22 and 26.

## Batch 04b — Document and OCR engines

Candidate upgrades PDF.js (pdfjs-dist) from 5.4.624 to 6.5.438 and Tesseract.js from 6.0.1 to 7.0.0 using the observed npm stable inventory 49083055448. Retain the current verified Tesseract core 6.1.2 and local English language assets initially; candidate resolution and actual browser execution must establish compatibility. No CDN fallback, weaker CSP, or disabled security checks. Existing real PDF and OCR fixture tests are mandatory, along with the entire runtime test suite. Commit only validated dependency locks. No production deployment or frontend redesign.

### Batch 04b corrective candidate
Run 49087693380 passed PDF.js 6 extraction and 20 of 21 browser checks; OCR failed because Tesseract.js 7 requests tesseract-core-relaxedsimd-lstm.wasm.js while the provisioner copied the direct dependency core 6.1.2. The resolved candidate lockfile explicitly contains Tesseract.js 7's nested core 7.0.0 dependency. Upgrade the direct core to that exact already-resolved version despite the earlier npm latest tag pointing at 6.1.2. Add a major-version consistency guard in the asset provisioner. Retain local asset loading and CSP. No adoption before passing the rerun.

### Batch 04b adopted
Candidate run 49087903252 passed all 1,251 regression assertions and 21 Chromium checks, including PDF.js 6.5.438, matched Tesseract.js/core 7.0.0 English OCR and both zero-vulnerability npm audits. Adopt exact tested workbench manifest and lockfile. Baseline runtime run 49087903067 also passed Node 22 and 26. Final verification of adopted locks is required. This completes the planned core upgrade targets, not a guarantee every transitive dependency is latest or that live provider/hosting integrations are verified.

## Batch 05a — dual chat runtime integration

The adopted dependency set is complete for the planned targets. Extend browser verification with two separate dummy slot credentials/models, actual left/right/both UI dispatch, five-turn alternating automatic conversation, restart at a completed limit, and provider failure recovery. Fix the existing auto loop that remained running after failure or reused the completed turn count on a fresh start. Count successful turns only, reset clear-chat state, return failure on abort, and invalidate prior auto-loop tokens on pause/stop. Tests use mock adapter streams, not real provider network or real API keys. Pause/resume races, real HTTP streaming, Sandpack and WebContainer execution and deployment remain separate verification tasks. No redesign or Sunday changes.

### Batch 05a initial test correction
Run 49088384458 passed both Node builds, quick checks and 22/24 browser checks. The manual dual dispatch test passed. Automatic-conversation assertions read the transcript immediately after one call, despite the intentional 800ms delay between turns; provider-error assertion also read before the error was stored. Both tests used asynchronous waitForFunction callbacks (promise truthiness can cause premature polling completion). Replace all dual polling predicates with synchronous snapshots from the already-imported store, require finished streaming and actual idle state, assert second run's full alternation, and check no automatic retry after failure. This is a test synchronization fix, not a relaxed assertion or proof that the runtime is correct. Rerun required.

## Batch 05b — native Anthropic client tools

Baseline runtime run 49088662707 passed all 24 browser checks and both Node builds. Implement conversion from shared function declarations to Anthropic input_schema, SSE tool block aggregation, complete JSON object and message_stop/tool_use validation, grouped tool_result replay, and native capability probe enablement. No tool dispatch from incomplete responses. Existing signed thinking / redacted thinking or other unsupported native block tool turns fail closed; exact native signed-block replay is a separate follow-up. See https://platform.claude.com/docs/en/build-with-claude/streaming and https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls. Mock transport tests cover fragmented JSON, two tools, grouped results, incomplete stream and unsupported thinking. No live key calls, no native provider success claim until tested. Gemini remains next.
