const { getDb } = require("../db/mongo");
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
                return res.status(400).json({
                    error: "invalid_query",
                    message: "Invalid 'type' value."
                });
            }
            filter.type = type;
        }

        if (status) {
            if (!ALLOWED_STATUSES.has(status)) {
                return res.status(400).json({
                    error: "invalid_query",
                    message: "Invalid 'status' value."
                });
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
                .find(filter, {
                    projection: { title: 1, type: 1, status: 1, createdAt: 1, tags: 1 }
                })
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .toArray(),
            collection.countDocuments(filter)
        ]);

        const pages = Math.max(1, Math.ceil(total / limit));

        res.json({
            items,
            meta: {
                page,
                limit,
                total,
                pages,
                type: type || null,
                status: status || null,
                q: q || null
            }
        });
    } catch (err) {
        next(err);
    }
}

async function getFeedbackById(req, res, next) {
    try {
        const db = getDb();
        const { id } = req.params;

        if (!ObjectId.isValid(id)) {
            return res.status(400).json({
                error: "invalid_id",
                message: "Invalid feedback id."
            });
        }

        const item = await db.collection("feedbacks").findOne({ _id: new ObjectId(id) });

        if (!item) {
            return res.status(404).json({
                error: "not_found",
                message: "Feedback not found."
            });
        }

        res.json({ item });
    } catch (err) {
        next(err);
    }
}

module.exports = { listFeedbacks, getFeedbackById };
