const mongoose = require("mongoose");

const monitorSchema = new mongoose.Schema({
    name: { type: String, required: true, trim: true, maxlength: 100 },
    url: { type: String, required: true, maxlength: 2048 },
    intervalSeconds: { type: Number, required: true, default: 60, min: 30, max: 3600 },
    enabled: { type: Boolean, default: true },
    status: { type: String, enum: ["pending", "up", "down"], default: "pending" },
    lastCheckedAt: { type: Date, default: null },
    lastResponseTimeMs: { type: Number, default: null },
    lastStatusCode: { type: Number, default: null },
    nextCheckAt: { type: Date, default: Date.now }
}, { timestamps: true });

monitorSchema.index({ enabled: 1, nextCheckAt: 1 });

module.exports = mongoose.model("Monitor", monitorSchema);
