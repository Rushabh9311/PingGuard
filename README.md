# PingGuard

**A MERN-stack website and API availability monitor.**

PingGuard helps developers discover whether their HTTP services are reachable, how quickly they respond, and when availability changes. Rather than manually opening endpoints, users register a monitor and a background worker performs checks at a configurable interval. Results are persisted in MongoDB and presented in a React dashboard.

## Features

- Register multiple public HTTP or HTTPS endpoints, with configurable 30–3,600 second check intervals.
- View, search, edit, pause, resume and delete monitors.
- Automatically check enabled monitors using a bounded background worker.
- Track current UP/DOWN/PENDING status, HTTP response code, time to response headers and last/next check times.
- Store check history for 30 days in MongoDB, with a chart and observed uptime in the dashboard.
- Export a selected monitor's loaded check history as CSV for reporting and analysis.
- Refresh dashboard data automatically every five seconds.
- Validate incoming API data and reject unsupported or unsafe outbound targets.
- Provide liveness and database-readiness endpoints, sanitized errors and automated backend tests.

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | React, Vite, CSS |
| Backend | Node.js, Express |
| Database | MongoDB Atlas, Mongoose |
| Monitoring | Node HTTP/HTTPS, DNS and a polling worker |
| Testing | Node.js built-in test runner and HTTP integration tests using an injected model |

## Architecture

```mermaid
flowchart TD
    UI[React dashboard] -->|REST API| API[Express API]
    API --> V[Input validation]
    V --> M[(MongoDB monitors)]
    W[Background monitoring worker] -->|Find due monitors| M
    W --> P[DNS validation and HTTP probe]
    P -->|HTTP status and latency| W
    W -->|Update snapshot| M
    W -->|Persist result| H[(MongoDB check history)]
    H --> API
```

By separating the API, database models, validation and monitoring services, the same probe and worker can be tested independently of the React interface and Atlas connection. The worker runs alongside the backend in this single-process MVP; it does not depend on an open browser tab.

## Project structure

```text
PingGuard/
├── client/                 React and Vite frontend
│   ├── src/                Dashboard components and styles
│   └── vite.config.js      Development API proxy
├── server/
│   ├── src/
│   │   ├── config/         MongoDB connection and diagnostics
│   │   ├── models/         Monitor and CheckResult schemas
│   │   ├── routes/         REST endpoints
│   │   ├── services/       HTTP probe and monitor worker
│   │   ├── validation/     Monitor request validation
│   │   ├── app.js          Express app and middleware
│   │   └── server.js       Startup and worker initialization
│   ├── test/               Automated tests
│   └── .env.example        Environment variable template
└── docs/                   Backend, frontend and verification notes
```

## Getting started

### Prerequisites

- Node.js 22.12+ (or a newer compatible release) and npm
- A MongoDB deployment or MongoDB Atlas account
- Git (for cloning the repository)

### 1. Configure and start the backend

From the repository root in PowerShell:

```powershell
cd server
npm ci
Copy-Item .env.example .env
```

Edit `.env` with your database URI:

```env
PORT=5000
MONGODB_URI=mongodb+srv://USERNAME:PASSWORD@YOUR_CLUSTER.mongodb.net/
```

For Atlas, create a database user and allow your current public IP address in the project's network access list. URL-encode special characters in the database password if needed. Never commit the real `.env` file. The backend uses the `pingguard` database.

Start the server:

```powershell
npm run dev
```

Expected output includes `MongoDB connected to PingGuard`, `Server running on port 5000` and `Monitoring worker started`.

### 2. Start the frontend

In another terminal, from the repository root:

```powershell
cd client
npm ci
npm run dev
```

Open `http://127.0.0.1:5173`. The Vite proxy forwards `/api` requests to the backend on port 5000.

### 3. Create your first monitor

In the dashboard, click **Add monitor**, enter a name, a public URL such as `https://example.com`, and an interval such as 60 seconds. The monitor initially appears as Pending. The worker checks it on a subsequent poll; select the monitor to see its recent results and response-time chart.

## REST API

| Method | Path | Description |
| --- | --- | --- |
| GET | `/api/health` | Check backend liveness |
| GET | `/api/ready` | Check MongoDB readiness |
| POST | `/api/monitors` | Create a monitor |
| GET | `/api/monitors` | List newest monitors (maximum 100) |
| GET | `/api/monitors/:id` | Retrieve a monitor |
| PATCH | `/api/monitors/:id` | Change editable settings or enabled state |
| DELETE | `/api/monitors/:id` | Delete a monitor |
| GET | `/api/monitors/:id/checks` | Retrieve up to 100 recent checks |

