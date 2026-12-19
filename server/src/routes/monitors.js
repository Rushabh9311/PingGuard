const express = require("express");
const mongoose = require("mongoose");
const Monitor = require("../models/Monitor");
const CheckResult = require("../models/CheckResult");
const { validateMonitor } = require("../validation/monitor");

function createMonitorRouter(model = Monitor, checks = CheckResult) {
    const router = express.Router();

    router.param("id", (req, res, next, id) => {
        if (!mongoose.isObjectIdOrHexString(id)) {
            return res.status(400).json({ error: "Invalid monitor ID" });
        }
        next();
    });

    function validateBody(partial) {
        return (req, res, next) => {
            try {
                req.monitorData = validateMonitor(req.body, partial);
                next();
            } catch (error) {
                res.status(400).json({ error: error.message });
            }
        };
    }

    router.post("/", validateBody(false), async (req, res) => {
        const monitor = await model.create(req.monitorData);
        res.status(201).json(monitor);
    });

    router.get("/", async (req, res) => {
        const monitors = await model.find().sort({ createdAt: -1 }).limit(100);
        res.json(monitors);
    });

    router.get("/:id", async (req, res) => {
        const monitor = await model.findById(req.params.id);
        if (!monitor) return res.status(404).json({ error: "Monitor not found" });
        res.json(monitor);
    });

    router.get("/:id/checks", async (req, res) => {
        const monitor = await model.findById(req.params.id);
        if (!monitor) return res.status(404).json({ error: "Monitor not found" });
        const history = await checks.find({ monitorId: req.params.id }).sort({ checkedAt: -1 }).limit(100);
        res.json(history);
    });

    router.patch("/:id", validateBody(true), async (req, res) => {
        const changes = { ...req.monitorData };
        if (["url", "enabled", "intervalSeconds"].some((key) => key in changes)) {
            changes.nextCheckAt = new Date();
        }
        if ("url" in changes) {
            Object.assign(changes, { status: "pending", lastCheckedAt: null, lastResponseTimeMs: null, lastStatusCode: null });
        }
        const monitor = await model.findByIdAndUpdate(req.params.id, { $set: changes }, { new: true, runValidators: true });
        if (!monitor) return res.status(404).json({ error: "Monitor not found" });
        res.json(monitor);
    });

    router.delete("/:id", async (req, res) => {
        const monitor = await model.findByIdAndDelete(req.params.id);
        if (!monitor) return res.status(404).json({ error: "Monitor not found" });
        res.sendStatus(204);
    });

    return router;
}

module.exports = { createMonitorRouter };
