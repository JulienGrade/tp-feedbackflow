const { connectMongo, closeMongo, getDb } = require("../db/mongo");
const { ObjectId } = require("mongodb");
const crypto = require("crypto");

function env(name, fallback) {
    const v = process.env[name];
    return v && String(v).trim().length ? String(v).trim() : fallback;
}

function rand(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pick(arr) {
    return arr[rand(0, arr.length - 1)];
}

function randomUser() {
    return `user_${rand(1000, 9999)}`;
}

function randomAdmin() {
    return `admin_${rand(1, 5)}`;
}

function nowMinus(days) {
    const d = new Date();
    d.setDate(d.getDate() - days);
    return d;
}

const TYPES = ["bug", "idea", "question", "review"];
const STATUSES = ["open", "in_progress", "resolved", "closed"];
const TAG_POOL = [
    "ui",
    "ux",
    "performance",
    "security",
    "billing",
    "mobile",
    "desktop",
    "accessibility",
    "onboarding",
    "api"
];

function randomTags() {
    const count = rand(0, 5);
    const tags = new Set();
    for (let i = 0; i < count; i++) tags.add(pick(TAG_POOL));
    return Array.from(tags);
}

function randomMetadata() {
    const base = {
        device: pick(["desktop", "mobile", "tablet"]),
        locale: pick(["fr-FR", "en-US", "de-DE"])
    };

    if (Math.random() > 0.5) base.plan = pick(["free", "pro", "enterprise"]);
    if (Math.random() > 0.6) base.browser = pick(["chrome", "firefox", "safari"]);
    if (Math.random() > 0.7) base.experiment = `exp_${rand(1, 4)}`;

    return base;
}

function randomCustomFields() {
    const fields = {};

    if (Math.random() > 0.5) fields.priority = pick(["low", "medium", "high"]);
    if (Math.random() > 0.5) fields.impactScore = rand(1, 100);
    if (Math.random() > 0.6) fields.customerTier = pick(["A", "B", "C"]);
    if (Math.random() > 0.7) fields.sessionLengthSeconds = rand(30, 5000);

    return fields;
}

function buildHistory(baseDate, userId, status) {
    const history = [
        {
            at: baseDate,
            action: "created",
            actorId: userId,
            role: "user",
            details: { status: "open" }
        }
    ];

    if (status !== "open") {
        history.push({
            at: new Date(baseDate.getTime() + rand(1, 5) * 86400000),
            action: "status_changed",
            actorId: randomAdmin(),
            role: "admin",
            details: { from: "open", to: status }
        });
    }

    return history;
}

async function seed() {
    const uri = env("MONGODB_URI", "mongodb://localhost:27017");
    const dbName = env("MONGODB_DB", "feedbackflow");

    await connectMongo({ uri, dbName });
    const db = getDb();
    const collection = db.collection("feedbacks");

    console.log("Resetting collection...");
    await collection.deleteMany({});

    const TOTAL = 250;
    const docs = [];

    for (let i = 0; i < TOTAL; i++) {
        const type = pick(TYPES);
        const status = pick(STATUSES);
        const userId = randomUser();
        const createdAt = nowMinus(rand(0, 90));

        const comments = [];
        const commentCount = rand(0, 4);

        for (let c = 0; c < commentCount; c++) {
            comments.push({
                _id: `c_${crypto.randomUUID()}`,
                userId: randomUser(),
                message: `Commentaire exemple ${c + 1}`,
                createdAt: new Date(createdAt.getTime() + rand(1, 10) * 3600000)
            });
        }

        const votesUp = Array.from({ length: rand(0, 15) }, randomUser);
        const votesDown = Array.from({ length: rand(0, 5) }, randomUser);

        docs.push({
            _id: new ObjectId(),
            userId,
            type,
            status,
            title: `Sample ${type} feedback #${i + 1}`,
            description: `Description détaillée pour ${type} #${i + 1}.`,
            tags: randomTags(),
            votes: { up: votesUp, down: votesDown },
            comments,
            metadata: randomMetadata(),
            customFields: randomCustomFields(),
            createdAt,
            updatedAt: createdAt,
            history: buildHistory(createdAt, userId, status)
        });
    }

    await collection.insertMany(docs);
    console.log(`Inserted ${docs.length} feedbacks.`);

    await closeMongo();
}

seed()
    .then(() => {
        console.log("Seed done.");
        process.exit(0);
    })
    .catch(async (err) => {
        console.error("Seed failed:", err);
        await closeMongo();
        process.exit(1);
    });
