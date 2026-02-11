import {
    actor,
    currentModalId,
    currentModalItem,
    setCurrentModalId,
    setCurrentModalItem
} from "./state.js";

import { TYPE_LABELS_FR, STATUS_LABELS_FR } from "./labels.fr.js";
import { escapeHtml, formatDateFr, canEditInUi } from "./utils.js";
import { postJson, patchJson, deleteReq, postNoBody, loadFeedbackDetail } from "./api.js";

let onAfterChange = null; // callback to refresh list, etc.

function setActionMsg(text) {
    const el = document.getElementById("modalActionMsg");
    if (el) el.textContent = text;
}
function setTagMsg(text) {
    const el = document.getElementById("tagMsg");
    if (el) el.textContent = text;
}
function setEditMsg(text) {
    const el = document.getElementById("editMsg");
    if (el) el.textContent = text;
}

function openModal() {
    const overlay = document.getElementById("modalOverlay");
    if (overlay) overlay.classList.remove("hidden");
}

function closeModal() {
    const overlay = document.getElementById("modalOverlay");
    if (overlay) overlay.classList.add("hidden");
    setCurrentModalId(null);
    setCurrentModalItem(null);
}

function renderComments(comments) {
    if (!comments || comments.length === 0) {
        return `<p class="text-sm text-slate-600">Aucun commentaire.</p>`;
    }

    const canDelete = (c) => actor.role === "admin" || (actor.userId && c.userId === actor.userId);

    return comments
        .slice()
        .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
        .map((c) => {
            const date = formatDateFr(c.createdAt);

            const deleteBtn = canDelete(c)
                ? `
          <button
            class="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 active:bg-slate-100"
            data-action="delete-comment"
            data-comment-id="${escapeHtml(c._id)}"
            type="button"
            title="Supprimer le commentaire"
          >
            🗑️
          </button>
        `
                : "";

            return `
        <div class="rounded-xl border border-slate-200 bg-slate-50 p-2">
          <div class="flex items-start justify-between gap-2">
            <p class="text-xs text-slate-500">${escapeHtml(c.userId)} • ${escapeHtml(date)}</p>
            ${deleteBtn}
          </div>
          <p class="mt-1 text-sm text-slate-800">${escapeHtml(c.message)}</p>
        </div>
      `;
        })
        .join("");
}

function renderHistory(history) {
    if (!history || history.length === 0) {
        return `<p class="text-sm text-slate-600">Aucun historique.</p>`;
    }
    return history
        .slice()
        .sort((a, b) => new Date(a.at) - new Date(b.at))
        .map((h) => {
            const date = formatDateFr(h.at);
            const actorLabel = h.role === "admin" ? "Admin" : "Utilisateur";
            return `
        <div class="rounded-xl border border-slate-200 bg-white p-2">
          <p class="text-xs text-slate-500">${escapeHtml(date)} • ${escapeHtml(actorLabel)}</p>
          <p class="mt-1 text-sm text-slate-800">${escapeHtml(h.action)}</p>
        </div>
      `;
        })
        .join("");
}

function renderTagPills(tags, editable) {
    if (!tags || tags.length === 0) return `<span class="text-xs text-slate-500">Aucun tag</span>`;
    return tags
        .map((t) => {
            const safe = escapeHtml(t);
            if (!editable) {
                return `<span class="text-xs px-2 py-1 rounded-lg border border-slate-200 bg-white text-slate-700">${safe}</span>`;
            }

            return `
        <span class="group inline-flex items-center gap-2 text-xs px-2 py-1 rounded-lg border border-slate-200 bg-white text-slate-700">
          ${safe}
          <button
            class="rounded-md px-1 py-0.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100"
            data-action="remove-tag"
            data-tag="${safe}"
            title="Retirer"
            type="button"
          >
            ✕
          </button>
        </span>
      `;
        })
        .join("");
}

