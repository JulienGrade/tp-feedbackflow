function actorMiddleware(req, res, next) {
    const userId = req.header("x-user-id") || "user_0000";
    const role = req.header("x-role") || "user"; // "user" | "admin"

    req.actor = { userId: String(userId), role: String(role) };
    next();
}

module.exports = { actorMiddleware };
