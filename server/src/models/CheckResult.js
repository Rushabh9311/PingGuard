const mongoose = require("mongoose");

const checkSchema = new mongoose.Schema({
    monitorId: { type: mongoose.Schema.Types.ObjectId, ref: "Monitor", required: true },
    checkedAt: { type: Date, required: true },
    status: { type: String, enum: ["up", "down"], required: true },
    statusCode: { type: Number, default: null },
    responseTimeMs: { type: Number, min: 0, required: true },
    error: { type: String, default: null }
});

checkSchema.index({ monitorId: 1, checkedAt: -1 });
checkSchema.index({ checkedAt: 1 }, { expireAfterSeconds: 30 * 24 * 60 * 60 });

module.exports = mongoose.model("CheckResult", checkSchema);
