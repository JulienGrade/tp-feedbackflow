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

function pickObject(value) {
    if (!value || typeof value !== "object" || Array.isArray(value)) return null;
    return value;
}

function sanitizeTags(tags) {
    if (!Array.isArray(tags)) return [];
    const cleaned = tags
        .map((t) => String(t || "").trim().toLowerCase())
        .filter((t) => t.length >= 1 && t.length <= 24);
    return Array.from(new Set(cleaned)).slice(0, 10);
}

function sanitizeTag(tag) {
    const t = String(tag || "").trim().toLowerCase();
    if (!t || t.length > 24) return null;
    return t;
}

// Find the document id with correct type (ObjectId or string) then reuse exact _id in updates
async function resolveExistingDoc(collection, id) {
    const sid = String(id || "");

    if (ObjectId.isValid(sid)) {
        const asObjectId = await collection.findOne(
            { _id: new ObjectId(sid) },
            { projection: { _id: 1, status: 1, userId: 1 } }
        );
        if (asObjectId) return asObjectId;
    }

    const asString = await collection.findOne(
        { _id: sid },
        { projection: { _id: 1, status: 1, userId: 1 } }
    );
    if (asString) return asString;

    return null;
}

function canEditFeedback(actor, doc) {
    if (!actor) return false;
    if (actor.role === "admin") return true;
    return actor.userId && doc.userId && actor.userId === doc.userId;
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

        let useTextSearch = false;

        if (q) {
            filter.$text = { $search: q };
            useTextSearch = true;
        }

        const projection = { title: 1, type: 1, status: 1, createdAt: 1, tags: 1 };
        if (useTextSearch) projection.score = { $meta: "textScore" };

        const sort = useTextSearch ? { score: { $meta: "textScore" }, createdAt: -1 } : { createdAt: -1 };

        const collection = db.collection("feedbacks");

        const [items, total] = await Promise.all([
            collection.find(filter, { projection }).sort(sort).skip(skip).limit(limit).toArray(),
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

        const found = await resolveExistingDoc(collection, req.params.id);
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

        const metadata = pickObject(req.body ? req.body.metadata : {}) || {};
        const customFields = pickObject(req.body ? req.body.customFields : {}) || {};

        if (title.length < 3 || title.length > 120) {
            return res.status(400).json({ error: "invalid_body", message: "Title must be 3-120 chars." });
        }

        if (!ALLOWED_TYPES.has(type)) {
            return res.status(400).json({ error: "invalid_body", message: "Invalid type value." });
        }

        if (description && description.length > 2000) {
            return res
                .status(400)
                .json({ error: "invalid_body", message: "Description must be <= 2000 chars." });
        }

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
                return res
                    .status(400)
                    .json({ error: "invalid_body", message: "Description must be <= 2000 chars." });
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

        const historyEvent = {
            at: now(),
            action: "updated",
            actorId: req.actor.userId,
            role: req.actor.role,
            details
        };

        const result = await collection.findOneAndUpdate(
            { _id: found._id },
            { $set: { ...set, updatedAt: now() }, $push: { history: historyEvent } },
            { returnDocument: "after" }
        );

        res.json({ item: result.value });
    } catch (err) {
        next(err);
    }
}

async function deleteFeedback(req, res, next) {
    try {
        if (!requireAdmin(req, res)) return;

        const db = getDb();
        const collection = db.collection("feedbacks");

        const found = await resolveExistingDoc(collection, req.params.id);
        if (!found) {
            return res.status(404).json({ error: "not_found", message: "Feedback not found." });
        }

        await collection.deleteOne({ _id: found._id });
        res.json({ ok: true });
    } catch (err) {
        next(err);
    }
}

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

        const historyEvent = {
            at: now(),
            action: "tag_added",
            actorId: req.actor.userId,
            role: req.actor.role,
            details: { tag }
        };

        const result = await collection.findOneAndUpdate(
            { _id: found._id },
            { $addToSet: { tags: tag }, $set: { updatedAt: now() }, $push: { history: historyEvent } },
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

        const historyEvent = {
            at: now(),
            action: "tag_removed",
            actorId: req.actor.userId,
            role: req.actor.role,
            details: { tag }
        };

        const result = await collection.findOneAndUpdate(
            { _id: found._id },
            { $pull: { tags: tag }, $set: { updatedAt: now() }, $push: { history: historyEvent } },
            { returnDocument: "after" }
        );

        res.json({ item: result.value });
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

        const found = await resolveExistingDoc(collection, req.params.id);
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

        const found = await resolveExistingDoc(collection, req.params.id);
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

        const found = await resolveExistingDoc(collection, req.params.id);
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

        const found = await resolveExistingDoc(collection, req.params.id);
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
async function deleteComment(req, res, next) {
    try {
        const db = getDb();
        const collection = db.collection("feedbacks");

        const { id, commentId } = req.params;

        const found = await resolveExistingDoc(collection, id);
        if (!found) {
            return res.status(404).json({ error: "not_found", message: "Feedback not found." });
        }

        // Load minimal doc to validate permissions on the embedded comment
        const doc = await collection.findOne(
            { _id: found._id },
            { projection: { _id: 1, userId: 1, comments: 1 } }
        );

        if (!doc) {
            return res.status(404).json({ error: "not_found", message: "Feedback not found." });
        }

        const comments = Array.isArray(doc.comments) ? doc.comments : [];
        const target = comments.find((c) => c && c._id === commentId);

        if (!target) {
            return res.status(404).json({ error: "not_found", message: "Comment not found." });
        }

        const isAdmin = req.actor && req.actor.role === "admin";
        const isCommentOwner = req.actor && req.actor.userId && target.userId === req.actor.userId;

        if (!isAdmin && !isCommentOwner) {
            return res.status(403).json({
                error: "forbidden",
                message: "Not allowed to delete this comment."
            });
        }

        const historyEvent = {
            at: now(),
            action: "comment_removed",
            actorId: req.actor.userId,
            role: req.actor.role,
            details: { commentId }
        };

        const result = await collection.findOneAndUpdate(
            { _id: found._id },
            {
                $pull: { comments: { _id: commentId } },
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


module.exports = {
    listFeedbacks,
    getFeedbackById,
    createFeedback,
    patchFeedback,
    deleteFeedback,
    addTag,
    removeTag,
    addComment,
    voteUp,
    voteDown,
    changeStatus,
    deleteComment
};
