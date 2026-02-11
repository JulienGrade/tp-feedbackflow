const { healthRouter } = require("./health.routes");

function registerRoutes(app) {
    app.use("/api", healthRouter);
}

module.exports = { registerRoutes };