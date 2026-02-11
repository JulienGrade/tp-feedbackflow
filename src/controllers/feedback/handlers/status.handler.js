const { getDb } = require("../../../db/mongo");
const { ALLOWED_STATUSES, now, requireAdmin, resolveExistingDoc } = require("../shared/helpers");

async function changeStatus(req, res, next) {
    try {
        if (!requireAdmin(req, res)) return;

        const db = getDb();
        const collection = db.collection("feedbacks");

        const nextStatus = req.body && req.body.status ? String(req.body.status) : "";
        if (!ALLOWED_STATUSES.has(nextStatus)) {
            return res.status(400).json({ error: "invalid_body", message: "Invalid status value." });
        }

        const found = await resolveExistingDoc(collection, req.params.id);
        if (!found) {
            return res.status(404).json({ error: "not_found", message: "Feedback not found." });
        }

        const at = now();
        const historyEvent = {
            at,
            action: "status_changed",
            actorId: req.actor.userId,
            role: req.actor.role,
            details: { from: found.status, to: nextStatus }
        };

        const result = await collection.findOneAndUpdate(
            { _id: found._id },
            { $set: { status: nextStatus, updatedAt: at }, $push: { history: historyEvent } },
            { returnDocument: "after" }
        );

        res.json({ item: result.value });
    } catch (err) {
        next(err);
    }
}

module.exports = { changeStatus };
