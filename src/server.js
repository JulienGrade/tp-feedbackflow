const { createApp } = require("./app");
const { connectMongo, closeMongo } = require("./db/mongo");

const PORT = process.env.PORT || 3000;

async function start() {
    const app = createApp();

    const MONGODB_URI = process.env.MONGODB_URI || "mongodb://localhost:27017";
    const MONGODB_DB = process.env.MONGODB_DB || "feedbackflow";

    await connectMongo({ uri: MONGODB_URI, dbName: MONGODB_DB });

    const server = app.listen(PORT, () => {
        console.log(`[server] Listening on http://localhost:${PORT}`);
    });

    const shutdown = async () => {
        console.log("[server] Shutting down...");
        server.close(async () => {
            await closeMongo();
            process.exit(0);
        });
    };

    process.on("SIGINT", shutdown);
    process.on("SIGTERM", shutdown);
}

start().catch((err) => {
    console.error("[server] Failed to start:", err);
    process.exit(1);
});
