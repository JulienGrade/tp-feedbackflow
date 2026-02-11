import { state } from "./state.js";
import { parseTagsInput, updateSortBadge } from "./utils.js";
import { postJson } from "./api.js";
import { fetchFeedbacks } from "./list.js";
import { initModalEvents, openFeedbackModal } from "./modal.js";

// ===== Filters =====
function readFiltersIntoState() {
    const typeEl = document.getElementById("type");
    const statusEl = document.getElementById("status");
    const qEl = document.getElementById("q");

    state.type = typeEl ? typeEl.value : "";
    state.status = statusEl ? statusEl.value : "";
    state.q = qEl ? qEl.value.trim() : "";
}

function applyFilters() {
    readFiltersIntoState();
    updateSortBadge();
    state.page = 1;
    fetchFeedbacks();
}

function resetFilters() {
    const typeEl = document.getElementById("type");
    const statusEl = document.getElementById("status");
    const qEl = document.getElementById("q");

    if (typeEl) typeEl.value = "";
    if (statusEl) statusEl.value = "";
    if (qEl) qEl.value = "";

    state.type = "";
    state.status = "";
    state.q = "";
    state.page = 1;

    updateSortBadge();
    fetchFeedbacks();
}

// ===== Create =====
function setCreateMsg(text) {
    const el = document.getElementById("createMsg");
    if (el) el.textContent = text;
}

async function createFeedbackFromForm() {
    const typeEl = document.getElementById("newType");
    const titleEl = document.getElementById("newTitle");
    const descEl = document.getElementById("newDescription");
    const tagsEl = document.getElementById("newTags");

    const type = typeEl ? typeEl.value : "bug";
    const title = titleEl ? titleEl.value.trim() : "";
    const description = descEl ? descEl.value.trim() : "";
    const tags = parseTagsInput(tagsEl ? tagsEl.value : "");

    if (title.length < 3) {
        setCreateMsg("Le titre doit faire au moins 3 caractères.");
        return;
    }

    setCreateMsg("Création en cours...");

    try {
        await postJson("/api/feedbacks", {
            type,
            title,
            description,
            tags,
            metadata: { device: "desktop", locale: "fr-FR" }
        });

        setCreateMsg("Feedback créé ✅");
        if (titleEl) titleEl.value = "";
        if (descEl) descEl.value = "";
        if (tagsEl) tagsEl.value = "";

        state.page = 1;
        await fetchFeedbacks();
    } catch (err) {
        console.error(err);
        setCreateMsg("Erreur lors de la création.");
    }
}

// ===== Events =====
function initEvents() {
    const btnSearch = document.getElementById("btnSearch");
    const btnReset = document.getElementById("btnReset");
    const btnRefresh = document.getElementById("btnRefresh");
    const btnPrev = document.getElementById("btnPrev");
    const btnNext = document.getElementById("btnNext");

    if (btnSearch) btnSearch.addEventListener("click", applyFilters);
    if (btnReset) btnReset.addEventListener("click", resetFilters);
    if (btnRefresh) btnRefresh.addEventListener("click", () => fetchFeedbacks());

    const typeEl = document.getElementById("type");
    const statusEl = document.getElementById("status");
    const qEl = document.getElementById("q");

    if (typeEl) typeEl.addEventListener("change", applyFilters);
    if (statusEl) statusEl.addEventListener("change", applyFilters);

    if (qEl) {
        qEl.addEventListener("keydown", (e) => {
            if (e.key === "Enter") applyFilters();
        });
    }

    if (btnPrev) {
        btnPrev.addEventListener("click", () => {
            if (state.page > 1) {
                state.page -= 1;
                fetchFeedbacks();
            }
        });
    }

    if (btnNext) {
        btnNext.addEventListener("click", () => {
            if (state.page < state.pages) {
                state.page += 1;
                fetchFeedbacks();
            }
        });
    }

    const btnCreate = document.getElementById("btnCreateFeedback");
    if (btnCreate) btnCreate.addEventListener("click", createFeedbackFromForm);

    const listEl = document.getElementById("list");
    if (listEl) {
        listEl.addEventListener("click", async (e) => {
            const btn = e.target.closest('button[data-action="open"]');
            if (!btn) return;

            try {
                const id = btn.getAttribute("data-id");
                await openFeedbackModal(id, () => fetchFeedbacks());
            } catch (err) {
                console.error(err);
            }
        });
    }
}

// ===== Boot =====
initModalEvents(() => fetchFeedbacks());
initEvents();
updateSortBadge();
fetchFeedbacks();
