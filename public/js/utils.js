import { state, actor } from "./state.js";

export function escapeHtml(str) {
    return String(str)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");
}

export function formatDateFr(isoOrDate) {
    const d = new Date(isoOrDate);
    if (Number.isNaN(d.getTime())) return "—";
    return d.toLocaleDateString("fr-FR", { year: "numeric", month: "short", day: "2-digit" });
}

export function parseTagsInput(value) {
    return String(value || "")
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);
}

export function canEditInUi(item) {
    if (!item) return false;
    if (actor.role === "admin") return true;
    return actor.userId && item.userId && actor.userId === item.userId;
}

export function updateSortBadge() {
    const el = document.getElementById("sortBadge");
    if (!el) return;
    el.textContent = state.q && state.q.length > 0 ? "Tri : pertinence" : "Tri : récent";
}

export function buildQueryParams() {
    const params = new URLSearchParams();
    params.set("page", String(state.page));
    params.set("limit", String(state.limit));
    if (state.type) params.set("type", state.type);
    if (state.status) params.set("status", state.status);
    if (state.q) params.set("q", state.q);
    return params.toString();
}
