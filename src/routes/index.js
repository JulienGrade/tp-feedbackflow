const { healthRouter } = require("./health.routes");
const { feedbackRouter } = require("./feedback.routes");

function registerRoutes(app) {
    app.use("/api", healthRouter);
    app.use("/api", feedbackRouter);
}

module.exports = { registerRoutes };
