const express = require("express");
const mongoose = require("mongoose");
const { createMonitorRouter } = require("./routes/monitors");

const app = express();
app.use(express.json());

app.get("/", (req, res) => {
    res.json({ message: "PingGuard API is running" });
});

// Liveness indicates that the HTTP server can respond.
app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
});

// Readiness indicates that MongoDB is connected.
app.get("/api/ready", (req, res) => {
    const connected = mongoose.connection.readyState === 1;
    res.status(connected ? 200 : 503).json({
        status: connected ? "ready" : "not_ready",
        database: connected ? "connected" : "disconnected"
    });
});

app.use("/api/monitors", createMonitorRouter());

app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    if (error.type === "entity.parse.failed") return res.status(400).json({ error: "Invalid JSON" });
    if (error.type === "entity.too.large") return res.status(413).json({ error: "Request body too large" });
    if (error.name === "ValidationError") return res.status(400).json({ error: "Invalid monitor data" });
    console.error("API request failed:", error.name);
    res.status(500).json({ error: "Internal server error" });
});

module.exports = app;
