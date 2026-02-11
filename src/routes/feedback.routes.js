const express = require("express");
const {
    listFeedbacks,
    getFeedbackById,
    addComment,
    voteUp,
    voteDown,
    changeStatus
} = require("../controllers/feedback.controller");

const router = express.Router();

router.get("/feedbacks", listFeedbacks);
router.get("/feedbacks/:id", getFeedbackById);

router.post("/feedbacks/:id/comments", addComment);
router.post("/feedbacks/:id/votes/up", voteUp);
router.post("/feedbacks/:id/votes/down", voteDown);
router.patch("/feedbacks/:id/status", changeStatus);

module.exports = { feedbackRouter: router };
