import { actor } from "./state.js";

export async function apiFetch(url, options = {}) {
    const headers = new Headers(options.headers || {});
    headers.set("x-user-id", actor.userId);
    headers.set("x-role", actor.role);
    return fetch(url, { ...options, headers });
}

export async function readJsonOrThrow(res) {
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
        const msg = data && data.message ? data.message : `HTTP ${res.status}`;
        throw new Error(msg);
    }
    return data;
}

export async function postJson(url, body) {
    const res = await apiFetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body || {})
    });
    return readJsonOrThrow(res);
}

export async function patchJson(url, body) {
    const res = await apiFetch(url, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body || {})
    });
    return readJsonOrThrow(res);
}

export async function deleteReq(url) {
    const res = await apiFetch(url, { method: "DELETE" });
    return readJsonOrThrow(res);
}

export async function postNoBody(url) {
    const res = await apiFetch(url, { method: "POST" });
    return readJsonOrThrow(res);
}

export async function loadFeedbackDetail(id) {
    const res = await apiFetch(`/api/feedbacks/${encodeURIComponent(id)}`);
    const data = await readJsonOrThrow(res);
    return data.item;
}
