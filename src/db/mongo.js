const { MongoClient } = require("mongodb");

let client;
let db;

async function connectMongo({ uri, dbName }) {
    if (!uri) throw new Error("MONGODB_URI is required");
    if (!dbName) throw new Error("MONGODB_DB is required");

    client = new MongoClient(uri);
    await client.connect();

    db = client.db(dbName);

    console.log(`[mongo] Connected to ${uri} / db=${dbName}`);

    return db;
}

function getDb() {
    if (!db) {
        throw new Error("MongoDB is not connected. Call connectMongo() first.");
    }
    return db;
}

async function closeMongo() {
    if (client) {
        await client.close();
        client = undefined;
        db = undefined;
    }
}

module.exports = { connectMongo, getDb, closeMongo };
