const crypto = require("crypto");
const { ObjectId } = require("mongodb");
const { getDb } = require("../db/mongo");

const ALLOWED_TYPES = new Set(["bug", "idea", "question", "review"]);
const ALLOWED_STATUSES = new Set(["open", "in_progress", "resolved", "closed"]);

function parseIntSafe(value, fallback) {
    const n = Number.parseInt(String(value || ""), 10);
    return Number.isFinite(n) ? n : fallback;
}

function clamp(n, min, max) {
    return Math.max(min, Math.min(max, n));
}

function now() {
    return new Date();
}

function requireAdmin(req, res) {
    if (!req.actor || req.actor.role !== "admin") {
        res.status(403).json({ error: "forbidden", message: "Admin role required." });
        return false;
    }
    return true;
}

// Find the document id with correct type (ObjectId or string) then reuse exact _id in updates
async function resolveExistingId(collection, id) {
    const sid = String(id || "");

    if (ObjectId.isValid(sid)) {
        const asObjectId = await collection.findOne(
            { _id: new ObjectId(sid) },
            { projection: { _id: 1, status: 1 } }
        );
        if (asObjectId) return asObjectId;
    }

    const asString = await collection.findOne({ _id: sid }, { projection: { _id: 1, status: 1 } });
    if (asString) return asString;

    return null;
}

function pickObject(value) {
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    return value;
}

function sanitizeTags(tags) {
    if (!Array.isArray(tags)) return [];
    const cleaned = tags
        .map((t) => String(t || "").trim().toLowerCase())
        .filter((t) => t.length >= 1 && t.length <= 24);
    return Array.from(new Set(cleaned)).slice(0, 10);
}

async function listFeedbacks(req, res, next) {
    try {
        const db = getDb();

        const type = req.query.type ? String(req.query.type) : undefined;
        const status = req.query.status ? String(req.query.status) : undefined;
        const q = req.query.q ? String(req.query.q).trim() : "";

        const page = clamp(parseIntSafe(req.query.page, 1), 1, 10000);
        const limit = clamp(parseIntSafe(req.query.limit, 20), 1, 50);
        const skip = (page - 1) * limit;

        const filter = {};

        if (type) {
            if (!ALLOWED_TYPES.has(type)) {
                return res.status(400).json({ error: "invalid_query", message: "Invalid 'type' value." });
            }
            filter.type = type;
        }

        if (status) {
            if (!ALLOWED_STATUSES.has(status)) {
                return res.status(400).json({ error: "invalid_query", message: "Invalid 'status' value." });
            }
            filter.status = status;
        }

        if (q) {
            filter.$or = [
                { title: { $regex: q, $options: "i" } },
                { description: { $regex: q, $options: "i" } }
            ];
        }

        const collection = db.collection("feedbacks");

        const [items, total] = await Promise.all([
            collection
                .find(filter, { projection: { title: 1, type: 1, status: 1, createdAt: 1, tags: 1 } })
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .toArray(),
            collection.countDocuments(filter)
        ]);

        const pages = Math.max(1, Math.ceil(total / limit));

        res.json({
            items,
            meta: { page, limit, total, pages, type: type || null, status: status || null, q: q || null }
        });
    } catch (err) {
        next(err);
    }
}

async function getFeedbackById(req, res, next) {
    try {
        const db = getDb();
        const collection = db.collection("feedbacks");

        const found = await resolveExistingId(collection, req.params.id);
        if (!found) {
            return res.status(404).json({ error: "not_found", message: "Feedback not found." });
        }

        const item = await collection.findOne({ _id: found._id });
        res.json({ item });
    } catch (err) {
        next(err);
    }
}

