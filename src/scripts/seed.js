const { MongoClient } = require("mongodb");

function randomInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pickOne(arr) {
    return arr[randomInt(0, arr.length - 1)];
}

function pickManyUnique(arr, count) {
    const copy = [...arr];
    const out = [];
    while (out.length < count && copy.length > 0) {
        const idx = randomInt(0, copy.length - 1);
        out.push(copy.splice(idx, 1)[0]);
    }
    return out;
}

function randomFromChance(chance) {
    return Math.random() < chance;
}

function isoDaysAgo(daysAgo) {
    const d = new Date();
    d.setDate(d.getDate() - daysAgo);
    return d;
}

function makeUserId() {
    const prefix = pickOne(["u", "usr", "user"]);
    return `${prefix}_${randomInt(1000, 9999)}`;
}

function makeAdminId() {
    return `admin_${randomInt(1, 9)}`;
}

const TYPES = ["bug", "idea", "question", "review"];
const STATUSES = ["open", "in_progress", "resolved", "closed"];

const TAGS = [
    "ui",
    "ux",
    "performance",
    "security",
    "billing",
    "mobile",
    "api",
    "docs",
    "onboarding",
    "notifications",
    "search",
    "accessibility",
    "integration",
    "export",
    "import"
];

const TITLES_BY_TYPE = {
    bug: [
        "Submit button does nothing on Safari",
        "Crash when opening settings page",
        "Search results not updating",
        "Notification badge stuck",
        "Slow loading on dashboard",
        "File upload fails with large images",
        "Form validation blocks valid emails"
    ],
    idea: [
        "Add dark mode scheduling",
        "Allow exporting feedbacks to CSV",
        "Introduce keyboard shortcuts",
        "Add bulk status update",
        "Provide public roadmap view",
        "Add SLA indicators on tickets",
        "Support webhooks for status changes"
    ],
    question: [
        "How to reset my password without email?",
        "Can I change language per workspace?",
        "Where is billing history located?",
        "How to invite multiple users at once?",
        "Is there an API rate limit?",
        "Can I merge duplicate feedbacks?"
    ],
    review: [
        "Great product, but onboarding could be better",
        "UI looks clean and modern",
        "Support team was very responsive",
        "Would love more integrations",
        "Performance improved a lot recently",
        "Documentation is easy to follow"
    ]
};

const DESCRIPTIONS = [
    "Observed on latest version. Steps to reproduce included below.",
    "Happens intermittently, seems related to network conditions.",
    "Reproducible 100% after clearing cache and reloading.",
    "User impact is high for daily workflows.",
    "Might be related to recent deployment changes.",
    "Expected behavior differs from current UI feedback."
];