function fillModal(item) {
    setCurrentModalItem(item);

    const typeLabel = TYPE_LABELS_FR[item.type] || item.type;
    const statusLabel = STATUS_LABELS_FR[item.status] || item.status;

    const up = item.votes?.up?.length || 0;
    const down = item.votes?.down?.length || 0;

    const metaEl = document.getElementById("modalMeta");
    const titleEl = document.getElementById("modalTitle");
    const typeEl = document.getElementById("modalType");
    const statusEl = document.getElementById("modalStatus");
    const votesEl = document.getElementById("modalVotes");

    if (metaEl) metaEl.textContent = `Créé le ${formatDateFr(item.createdAt)} • ${item.userId || "—"}`;
    if (titleEl) titleEl.textContent = item.title || "—";
    if (typeEl) typeEl.textContent = typeLabel;
    if (statusEl) statusEl.textContent = statusLabel;
    if (votesEl) votesEl.textContent = `👍 ${up} • 👎 ${down}`;

    const editType = document.getElementById("editType");
    const editTitle = document.getElementById("editTitle");
    const editDesc = document.getElementById("editDescription");
    if (editType) editType.value = item.type || "bug";
    if (editTitle) editTitle.value = item.title || "";
    if (editDesc) editDesc.value = item.description || "";

    const editable = canEditInUi(item);
    if (editType) editType.disabled = !editable;
    if (editTitle) editTitle.disabled = !editable;
    if (editDesc) editDesc.disabled = !editable;

    const tagsEl = document.getElementById("modalTags");
    if (tagsEl) tagsEl.innerHTML = renderTagPills(item.tags || [], editable);

    const commentsEl = document.getElementById("modalComments");
    const historyEl = document.getElementById("modalHistory");
    if (commentsEl) commentsEl.innerHTML = renderComments(item.comments || []);
    if (historyEl) historyEl.innerHTML = renderHistory(item.history || []);

    const adminBox = document.getElementById("adminStatusBox");
    if (adminBox) {
        if (actor.role === "admin") adminBox.classList.remove("hidden");
        else adminBox.classList.add("hidden");
    }

    const adminDanger = document.getElementById("adminDangerBox");
    if (adminDanger) {
        if (actor.role === "admin") adminDanger.classList.remove("hidden");
        else adminDanger.classList.add("hidden");
    }

    const selectStatus = document.getElementById("selectStatus");
    if (selectStatus) selectStatus.value = item.status || "open";

    setActionMsg("—");
    setTagMsg(editable ? "—" : "Non autorisé (admin ou propriétaire).");
    setEditMsg(editable ? "—" : "Non autorisé (admin ou propriétaire).");
}

async function refreshModalAndRunAfterChange() {
    if (!currentModalId) return;
    const updated = await loadFeedbackDetail(currentModalId);
    fillModal(updated);
    if (typeof onAfterChange === "function") onAfterChange();
}

// ===== Actions =====
async function handleAddComment() {
    try {
        if (!currentModalId) return;

        const input = document.getElementById("commentMessage");
        const message = input ? input.value.trim() : "";
        if (!message) {
            setActionMsg("Veuillez écrire un commentaire.");
            return;
        }

        setActionMsg("Envoi...");
        await postJson(`/api/feedbacks/${encodeURIComponent(currentModalId)}/comments`, { message });

        if (input) input.value = "";
        setActionMsg("Commentaire ajouté ✅");
        await refreshModalAndRunAfterChange();
    } catch (err) {
        console.error(err);
        setActionMsg("Erreur lors de l’ajout du commentaire.");
    }
}

async function handleVoteUp() {
    try {
        if (!currentModalId) return;
        setActionMsg("Vote en cours...");
        await postNoBody(`/api/feedbacks/${encodeURIComponent(currentModalId)}/votes/up`);
        setActionMsg("Vote 👍 enregistré ✅");
        await refreshModalAndRunAfterChange();
    } catch (err) {
        console.error(err);
        setActionMsg("Erreur lors du vote 👍.");
    }
}

async function handleVoteDown() {
    try {
        if (!currentModalId) return;
        setActionMsg("Vote en cours...");
        await postNoBody(`/api/feedbacks/${encodeURIComponent(currentModalId)}/votes/down`);
        setActionMsg("Vote 👎 enregistré ✅");
        await refreshModalAndRunAfterChange();
    } catch (err) {
        console.error(err);
        setActionMsg("Erreur lors du vote 👎.");
    }
}

async function handleSaveStatus() {
    try {
        if (!currentModalId) return;

        if (actor.role !== "admin") {
            setActionMsg("Action réservée aux administrateurs.");
            return;
        }

        const select = document.getElementById("selectStatus");
        const status = select ? select.value : "";
        if (!status) return;

        setActionMsg("Mise à jour du statut...");
        await patchJson(`/api/feedbacks/${encodeURIComponent(currentModalId)}/status`, { status });
        setActionMsg("Statut mis à jour ✅");
        await refreshModalAndRunAfterChange();
    } catch (err) {
        console.error(err);
        setActionMsg("Erreur lors de la mise à jour du statut.");
    }
}

async function handleSaveEdit() {
    try {
        if (!currentModalId || !currentModalItem) return;

        if (!canEditInUi(currentModalItem)) {
            setEditMsg("Non autorisé.");
            return;
        }

        const editType = document.getElementById("editType");
        const editTitle = document.getElementById("editTitle");
        const editDesc = document.getElementById("editDescription");

        const payload = {
            type: editType ? editType.value : currentModalItem.type,
            title: editTitle ? editTitle.value.trim() : currentModalItem.title,
            description: editDesc ? editDesc.value.trim() : currentModalItem.description
        };

        if (!payload.title || payload.title.length < 3) {
            setEditMsg("Le titre doit faire au moins 3 caractères.");
            return;
        }

        setEditMsg("Enregistrement...");
        await patchJson(`/api/feedbacks/${encodeURIComponent(currentModalId)}`, payload);
        setEditMsg("Modifications enregistrées ✅");
        await refreshModalAndRunAfterChange();
    } catch (err) {
        console.error(err);
        setEditMsg("Erreur lors de l’enregistrement.");
    }
}

