const path = require("path");
const express = require("express");
const { registerRoutes } = require("./routes");

function createApp() {
    const app = express();

    // Debug marker: if you don't see this in terminal, you're not running this file
    console.log("[app] createApp() loaded");

    app.use(express.json());

    // Static assets
    app.use("/public", express.static(path.join(process.cwd(), "public")));

    // UI (French)
    app.get("/", (req, res) => {
        res.sendFile(path.join(process.cwd(), "views", "index.html"));
    });

    // API routes
    registerRoutes(app);

    // API 404 (English) - must be AFTER registerRoutes
    app.use("/api", (req, res) => {
        res.status(404).json({
            error: "route_not_found",
            message: "This API route does not exist."
        });
    });

    // UI 404 (French)
    app.use((req, res) => {
        res.status(404).send(
            `<main style="font-family:system-ui;padding:32px">
        <h1>404</h1>
        <p>Page introuvable.</p>
        <a href="/">Retour à l’accueil</a>
      </main>`
        );
    });

    return app;
}

module.exports = { createApp };
