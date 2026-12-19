# PingGuard backend

## Run locally

From the `server` directory, configure `.env` using `.env.example`, then run `npm run dev`. Never commit `.env`. The API binds to `127.0.0.1:5000` by default and starts only after MongoDB connects.

Run `npm test` for local tests. The monitor API tests use an injected in-memory model; they do not require Atlas or verify database persistence.

## API

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/health` | HTTP liveness |
| GET | `/api/ready` | Database readiness |
| POST | `/api/monitors` | Register a monitor |
| GET | `/api/monitors` | List up to 100 newest monitors |
| GET | `/api/monitors/:id` | Retrieve one monitor |
| GET | `/api/monitors/:id/checks` | List up to 100 latest checks |
| PATCH | `/api/monitors/:id` | Update editable settings |
| DELETE | `/api/monitors/:id` | Delete a monitor |

Example monitor:

```json
{
  "name": "Example Website",
  "url": "https://example.com",
  "intervalSeconds": 60,
  "enabled": true
}
```

New monitors begin in `pending` state. A single-process worker polls every five seconds and checks up to five due monitors concurrently. An HTTP 2xx or 3xx response is `up`; other responses or connection errors are `down`. Response time measures elapsed time through receipt of response headers, including DNS. Checks time out after ten seconds. Redirects are not followed, and private/reserved network targets and non-standard ports are blocked. This MVP supports public IPv4 targets only. History expires after 30 days; monitor snapshots and history are separate writes. Authentication, distributed scheduling, and production-grade outbound network isolation are needed before public deployment.

### Register a test monitor from PowerShell

```powershell
Invoke-RestMethod -Method Post -Uri 'http://127.0.0.1:5000/api/monitors' -ContentType 'application/json' -Body '{"name":"Example Website","url":"https://example.com","intervalSeconds":60}'
Invoke-RestMethod -Uri 'http://127.0.0.1:5000/api/monitors'
```

The worker should populate the initial status and response time after its next polling cycle. Use the returned monitor ID with `/api/monitors/:id/checks` to see the check history.
