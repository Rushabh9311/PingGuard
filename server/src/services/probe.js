const dns = require("node:dns/promises");
const http = require("node:http");
const https = require("node:https");
const net = require("node:net");
const { performance } = require("node:perf_hooks");

// MVP supports public IPv4 targets only. Reject private, local, special-use,
// multicast and reserved addresses, including cloud metadata ranges.
const blocked = new net.BlockList();
for (const [address, prefix] of [
    ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8],
    ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24],
    ["192.88.99.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15],
    ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 4], ["240.0.0.0", 4]
]) blocked.addSubnet(address, prefix, "ipv4");

function isPublicIPv4(address) {
    return net.isIPv4(address) && !blocked.check(address, "ipv4");
}

async function resolveTarget(input, lookup = dns.lookup) {
    const url = new URL(input);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.port) {
        throw Object.assign(new Error("Unsupported target"), { code: "BLOCKED_TARGET" });
    }
    const hostname = url.hostname;
    const addresses = net.isIP(hostname) || hostname.startsWith("[")
        ? [{ address: hostname }]
        : await lookup(hostname, { all: true, family: 4 });
    if (!addresses.length || addresses.some(({ address }) => !isPublicIPv4(address))) {
        throw Object.assign(new Error("Non-public target"), { code: "BLOCKED_TARGET" });
    }
    return { url, address: addresses[0].address };
}

function requestHeaders({ url, address }, signal) {
    return new Promise((resolve, reject) => {
        const transport = url.protocol === "https:" ? https : http;
        const request = transport.request(url, {
            method: "GET",
            agent: false,
            family: 4,
            autoSelectFamily: false,
            // Pin the previously validated DNS result; no second DNS lookup.
            lookup: (_hostname, options, callback) => {
                if (options.all) callback(null, [{ address, family: 4 }]);
                else callback(null, address, 4);
            },
            signal,
            headers: { "User-Agent": "PingGuard-Monitor/1.0", Accept: "*/*" }
        }, (response) => {
            resolve(response.statusCode);
            // Only status and time-to-headers are needed; don't download the body.
            response.destroy();
        });
        request.on("error", reject);
        request.end();
    });
}

async function probeWebsite(input, { timeoutMs = 10000, lookup = dns.lookup, request = requestHeaders } = {}) {
    const started = performance.now();
    const checkedAt = new Date();
    const controller = new AbortController();
    let timer;
    const elapsed = () => Math.round(performance.now() - started);
    try {
        const timeout = new Promise((_, reject) => {
            timer = setTimeout(() => {
                reject(Object.assign(new Error("Timed out"), { code: "PROBE_TIMEOUT" }));
                controller.abort();
            }, timeoutMs);
        });
        const operation = async () => {
            const target = await resolveTarget(input, lookup);
            if (controller.signal.aborted) throw new Error("Aborted");
            return request(target, controller.signal);
        };
        const statusCode = await Promise.race([operation(), timeout]);
        return { checkedAt, status: statusCode >= 200 && statusCode < 400 ? "up" : "down", statusCode, responseTimeMs: elapsed(), error: null };
    } catch (error) {
        const reason = error.code === "BLOCKED_TARGET" || error.code === "ERR_INVALID_URL"
            ? "Target blocked or unsupported"
            : controller.signal.aborted || error.code === "PROBE_TIMEOUT" ? "Request timed out" : "Connection failed";
        return { checkedAt, status: "down", statusCode: null, responseTimeMs: elapsed(), error: reason };
    } finally {
        clearTimeout(timer);
    }
}

module.exports = { probeWebsite, resolveTarget, isPublicIPv4 };
