const path = require("path");
const express = require("express");
const { registerRoutes } = require("./routes");
const { errorMiddleware } = require("./middlewares/error.middleware");
const { actorMiddleware } = require("./middlewares/actor.middleware");

function createApp() {
    const app = express();

    app.use(express.json());

    app.use("/public", express.static(path.join(process.cwd(), "public")));

    app.get("/", (req, res) => {
        res.sendFile(path.join(process.cwd(), "views", "index.html"));
    });

    app.use("/api", actorMiddleware);

    registerRoutes(app);

    app.use("/api", (req, res) => {
        res.status(404).json({
            error: "route_not_found",
            message: "This API route does not exist."
        });
    });

    app.use((req, res) => {
        res.status(404).send(
            `<main style="font-family:system-ui;padding:32px">
        <h1>404</h1>
        <p>Page introuvable.</p>
        <a href="/">Retour à l’accueil</a>
      </main>`
        );
    });

    app.use(errorMiddleware);

    return app;
}

module.exports = { createApp };
