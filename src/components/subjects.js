/**
 * View: Matérias & Edital Verticalizado (TCE-RJ Auditor — Ciências Contábeis)
 */

import { store } from '../state/store.js';
import { timerEngine } from '../state/timerEngine.js';
import { escapeHtml, formatMinutesToHours } from '../utils/format.js';

let currentFilter = 'all';
let searchTerm = '';
const expandedSubjects = new Set(['contabilidade-publica']);

export function renderSubjectsView(container, { onNavigate, showToast }) {
  const state = store.getState();
  const editalAll = store.getEditalProgress();

  const filtered = state.subjects.filter((sub) => {
    if (currentFilter !== 'all' && sub.group !== currentFilter) return false;
    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      const matchName = sub.name.toLowerCase().includes(q);
      const matchTopic = (sub.topics || []).some((t) => t.toLowerCase().includes(q));
      if (!matchName && !matchTopic) return false;
    }
    return true;
  });

  const totalWeeklyGoal = state.subjects.reduce((acc, s) => acc + (Number(s.weeklyGoalHours) || 0), 0);

  container.innerHTML = `
    <div class="filter-bar">
      <div class="chip-group" role="tablist" aria-label="Filtrar grupo de disciplinas">
        <button class="chip ${currentFilter === 'all' ? 'active' : ''}" data-group="all">
          Todas (${state.subjects.length})
        </button>
        <button class="chip ${currentFilter === 'especificos' ? 'active' : ''}" data-group="especificos">
          Conhecimentos Específicos (${state.subjects.filter((s) => s.group === 'especificos').length})
        </button>
        <button class="chip ${currentFilter === 'basicos' ? 'active' : ''}" data-group="basicos">
          Conhecimentos Básicos (${state.subjects.filter((s) => s.group === 'basicos').length})
        </button>
      </div>

      <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;">
        <input
          type="search"
          id="subject-search-input"
          class="input"
          style="width:230px;"
          placeholder="Buscar matéria ou tópico..."
          value="${escapeHtml(searchTerm)}"
        />
        <button type="button" class="btn btn-primary btn-sm" id="btn-add-subject">+ Nova Matéria</button>
      </div>
    </div>

    <div class="card" style="padding:16px 20px;display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;">
      <div>
        <strong style="font-size:14px;">Progresso Geral do Edital Verticalizado (Ciências Contábeis)</strong>
        <div style="font-size:12.5px;color:var(--text-muted);">
          ${editalAll.done} de ${editalAll.total} tópicos marcados · Carga semanal planejada: <span class="mono">${totalWeeklyGoal.toFixed(1).replace('.', ',')}h/sem</span>
        </div>
      </div>
      <div style="display:flex;align-items:center;gap:12px;min-width:210px;flex:0 1 280px;">
        <div class="progress-track" style="height:9px;">
          <div class="progress-fill" style="width:${editalAll.percent}%"></div>
        </div>
        <strong class="mono" style="font-size:14px;color:var(--accent-teal);">${editalAll.percent}%</strong>
      </div>
    </div>

    ${
      filtered.length === 0
        ? `<div class="card empty-state">Nenhuma matéria ou tópico encontrado para "${escapeHtml(searchTerm)}".</div>`
        : `
      <section class="subject-grid" aria-label="Lista de disciplinas">
        ${filtered
          .map((sub) => {
            const weekMins = store.getWeekMinutes(sub.id);
            const totalMins = store.getTotalMinutes(sub.id);
            const goalMins = (Number(sub.weeklyGoalHours) || 1) * 60;
            const weekPct = Math.min(100, Math.round((weekMins / goalMins) * 100));
            const editalSub = store.getEditalProgress(sub.id);
            const qStats = store.getQuestionStats(sub.id);
            const isOpen = expandedSubjects.has(sub.id);

            return `
              <article class="subject-card" data-subject-card="${sub.id}">
                <div class="subject-top">
                  <div class="subject-name-wrap">
                    <span class="subject-dot" style="background:${escapeHtml(sub.color)}"></span>
                    <div>
                      <h3 class="subject-name">${escapeHtml(sub.name)}</h3>
                      <div class="subject-tags">
                        <span class="tag ${sub.group === 'especificos' ? 'tag-especifico' : 'tag-basico'}">
                          ${sub.group === 'especificos' ? 'Específico' : 'Básico'}
                        </span>
                        <span class="tag">Relevância: ${escapeHtml(sub.weight || 'Média')}</span>
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    class="btn btn-teal btn-sm"
                    data-study-now="${sub.id}"
                    title="Abrir cronômetro nesta matéria"
                  >Estudar</button>
                </div>

                <div class="subject-stats-row">
                  <div>
                    <span class="subject-stat-label">Na Semana</span>
                    <span class="subject-stat-val">${formatMinutesToHours(weekMins)} / ${sub.weeklyGoalHours}h</span>
                  </div>
                  <div>
                    <span class="subject-stat-label">Acumulado</span>
                    <span class="subject-stat-val">${formatMinutesToHours(totalMins)}</span>
                  </div>
                  <div>
                    <span class="subject-stat-label">Questões</span>
                    <span class="subject-stat-val">${qStats.total > 0 ? `${qStats.accuracy}% (${qStats.total})` : '—'}</span>
                  </div>
                </div>

                <div>
                  <div style="display:flex;justify-content:space-between;font-size:12px;color:var(--text-muted);margin-bottom:5px;">
                    <span>Meta semanal (${weekPct}%)</span>
                    <span>Edital: ${editalSub.done}/${editalSub.total} (${editalSub.percent}%)</span>
                  </div>
                  <div class="progress-track">
                    <div class="progress-fill" style="width:${weekPct}%;background:${escapeHtml(sub.color)}"></div>
                  </div>
                </div>

                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
                  <button type="button" class="btn btn-ghost btn-sm" data-toggle-topics="${sub.id}">
                    ${isOpen ? 'Ocultar Edital Verticalizado ▲' : `Ver Edital Verticalizado (${editalSub.total} tópicos) ▼`}
                  </button>
                  <div style="display:flex;gap:6px;">
                    <button type="button" class="btn btn-secondary btn-sm" data-edit-goal="${sub.id}">Meta h/sem</button>
                    <button type="button" class="btn btn-ghost btn-sm" data-delete-subject="${sub.id}" title="Remover matéria">Excluir</button>
                  </div>
                </div>

                ${
                  isOpen
                    ? `
                  <div class="topics-panel">
                    ${(sub.topics || [])
                      .map((topic, idx) => {
                        const checked = store.isTopicCompleted(sub.id, idx);
                        return `
                          <label class="topic-item ${checked ? 'done' : ''}">
                            <input
                              type="checkbox"
                              data-topic-sub="${sub.id}"
                              data-topic-idx="${idx}"
                              ${checked ? 'checked' : ''}
                            />
                            <span>${escapeHtml(topic)}</span>
                          </label>
                        `;
                      })
                      .join('')}
                    <form class="add-topic-form" data-add-topic-sub="${sub.id}" style="display:flex;gap:6px;margin-top:6px;">
                      <input class="input" style="padding:6px 10px;font-size:12.5px;" type="text" placeholder="Adicionar tópico ao edital..." required />
                      <button type="submit" class="btn btn-secondary btn-sm">Adicionar</button>
                    </form>
                  </div>
                `
                    : ''
                }
              </article>
            `;
          })
          .join('')}
      </section>
    `
    }
  `;

  // Filter chips
  container.querySelectorAll('[data-group]').forEach((btn) => {
    btn.addEventListener('click', () => {
      currentFilter = btn.dataset.group;
      renderSubjectsView(container, { onNavigate, showToast });
    });
  });

  // Search input
  const searchEl = container.querySelector('#subject-search-input');
  searchEl?.addEventListener('input', (e) => {
    searchTerm = e.target.value;
    renderSubjectsView(container, { onNavigate, showToast });
    const nextInput = container.querySelector('#subject-search-input');
    if (nextInput) {
      nextInput.focus();
      nextInput.setSelectionRange(searchTerm.length, searchTerm.length);
    }
  });

  // Study Now button -> select subject and jump to timer
  container.querySelectorAll('[data-study-now]').forEach((btn) => {
    btn.addEventListener('click', () => {
      timerEngine.setContext({ subjectId: btn.dataset.studyNow, topic: '' });
      onNavigate('overview');
      showToast('Disciplina selecionada no cronômetro!');
    });
  });

  // Expand / collapse topics
  container.querySelectorAll('[data-toggle-topics]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.toggleTopics;
      if (expandedSubjects.has(id)) expandedSubjects.delete(id);
      else expandedSubjects.add(id);
      renderSubjectsView(container, { onNavigate, showToast });
    });
  });

  // Check / uncheck topic
  container.querySelectorAll('[data-topic-sub]').forEach((checkbox) => {
    checkbox.addEventListener('change', async () => {
      try {
        const ok = await store.toggleTopic(checkbox.dataset.topicSub, Number(checkbox.dataset.topicIdx));
        if (!ok) checkbox.checked = !checkbox.checked;
      } catch {
        checkbox.checked = !checkbox.checked;
        showToast('Erro ao atualizar tópico.');
      }
    });
  });

  // Add topic form
  container.querySelectorAll('.add-topic-form').forEach((form) => {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const input = form.querySelector('input');
      if (!input.value.trim()) return;
      try {
        const ok = await store.addTopicToSubject(form.dataset.addTopicSub, input.value);
        if (ok) showToast('Tópico adicionado ao edital verticalizado.');
      } catch {
        showToast('Erro ao adicionar tópico.');
      }
    });
  });

  // Edit weekly goal
  container.querySelectorAll('[data-edit-goal]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const sub = store.getSubjectById(btn.dataset.editGoal);
      if (!sub) return;
      const val = window.prompt(`Meta semanal (horas) para ${sub.name}:`, String(sub.weeklyGoalHours));
      if (val === null) return;
      const parsed = parseFloat(val.replace(',', '.'));
      if (!Number.isFinite(parsed) || parsed < 0.5) {
        showToast('Informe um número válido (mínimo 0,5h).');
        return;
      }
      try {
        const ok = await store.updateSubjectGoal(sub.id, parsed);
        if (ok) showToast('Meta semanal atualizada.');
      } catch {
        showToast('Erro ao atualizar meta.');
      }
    });
  });

  // Delete subject
  container.querySelectorAll('[data-delete-subject]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const sub = store.getSubjectById(btn.dataset.deleteSubject);
      if (!sub) return;
      if (!window.confirm(`Remover a matéria "${sub.name}" da sua grade?`)) return;
      try {
        if (await store.deleteSubject(sub.id)) {
          showToast('Matéria removida.');
        } else {
          showToast('Mantenha pelo menos uma matéria na grade.');
        }
      } catch {
        showToast('Erro ao remover matéria.');
      }
    });
  });

  // Add new subject modal
  container.querySelector('#btn-add-subject')?.addEventListener('click', () => {
    openNewSubjectModal(showToast);
  });
}

