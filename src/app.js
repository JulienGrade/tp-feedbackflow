const path = require("path");
const express = require("express");
const { registerRoutes } = require("./routes");
const { actorMiddleware } = require("./middlewares/actor.middleware");
const { notFound, errorHandler } = require("./middlewares/error.middleware");

function createApp() {
    const app = express();

    app.use(express.json());

    app.use("/public", express.static(path.join(__dirname, "..", "public")));

    app.get("/", (req, res) => {
        res.sendFile(path.join(__dirname, "..", "views", "index.html"));
    });

    app.use("/api", actorMiddleware);

    registerRoutes(app);

    app.use("/api", notFound);

    app.use((req, res) => {
        res.status(404).send(
            `<main style="font-family:system-ui;padding:32px">
        <h1>404</h1>
        <p>Page introuvable.</p>
        <a href="/">Retour à l’accueil</a>
      </main>`
        );
    });

    app.use(errorHandler);

    return app;
}

module.exports = { createApp };