Example request body for creating a monitor:

```json
{
  "name": "Example Website",
  "url": "https://example.com",
  "intervalSeconds": 60,
  "enabled": true
}
```

## Testing and verification

Run automated backend tests:

```powershell
cd server
npm ci
npm test
```

Build the frontend:

```powershell
cd client
npm ci
npm test
npm run build
```

The backend tests cover monitor CRUD and check history with injected models, schema defaults, request validation, health endpoints, safe database error reporting, blocked outbound destinations, timeout handling and worker result persistence logic. Frontend unit tests cover CSV generation and the shared HTTP client. These automated tests do not connect to a real Atlas cluster or make public network requests. The latest verification passed all 13 backend tests, all 7 frontend tests and the Vite production build.

During local manual integration testing, a monitor for `https://example.com` was created in Atlas and transitioned from `pending` to `up`, with a response code of `200` and a measured response time of `283 ms`. Subsequent dashboard testing showed Google responding with HTTP 200, `www.github.com` with HTTP 301, and an intentional failure-test endpoint marked DOWN due to a connection failure (no HTTP response received). Independent response times, pause/resume states and check history were also demonstrated. Timing varies between checks. Follow [the manual test checklist](docs/verification.md) to reproduce end-to-end workflows and see the recorded evidence.

## Screenshot / demonstration

### Dashboard overview

![PingGuard dashboard showing operational and down monitors](docs/screenshots/dashboard.png)

Three monitored endpoints with current status, measured latency, HTTP codes and check intervals. The failure-test endpoint is intentionally used to demonstrate DOWN detection.

### Response history

![Response history showing six failed checks and monitor settings](docs/screenshots/history.png)

Check history, observed uptime, recorded connection failures and CSV export.

### Create a monitor

![Create monitor form with URL and interval fields](docs/screenshots/add-monitor.png)

## AI development experience (Code0)

Four activities were performed using the Code0 VS Code extension during development:

| Activity | How Code0 helped | Verification and outcome |
| --- | --- | --- |
| Architecture analysis | Reviewed frontend, routes, validation, database schemas, polling and probe services; identified limitations without modifying files. | Compared the analysis with source and the earlier successful live check. No code changes were made. |
| Check-history API testing | Added a route test covering history, empty results, missing monitors and invalid IDs, including sort and limit assertions. | Reviewed the added assertions and reran the backend suite: 13 tests passed. |
| CSV history export | Implemented a reusable CSV serializer, a native download button and four unit tests for serialization and escaping. | Inspected the code, reran frontend and backend tests, and built the frontend successfully. The student reported that the browser export worked. |
| API refactoring | Extracted a reusable API client, added cancellation and in-flight guards, and added three tests for API responses and abort detection. | Reviewed the source and tests; corrected a follow-up manual refresh signal issue and reran the test suites and build. The student reported successful manual refresh and monitor selection. |

See [Code0 activity records](docs/code0-activities.md) for the actual requests, changes, verification evidence and remaining limits of the tests.

## Design choices and known limitations

- HTTP 2xx and 3xx responses are considered UP; HTTP 4xx/5xx, connection failures, and timeouts are DOWN. Redirects are not followed, so this measures endpoint availability rather than the full redirect chain or content correctness.
- The measured response duration includes DNS, connection setup, TLS where applicable, and time to HTTP response headers, not complete page-load time.
- The worker polls approximately every five seconds, processing five due monitors concurrently. Scheduling is approximate and intended for a single backend instance, not distributed production operation.
- Only public IPv4 HTTP/HTTPS endpoints on standard ports are supported. Resolved addresses are checked and pinned; production deployment requires additional outbound network isolation, authentication and rate limiting.
- The dashboard's observed uptime uses up to the most recent 100 checks for a monitor, not total uptime over an arbitrary period. MongoDB TTL cleanup is approximate.
- Snapshot and history updates are separate database writes; a persistence failure can result in an incomplete history. Deleted monitors' existing results expire through the same 30-day retention process.
- There is no user authentication, alert delivery or incident grouping yet. The development server binds to loopback; do not expose the current unauthenticated API publicly.
- The backend must remain running for continuous monitoring.