async function createFeedback(req, res, next) {
    try {
        const db = getDb();
        const collection = db.collection("feedbacks");

        const title = req.body && req.body.title ? String(req.body.title).trim() : "";
        const description = req.body && req.body.description ? String(req.body.description).trim() : "";
        const type = req.body && req.body.type ? String(req.body.type) : "";
        const tags = req.body ? req.body.tags : [];

        // Optional heterogeneous data
        const metadata = pickObject(req.body ? req.body.metadata : {});
        const customFields = pickObject(req.body ? req.body.customFields : {});

        if (title.length < 3 || title.length > 120) {
            return res.status(400).json({ error: "invalid_body", message: "Title must be 3-120 chars." });
        }

        if (!ALLOWED_TYPES.has(type)) {
            return res.status(400).json({ error: "invalid_body", message: "Invalid type value." });
        }

        // Description is optional but if provided keep it sane
        if (description && description.length > 2000) {
            return res
                .status(400)
                .json({ error: "invalid_body", message: "Description must be <= 2000 chars." });
        }

        const doc = {
            // Let Mongo create _id (ObjectId) — this is the preferred default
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
            createdAt: now(),
            updatedAt: now(),
            history: [
                {
                    at: now(),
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

async function addComment(req, res, next) {
    try {
        const db = getDb();
        const collection = db.collection("feedbacks");

        const message = req.body && req.body.message ? String(req.body.message).trim() : "";
        if (!message || message.length < 2) {
            return res.status(400).json({ error: "invalid_body", message: "Message is required." });
        }

        const found = await resolveExistingId(collection, req.params.id);
        if (!found) {
            return res.status(404).json({ error: "not_found", message: "Feedback not found." });
        }

        const comment = {
            _id: `c_${crypto.randomUUID()}`,
            userId: req.actor.userId,
            message,
            createdAt: now()
        };

        const historyEvent = {
            at: now(),
            action: "comment_added",
            actorId: req.actor.userId,
            role: req.actor.role,
            details: { commentId: comment._id }
        };

        const result = await collection.findOneAndUpdate(
            { _id: found._id },
            { $push: { comments: comment, history: historyEvent }, $set: { updatedAt: now() } },
            { returnDocument: "after" }
        );

        res.status(201).json({ item: result.value });
    } catch (err) {
        next(err);
    }
}

async function voteUp(req, res, next) {
    try {
        const db = getDb();
        const collection = db.collection("feedbacks");

        const found = await resolveExistingId(collection, req.params.id);
        if (!found) {
            return res.status(404).json({ error: "not_found", message: "Feedback not found." });
        }

        const voter = req.actor.userId;

        const historyEvent = {
            at: now(),
            action: "voted_up",
            actorId: voter,
            role: req.actor.role,
            details: {}
        };

        const result = await collection.findOneAndUpdate(
            { _id: found._id },
            {
                $addToSet: { "votes.up": voter },
                $pull: { "votes.down": voter },
                $push: { history: historyEvent },
                $set: { updatedAt: now() }
            },
            { returnDocument: "after" }
        );

        res.json({ item: result.value });
    } catch (err) {
        next(err);
    }
}

async function voteDown(req, res, next) {
    try {
        const db = getDb();
        const collection = db.collection("feedbacks");

        const found = await resolveExistingId(collection, req.params.id);
        if (!found) {
            return res.status(404).json({ error: "not_found", message: "Feedback not found." });
        }

        const voter = req.actor.userId;

        const historyEvent = {
            at: now(),
            action: "voted_down",
            actorId: voter,
            role: req.actor.role,
            details: {}
        };

        const result = await collection.findOneAndUpdate(
            { _id: found._id },
            {
                $addToSet: { "votes.down": voter },
                $pull: { "votes.up": voter },
                $push: { history: historyEvent },
                $set: { updatedAt: now() }
            },
            { returnDocument: "after" }
        );

        res.json({ item: result.value });
    } catch (err) {
        next(err);
    }
}

async function changeStatus(req, res, next) {
    try {
        if (!requireAdmin(req, res)) return;

        const db = getDb();
        const collection = db.collection("feedbacks");

        const nextStatus = req.body && req.body.status ? String(req.body.status) : "";
        if (!ALLOWED_STATUSES.has(nextStatus)) {
            return res.status(400).json({ error: "invalid_body", message: "Invalid status value." });
        }

        const found = await resolveExistingId(collection, req.params.id);
        if (!found) {
            return res.status(404).json({ error: "not_found", message: "Feedback not found." });
        }

        const historyEvent = {
            at: now(),
            action: "status_changed",
            actorId: req.actor.userId,
            role: req.actor.role,
            details: { from: found.status, to: nextStatus }
        };

        const result = await collection.findOneAndUpdate(
            { _id: found._id },
            { $set: { status: nextStatus, updatedAt: now() }, $push: { history: historyEvent } },
            { returnDocument: "after" }
        );

        res.json({ item: result.value });
    } catch (err) {
        next(err);
    }
}

module.exports = {
    listFeedbacks,
    getFeedbackById,
    createFeedback,
    addComment,
    voteUp,
    voteDown,
    changeStatus
};
