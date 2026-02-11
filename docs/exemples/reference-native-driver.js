const { MongoClient, ObjectId } = require("mongodb");

async function run() {
    const client = new MongoClient("mongodb://localhost:27017");
    await client.connect();

    const db = client.db("feedbackflow_example");

    const feedbacks = db.collection("feedbacks");
    const comments = db.collection("comments");

    // Create feedback
    const feedbackResult = await feedbacks.insertOne({
        title: "New feature request",
        status: "open",
        createdAt: new Date()
    });

    const feedbackId = feedbackResult.insertedId;

    // Create comment referencing feedback
    await comments.insertOne({
        feedbackId: feedbackId,
        message: "I support this idea",
        createdAt: new Date()
    });

    // Fetch feedback with its comments
    const feedback = await feedbacks.findOne({ _id: feedbackId });

    const feedbackComments = await comments
        .find({ feedbackId: feedbackId })
        .toArray();

    console.log("Feedback:", feedback);
    console.log("Comments:", feedbackComments);

    await client.close();
}

run();
