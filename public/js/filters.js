import { state } from "./state.js";
import { updateSortBadge } from "./utils.js";

function readFiltersIntoState() {
    const typeEl = document.getElementById("type");
    const statusEl = document.getElementById("status");
    const qEl = document.getElementById("q");

    state.type = typeEl ? typeEl.value : "";
    state.status = statusEl ? statusEl.value : "";
    state.q = qEl ? qEl.value.trim() : "";
}

export function initFilters(fetchFeedbacks) {
    const btnSearch = document.getElementById("btnSearch");
    const btnReset = document.getElementById("btnReset");
    const btnRefresh = document.getElementById("btnRefresh");

    const typeEl = document.getElementById("type");
    const statusEl = document.getElementById("status");
    const qEl = document.getElementById("q");

    const apply = () => {
        readFiltersIntoState();
        updateSortBadge();
        state.page = 1;
        fetchFeedbacks();
    };

    const reset = () => {
        if (typeEl) typeEl.value = "";
        if (statusEl) statusEl.value = "";
        if (qEl) qEl.value = "";

        state.type = "";
        state.status = "";
        state.q = "";
        state.page = 1;

        updateSortBadge();
        fetchFeedbacks();
    };

    if (btnSearch) btnSearch.addEventListener("click", apply);
    if (btnReset) btnReset.addEventListener("click", reset);
    if (btnRefresh) btnRefresh.addEventListener("click", () => fetchFeedbacks());

    if (typeEl) typeEl.addEventListener("change", apply);
    if (statusEl) statusEl.addEventListener("change", apply);

    if (qEl) {
        qEl.addEventListener("keydown", (e) => {
            if (e.key === "Enter") apply();
        });
    }

    return { apply, reset };
}

export function initPager(fetchFeedbacks) {
    const btnPrev = document.getElementById("btnPrev");
    const btnNext = document.getElementById("btnNext");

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
}
