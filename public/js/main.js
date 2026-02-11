import { updateSortBadge } from "./utils.js";
import { fetchFeedbacks } from "./list.js";
import { initModalEvents, openFeedbackModal } from "./modal.js";
import { initFilters, initPager } from "./filters.js";
import { initCreate } from "./create.js";

function initOpenModalFromList() {
    const listEl = document.getElementById("list");
    if (!listEl) return;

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

// Boot
initModalEvents(() => fetchFeedbacks());
initFilters(fetchFeedbacks);
initPager(fetchFeedbacks);
initCreate(fetchFeedbacks);
initOpenModalFromList();

updateSortBadge();
fetchFeedbacks();
