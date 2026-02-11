const state = {
    type: "",
    status: "",
    q: "",
    page: 1,
    limit: 12,
    pages: 1,
    total: 0
};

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
          title="Détail (étape suivante)"
        >
          Détail
        </button>
      </div>
    </article>
  `;
}

function setLoading(isLoading) {
    const resultsInfo = document.getElementById("resultsInfo");
    if (isLoading) resultsInfo.textContent = "Chargement...";
}

function updatePager() {
    const btnPrev = document.getElementById("btnPrev");
    const btnNext = document.getElementById("btnNext");
    const pageInfo = document.getElementById("pageInfo");
    const resultsInfo = document.getElementById("resultsInfo");

    btnPrev.disabled = state.page <= 1;
    btnNext.disabled = state.page >= state.pages;

    pageInfo.textContent = `${state.page} / ${state.pages}`;
    resultsInfo.textContent = `${state.total} résultat(s) • page ${state.page} / ${state.pages}`;
}

async function fetchFeedbacks() {
    setLoading(true);

    const listEl = document.getElementById("list");
    const emptyEl = document.getElementById("emptyState");
    const errorEl = document.getElementById("errorState");

    emptyEl.classList.add("hidden");
    errorEl.classList.add("hidden");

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
            emptyEl.classList.remove("hidden");
        } else {
            listEl.innerHTML = items.map(renderCard).join("");
        }

        updatePager();
    } catch (err) {
        console.error(err);
        listEl.innerHTML = "";
        errorEl.classList.remove("hidden");
        document.getElementById("resultsInfo").textContent = "Erreur";
        document.getElementById("pageInfo").textContent = "—";
        document.getElementById("btnPrev").disabled = true;
        document.getElementById("btnNext").disabled = true;
    }
}

function readFiltersIntoState() {
    state.type = document.getElementById("type").value;
    state.status = document.getElementById("status").value;
    state.q = document.getElementById("q").value.trim();
}

function applyFilters() {
    readFiltersIntoState();
    state.page = 1;
    fetchFeedbacks();
}

function resetFilters() {
    document.getElementById("type").value = "";
    document.getElementById("status").value = "";
    document.getElementById("q").value = "";
    state.type = "";
    state.status = "";
    state.q = "";
    state.page = 1;
    fetchFeedbacks();
}

function initEvents() {
    document.getElementById("btnSearch").addEventListener("click", applyFilters);
    document.getElementById("btnReset").addEventListener("click", resetFilters);

    const btnRefresh = document.getElementById("btnRefresh");
    if (btnRefresh) btnRefresh.addEventListener("click", () => fetchFeedbacks());

    document.getElementById("type").addEventListener("change", applyFilters);
    document.getElementById("status").addEventListener("change", applyFilters);

    document.getElementById("q").addEventListener("keydown", (e) => {
        if (e.key === "Enter") applyFilters();
    });

    document.getElementById("btnPrev").addEventListener("click", () => {
        if (state.page > 1) {
            state.page -= 1;
            fetchFeedbacks();
        }
    });

    document.getElementById("btnNext").addEventListener("click", () => {
        if (state.page < state.pages) {
            state.page += 1;
            fetchFeedbacks();
        }
    });

    // Placeholder for next step (detail modal)
    document.getElementById("list").addEventListener("click", (e) => {
        const btn = e.target.closest('button[data-action="open"]');
        if (!btn) return;
        alert("Le détail arrive à l’étape suivante 🙂");
    });
}

initEvents();
fetchFeedbacks();
