# ARH dependency maintenance

Baseline: commit e23dea8, Actions run 49082546485, all three CI jobs and all 20 Chromium checks passed. Preserve this known-good baseline.

Policy: prefer current supported stable releases, not experimental or prerelease versions. Update compatible patches/minors in reviewable batches; major changes need migration notes and dedicated regression checks. No automatic merges, paid services or production changes. Keep both npm lockfiles committed. Security fixes take priority; never relax CSP or isolation to make an update pass.

Weekly Dependabot configuration covers main app, workbench and GitHub Actions; major upgrades are separate from grouped minor/patch updates. The scheduled read-only freshness inventory also tracks pinned Python/Playwright/OCR setup packages against npm latest tags. Dependabot and scheduled workflows take effect when the config is on the default branch, subject to repository settings. The draft branch triggers the inventory immediately on relevant changes. CI runs for dependency PRs into main; current draft branch uses push CI to avoid duplicate execution.

CI tooling updated to verified stable checkout v7.0.1, setup-node v7.2.0 and upload-artifact v7.0.2, pinned by commit SHA. Build checks retain Node 22 and add Node 26 LTS; browser checks move to Node 26. Compatibility must be verified before release. See https://nodejs.org/en/about/previous-releases and https://docs.github.com/en/code-security/how-tos/secure-your-supply-chain/secure-your-dependencies/configure-version-updates.

Pyodide 0.26.4 is a known older baseline. Upstream stable release 314.0.8 was observed on 2026-12-13; this requires a separate migration covering asset filenames, Python and WASM compatibility, package hashes, execution and browser isolation. Do not replace it blindly. The runtime pins are centralized in scripts/runtime-versions.json; changes require verifying provisioning and package layout. Version inventory is not a vulnerability scanner or proof that all packages are up-to-date. A registry failure is reported as unknown, not current. Regular security audits and real browser tests remain mandatory. No changes to Sunday.
