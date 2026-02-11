// ===== State =====
const state = {
    type: "",
    status: "",
    q: "",
    page: 1,
    limit: 12,
    pages: 1,
    total: 0
};

// Simulated actor (sent to API headers)
const actor = {
    userId: localStorage.getItem("ff_userId") || "user_1234",
    role: localStorage.getItem("ff_role") || "user" // "user" or "admin"
};

let currentModalId = null;
let currentModalItem = null;

// ===== FR labels (UI) =====
const TYPE_LABELS_FR = {
    bug: "Bug",
    idea: "Idée",
    question: "Question",
    review: "Avis"
};

const STATUS_LABELS_FR = {
    open: "Ouvert",
    in_progress: "En cours",
    resolved: "Résolu",
    closed: "Fermé"
};

// ===== Utils =====
function escapeHtml(str) {
    return String(str)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");
}

function formatDateFr(isoOrDate) {
    const d = new Date(isoOrDate);
    if (Number.isNaN(d.getTime())) return "—";
    return d.toLocaleDateString("fr-FR", { year: "numeric", month: "short", day: "2-digit" });
}

function buildQueryParams() {
    const params = new URLSearchParams();
    params.set("page", String(state.page));
    params.set("limit", String(state.limit));
    if (state.type) params.set("type", state.type);
    if (state.status) params.set("status", state.status);
    if (state.q) params.set("q", state.q);
    return params.toString();
}

function parseTagsInput(value) {
    return String(value || "")
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);
}

function canEditInUi(item) {
    if (!item) return false;
    if (actor.role === "admin") return true;
    return actor.userId && item.userId && actor.userId === item.userId;
}

function updateSortBadge() {
    const el = document.getElementById("sortBadge");
    if (!el) return;

    if (state.q && state.q.length > 0) {
        el.textContent = "Tri : pertinence";
    } else {
        el.textContent = "Tri : récent";
    }
}

// ===== API helpers (headers) =====
async function apiFetch(url, options = {}) {
    const headers = new Headers(options.headers || {});
    headers.set("x-user-id", actor.userId);
    headers.set("x-role", actor.role);
    return fetch(url, { ...options, headers });
}

async function readJsonOrThrow(res) {
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
        const msg = data && data.message ? data.message : `HTTP ${res.status}`;
        throw new Error(msg);
    }
    return data;
}

async function postJson(url, body) {
    const res = await apiFetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body || {})
    });
    return readJsonOrThrow(res);
}

async function patchJson(url, body) {
    const res = await apiFetch(url, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body || {})
    });
    return readJsonOrThrow(res);
}

async function deleteReq(url) {
    const res = await apiFetch(url, { method: "DELETE" });
    return readJsonOrThrow(res);
}

async function postNoBody(url) {
    const res = await apiFetch(url, { method: "POST" });
    return readJsonOrThrow(res);
}

// ===== Rendering =====
function badgeHtmlForStatus(status) {
    const label = STATUS_LABELS_FR[status] || status;
    return `<span class="text-xs px-2.5 py-1 rounded-full border border-slate-200 bg-slate-50 text-slate-700">${escapeHtml(
        label
    )}</span>`;
}

