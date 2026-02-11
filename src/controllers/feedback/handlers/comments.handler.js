const { getDb } = require("../../../db/mongo");
const { now, resolveExistingDoc, newCommentId } = require("../shared/helpers");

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

        const at = now();

        const comment = {
            _id: newCommentId(),
            userId: req.actor.userId,
            message,
            createdAt: at
        };

        const historyEvent = {
            at,
            action: "comment_added",
            actorId: req.actor.userId,
            role: req.actor.role,
            details: { commentId: comment._id }
        };

        const result = await collection.findOneAndUpdate(
            { _id: found._id },
            { $push: { comments: comment, history: historyEvent }, $set: { updatedAt: at } },
            { returnDocument: "after" }
        );

        res.status(201).json({ item: result.value });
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

        const at = now();
        const historyEvent = {
            at,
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
                $set: { updatedAt: at }
            },
            { returnDocument: "after" }
        );

        res.json({ item: result.value });
    } catch (err) {
        next(err);
    }
}

module.exports = { addComment, deleteComment };
