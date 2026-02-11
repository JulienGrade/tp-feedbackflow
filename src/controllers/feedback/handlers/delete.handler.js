const { getDb } = require("../../../db/mongo");
const { requireAdmin, resolveExistingDoc } = require("../shared/helpers");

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

module.exports = { deleteFeedback };