function openNewSubjectModal(showToast) {
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  backdrop.innerHTML = `
    <div class="modal-box" role="dialog" aria-modal="true" aria-labelledby="new-sub-title">
      <h2 id="new-sub-title" class="card-title" style="font-size:17px;margin-bottom:14px;">Adicionar Disciplina</h2>
      <form id="new-subject-form" style="display:flex;flex-direction:column;gap:12px;">
        <div>
          <label class="field-label" for="ns-name">Nome da Disciplina</label>
          <input class="input" id="ns-name" type="text" placeholder="Ex.: Estatística / Economia do Setor Público" required />
        </div>
        <div class="form-grid-3">
          <div>
            <label class="field-label" for="ns-group">Bloco</label>
            <select class="select" id="ns-group">
              <option value="especificos">Específicos</option>
              <option value="basicos">Básicos</option>
            </select>
          </div>
          <div>
            <label class="field-label" for="ns-goal">Meta (h/sem)</label>
            <input class="input mono" id="ns-goal" type="number" step="0.5" min="0.5" max="30" value="2" required />
          </div>
          <div>
            <label class="field-label" for="ns-color">Cor</label>
            <input class="input" id="ns-color" type="color" value="#0F766E" style="height:40px;padding:4px;" />
          </div>
        </div>
        <div>
          <label class="field-label" for="ns-topics">Tópicos iniciais (um por linha, opcional)</label>
          <textarea class="textarea" id="ns-topics" rows="3" placeholder="Tópico 1&#10;Tópico 2"></textarea>
        </div>
        <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:6px;">
          <button type="button" class="btn btn-secondary" id="ns-cancel">Cancelar</button>
          <button type="submit" class="btn btn-teal">Criar Disciplina</button>
        </div>
      </form>
    </div>
  `;
  document.body.appendChild(backdrop);

  const close = () => backdrop.remove();
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) close();
  });
  backdrop.querySelector('#ns-cancel').addEventListener('click', close);

  backdrop.querySelector('#new-subject-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = backdrop.querySelector('#ns-name').value;
    const group = backdrop.querySelector('#ns-group').value;
    const weeklyGoalHours = Number(backdrop.querySelector('#ns-goal').value);
    const color = backdrop.querySelector('#ns-color').value;
    const rawTopics = backdrop.querySelector('#ns-topics').value
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    try {
      const created = await store.addSubject({ name, group, weeklyGoalHours, color, topics: rawTopics });
      if (created) {
        close();
        showToast(`Disciplina "${name}" adicionada!`);
      }
    } catch {
      showToast('Erro ao criar disciplina.');
    }
  });
}
