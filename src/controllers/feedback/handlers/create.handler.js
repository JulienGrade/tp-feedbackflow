const { getDb } = require("../../../db/mongo");
const { ALLOWED_TYPES, now, pickObject, sanitizeTags } = require("../shared/helpers");

async function createFeedback(req, res, next) {
    try {
        const db = getDb();
        const collection = db.collection("feedbacks");

        const title = req.body && req.body.title ? String(req.body.title).trim() : "";
        const description = req.body && req.body.description ? String(req.body.description).trim() : "";
        const type = req.body && req.body.type ? String(req.body.type) : "";
        const tags = req.body ? req.body.tags : [];

        const metadata = pickObject(req.body ? req.body.metadata : {}) || {};
        const customFields = pickObject(req.body ? req.body.customFields : {}) || {};

        if (title.length < 3 || title.length > 120) {
            return res.status(400).json({ error: "invalid_body", message: "Title must be 3-120 chars." });
        }

        if (!ALLOWED_TYPES.has(type)) {
            return res.status(400).json({ error: "invalid_body", message: "Invalid type value." });
        }

        if (description && description.length > 2000) {
            return res.status(400).json({ error: "invalid_body", message: "Description must be <= 2000 chars." });
        }

        const createdAt = now();

        const doc = {
            userId: req.actor.userId,
            type,
            status: "open",
            title,
            description: description || "",
            tags: sanitizeTags(tags),
            votes: { up: [], down: [] },
            comments: [],
            metadata,
            customFields,
            createdAt,
            updatedAt: createdAt,
            history: [
                {
                    at: createdAt,
                    action: "created",
                    actorId: req.actor.userId,
                    role: req.actor.role,
                    details: { status: "open" }
                }
            ]
        };

        const result = await collection.insertOne(doc);
        const item = await collection.findOne({ _id: result.insertedId });

        res.status(201).json({ item });
    } catch (err) {
        next(err);
    }
}

module.exports = { createFeedback };