async function handleAddTag() {
    try {
        if (!currentModalId || !currentModalItem) return;

        if (!canEditInUi(currentModalItem)) {
            setTagMsg("Non autorisé.");
            return;
        }

        const input = document.getElementById("tagInput");
        const tag = input ? input.value.trim() : "";
        if (!tag) {
            setTagMsg("Veuillez saisir un tag.");
            return;
        }

        setTagMsg("Ajout...");
        await postJson(`/api/feedbacks/${encodeURIComponent(currentModalId)}/tags`, { tag });
        if (input) input.value = "";
        setTagMsg("Tag ajouté ✅");
        await refreshModalAndRunAfterChange();
    } catch (err) {
        console.error(err);
        setTagMsg("Erreur lors de l’ajout du tag.");
    }
}

async function handleRemoveTag(tag) {
    try {
        if (!currentModalId || !currentModalItem) return;

        if (!canEditInUi(currentModalItem)) {
            setTagMsg("Non autorisé.");
            return;
        }

        setTagMsg("Suppression...");
        await deleteReq(`/api/feedbacks/${encodeURIComponent(currentModalId)}/tags/${encodeURIComponent(tag)}`);
        setTagMsg("Tag retiré ✅");
        await refreshModalAndRunAfterChange();
    } catch (err) {
        console.error(err);
        setTagMsg("Erreur lors de la suppression du tag.");
    }
}

async function handleDeleteFeedback() {
    try {
        if (!currentModalId) return;

        if (actor.role !== "admin") {
            setActionMsg("Action réservée aux administrateurs.");
            return;
        }

        const ok = window.confirm("Confirmer la suppression définitive de ce feedback ?");
        if (!ok) return;

        setActionMsg("Suppression...");
        await deleteReq(`/api/feedbacks/${encodeURIComponent(currentModalId)}`);
        setActionMsg("Supprimé ✅");

        closeModal();
        if (typeof onAfterChange === "function") onAfterChange();
    } catch (err) {
        console.error(err);
        setActionMsg("Erreur lors de la suppression.");
    }
}

async function handleDeleteComment(commentId) {
    try {
        if (!currentModalId) return;

        const ok = window.confirm("Supprimer ce commentaire ?");
        if (!ok) return;

        setActionMsg("Suppression du commentaire...");
        await deleteReq(`/api/feedbacks/${encodeURIComponent(currentModalId)}/comments/${encodeURIComponent(commentId)}`);
        setActionMsg("Commentaire supprimé ✅");

        await refreshModalAndRunAfterChange();
    } catch (err) {
        console.error(err);
        setActionMsg("Erreur lors de la suppression du commentaire.");
    }
}

// ===== Public API =====
export async function openFeedbackModal(id, afterChangeCb) {
    onAfterChange = afterChangeCb || null;
    setCurrentModalId(id);
    openModal();

    const metaEl = document.getElementById("modalMeta");
    if (metaEl) metaEl.textContent = "Chargement...";

    const item = await loadFeedbackDetail(id);
    fillModal(item);
}

export function initModalEvents(afterChangeCb) {
    onAfterChange = afterChangeCb || null;

    const btnCloseModal = document.getElementById("btnCloseModal");
    if (btnCloseModal) btnCloseModal.addEventListener("click", closeModal);

    const overlay = document.getElementById("modalOverlay");
    if (overlay) {
        overlay.addEventListener("click", (e) => {
            if (e.target === overlay) closeModal();
        });
    }

    const btnAddComment = document.getElementById("btnAddComment");
    if (btnAddComment) btnAddComment.addEventListener("click", handleAddComment);

    const btnVoteUp = document.getElementById("btnVoteUp");
    if (btnVoteUp) btnVoteUp.addEventListener("click", handleVoteUp);

    const btnVoteDown = document.getElementById("btnVoteDown");
    if (btnVoteDown) btnVoteDown.addEventListener("click", handleVoteDown);

    const btnSaveStatus = document.getElementById("btnSaveStatus");
    if (btnSaveStatus) btnSaveStatus.addEventListener("click", handleSaveStatus);

    const btnSaveEdit = document.getElementById("btnSaveEdit");
    if (btnSaveEdit) btnSaveEdit.addEventListener("click", handleSaveEdit);

    const btnAddTag = document.getElementById("btnAddTag");
    if (btnAddTag) btnAddTag.addEventListener("click", handleAddTag);

    const btnDeleteFeedback = document.getElementById("btnDeleteFeedback");
    if (btnDeleteFeedback) btnDeleteFeedback.addEventListener("click", handleDeleteFeedback);

    const tagsContainer = document.getElementById("modalTags");
    if (tagsContainer) {
        tagsContainer.addEventListener("click", (e) => {
            const btn = e.target.closest('button[data-action="remove-tag"]');
            if (!btn) return;
            const tag = btn.getAttribute("data-tag");
            if (!tag) return;
            handleRemoveTag(tag);
        });
    }

    const commentsContainer = document.getElementById("modalComments");
    if (commentsContainer) {
        commentsContainer.addEventListener("click", (e) => {
            const btn = e.target.closest('button[data-action="delete-comment"]');
            if (!btn) return;
            const commentId = btn.getAttribute("data-comment-id");
            if (!commentId) return;
            handleDeleteComment(commentId);
        });
    }
}
