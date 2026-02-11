const { getDb } = require("../db/mongo");

async function listFeedbacks(req, res, next) {
    try {
        const db = getDb();

        const items = await db
            .collection("feedbacks")
            .find({}, { projection: { title: 1, type: 1, status: 1, createdAt: 1 } })
            .sort({ createdAt: -1 })
            .limit(20)
            .toArray();

        res.json({
            items,
            meta: { limit: 20 }
        });
    } catch (err) {
        next(err);
    }
}

module.exports = { listFeedbacks };
