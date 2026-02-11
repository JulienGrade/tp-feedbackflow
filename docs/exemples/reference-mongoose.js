const mongoose = require("mongoose");

async function run() {
    await mongoose.connect("mongodb://localhost:27017/feedbackflow_example");

    const feedbackSchema = new mongoose.Schema({
        title: String,
        status: String,
        createdAt: Date
    });

    const commentSchema = new mongoose.Schema({
        feedbackId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Feedback"
        },
        message: String,
        createdAt: Date
    });

    const Feedback = mongoose.model("Feedback", feedbackSchema);
    const Comment = mongoose.model("Comment", commentSchema);

    // Create feedback
    const feedback = await Feedback.create({
        title: "Another feature request",
        status: "open",
        createdAt: new Date()
    });

    // Create comment referencing feedback
    await Comment.create({
        feedbackId: feedback._id,
        message: "Looks great!",
        createdAt: new Date()
    });

    // Populate (automatic join-like behavior)
    const populated = await Comment.find()
        .populate("feedbackId")
        .exec();

    console.log("Populated comment:", populated);

    await mongoose.disconnect();
}

run();
