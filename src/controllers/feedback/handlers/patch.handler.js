const { getDb } = require("../../../db/mongo");
const {
    ALLOWED_TYPES,
    now,
    pickObject,
    sanitizeTags,
    resolveExistingDoc,
    canEditFeedback
} = require("../shared/helpers");

async function patchFeedback(req, res, next) {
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

        const set = {};
        const details = {};

        if (req.body && typeof req.body.title === "string") {
            const title = req.body.title.trim();
            if (title.length < 3 || title.length > 120) {
                return res.status(400).json({ error: "invalid_body", message: "Title must be 3-120 chars." });
            }
            set.title = title;
            details.title = true;
        }

        if (req.body && typeof req.body.description === "string") {
            const description = req.body.description.trim();
            if (description.length > 2000) {
                return res.status(400).json({ error: "invalid_body", message: "Description must be <= 2000 chars." });
            }
            set.description = description;
            details.description = true;
        }

        if (req.body && typeof req.body.type === "string") {
            const type = String(req.body.type);
            if (!ALLOWED_TYPES.has(type)) {
                return res.status(400).json({ error: "invalid_body", message: "Invalid type value." });
            }
            set.type = type;
            details.type = true;
        }

        if (req.body && Array.isArray(req.body.tags)) {
            set.tags = sanitizeTags(req.body.tags);
            details.tags = true;
        }

        const metadata = pickObject(req.body ? req.body.metadata : null);
        if (metadata) {
            set.metadata = metadata;
            details.metadata = true;
        }

        const customFields = pickObject(req.body ? req.body.customFields : null);
        if (customFields) {
            set.customFields = customFields;
            details.customFields = true;
        }

        if (Object.keys(set).length === 0) {
            return res.status(400).json({
                error: "invalid_body",
                message: "No updatable fields provided."
            });
        }

        const at = now();
        const historyEvent = {
            at,
            action: "updated",
            actorId: req.actor.userId,
            role: req.actor.role,
            details
        };

        const result = await collection.findOneAndUpdate(
            { _id: found._id },
            { $set: { ...set, updatedAt: at }, $push: { history: historyEvent } },
            { returnDocument: "after" }
        );

        res.json({ item: result.value });
    } catch (err) {
        next(err);
    }
}

module.exports = { patchFeedback };