function buildHeterogeneousMetadata(type) {
    const base = {
        device: pickOne(["desktop", "mobile", "tablet"]),
        locale: pickOne(["fr-FR", "en-US", "es-ES", "de-DE"]),
        plan: pickOne(["free", "pro", "team", "enterprise"])
    };

    if (type === "bug") {
        base.browser = pickOne(["Chrome", "Firefox", "Safari", "Edge"]);
        base.os = pickOne(["Windows", "macOS", "Linux", "iOS", "Android"]);
        base.steps = [
            "Open the app",
            "Navigate to the affected page",
            "Perform the action",
            "Observe the issue"
        ];
        if (randomFromChance(0.4)) base.errorCode = `ERR_${randomInt(100, 999)}`;
    }

    if (type === "idea") {
        base.expectedImpact = pickOne(["low", "medium", "high"]);
        base.targetUsers = pickManyUnique(
            ["students", "admins", "support", "product", "developers", "managers"],
            randomInt(1, 3)
        );
        if (randomFromChance(0.35)) base.competitor = pickOne(["Notion", "Jira", "Trello", "Linear"]);
    }

    if (type === "question") {
        base.topic = pickOne(["account", "billing", "permissions", "api", "features"]);
        if (randomFromChance(0.3)) base.screenshotProvided = true;
    }

    if (type === "review") {
        base.rating = randomInt(1, 5);
        if (randomFromChance(0.5)) base.nps = pickOne([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    }

    const customFields = {};
    if (randomFromChance(0.6)) customFields.workspaceId = `ws_${randomInt(100, 999)}`;
    if (randomFromChance(0.4)) customFields.sessionLengthSeconds = randomInt(10, 1800);
    if (randomFromChance(0.25)) customFields.featureFlags = pickManyUnique(["ff_a", "ff_b", "ff_c", "ff_newUI"], randomInt(1, 3));
    if (randomFromChance(0.2)) customFields.abTestGroup = pickOne(["A", "B", "C"]);

    return { ...base, customFields };
}

function buildComments(createdAt) {
    const count = randomInt(1, 5);
    const comments = [];
    for (let i = 0; i < count; i++) {
        comments.push({
            _id: `c_${randomInt(100000, 999999)}`,
            userId: makeUserId(),
            message: pickOne([
                "I can confirm this issue.",
                "Any update on this?",
                "Workaround: refresh the page.",
                "This impacts our team daily.",
                "Thanks for the fix!"
            ]),
            createdAt: new Date(createdAt.getTime() + randomInt(1, 72) * 3600 * 1000)
        });
    }
    return comments.sort((a, b) => a.createdAt - b.createdAt);
}

function buildVotes() {
    const upCount = randomInt(0, 30);
    const downCount = randomInt(0, 10);

    const upVoters = new Set();
    const downVoters = new Set();

    while (upVoters.size < upCount) upVoters.add(makeUserId());
    while (downVoters.size < downCount) {
        const id = makeUserId();
        if (!upVoters.has(id)) downVoters.add(id);
    }

    return {
        up: Array.from(upVoters),
        down: Array.from(downVoters)
    };
}

function buildHistory({ createdAt, status }) {
    const history = [];

    history.push({
        at: createdAt,
        action: "created",
        actorId: makeUserId(),
        role: "user",
        details: { status: "open" }
    });

    const adminActions = randomInt(0, 4);
    let currentStatus = "open";
    let t = new Date(createdAt);

    for (let i = 0; i < adminActions; i++) {
        t = new Date(t.getTime() + randomInt(6, 96) * 3600 * 1000);

        const action = pickOne(["comment_added", "tag_added", "status_changed"]);
        const actorId = makeAdminId();

        if (action === "status_changed") {
            currentStatus = pickOne(STATUSES);
            history.push({
                at: t,
                action,
                actorId,
                role: "admin",
                details: { from: history[history.length - 1].details?.status || "open", to: currentStatus }
            });
        } else if (action === "tag_added") {
            history.push({
                at: t,
                action,
                actorId,
                role: "admin",
                details: { tag: pickOne(TAGS) }
            });
        } else {
            history.push({
                at: t,
                action,
                actorId,
                role: "admin",
                details: { note: "Reviewed by support team." }
            });
        }
    }

    if (currentStatus !== status) {
        const at = new Date(t.getTime() + randomInt(1, 24) * 3600 * 1000);
        history.push({
            at,
            action: "status_changed",
            actorId: makeAdminId(),
            role: "admin",
            details: { from: currentStatus, to: status }
        });
    }

    return history.sort((a, b) => a.at - b.at);
}

function buildFeedback() {
    const type = pickOne(TYPES);

    const status = pickOne(
        type === "bug"
            ? ["open", "in_progress", "resolved", "closed", "in_progress"]
            : ["open", "in_progress", "resolved", "closed"]
    );

    const daysAgo = randomInt(0, 120);
    const createdAt = isoDaysAgo(daysAgo);

    const title = pickOne(TITLES_BY_TYPE[type]);
    const description = `${pickOne(DESCRIPTIONS)}\n\nContext: ${pickOne([
        "User reports it started after an update.",
        "Happens when switching tabs quickly.",
        "Only affects some workspaces.",
        "Seems related to permissions.",
        "Occurs on slow networks."
    ])}`;

    const tags = pickManyUnique(TAGS, randomInt(0, 5));

    const hasComments = randomFromChance(0.35);
    const comments = hasComments ? buildComments(createdAt) : [];

    const hasVotes = randomFromChance(0.7);
    const votes = hasVotes ? buildVotes() : { up: [], down: [] };

    const metadata = buildHeterogeneousMetadata(type);

    const doc = {
        userId: makeUserId(),
        type,
        status,
        title,
        description,

        tags,

        votes,
        comments,

        metadata,

        createdAt,
        updatedAt: createdAt,

        history: []
    };

    doc.history = buildHistory({ createdAt, status });

    if (doc.history.length > 0) {
        doc.updatedAt = doc.history[doc.history.length - 1].at;
    }

    return doc;
}

async function main() {
    const uri = process.env.MONGODB_URI || "mongodb://localhost:27017";
    const dbName = process.env.MONGODB_DB || "feedbackflow";

    const client = new MongoClient(uri);
    await client.connect();
    const db = client.db(dbName);

    const collectionName = "feedbacks";
    const collection = db.collection(collectionName);

    console.log(`[seed] Connected to ${uri} / db=${dbName}`);

    await collection.drop().catch(() => {});
    await db.createCollection(collectionName);

    console.log("[seed] Collection reset: feedbacks");

    await collection.createIndex({ createdAt: -1 });
    await collection.createIndex({ type: 1, status: 1, createdAt: -1 });
    await collection.createIndex({ tags: 1 });

    const total = 220;
    const docs = Array.from({ length: total }, () => buildFeedback());

    const result = await collection.insertMany(docs);

    console.log(`[seed] Inserted ${result.insertedCount} feedbacks`);
    console.log("[seed] Done.");

    await client.close();
}

main().catch((err) => {
    console.error("[seed] Failed:", err);
    process.exit(1);
});
