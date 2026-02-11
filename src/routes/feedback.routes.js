const express = require("express");
const { listFeedbacks } = require("../controllers/feedback.controller");

const router = express.Router();

router.get("/feedbacks", listFeedbacks);

module.exports = { feedbackRouter: router };
