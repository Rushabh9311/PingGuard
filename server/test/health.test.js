const assert = require("node:assert/strict");
const { test, before, after } = require("node:test");
const app = require("../src/app");
const { connectDatabase, describeConnectionError } = require("../src/config/database");

let server;
let baseUrl;

before(async () => {
    await new Promise((resolve) => {
        server = app.listen(0, "127.0.0.1", resolve);
    });
    baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
    await new Promise((resolve, reject) => {
        server.close((error) => error ? reject(error) : resolve());
    });
});

test("root endpoint responds", async () => {
    const response = await fetch(baseUrl);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { message: "PingGuard API is running" });
});

test("health endpoint reports liveness", async () => {
    const response = await fetch(`${baseUrl}/api/health`);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { status: "ok" });
});

test("readiness returns 503 while disconnected", async () => {
    const response = await fetch(`${baseUrl}/api/ready`);
    assert.equal(response.status, 503);
    assert.deepEqual(await response.json(), { status: "not_ready", database: "disconnected" });
});

test("database connection rejects missing URI", async () => {
    await assert.rejects(connectDatabase(""), /MONGODB_URI is required/);
});

test("database diagnostics classify failures without leaking credentials", () => {
    const secret = "example-secret";
    const dns = describeConnectionError({ code: "ECONNREFUSED", message: `querySrv ECONNREFUSED ${secret}` });
    assert.match(dns, /DNS lookup failed/);
    assert.ok(!dns.includes(secret));
    assert.match(describeConnectionError({ code: 18 }), /authentication failed/);
    assert.match(describeConnectionError({ name: "MongoParseError" }), /Invalid MongoDB connection string/);
    assert.match(describeConnectionError({ name: "MongooseServerSelectionError" }), /server selection timed out/);
});
