# Code0 activity worksheet

Complete 3–5 activities using the actual Frigga Code0 VS Code extension. The suggested prompts below are **not** evidence of usage. Record what the extension actually returned, what you did with it, and what you independently checked. Do not share database credentials with the AI tool.

| Suggested task | Prompt to try in Code0 | Independent verification |
| --- | --- | --- |
| Understand backend architecture | Explain the path from `POST /api/monitors` to the MongoDB schema and then the worker's first check. Identify the important files. | Open each referenced file; trace fields and request flow. |
| Review validation | Review `server/src/validation/monitor.js` for edge cases. Suggest tests for invalid URLs, fields, intervals and enabled values. | Compare with requirements; implement or run appropriate tests. |
| Improve testing | Review `server/test/monitors.test.js` and suggest a test for the history endpoint, including a missing monitor. | Check actual route behavior; run `npm test` and inspect the results. |
| Review frontend behavior | Analyze `client/src/main.jsx` for loading, empty, and network failure states. Suggest one practical improvement. | Reproduce the issue, test the fix in the dashboard, and run `npm run build`. |
| Explain outbound network protection | Review `server/src/services/probe.js`. Explain address validation, pinned DNS, timeout behavior, and limitations. | Trace the code and run the blocked-address and timeout tests. |

## Actual usage log (complete after using Code0)

For each completed activity, replace blanks with truthful details. Copy the completed entries into the README's AI development experience section.

### Activity 1
- Task: Read-only architecture and code-flow analysis.
- Code0 prompt/request: Analyze the React frontend, Express APIs, MongoDB persistence, background worker, HTTP probe, and complete registration-to-monitoring workflow. Identify weaknesses without modifying files.
- What Code0 suggested or explained: Mapped the Vite proxy, monitor routes, request validation, MongoDB schemas and indexes, polling worker, DNS pinning, HTTP status classification, history retention and dashboard polling. Flagged the single-process scheduling model, separate database writes, bounded history, lack of authentication, and integration test gaps.
- Verification to complete personally: Trace `POST /api/monitors` in `server/src/routes/monitors.js`, review `runDueChecks` in `server/src/services/monitorWorker.js`, and check the status and timeout logic in `server/src/services/probe.js`. The previously observed live result (HTTP 200, 283 ms) is concrete evidence of the registration-to-probe workflow. Be precise: URL fragments are removed by input validation, not rejected by the probe; the frontend history effect guards stale results with an `active` flag, though it does not abort the fetch itself.
- Final outcome and evidence: Code0 completed the architecture review with no file modifications. The review identified areas to document and prioritize. Personal verification and final README wording are pending the student's confirmation.

### Activity 2
- Task: Expand automated integration-style tests for monitor check history.
- Code0 prompt/request: Cover existing history, empty history, missing monitors, and invalid IDs for `GET /api/monitors/:id/checks`, using the existing injected-model test architecture and no new dependencies.
- What Code0 suggested or explained: Added a dedicated route test in `server/test/monitors.test.js` with injected monitor and check models. It verifies response payloads, HTTP status codes, descending timestamp sort and the 100-record limit.
- Independent verification: The updated file and assertions were reviewed, and the complete backend suite was rerun separately from Code0; 13 tests passed. Student should also run `npm test` and inspect the new case to confirm personal understanding.
- Final outcome and evidence: Four history scenarios covered in one additional automated test; 13 total tests passed, zero failures. No real Atlas connection is needed for this test.

### Activity 3
- Task: Add CSV export for monitor history, including automated tests.
- Code0 prompt/request: Add a history-panel export button, export visible loaded checks with five specified columns, use a reusable serialization utility and native browser download APIs, handle empty history, and test escaped/missing values without third-party packages.
- What Code0 suggested or explained: Created `client/src/csv.js` and `client/src/csv.test.js`, integrated the download button into the history panel, added a frontend test command, and disabled export when no results are available.
- Independent verification: Source and escaping assertions reviewed; separate runs of frontend tests, frontend production build and backend tests succeeded. Student should select a monitor, download and inspect a CSV personally to verify the browser workflow.
- Final outcome and evidence: 4 frontend tests and 13 backend tests passed; Vite production build passed. The downloaded-file interaction still needs manual verification.

### Activity 4
- Task: Refactor the frontend API transport and polling lifecycle.
- Code0 prompt/request: Extract a shared request module, add cancellation and in-flight safeguards for monitor/history polling, preserve the existing UI, and test without adding dependencies.
- What Code0 suggested or explained: Added `client/src/api.js`, `client/src/api.test.js`, abort detection and `AbortController` cleanup on selection changes; prevents overlapping history polls and suppresses responses from previous selections.
- Independent verification: Reviewed code and reran all tests and the build. A follow-up code review found that the Refresh click event could be passed as a fetch signal; this was corrected by centralizing the monitor refresh controller. Manual Refresh and rapid monitor switching should be tested in the dashboard.
- Final outcome and evidence: 7 frontend unit tests and 13 backend tests pass, Vite production build succeeds. The refactor separates API concerns from presentation and improves polling cleanup.
