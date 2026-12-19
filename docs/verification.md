# Manual verification checklist

Use the running frontend and backend with your own Atlas database. Do not mark a check as passed until you actually observe the expected result. Avoid using private or confidential service URLs.

| Workflow | Steps | Expected result | Evidence / result |
| --- | --- | --- | --- |
| Startup | Start backend and frontend | Atlas connects; dashboard opens | Backend and dashboard reported running |
| Create monitor and probe | Add `https://example.com` at 60 seconds, then wait for a check | Pending → UP, HTTP 200 and latency | Verified via PowerShell: 200, 283 ms |
| History | Select the monitor and wait for two checks | History appears in dashboard; graph and timestamps update | Passed; screenshots show Google and GitHub history, including multiple GitHub checks |
| CSV export | Select a monitor with history and click Export CSV | Download has the five headers and the selected monitor's loaded history | Student reported working; automated serialization tests passed |
| Refresh and selection | Click Refresh, then switch quickly between two monitors | No API error, and history displays only the selected monitor | Student reported working; screenshots show selected Google and GitHub history |
| Multiple monitors | Add another public endpoint you are allowed to monitor | Both appear and are checked independently | Passed; dashboard screenshot shows Google HTTP 200, GitHub HTTP 301 and a failure-test endpoint marked DOWN |
| Failure detection | Register an intentional failure-test endpoint | Failed probes are recorded as DOWN with an error | Passed; history screenshot shows six failed connection checks and 0% observed uptime. No HTTP status was received. |
| Pause/resume | Pause a monitor, wait beyond its interval, then resume | No new checks while paused; checks resume afterward | Student reported working; screenshots show GitHub paused and subsequently operational |
| Edit | Change a monitor's name and interval | Updates are saved and reflected in the dashboard | Student reported working; edit dialog shown |
| Validation | Try a blank name, invalid URL or interval below 30 seconds | Input is rejected with a clear validation message | To verify |
| Delete | Delete a disposable test monitor | Monitor disappears; requesting its ID returns 404 | Student reported working; delete confirmation shown, 404 covered by automated test |
| Persistence | Restart the backend after creating a monitor | Existing records are still present | To verify |
| Error handling | Stop backend temporarily, then refresh dashboard | API error is shown; data refreshes after restart | To verify |

Use screenshots or brief notes for evidence. Update the final column after completing the check. Avoid capturing real credentials, database connection strings or personal information.

## Suggested demonstration (60–90 seconds)

1. Explain the problem: manual checking is inefficient for multiple deployed services.
2. Show the live dashboard and create a new monitor.
3. Wait for a recorded result and show the HTTP code, measured response time, and history.
4. Pause, resume and edit a monitor.
5. Briefly show the Express route, monitoring worker and MongoDB schemas.
6. Run `npm test` and explain the difference between automated tests with injected dependencies and live database integration testing.
