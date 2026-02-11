const { getDb } = require("../../../db/mongo");
const { ALLOWED_TYPES, ALLOWED_STATUSES } = require("../shared/allowed");

function parseIntSafe(value, fallback) {
    const n = Number.parseInt(String(value), 10);
    return Number.isFinite(n) ? n : fallback;
}

function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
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

module.exports = { listFeedbacks };
