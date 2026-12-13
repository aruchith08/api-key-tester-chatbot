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
