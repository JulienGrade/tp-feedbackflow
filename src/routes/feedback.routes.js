const express = require("express");
const { listFeedbacks, getFeedbackById } = require("../controllers/feedback.controller");

const router = express.Router();

router.get("/feedbacks", listFeedbacks);
router.get("/feedbacks/:id", getFeedbackById);



module.exports = { feedbackRouter: router };
