import { state } from "./state.js";
import { TYPE_LABELS_FR, STATUS_LABELS_FR } from "./labels.fr.js";
import { escapeHtml, formatDateFr, buildQueryParams, updateSortBadge } from "./utils.js";
import { readJsonOrThrow } from "./api.js";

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

export async function fetchFeedbacks() {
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

        state.total = Number(meta.total || 0);
        state.pages = Number(meta.pages || 1);

        if (items.length === 0) {
            listEl.innerHTML = "";
            if (emptyEl) emptyEl.classList.remove("hidden");
        } else {
            listEl.innerHTML = items.map(renderCard).join("");
        }

        updateSortBadge();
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
