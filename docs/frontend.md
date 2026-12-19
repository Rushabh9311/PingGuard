# PingGuard frontend

The React dashboard uses the live Express REST API. The Vite development proxy routes `/api` requests to `127.0.0.1:5000` without exposing the database connection string.

Keep the backend running in one PowerShell window. In another:

```powershell
cd D:\PingGuard\client
npm install
npm run dev
```

Open the local URL printed in the terminal, normally `http://127.0.0.1:5173`.

The dashboard refreshes every five seconds, supports monitor creation/editing/deletion and pause/resume, filters monitor status, and displays the latest 100 check results for a selected monitor (last 24 in the graph). Observed uptime is computed from those returned checks, not a full 30-day SLA. The dashboard's average response time uses the latest measured values of enabled monitors.

For a production build, run `npm run build` from `client`. The current local-only development workflow is not a production deployment: authentication and deployment configuration are still required.
