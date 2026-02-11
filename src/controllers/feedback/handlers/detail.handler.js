const { getDb } = require("../../../db/mongo");
const { resolveExistingDoc } = require("../shared/id");

async function getFeedbackById(req, res, next) {
    try {
        const db = getDb();
        const collection = db.collection("feedbacks");

        const { id } = req.params;
        const found = await resolveExistingDoc(collection, id);
        if (!found) {
            return res.status(404).json({ error: "not_found", message: "Feedback not found." });
        }

        const item = await collection.findOne({ _id: found._id });
        if (!item) {
            return res.status(404).json({ error: "not_found", message: "Feedback not found." });
        }

        res.json({ item });
    } catch (err) {
        next(err);
    }
}

module.exports = { getFeedbackById };
