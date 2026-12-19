const Monitor = require("../models/Monitor");
const CheckResult = require("../models/CheckResult");
const { probeWebsite } = require("./probe");

async function runDueChecks({ monitors = Monitor, checks = CheckResult, probe = probeWebsite, batchSize = 5 } = {}) {
    const due = await monitors.find({ enabled: true, $or: [
        { nextCheckAt: { $lte: new Date() } }, { nextCheckAt: null }
    ] }).sort({ nextCheckAt: 1 }).limit(batchSize).lean();

    return Promise.allSettled(due.map(async (monitor) => {
        const result = await probe(monitor.url);
        // A disabled, deleted, or reconfigured monitor must not receive a stale result.
        const update = await monitors.updateOne({
            _id: monitor._id, enabled: true, url: monitor.url,
            intervalSeconds: monitor.intervalSeconds, nextCheckAt: monitor.nextCheckAt ?? null
        }, { $set: {
            status: result.status,
            lastCheckedAt: result.checkedAt,
            lastResponseTimeMs: result.responseTimeMs,
            lastStatusCode: result.statusCode,
            nextCheckAt: new Date(Date.now() + monitor.intervalSeconds * 1000)
        } });
        if (update.matchedCount === 1) {
            await checks.create({ monitorId: monitor._id, ...result });
        }
    }));
}

function startMonitorWorker({ tickMs = 5000, run = runDueChecks } = {}) {
    let stopped = false;
    let timer;
    async function tick() {
        try {
            const outcomes = await run();
            if (outcomes.some((result) => result.status === "rejected")) {
                console.error("One or more monitor checks failed to save");
            }
        } catch {
            console.error("Monitor worker could not complete its polling cycle");
        } finally {
            if (!stopped) timer = setTimeout(tick, tickMs);
        }
    }
    timer = setTimeout(tick, 0);
    return () => { stopped = true; clearTimeout(timer); };
}

module.exports = { runDueChecks, startMonitorWorker };
