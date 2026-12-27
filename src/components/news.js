/**
 * View: Radar TCE-RJ — Andamento do Concurso, Linha do Tempo e Feed de Notícias
 */

import {
  CONCURSO_MILESTONES,
  CONCURSO_OVERVIEW,
  OFFICIAL_LINKS,
  fetchLiveTceNews,
} from '../data/news.js';
import { store } from '../state/store.js';
import { escapeHtml, formatDateBR, getTodayISO } from '../utils/format.js';

let activeCategory = 'Todas';
let newsSearch = '';
let isFetchingLive = false;

export function renderNewsView(container, { showToast }) {
  const state = store.getState();
  const allNews = store.getAllNews();

  const filteredNews = allNews.filter((item) => {
    if (activeCategory === 'Salvas') {
      if (!state.bookmarkedNews.includes(item.id)) return false;
    } else if (activeCategory !== 'Todas' && item.category !== activeCategory) {
      return false;
    }

    if (newsSearch) {
      const q = newsSearch.toLowerCase();
      const hay = `${item.title} ${item.summary} ${item.source}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const lastSyncLabel = state.liveNewsUpdatedAt
    ? `Última busca ao vivo: ${new Date(state.liveNewsUpdatedAt).toLocaleString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      })}`
    : `Base curada atualizada em ${formatDateBR(CONCURSO_OVERVIEW.ultimaAtualizacao)}`;

  container.innerHTML = `
    <section class="radar-hero" aria-label="Situação atual do concurso TCE-RJ">
      <div class="radar-hero-top">
        <div>
          <div class="radar-eyebrow">Radar do Concurso · ${escapeHtml(CONCURSO_OVERVIEW.orgao)}</div>
          <h2 class="radar-title">${escapeHtml(CONCURSO_OVERVIEW.cargo)} — ${escapeHtml(CONCURSO_OVERVIEW.especialidade)}</h2>
          <p class="radar-sub">${escapeHtml(CONCURSO_OVERVIEW.situacao)} · ${escapeHtml(CONCURSO_OVERVIEW.bancaStatus)}</p>
        </div>
        <button
          type="button"
          class="btn btn-teal"
          id="btn-fetch-live-news"
          ${isFetchingLive ? 'disabled' : ''}
        >
          ${isFetchingLive ? 'Buscando notícias...' : 'Atualizar Notícias ao Vivo'}
        </button>
      </div>

      <div class="radar-facts">
        <div class="radar-fact">
          <div class="radar-fact-label">Vagas Autorizadas</div>
          <div class="radar-fact-val">${CONCURSO_OVERVIEW.vagasTotais} totais · ${CONCURSO_OVERVIEW.vagasContabeis} Contábeis</div>
        </div>
        <div class="radar-fact">
          <div class="radar-fact-label">Remuneração Inicial (2026)</div>
          <div class="radar-fact-val">${CONCURSO_OVERVIEW.remuneracaoInicial}</div>
        </div>
        <div class="radar-fact">
          <div class="radar-fact-label">Auxílio-Alimentação</div>
          <div class="radar-fact-val">R$ 3.169,72 / mês</div>
        </div>
        <div class="radar-fact">
          <div class="radar-fact-label">Previsão do Edital</div>
          <div class="radar-fact-val">${CONCURSO_OVERVIEW.previsaoEdital} (Orç. aprovado)</div>
        </div>
      </div>
    </section>

    <section aria-label="Etapas do concurso">
      <div class="stepper">
        ${CONCURSO_MILESTONES.map(
          (m) => `
          <div class="step-node ${m.status}">
            <span class="step-date">${m.status === 'done' ? '✓ ' : m.status === 'current' ? '● ' : ''}${escapeHtml(m.date)}</span>
            <span class="step-name">${escapeHtml(m.title)}</span>
            <span class="step-desc">${escapeHtml(m.detail)}</span>
          </div>
        `
        ).join('')}
      </div>
    </section>

    <div class="news-layout">
      <div style="display:flex;flex-direction:column;gap:14px;">
        <div class="filter-bar">
          <div class="chip-group">
            ${['Todas', 'Oficial', 'Banca', 'Edital', 'Carreira', 'Salvas']
              .map(
                (cat) => `
              <button type="button" class="chip ${activeCategory === cat ? 'active' : ''}" data-news-cat="${cat}">
                ${cat}${cat === 'Salvas' ? ` (${state.bookmarkedNews.length})` : ''}
              </button>
            `
              )
              .join('')}
          </div>
          <input
            type="search"
            id="news-search-input"
            class="input"
            style="width:220px;"
            placeholder="Filtrar notícias..."
            value="${escapeHtml(newsSearch)}"
          />
        </div>

        <div style="font-size:12px;color:var(--text-muted);display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;">
          <span>${escapeHtml(lastSyncLabel)}</span>
          <span>${filteredNews.length} ${filteredNews.length === 1 ? 'notícia' : 'notícias'}</span>
        </div>

        ${
          filteredNews.length === 0
            ? `<div class="card empty-state">Nenhuma notícia encontrada com os filtros selecionados.</div>`
            : `
          <div class="news-list">
            ${filteredNews
              .map((item) => {
                const isSaved = state.bookmarkedNews.includes(item.id);
                const catClass =
                  item.category === 'Oficial'
                    ? 'tag-especifico'
                    : item.category === 'Banca'
                    ? 'tag-amber'
                    : 'tag-basico';
                return `
                  <article class="news-card">
                    <div class="news-meta">
                      <span class="tag ${catClass}">${escapeHtml(item.category)}</span>
                      ${item.isLive ? `<span class="tag tag-especifico">Ao vivo · RSS</span>` : ''}
                      ${item.isCustom ? `<span class="tag">Nota Pessoal</span>` : ''}
                      <span class="mono">${formatDateBR(item.date)}</span>
                      <span>· ${escapeHtml(item.source)}</span>
                    </div>
                    <h3 class="news-title">${escapeHtml(item.title)}</h3>
                    ${item.summary ? `<p class="news-summary">${escapeHtml(item.summary)}</p>` : ''}
                    <div class="news-actions">
                      <div>
                        ${
                          item.url
                            ? `<a href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-sm" data-read-news="${item.id}">Abrir fonte ↗</a>`
                            : ''
                        }
                      </div>
                      <div style="display:flex;gap:6px;">
                        <button
                          type="button"
                          class="btn ${isSaved ? 'btn-teal' : 'btn-ghost'} btn-sm"
                          data-bookmark-news="${item.id}"
                        >${isSaved ? '★ Salva' : '☆ Salvar'}</button>
                        ${
                          item.isCustom
                            ? `<button type="button" class="btn btn-ghost btn-sm" data-delete-custom-news="${item.id}">Excluir</button>`
                            : ''
                        }
                      </div>
                    </div>
                  </article>
                `;
              })
              .join('')}
          </div>
        `
        }
      </div>

      <aside style="display:flex;flex-direction:column;gap:18px;">
        <section class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">Fontes Oficiais &amp; Monitoramento</h3>
              <p class="card-subtitle">Atalhos diretos para acompanhar o TCE-RJ</p>
            </div>
          </div>
          <div class="official-links-list">
            ${OFFICIAL_LINKS.map(
              (link) => `
              <a href="${escapeHtml(link.url)}" target="_blank" rel="noopener noreferrer" class="official-link-item">
                <span class="official-link-title">${escapeHtml(link.name)} ↗</span>
                <span class="official-link-desc">${escapeHtml(link.desc)}</span>
              </a>
            `
            ).join('')}
          </div>
        </section>

        <section class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">Salvar Notícia ou Nota</h3>
              <p class="card-subtitle">Guarde links do Diário Oficial, lives ou grupos</p>
            </div>
          </div>
          <form id="custom-news-form" style="display:flex;flex-direction:column;gap:10px;">
            <div>
              <label class="field-label" for="cn-title">Título</label>
              <input class="input" id="cn-title" type="text" placeholder="Ex.: Publicação no DO sobre comissão..." required />
            </div>
            <div class="form-grid-2">
              <div>
                <label class="field-label" for="cn-source">Fonte</label>
                <input class="input" id="cn-source" type="text" placeholder="Ex.: DO TCE-RJ" />
              </div>
              <div>
                <label class="field-label" for="cn-category">Categoria</label>
                <select class="select" id="cn-category">
                  <option value="Oficial">Oficial</option>
                  <option value="Banca">Banca</option>
                  <option value="Edital">Edital</option>
                  <option value="Carreira">Carreira</option>
                </select>
              </div>
            </div>
            <div>
              <label class="field-label" for="cn-url">Link (opcional)</label>
              <input class="input" id="cn-url" type="url" placeholder="https://..." />
            </div>
            <div>
              <label class="field-label" for="cn-summary">Resumo / Observação</label>
              <textarea class="textarea" id="cn-summary" rows="2" placeholder="Anotação rápida..."></textarea>
            </div>
            <button type="submit" class="btn btn-primary btn-sm">Adicionar ao Radar</button>
          </form>
        </section>
      </aside>
    </div>
  `;

  // Live news fetch button
  container.querySelector('#btn-fetch-live-news')?.addEventListener('click', async () => {
    if (isFetchingLive) return;
    isFetchingLive = true;
    renderNewsView(container, { showToast });
    try {
      const liveItems = await fetchLiveTceNews();
      store.setLiveNews(liveItems);
      showToast(`${liveItems.length} notícias recentes carregadas do Google News!`);
    } catch {
      showToast('Não foi possível conectar ao feed ao vivo agora. Exibindo base curada local.');
    } finally {
      isFetchingLive = false;
      renderNewsView(container, { showToast });
    }
  });

  // Category chips
  container.querySelectorAll('[data-news-cat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeCategory = btn.dataset.newsCat;
      renderNewsView(container, { showToast });
    });
  });

  // Search
  container.querySelector('#news-search-input')?.addEventListener('input', (e) => {
    newsSearch = e.target.value;
    renderNewsView(container, { showToast });
    const next = container.querySelector('#news-search-input');
    if (next) {
      next.focus();
      next.setSelectionRange(newsSearch.length, newsSearch.length);
    }
  });

  // Bookmark
  container.querySelectorAll('[data-bookmark-news]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        await store.toggleBookmarkNews(btn.dataset.bookmarkNews);
      } catch {
        showToast('Erro ao salvar favorito.');
      }
    });
  });

  // Read tracking
  container.querySelectorAll('[data-read-news]').forEach((link) => {
    link.addEventListener('click', () => {
      store.markNewsRead(link.dataset.readNews);
    });
  });

  // Delete custom note
  container.querySelectorAll('[data-delete-custom-news]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        const ok = await store.deleteCustomNews(btn.dataset.deleteCustomNews);
        if (ok) showToast('Nota removida do radar.');
      } catch {
        showToast('Erro ao remover nota.');
      }
    });
  });

  // Add custom news
  container.querySelector('#custom-news-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const saved = await store.addCustomNews({
        title: container.querySelector('#cn-title').value,
        source: container.querySelector('#cn-source').value,
        category: container.querySelector('#cn-category').value,
        url: container.querySelector('#cn-url').value,
        summary: container.querySelector('#cn-summary').value,
        date: getTodayISO(),
      });
      if (saved) showToast('Item adicionado ao seu Radar TCE-RJ!');
    } catch {
      showToast('Erro ao salvar nota no radar.');
    }
  });
}
