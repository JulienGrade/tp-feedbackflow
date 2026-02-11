import { updateSortBadge } from "./utils.js";
import { fetchFeedbacks } from "./list.js";
import { initModalEvents, openFeedbackModal } from "./modal.js";
import { initFilters, initPager } from "./filters.js";
import { initCreate } from "./create.js";
import { actor, setActorRole } from "./state.js";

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

function updateRoleUI() {
    const badge = document.getElementById("roleBadge");
    const btn = document.getElementById("btnToggleRole");

    if (!badge || !btn) return;

    if (actor.role === "admin") {
        badge.textContent = "Mode : Admin";
        badge.classList.add("bg-emerald-50", "border-emerald-200", "text-emerald-700");
        btn.textContent = "Passer en Utilisateur";
    } else {
        badge.textContent = "Mode : Utilisateur";
        badge.classList.remove("bg-emerald-50", "border-emerald-200", "text-emerald-700");
        btn.textContent = "Passer en Admin";
    }
}
function initRoleToggle(fetchFeedbacks) {
    const btn = document.getElementById("btnToggleRole");
    if (!btn) return;

    btn.addEventListener("click", () => {
        if (actor.role === "admin") {
            setActorRole("user");
        } else {
            setActorRole("admin");
        }

        updateRoleUI();
        fetchFeedbacks();
    });
}


// Boot
initModalEvents(() => fetchFeedbacks());
initFilters(fetchFeedbacks);
initPager(fetchFeedbacks);
initCreate(fetchFeedbacks);
initOpenModalFromList();
initRoleToggle(fetchFeedbacks);

updateRoleUI();
updateSortBadge();
fetchFeedbacks();
