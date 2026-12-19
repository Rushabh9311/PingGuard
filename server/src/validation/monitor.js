function validateMonitor(body, partial = false) {
    if (!body || typeof body !== "object" || Array.isArray(body)) {
        throw new Error("Request body must be an object");
    }
    const allowed = new Set(["name", "url", "intervalSeconds", "enabled"]);
    if (Object.keys(body).some((key) => !allowed.has(key))) {
        throw new Error("Unknown or read-only monitor field");
    }
    const result = {};
    if (!partial || "name" in body) {
        if (typeof body.name !== "string" || !body.name.trim() || body.name.trim().length > 100) {
            throw new Error("Name must contain 1–100 characters");
        }
        result.name = body.name.trim();
    }
    if (!partial || "url" in body) {
        let url;
        try {
            if (typeof body.url !== "string" || body.url.length > 2048) throw new Error();
            url = new URL(body.url);
        } catch {
            throw new Error("A valid HTTP or HTTPS URL is required");
        }
        if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) {
            throw new Error("Only HTTP or HTTPS URLs without credentials are allowed");
        }
        if (url.port) throw new Error("Only standard HTTP and HTTPS ports are allowed");
        url.hash = "";
        if (url.href.length > 2048) throw new Error("URL is too long");
        result.url = url.href;
    }
    if ("intervalSeconds" in body) {
        if (!Number.isInteger(body.intervalSeconds) || body.intervalSeconds < 30 || body.intervalSeconds > 3600) {
            throw new Error("Interval must be an integer between 30 and 3600 seconds");
        }
        result.intervalSeconds = body.intervalSeconds;
    }
    if ("enabled" in body) {
        if (typeof body.enabled !== "boolean") throw new Error("Enabled must be a boolean");
        result.enabled = body.enabled;
    }
    if (partial && !Object.keys(result).length) throw new Error("Provide at least one monitor field");
    return result;
}

module.exports = { validateMonitor };
