const crypto = require("crypto");
const { ObjectId } = require("mongodb");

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

function newCommentId() {
    return `c_${crypto.randomUUID()}`;
}

module.exports = {
    ALLOWED_TYPES,
    ALLOWED_STATUSES,
    parseIntSafe,
    clamp,
    now,
    requireAdmin,
    pickObject,
    sanitizeTags,
    sanitizeTag,
    resolveExistingDoc,
    canEditFeedback,
    newCommentId
};
