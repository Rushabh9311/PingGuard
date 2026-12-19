const mongoose = require("mongoose");

async function connectDatabase(uri) {
    if (typeof uri !== "string" || !uri.trim()) {
        throw new Error("MONGODB_URI is required");
    }

    await mongoose.connect(uri, {
        dbName: "pingguard",
        serverSelectionTimeoutMS: 10000
    });

    console.log("MongoDB connected to PingGuard");
}

// Use fixed messages; driver errors can contain sensitive connection details.
function describeConnectionError(error) {
    const code = error?.code;
    const message = String(error?.message || "");
    if (error?.name === "MongoParseError") {
        return "Invalid MongoDB connection string. Check the URI format and URI-encoded password.";
    }
    if (code === 18 || /authentication failed|bad auth|auth failed/i.test(message)) {
        return "MongoDB authentication failed. Check the Atlas database user's username and password.";
    }
    if (/querySrv|queryTxt|ENOTFOUND|EAI_AGAIN|ESERVFAIL|ENODATA/i.test(message) ||
        ["ENOTFOUND", "EAI_AGAIN", "ESERVFAIL", "ENODATA"].includes(code)) {
        return "MongoDB DNS lookup failed. Check network connectivity and DNS resolution for the Atlas cluster.";
    }
    if (error?.name === "MongooseServerSelectionError" || error?.name === "MongoServerSelectionError") {
        return "MongoDB server selection timed out. Check Atlas IP access, cluster availability and your network.";
    }
    if (code === "ECONNREFUSED" || code === "ETIMEDOUT") {
        return "MongoDB network connection refused or timed out. Check network connectivity and Atlas IP access.";
    }
    return "MongoDB connection failed for an unexpected reason. Check the URI and Atlas configuration.";
}

module.exports = { connectDatabase, describeConnectionError };
