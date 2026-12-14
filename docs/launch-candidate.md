# ARH launch candidate

The protected preview is the demo environment. Use an authorized browser profile. Never share authentication links or bypass credentials. The public app and preview use different runtime settings.

## Three-minute demo

1. Open the branch preview and select Web workbench. Start local preview and approve. Click Count, change ARH demo in App.jsx, and show the new heading. Stop preview.
2. In Project terminal run mkdir lib, cd lib, write answer.js export default 42; and cat answer.js. Save a draft with synthetic content only. Export the Git patch against the initial checkpoint.
3. Open Data workbench. Run SELECT 42 AS answer in DuckDB and PGlite. Preview the bundled GeoJSON and rotate the OBJ sample. OCR and PDF use local files.
4. Return to Dual to demonstrate the controls. Do not submit live requests without credentials and a budget. Enter targets both. Hold left or right arrow with Enter to select a side.

## Agent and Git check

In Web workbench, open Git history and bundle. Enter a message and record the initial files. Open Review changes and export Git patch, select only the files needed for the task and export the reviewed JSON. Keep the task open in the workbench. In chat, open Tools and choose Import agent task. Check the file contents and use Add reviewed task to draft. Confirm the draft was preserved and nothing was sent. Use a synthetic proposal to verify an unselected edit is denied. Review a permitted change and confirm it. Record a second commit and export a bundle. Verify both revisions in a disposable Git repository as described in the workbench README. Undo the proposal and confirm that no code runs.

Selected context is copied manually via a download and explicit file selection. Closing the Tools dialog clears the import preview. The credential filter can miss secrets. Always review project data before sharing. No GitHub account is connected in this workflow.

## Interactive React check

Open Web workbench and choose Review and run React. Verify that Cancel leaves no preview. Review the sample and approve it. Click Count twice and check the state updates. Stop, then approve with live edits enabled. Change the title in the editor and check the new output. Stop and confirm the preview disappears. Verify that Offline packages adds and removes the exact Day.js lock. Imported project contents must never start a session.

## JavaScript process check

In Web workbench select Node.js, open Project terminal and type `run js`. Review index.js, cancel once, then repeat and approve. The sample should print 6 after its greeting. Use Stop or Ctrl+C in the terminal to cancel. The external Run project control must still reject an unconfigured Node environment.

The QuickJS engine supports synchronous CommonJS and local JSON dependencies. Check the deployed build independently for execution and cancellation before promotion. Full Node APIs, package installation, asynchronous tasks and unrestricted browser React remain separate gates.

## Release boundaries

The lightweight React interpreter supports a restricted component grammar. Interactive React separately supports real components and state in a custom renderer with a limited set of output elements. Local JavaScript runs in a disposable QuickJS worker. External Sandpack, Node execution, npm installs, Git push and autonomous file edits remain unavailable. Review changes manually. Drafts are plain local storage. Python needs explicit approval and its host only permits the configured parent.

Before public runtime release provision approved production origins with matching parent CSP, verify scoped environment settings and protection, rebuild and validate the exact deployment. Never point production at protected staging. Require user approval before merging or promoting. Roll back to the recorded prior production deployment if regression occurs. Keep previous runtime assets compatible until verification completes.

## Chat integration checks

Single chat uses assistant-ui with an external store. ARH owns provider calls, tool approval, message history, files and cancellation. No assistant cloud account is required. Text submissions use the thread adapter. Attachments stay on the ARH upload path. Dual keeps its independent routing.

Open Tools on a phone and desktop. Configured means a valid, distinct origin was supplied at build time. Verify reachability separately. Insert a starter into an existing draft and check that the original text remains, no message was sent and Agent mode did not change. For a proposed file change, copy the JSON into the web workbench, review every before/after pair and explicitly approve before applying. Never paste private data or credentials. Export a Git patch for local review.
