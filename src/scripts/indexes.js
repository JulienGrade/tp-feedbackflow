const { connectMongo, closeMongo, getDb } = require("../db/mongo");

function env(name, fallback) {
    const v = process.env[name];
    return v && String(v).trim().length ? String(v).trim() : fallback;
}

async function ensureIndexes() {
    const uri = env("MONGODB_URI", "mongodb://localhost:27017");
    const dbName = env("MONGODB_DB", "feedbackflow");

    await connectMongo({ uri, dbName });

    const db = getDb();
    const collection = db.collection("feedbacks");

    await collection.createIndex({ createdAt: -1 });
    await collection.createIndex({ type: 1, createdAt: -1 });
    await collection.createIndex({ status: 1, createdAt: -1 });
    await collection.createIndex({ type: 1, status: 1, createdAt: -1 });

    await collection.createIndex(
        { title: "text", description: "text" },
        {
            name: "feedbacks_text_title_description",
            weights: { title: 10, description: 3 }
        }
    );

    await collection.createIndex({ tags: 1 });
    await collection.createIndex({ userId: 1, createdAt: -1 });

    const indexes = await collection.indexes();
    console.log("Indexes ensured:", indexes.map((i) => i.name));
}

ensureIndexes()
    .then(async () => {
        await closeMongo();
        console.log("Done.");
        process.exit(0);
    })
    .catch(async (err) => {
        console.error("Failed to ensure indexes:", err);
        await closeMongo();
        process.exit(1);
    });
