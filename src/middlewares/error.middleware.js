function notFound(req, res) {
    res.status(404).json({
        error: "not_found",
        message: "Route not found."
    });
}

function errorHandler(err, req, res, next) {
    const statusCode = Number(err.statusCode || err.status || 500);

    const payload = {
        error: err.code || "internal_error",
        message: err.message || "Internal server error."
    };

    const isProd = process.env.NODE_ENV === "production";

    console.error("[error]", {
        statusCode,
        error: payload.error,
        message: payload.message,
        method: req.method,
        path: req.originalUrl
    });

    if (!isProd && err.stack) {
        payload.stack = err.stack;
    }

    res.status(statusCode).json(payload);
}

module.exports = { notFound, errorHandler };
