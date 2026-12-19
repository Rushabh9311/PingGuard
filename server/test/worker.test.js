const assert = require("node:assert/strict");
const { test } = require("node:test");
const { isPublicIPv4, resolveTarget, probeWebsite } = require("../src/services/probe");
const { runDueChecks } = require("../src/services/monitorWorker");

const publicLookup = async () => [{ address: "93.184.216.34", family: 4 }];

test("probe blocks local, special-use, IPv6 and non-standard-port targets", async () => {
    for (const address of ["127.0.0.1", "10.0.0.1", "169.254.169.254", "192.168.1.1", "100.64.0.1", "::1", "224.0.0.1"]) {
        assert.equal(isPublicIPv4(address), false);
    }
    assert.equal(isPublicIPv4("93.184.216.34"), true);
    for (const url of ["http://127.0.0.1", "http://2130706433", "http://[::1]", "https://example.com:8080", "file:///tmp/test"]) {
        await assert.rejects(resolveTarget(url, publicLookup));
    }
    await assert.rejects(resolveTarget("https://example.com", async () => [
        { address: "93.184.216.34" }, { address: "127.0.0.1" }
    ]));
});

test("probe records HTTP status and latency; request receives the pinned address", async () => {
    for (const statusCode of [200, 301, 404, 503]) {
        const result = await probeWebsite("https://example.com/", {
            lookup: publicLookup,
            request: async ({ address }) => { assert.equal(address, "93.184.216.34"); return statusCode; }
        });
        assert.equal(result.status, statusCode < 400 ? "up" : "down");
        assert.equal(result.statusCode, statusCode);
        assert.ok(result.responseTimeMs >= 0);
    }
});

test("probe times out and never requests blocked addresses", async () => {
    let called = false;
    const blocked = await probeWebsite("http://127.0.0.1", { request: async () => { called = true; } });
    assert.equal(called, false);
    assert.equal(blocked.error, "Target blocked or unsupported");
    const timedOut = await probeWebsite("https://example.com", {
        timeoutMs: 20, lookup: publicLookup, request: () => new Promise(() => {})
    });
    assert.equal(timedOut.error, "Request timed out");
    assert.equal(timedOut.status, "down");
});

test("worker persists check history only for unchanged monitors", async () => {
    const due = [1, 2].map((_id) => ({ _id, url: "https://example.com", intervalSeconds: 60, nextCheckAt: null }));
    const written = [];
    const updates = [];
    const monitors = {
        find(filter) {
            assert.equal(filter.enabled, true);
            return { sort: () => ({ limit: () => ({ lean: async () => due }) }) };
        },
        async updateOne(filter, update) {
            assert.equal(filter.enabled, true);
            assert.equal(filter.nextCheckAt, null);
            updates.push(update.$set);
            return { matchedCount: filter._id === 1 ? 1 : 0 };
        }
    };
    const result = { checkedAt: new Date(), status: "up", statusCode: 200, responseTimeMs: 20, error: null };
    const outcomes = await runDueChecks({ monitors, checks: { create: async (record) => written.push(record) }, probe: async () => result });
    assert.ok(outcomes.every(({ status }) => status === "fulfilled"));
    assert.equal(written.length, 1);
    assert.equal(written[0].monitorId, 1);
    assert.equal(updates[0].lastStatusCode, 200);
    assert.ok(updates[0].nextCheckAt > result.checkedAt);
});
