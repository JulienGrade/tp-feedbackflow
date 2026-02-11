import { state } from "./state.js";
import { parseTagsInput } from "./utils.js";
import { postJson } from "./api.js";

function setCreateMsg(text) {
    const el = document.getElementById("createMsg");
    if (el) el.textContent = text;
}

export function initCreate(fetchFeedbacks) {
    const btnCreate = document.getElementById("btnCreateFeedback");
    if (!btnCreate) return;

    btnCreate.addEventListener("click", async () => {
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
    });
}
