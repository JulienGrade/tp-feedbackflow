const express = require("express");
const {
    listFeedbacks,
    getFeedbackById,
    createFeedback,
    patchFeedback,
    deleteFeedback,
    addTag,
    removeTag,
    deleteComment,
    addComment,
    voteUp,
    voteDown,
    changeStatus
} = require("../controllers/feedback.controller");

const router = express.Router();

router.get("/feedbacks", listFeedbacks);
router.get("/feedbacks/:id", getFeedbackById);
router.post("/feedbacks", createFeedback);

router.patch("/feedbacks/:id", patchFeedback);
router.delete("/feedbacks/:id", deleteFeedback);

router.post("/feedbacks/:id/tags", addTag);
router.delete("/feedbacks/:id/tags/:tag", removeTag);

router.post("/feedbacks/:id/comments", addComment);
router.delete("/feedbacks/:id/comments/:commentId", deleteComment);

router.post("/feedbacks/:id/votes/up", voteUp);
router.post("/feedbacks/:id/votes/down", voteDown);
router.patch("/feedbacks/:id/status", changeStatus);

module.exports = { feedbackRouter: router };
