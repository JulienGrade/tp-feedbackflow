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

// ===== API helpers (headers) =====
async function apiFetch(url, options = {}) {
    const headers = new Headers(options.headers || {});
    headers.set("x-user-id", actor.userId);
    headers.set("x-role", actor.role);

    return fetch(url, { ...options, headers });
}

async function postJson(url, body) {
    const res = await apiFetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body || {})
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
}

async function patchJson(url, body) {
    const res = await apiFetch(url, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body || {})
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
}

async function postNoBody(url) {
    const res = await apiFetch(url, { method: "POST" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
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
        if (!res.ok) throw new Error(`HTTP ${res.status}`);

        const data = await res.json();
        const items = Array.isArray(data.items) ? data.items : [];
        const meta = data.meta || {};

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
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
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
}

function renderTagPills(tags) {
    if (!tags || tags.length === 0) return `<span class="text-xs text-slate-500">Aucun tag</span>`;
    return tags
        .map(
            (t) =>
                `<span class="text-xs px-2 py-1 rounded-lg border border-slate-200 bg-white text-slate-700">${escapeHtml(
                    t
                )}</span>`
        )
        .join("");
}

function renderComments(comments) {
    if (!comments || comments.length === 0) {
        return `<p class="text-sm text-slate-600">Aucun commentaire.</p>`;
    }
    return comments
        .slice()
        .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
        .map((c) => {
            const date = formatDateFr(c.createdAt);
            return `
        <div class="rounded-xl border border-slate-200 bg-slate-50 p-2">
          <p class="text-xs text-slate-500">${escapeHtml(c.userId)} • ${escapeHtml(date)}</p>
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

function setActionMsg(text) {
    const el = document.getElementById("modalActionMsg");
    if (el) el.textContent = text;
}

function fillModal(item) {
    const typeLabel = TYPE_LABELS_FR[item.type] || item.type;
    const statusLabel = STATUS_LABELS_FR[item.status] || item.status;

    const up = item.votes?.up?.length || 0;
    const down = item.votes?.down?.length || 0;

    const metaEl = document.getElementById("modalMeta");
    const titleEl = document.getElementById("modalTitle");
    const typeEl = document.getElementById("modalType");
    const statusEl = document.getElementById("modalStatus");
    const votesEl = document.getElementById("modalVotes");
    const descEl = document.getElementById("modalDescription");
    const tagsEl = document.getElementById("modalTags");
    const commentsEl = document.getElementById("modalComments");
    const historyEl = document.getElementById("modalHistory");

    if (metaEl) metaEl.textContent = `Créé le ${formatDateFr(item.createdAt)} • ${item.userId || "—"}`;
    if (titleEl) titleEl.textContent = item.title || "—";
    if (typeEl) typeEl.textContent = typeLabel;
    if (statusEl) statusEl.textContent = statusLabel;
    if (votesEl) votesEl.textContent = `👍 ${up} • 👎 ${down}`;
    if (descEl) descEl.textContent = item.description || "—";

    if (tagsEl) tagsEl.innerHTML = renderTagPills(item.tags || []);
    if (commentsEl) commentsEl.innerHTML = renderComments(item.comments || []);
    if (historyEl) historyEl.innerHTML = renderHistory(item.history || []);

    const adminBox = document.getElementById("adminStatusBox");
    if (adminBox) {
        if (actor.role === "admin") adminBox.classList.remove("hidden");
        else adminBox.classList.add("hidden");
    }

    const selectStatus = document.getElementById("selectStatus");
    if (selectStatus) selectStatus.value = item.status || "open";

    setActionMsg("—");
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

    fetchFeedbacks();
}

// ===== Events =====
function initEvents() {
    const btnSearch = document.getElementById("btnSearch");
    const btnReset = document.getElementById("btnReset");
    const btnRefresh = document.getElementById("btnRefresh");
    const btnPrev = document.getElementById("btnPrev");
    const btnNext = document.getElementById("btnNext");
    const btnCreate = document.getElementById("btnCreateFeedback");
    if (btnCreate) {
        btnCreate.addEventListener("click", createFeedbackFromForm);
    }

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
    if (btnAddComment) {
        btnAddComment.addEventListener("click", async () => {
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
                setActionMsg("Commentaire ajouté.");

                const updated = await loadFeedbackDetail(currentModalId);
                fillModal(updated);
                fetchFeedbacks();
            } catch (err) {
                console.error(err);
                setActionMsg("Erreur lors de l’ajout du commentaire.");
            }
        });
    }

    const btnVoteUp = document.getElementById("btnVoteUp");
    if (btnVoteUp) {
        btnVoteUp.addEventListener("click", async () => {
            try {
                if (!currentModalId) return;
                setActionMsg("Vote en cours...");
                await postNoBody(`/api/feedbacks/${encodeURIComponent(currentModalId)}/votes/up`);
                setActionMsg("Vote 👍 enregistré.");

                const updated = await loadFeedbackDetail(currentModalId);
                fillModal(updated);
                fetchFeedbacks();
            } catch (err) {
                console.error(err);
                setActionMsg("Erreur lors du vote 👍.");
            }
        });
    }

    const btnVoteDown = document.getElementById("btnVoteDown");
    if (btnVoteDown) {
        btnVoteDown.addEventListener("click", async () => {
            try {
                if (!currentModalId) return;
                setActionMsg("Vote en cours...");
                await postNoBody(`/api/feedbacks/${encodeURIComponent(currentModalId)}/votes/down`);
                setActionMsg("Vote 👎 enregistré.");

                const updated = await loadFeedbackDetail(currentModalId);
                fillModal(updated);
                fetchFeedbacks();
            } catch (err) {
                console.error(err);
                setActionMsg("Erreur lors du vote 👎.");
            }
        });
    }

    const btnSaveStatus = document.getElementById("btnSaveStatus");
    if (btnSaveStatus) {
        btnSaveStatus.addEventListener("click", async () => {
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
                setActionMsg("Statut mis à jour.");

                const updated = await loadFeedbackDetail(currentModalId);
                fillModal(updated);
                fetchFeedbacks();
            } catch (err) {
                console.error(err);
                setActionMsg("Erreur lors de la mise à jour du statut.");
            }
        });
    }
}

function setCreateMsg(text) {
    const el = document.getElementById("createMsg");
    if (el) el.textContent = text;
}

function parseTagsInput(value) {
    return String(value || "")
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);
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

// ===== Boot =====
initEvents();
fetchFeedbacks();