function renderCard(item) {
    const typeLabel = TYPE_LABELS_FR[item.type] || item.type;
    const title = escapeHtml(item.title || "Untitled");
    const createdAt = formatDateFr(item.createdAt);
    const tags = Array.isArray(item.tags) ? item.tags : [];

    const tagsHtml =
        tags.length > 0
            ? tags
                .slice(0, 4)
                .map(
                    (t) =>
                        `<span class="text-xs px-2 py-1 rounded-lg border border-slate-200 bg-white text-slate-700">${escapeHtml(
                            t
                        )}</span>`
                )
                .join("")
            : `<span class="text-xs text-slate-500">Aucun tag</span>`;

    return `
    <article class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm hover:shadow-md transition-shadow">
      <div class="flex items-start justify-between gap-3">
        <div>
          <p class="text-xs text-slate-500">Type : <span class="font-semibold text-slate-900">${escapeHtml(
        typeLabel
    )}</span></p>
          <h3 class="mt-1 text-sm font-semibold text-slate-900">${title}</h3>
          <p class="mt-2 text-xs text-slate-500">Créé le ${escapeHtml(createdAt)}</p>
        ${
            typeof item.score === "number"
                ? `<p class="mt-1 text-[11px] text-slate-400">Pertinence : ${item.score.toFixed(2)}</p>`
                : ""
        }
        </div>
        ${badgeHtmlForStatus(item.status)}
      </div>

      <div class="mt-3 flex flex-wrap gap-2">
        ${tagsHtml}
      </div>

      <div class="mt-4 flex items-center justify-end">
        <button
          class="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold shadow-sm hover:bg-slate-50 active:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-slate-300"
          data-action="open"
          data-id="${escapeHtml(item._id)}"
        >
          Détail
        </button>
      </div>
    </article>
  `;
}

function setLoading(isLoading) {
    const resultsInfo = document.getElementById("resultsInfo");
    if (!resultsInfo) return;
    if (isLoading) resultsInfo.textContent = "Chargement...";
}

function updatePager() {
    const btnPrev = document.getElementById("btnPrev");
    const btnNext = document.getElementById("btnNext");
    const pageInfo = document.getElementById("pageInfo");
    const resultsInfo = document.getElementById("resultsInfo");

    if (btnPrev) btnPrev.disabled = state.page <= 1;
    if (btnNext) btnNext.disabled = state.page >= state.pages;

    if (pageInfo) pageInfo.textContent = `${state.page} / ${state.pages}`;
    if (resultsInfo) resultsInfo.textContent = `${state.total} résultat(s) • page ${state.page} / ${state.pages}`;
}

// ===== API calls =====
async function fetchFeedbacks() {
    setLoading(true);

    const listEl = document.getElementById("list");
    const emptyEl = document.getElementById("emptyState");
    const errorEl = document.getElementById("errorState");

    if (!listEl) return;

    if (emptyEl) emptyEl.classList.add("hidden");
    if (errorEl) errorEl.classList.add("hidden");

    try {
        const query = buildQueryParams();
        const res = await fetch(`/api/feedbacks?${query}`);
        const data = await readJsonOrThrow(res);

        const items = Array.isArray(data.items) ? data.items : [];
        const meta = data.meta || {};

        updateSortBadge();
        state.total = Number(meta.total || 0);
        state.pages = Number(meta.pages || 1);

        if (items.length === 0) {
            listEl.innerHTML = "";
            if (emptyEl) emptyEl.classList.remove("hidden");
        } else {
            listEl.innerHTML = items.map(renderCard).join("");
        }

        updatePager();
    } catch (err) {
        console.error(err);
        listEl.innerHTML = "";
        if (errorEl) errorEl.classList.remove("hidden");
        const resultsInfo = document.getElementById("resultsInfo");
        const pageInfo = document.getElementById("pageInfo");
        if (resultsInfo) resultsInfo.textContent = "Erreur";
        if (pageInfo) pageInfo.textContent = "—";
        const btnPrev = document.getElementById("btnPrev");
        const btnNext = document.getElementById("btnNext");
        if (btnPrev) btnPrev.disabled = true;
        if (btnNext) btnNext.disabled = true;
    }
}

async function loadFeedbackDetail(id) {
    const res = await apiFetch(`/api/feedbacks/${encodeURIComponent(id)}`);
    const data = await readJsonOrThrow(res);
    return data.item;
}

// ===== Modal =====
function openModal() {
    const overlay = document.getElementById("modalOverlay");
    if (overlay) overlay.classList.remove("hidden");
}

