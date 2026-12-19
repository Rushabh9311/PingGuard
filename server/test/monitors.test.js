const assert = require("node:assert/strict");
const { test } = require("node:test");
const express = require("express");
const { createMonitorRouter } = require("../src/routes/monitors");
const Monitor = require("../src/models/Monitor");
const { validateMonitor } = require("../src/validation/monitor");

test("monitor validation normalizes a valid URL and rejects bad input", () => {
    assert.deepEqual(validateMonitor({ name: " Example ", url: "https://example.com/#home" }), {
        name: "Example", url: "https://example.com/"
    });
    for (const body of [
        { name: "example", url: "file:///etc/passwd" },
        { name: "example", url: "https://user:secret@example.com" },
        { name: "example", url: "https://example.com", intervalSeconds: 5 },
        { name: "example", url: "https://example.com", status: "up" },
        { name: "example", url: "https://example.com", enabled: "false" }
    ]) assert.throws(() => validateMonitor(body));
    assert.throws(() => validateMonitor({}, true));
});

test("Mongoose schema sets defaults and enforces required fields", async () => {
    const monitor = new Monitor({ name: "Example", url: "https://example.com/" });
    await monitor.validate();
    assert.equal(monitor.status, "pending");
    assert.equal(monitor.intervalSeconds, 60);
    assert.equal(monitor.enabled, true);
    await assert.rejects(new Monitor({}).validate(), { name: "ValidationError" });
});

test("monitor API CRUD works against an injected in-memory model", async (t) => {
    const id = "507f1f77bcf86cd799439011";
    let record = null;
    const model = {
        async create(data) { record = { _id: id, status: "pending", ...data }; return record; },
        find() { return { sort() { return { async limit() { return record ? [record] : []; } }; } }; },
        async findById(key) { return key === id ? record : null; },
        async findByIdAndUpdate(key, { $set }) {
            if (key !== id || !record) return null;
            record = { ...record, ...$set }; return record;
        },
        async findByIdAndDelete(key) {
            if (key !== id) return null;
            const deleted = record; record = null; return deleted;
        }
    };
    const app = express();
    app.use(express.json());
    app.use("/api/monitors", createMonitorRouter(model));
    const server = await new Promise((resolve) => {
        const listener = app.listen(0, "127.0.0.1", () => resolve(listener));
    });
    t.after(() => new Promise((resolve) => { server.closeAllConnections(); server.close(resolve); }));
    const base = `http://127.0.0.1:${server.address().port}/api/monitors`;
    const request = (path = "", method = "GET", data) => fetch(base + path, {
        method, ...(data ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) } : {})
    });

    assert.equal((await request("", "POST", { name: "Bad" })).status, 400);
    const created = await request("", "POST", { name: "Example", url: "https://example.com" });
    assert.equal(created.status, 201);
    assert.equal((await created.json()).status, "pending");
    assert.equal((await (await request()).json()).length, 1);
    assert.equal((await request(`/${id}`)).status, 200);
    assert.equal((await request("/bad-id")).status, 400);
    assert.equal((await request(`/${id}`, "PATCH", { status: "up" })).status, 400);
    const updated = await request(`/${id}`, "PATCH", { enabled: false, url: "https://example.org" });
    assert.equal(updated.status, 200);
    assert.equal((await updated.json()).enabled, false);
    assert.equal((await request(`/${id}`, "DELETE")).status, 204);
    assert.equal((await request(`/${id}`)).status, 404);
});

test("monitor check history API handles history and monitor lookup cases", async (t) => {
    const idWithHistory = "507f1f77bcf86cd799439011";
    const idWithoutHistory = "507f1f77bcf86cd799439012";
    const idMissing = "507f1f77bcf86cd799439013";
    const history = [
        {
            _id: "607f1f77bcf86cd799439021",
            monitorId: idWithHistory,
            checkedAt: "2026-12-19T18:00:00.000Z",
            status: "up",
            statusCode: 200,
            responseTimeMs: 125,
            error: null
        },
        {
            _id: "607f1f77bcf86cd799439022",
            monitorId: idWithHistory,
            checkedAt: "2026-12-19T17:55:00.000Z",
            status: "down",
            statusCode: 503,
            responseTimeMs: 240,
            error: null
        }
    ];

    const model = {
        async findById(key) {
            if ([idWithHistory, idWithoutHistory].includes(key)) {
                return { _id: key, name: "Example", url: "https://example.com" };
            }
            return null;
        }
    };
    const checks = {
        find(filter) {
            assert.ok([idWithHistory, idWithoutHistory].includes(filter.monitorId));
            return {
                sort(sort) {
                    assert.deepEqual(sort, { checkedAt: -1 });
                    return {
                        async limit(limit) {
                            assert.equal(limit, 100);
                            return filter.monitorId === idWithHistory ? history : [];
                        }
                    };
                }
            };
        }
    };

    const app = express();
    app.use(express.json());
    app.use("/api/monitors", createMonitorRouter(model, checks));
    const server = await new Promise((resolve) => {
        const listener = app.listen(0, "127.0.0.1", () => resolve(listener));
    });
    t.after(() => new Promise((resolve) => { server.closeAllConnections(); server.close(resolve); }));
    const base = `http://127.0.0.1:${server.address().port}/api/monitors`;

    const withHistoryResponse = await fetch(`${base}/${idWithHistory}/checks`);
    assert.equal(withHistoryResponse.status, 200);
    assert.deepEqual(await withHistoryResponse.json(), history);

    const noHistoryResponse = await fetch(`${base}/${idWithoutHistory}/checks`);
    assert.equal(noHistoryResponse.status, 200);
    assert.deepEqual(await noHistoryResponse.json(), []);

    const missingResponse = await fetch(`${base}/${idMissing}/checks`);
    assert.equal(missingResponse.status, 404);
    assert.deepEqual(await missingResponse.json(), { error: "Monitor not found" });

    const invalidResponse = await fetch(`${base}/bad-id/checks`);
    assert.equal(invalidResponse.status, 400);
    assert.deepEqual(await invalidResponse.json(), { error: "Invalid monitor ID" });
});
