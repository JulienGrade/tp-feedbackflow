const { getDb } = require("../../../db/mongo");
const { now, resolveExistingDoc, canEditFeedback, sanitizeTag } = require("../shared/helpers");

async function addTag(req, res, next) {
    try {
        const db = getDb();
        const collection = db.collection("feedbacks");

        const found = await resolveExistingDoc(collection, req.params.id);
        if (!found) {
            return res.status(404).json({ error: "not_found", message: "Feedback not found." });
        }

        if (!canEditFeedback(req.actor, found)) {
            return res.status(403).json({ error: "forbidden", message: "Not allowed to edit this feedback." });
        }

        const tag = sanitizeTag(req.body ? req.body.tag : "");
        if (!tag) {
            return res.status(400).json({ error: "invalid_body", message: "Invalid tag." });
        }

        const at = now();
        const historyEvent = {
            at,
            action: "tag_added",
            actorId: req.actor.userId,
            role: req.actor.role,
            details: { tag }
        };

        const result = await collection.findOneAndUpdate(
            { _id: found._id },
            { $addToSet: { tags: tag }, $set: { updatedAt: at }, $push: { history: historyEvent } },
            { returnDocument: "after" }
        );

        res.json({ item: result.value });
    } catch (err) {
        next(err);
    }
}

async function removeTag(req, res, next) {
    try {
        const db = getDb();
        const collection = db.collection("feedbacks");

        const found = await resolveExistingDoc(collection, req.params.id);
        if (!found) {
            return res.status(404).json({ error: "not_found", message: "Feedback not found." });
        }

        if (!canEditFeedback(req.actor, found)) {
            return res.status(403).json({ error: "forbidden", message: "Not allowed to edit this feedback." });
        }

        const tag = sanitizeTag(req.params.tag);
        if (!tag) {
            return res.status(400).json({ error: "invalid_params", message: "Invalid tag." });
        }

        const at = now();
        const historyEvent = {
            at,
            action: "tag_removed",
            actorId: req.actor.userId,
            role: req.actor.role,
            details: { tag }
        };

        const result = await collection.findOneAndUpdate(
            { _id: found._id },
            { $pull: { tags: tag }, $set: { updatedAt: at }, $push: { history: historyEvent } },
            { returnDocument: "after" }
        );

        res.json({ item: result.value });
    } catch (err) {
        next(err);
    }
}

module.exports = { addTag, removeTag };