function closeModal() {
    const overlay = document.getElementById("modalOverlay");
    if (overlay) overlay.classList.add("hidden");
    currentModalId = null;
    currentModalItem = null;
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

function setCreateMsg(text) {
    const el = document.getElementById("createMsg");
    if (el) el.textContent = text;
}

function fillModal(item) {
    currentModalItem = item;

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

    // Edit form values
    const editType = document.getElementById("editType");
    const editTitle = document.getElementById("editTitle");
    const editDesc = document.getElementById("editDescription");
    if (editType) editType.value = item.type || "bug";
    if (editTitle) editTitle.value = item.title || "";
    if (editDesc) editDesc.value = item.description || "";

    // Editable?
    const editable = canEditInUi(item);
    if (editType) editType.disabled = !editable;
    if (editTitle) editTitle.disabled = !editable;
    if (editDesc) editDesc.disabled = !editable;

    // Tags
    const tagsEl = document.getElementById("modalTags");
    if (tagsEl) tagsEl.innerHTML = renderTagPills(item.tags || [], editable);

    // Comments / History
    const commentsEl = document.getElementById("modalComments");
    const historyEl = document.getElementById("modalHistory");
    if (commentsEl) commentsEl.innerHTML = renderComments(item.comments || []);
    if (historyEl) historyEl.innerHTML = renderHistory(item.history || []);

    // Admin boxes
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
    updateSortBadge();
    readFiltersIntoState();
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

        setCreateMsg("Feedback créé");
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

// ===== Modal actions =====
async function refreshModalAndList() {
    if (!currentModalId) return;
    const updated = await loadFeedbackDetail(currentModalId);
    fillModal(updated);
    fetchFeedbacks();
}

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
        setActionMsg("Commentaire ajouté");

        await refreshModalAndList();
    } catch (err) {
        console.error(err);
        setActionMsg("Erreur lors de l’ajout du commentaire.");
    }
}

async function handleDeleteComment(commentId) {
    try {
        if (!currentModalId) return;

        const ok = window.confirm("Supprimer ce commentaire ?");
        if (!ok) return;

        setActionMsg("Suppression du commentaire...");
        await deleteReq(
            `/api/feedbacks/${encodeURIComponent(currentModalId)}/comments/${encodeURIComponent(commentId)}`
        );
        setActionMsg("Commentaire supprimé ✅");

        await refreshModalAndList();
    } catch (err) {
        console.error(err);
        setActionMsg("Erreur lors de la suppression du commentaire.");
    }
}

async function handleVoteUp() {
    try {
        if (!currentModalId) return;
        setActionMsg("Vote en cours...");
        await postNoBody(`/api/feedbacks/${encodeURIComponent(currentModalId)}/votes/up`);
        setActionMsg("Vote 👍 enregistré");
        await refreshModalAndList();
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
        setActionMsg("Vote 👎 enregistré");
        await refreshModalAndList();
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
        setActionMsg("Statut mis à jour");

        await refreshModalAndList();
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
        setEditMsg("Modifications enregistrées");

        await refreshModalAndList();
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
        setTagMsg("Tag ajouté");

        await refreshModalAndList();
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
        setTagMsg("Tag retiré");

        await refreshModalAndList();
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
        setActionMsg("Supprimé");

        closeModal();
        state.page = 1;
        await fetchFeedbacks();
    } catch (err) {
        console.error(err);
        setActionMsg("Erreur lors de la suppression.");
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
                currentModalId = id;
                openModal();

                const metaEl = document.getElementById("modalMeta");
                if (metaEl) metaEl.textContent = "Chargement...";

                const item = await loadFeedbackDetail(id);
                fillModal(item);
            } catch (err) {
                console.error(err);
                const metaEl = document.getElementById("modalMeta");
                if (metaEl) metaEl.textContent = "Erreur de chargement";
            }
        });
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
}

// ===== Boot =====
initEvents();
updateSortBadge();
fetchFeedbacks();
