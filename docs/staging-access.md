# Authorized staging verification

Preflight run 49098958854 confirmed all four HTTPS hosts resolve, respond 302, and return an auth cookie. Public verification cannot pass while Vercel Authentication is enabled. Do not disable deployment protection. Vercel's Protection Bypass for Automation is available on Hobby: https://vercel.com/docs/deployment-protection/methods-to-bypass-deployment-protection/protection-bypass-automation.

Before adding secrets, configure the GitHub environment `arh-staging-verification` (https://github.com/aruchith08/api-key-tester-chatbot/settings/environments). Restrict deployment branches to `arh/runtime-expansion` and require a trusted reviewer; review the exact commit before approving the job. If reviewer protection is unavailable, do not add secrets to GitHub. Use an independently reviewed local execution with process environment instead.

In each of the four Vercel projects, Settings > Deployment Protection > Protection Bypass for Automation, create a temporary test secret. Store each secret directly as an environment secret in GitHub under the matching name; not in repository secrets, chat, code, URL, browser local storage, or VITE variables.

| Project | Environment secret |
|---|---|
| api-key-tester-chatbot | ARH_STAGING_APP_BYPASS |
| arh-python-runtime | ARH_STAGING_PYTHON_BYPASS |
| arh-web-workbench | ARH_STAGING_WEB_BYPASS |
| arh-data-workbench | ARH_STAGING_DATA_BYPASS |

Rerun the failed staging job after adding secrets and review/approve the environment deployment for the exact commit. Credentials appear only in three verification steps, not dependency installation or build. HTTP and browser routes scope the automation header to the exact origin, reject redirects, and redact known secrets from diagnostics. No cookies intentionally created; no provider inference. Browser request interception may not cover all worker-originated requests; treat such a failure as a blocked test, not justification to weaken protection. A protected smoke result cannot prove unauthenticated production access or cross-site browser session behavior. Revoke temporary secrets after verification and remove GitHub environment secrets. No secrets have been created by the assistant; all production and deployment protection settings unchanged.

## Browser verification correction
Authenticated attempt 2 of run 49099411701 passed all four preflights and 138/138 integrity/header/denied-route checks. Five of seven browser cases passed; Python returned SUCCESS with Loading numpy / Loaded numpy then 42 / False, so the exact token assertion was wrong. Verify the two expected output lines and permit only the observed package loading lines. Combined SQL test timed out without capturing the alert and skipped the second engine. Test DuckDB and PGlite separately, wait for output OR alert, report bounded sanitized request failures and HTTP statuses. Protected runtime request interception now fetches the actual remote response through the exact-origin credential-scoped Node transport, checks size and SHA-256 against the verified manifest, and fulfills with decoded bytes and original security headers (without stale compression/length headers). Never substitute local files or loosen browser isolation; unobserved nested worker requests may still need investigation. This is an automation transport correction, not a proven SQL engine fix. Keep the existing reviewed staging secrets; no frontend, runtime build, production or provider changes. Review and approve the new exact commit if requested by the environment.
