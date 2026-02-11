function errorMiddleware(err, req, res, next) {
    console.error("[error]", err);

    if (req.path.startsWith("/api")) {
        return res.status(500).json({
            error: "internal_server_error",
            message: "Something went wrong."
        });
    }

    res.status(500).send(
        `<main style="font-family:system-ui;padding:32px">
      <h1>Erreur</h1>
      <p>Une erreur est survenue.</p>
      <a href="/">Retour à l’accueil</a>
    </main>`
    );
}

module.exports = { errorMiddleware };
