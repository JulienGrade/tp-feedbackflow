const { getDb } = require("../../../db/mongo");
const { now, resolveExistingDoc } = require("../shared/helpers");

async function voteUp(req, res, next) {
    try {
        const db = getDb();
        const collection = db.collection("feedbacks");

        const found = await resolveExistingDoc(collection, req.params.id);
        if (!found) {
            return res.status(404).json({ error: "not_found", message: "Feedback not found." });
        }

        const voter = req.actor.userId;

        const at = now();
        const historyEvent = {
            at,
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
                $set: { updatedAt: at }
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

        const at = now();
        const historyEvent = {
            at,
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
                $set: { updatedAt: at }
            },
            { returnDocument: "after" }
        );

        res.json({ item: result.value });
    } catch (err) {
        next(err);
    }
}

module.exports = { voteUp, voteDown };
