const ALLOWED_TYPES = new Set(["bug", "idea", "question", "review"]);
const ALLOWED_STATUSES = new Set(["open", "in_progress", "resolved", "closed"]);

module.exports = { ALLOWED_TYPES, ALLOWED_STATUSES };
