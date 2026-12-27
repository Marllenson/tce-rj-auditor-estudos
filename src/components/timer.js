/**
 * View: Painel Principal, Cronômetro / Pomodoro, Registro Manual e Radar Rápido
 */

import { STUDY_TYPES } from '../data/syllabus.js';
import { CONCURSO_OVERVIEW } from '../data/news.js';
import { store } from '../state/store.js';
import { timerEngine, TIMER_MODES } from '../state/timerEngine.js';
import {
  escapeHtml,
  formatDateBR,
  formatMinutesToHours,
  formatTimerClock,
  getTodayISO,
} from '../utils/format.js';

const RING_RADIUS = 56;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export function renderOverviewView(container, { onNavigate, showToast }) {
  const state = store.getState();
  const snap = timerEngine.getSnapshot();

  // Garante subjectId válido
  if (!store.getSubjectById(snap.subjectId) && state.subjects.length > 0) {
    timerEngine.setContext({ subjectId: state.subjects[0].id, topic: '' });
  }
  const currentSnap = timerEngine.getSnapshot();
  const activeSubject = store.getSubjectById(currentSnap.subjectId) || state.subjects[0];

  const todayMins = store.getTodayMinutes();
  const weekMins = store.getWeekMinutes();
  const totalMins = store.getTotalMinutes();
  const streak = store.getStreakDays();
  const edital = store.getEditalProgress();
  const qStats = store.getQuestionStats();
  const dailyPct = Math.min(100, Math.round((todayMins / state.dailyGoalMinutes) * 100));

  const weeklyTargetHours = state.subjects.reduce((sum, s) => sum + (Number(s.weeklyGoalHours) || 0), 0);
  const weekPct = weeklyTargetHours > 0 ? Math.min(100, Math.round((weekMins / (weeklyTargetHours * 60)) * 100)) : 0;

  const latestNews = store.getAllNews().slice(0, 3);
  const recentSessions = state.sessions.slice(0, 4);

  const dashOffset = RING_CIRCUMFERENCE * (1 - currentSnap.progress);

  container.innerHTML = `
    ${
      state.sessions.length === 0
        ? `
      <div class="banner-sample" id="sample-data-banner">
        <div>
          <strong>Pronto para começar sua preparação para o TCE-RJ!</strong>
          <span>Você já tem as 14 matérias de Ciências Contábeis pré-carregadas. Inicie o cronômetro ou carregue dados de exemplo para testar os gráficos.</span>
        </div>
        <button class="btn btn-secondary btn-sm" id="btn-load-sample">Carregar dados de exemplo</button>
      </div>
    `
        : ''
    }

    <section class="kpi-grid" aria-label="Resumo de estudos">
      <article class="kpi-card">
        <span class="kpi-label">Estudado Hoje</span>
        <div class="kpi-value">${formatMinutesToHours(todayMins)}</div>
        <div class="progress-track" aria-hidden="true">
          <div class="progress-fill" style="width:${dailyPct}%"></div>
        </div>
        <div class="kpi-meta" style="display:flex;justify-content:space-between;align-items:center;">
          <span>Meta: ${formatMinutesToHours(state.dailyGoalMinutes)} (${dailyPct}%)</span>
          <button class="btn btn-ghost btn-sm" id="btn-edit-daily-goal" style="padding:2px 6px;font-size:11.5px;">Ajustar</button>
        </div>
      </article>

      <article class="kpi-card">
        <span class="kpi-label">Semana Atual</span>
        <div class="kpi-value">${formatMinutesToHours(weekMins)}</div>
        <div class="progress-track" aria-hidden="true">
          <div class="progress-fill" style="width:${weekPct}%"></div>
        </div>
        <div class="kpi-meta">Meta semanal: ${weeklyTargetHours.toFixed(1).replace('.', ',')}h (${weekPct}%)</div>
      </article>

      <article class="kpi-card">
        <span class="kpi-label">Edital Verticalizado</span>
        <div class="kpi-value">${edital.percent}%</div>
        <div class="progress-track" aria-hidden="true">
          <div class="progress-fill" style="width:${edital.percent}%"></div>
        </div>
        <div class="kpi-meta">${edital.done} de ${edital.total} tópicos concluídos</div>
      </article>

      <article class="kpi-card">
        <span class="kpi-label">Sequência &amp; Questões</span>
        <div class="kpi-value">${streak} ${streak === 1 ? 'dia' : 'dias'}</div>
        <div class="kpi-meta">
          Total: <strong class="mono">${formatMinutesToHours(totalMins)}</strong>
          ${qStats.total > 0 ? ` · Acerto: <strong class="mono">${qStats.accuracy}%</strong> (${qStats.total}q)` : ' · Nenhuma questão ainda'}
        </div>
      </article>
    </section>

    <div class="overview-grid">
      <section class="card timer-panel" aria-label="Cronômetro de estudo">
        <div class="card-header" style="margin-bottom:0;">
          <div>
            <h2 class="card-title">Sessão de Estudo</h2>
            <p class="card-subtitle">O cronômetro continua ativo mesmo se você trocar de aba.</p>
          </div>
          <div class="mode-tabs" role="tablist" aria-label="Modo do cronômetro">
            ${Object.entries(TIMER_MODES)
              .map(
                ([key, cfg]) => `
              <button
                type="button"
                class="mode-tab ${currentSnap.mode === key ? 'active' : ''}"
                data-timer-mode="${key}"
                id="mode-tab-${key}"
              >${cfg.label}</button>
            `
              )
              .join('')}
          </div>
        </div>

        <div class="timer-stage">
          <div class="timer-ring-wrap">
            <svg class="timer-ring-svg" viewBox="0 0 132 132" aria-hidden="true">
              <circle class="timer-ring-bg" cx="66" cy="66" r="${RING_RADIUS}" />
              <circle
                id="timer-ring-fg"
                class="timer-ring-fg"
                cx="66"
                cy="66"
                r="${RING_RADIUS}"
                stroke-dasharray="${RING_CIRCUMFERENCE.toFixed(2)}"
                stroke-dashoffset="${dashOffset.toFixed(2)}"
              />
            </svg>
            <div class="timer-ring-center">
              <div class="timer-clock" id="timer-clock-readout">${formatTimerClock(currentSnap.displaySeconds)}</div>
              <div class="timer-phase" id="timer-phase-readout">
                ${currentSnap.mode === 'stopwatch' ? 'Cronômetro' : currentSnap.phase === 'focus' ? 'Foco' : 'Pausa'}
              </div>
            </div>
          </div>

          <div class="timer-controls-col">
            <div style="font-size:13px;color:var(--text-secondary);">
              Matéria ativa:
              <strong style="color:var(--text-primary);">${escapeHtml(activeSubject?.name || '')}</strong>
            </div>
            <div style="font-size:12.5px;color:var(--text-muted);">
              Tempo líquido acumulado nesta sessão:
              <strong class="mono" id="timer-elapsed-readout">${formatTimerClock(currentSnap.elapsedFocusSeconds)}</strong>
            </div>
            <div class="timer-btn-row">
              <button type="button" class="btn btn-teal" id="btn-timer-toggle">
                ${currentSnap.running ? 'Pausar' : currentSnap.elapsedFocusSeconds > 0 ? 'Retomar' : 'Iniciar Estudo'}
              </button>
              <button type="button" class="btn btn-primary" id="btn-timer-finish">
                Concluir e Registrar
              </button>
              <button type="button" class="btn btn-secondary" id="btn-timer-reset">
                Zerar
              </button>
            </div>
          </div>
        </div>

        <div class="form-grid-2">
          <div>
            <label class="field-label" for="timer-subject-select">Disciplina</label>
            <select class="select" id="timer-subject-select">
              <optgroup label="Conhecimentos Específicos — Ciências Contábeis">
                ${state.subjects
                  .filter((s) => s.group === 'especificos')
                  .map(
                    (s) =>
                      `<option value="${s.id}" ${s.id === currentSnap.subjectId ? 'selected' : ''}>${escapeHtml(s.name)}</option>`
                  )
                  .join('')}
              </optgroup>
              <optgroup label="Conhecimentos Básicos">
                ${state.subjects
                  .filter((s) => s.group !== 'especificos')
                  .map(
                    (s) =>
                      `<option value="${s.id}" ${s.id === currentSnap.subjectId ? 'selected' : ''}>${escapeHtml(s.name)}</option>`
                  )
                  .join('')}
              </optgroup>
            </select>
          </div>

          <div>
            <label class="field-label" for="timer-study-type">Modalidade de Estudo</label>
            <select class="select" id="timer-study-type">
              ${STUDY_TYPES.map(
                (t) =>
                  `<option value="${t.id}" ${t.id === currentSnap.studyType ? 'selected' : ''}>${t.label}</option>`
              ).join('')}
            </select>
          </div>
        </div>

        <div>
          <label class="field-label" for="timer-topic-select">Tópico do Edital (opcional)</label>
          <select class="select" id="timer-topic-select">
            <option value="">— Geral / Sem tópico específico —</option>
            ${(activeSubject?.topics || [])
              .map(
                (topic) =>
                  `<option value="${escapeHtml(topic)}" ${topic === currentSnap.topic ? 'selected' : ''}>${escapeHtml(topic)}</option>`
              )
              .join('')}
          </select>
        </div>

        <details id="manual-log-details" style="border-top:1px solid var(--border-subtle);padding-top:14px;">
          <summary style="cursor:pointer;font-size:13.5px;font-weight:600;color:var(--accent-teal);">
            + Registrar sessão manualmente (estudo offline / retrospectivo)
          </summary>
          <form id="manual-session-form" style="margin-top:14px;display:flex;flex-direction:column;gap:12px;">
            <div class="form-grid-3">
              <div>
                <label class="field-label" for="manual-minutes">Duração (min)</label>
                <input class="input mono" type="number" id="manual-minutes" min="1" max="720" value="60" required />
              </div>
              <div>
                <label class="field-label" for="manual-date">Data</label>
                <input class="input mono" type="date" id="manual-date" value="${getTodayISO()}" required />
              </div>
              <div>
                <label class="field-label" for="manual-questions">Questões (total / certas)</label>
                <div style="display:flex;gap:6px;">
                  <input class="input mono" type="number" id="manual-q-total" min="0" placeholder="Total" />
                  <input class="input mono" type="number" id="manual-q-correct" min="0" placeholder="Certas" />
                </div>
              </div>
            </div>
            <div>
              <label class="field-label" for="manual-notes">Anotações / Pontos de atenção</label>
              <input class="input" type="text" id="manual-notes" placeholder="Ex.: Revisar NBC TSP 07 e jurisprudência do TCE-RJ..." />
            </div>
            <div style="display:flex;justify-content:flex-end;">
              <button type="submit" class="btn btn-primary btn-sm" id="btn-save-manual-session">Salvar Sessão Manual</button>
            </div>
          </form>
        </details>
      </section>

      <div style="display:flex;flex-direction:column;gap:20px;">
        <section class="card" aria-label="Últimas notícias TCE-RJ">
          <div class="card-header">
            <div>
              <h2 class="card-title">Radar TCE-RJ</h2>
              <p class="card-subtitle">${escapeHtml(CONCURSO_OVERVIEW.situacao)}</p>
            </div>
            <button type="button" class="btn btn-secondary btn-sm" id="btn-goto-news">Ver tudo</button>
          </div>
          <div style="display:flex;flex-direction:column;gap:12px;">
            ${latestNews
              .map(
                (item) => `
              <article style="padding-bottom:12px;border-bottom:1px solid var(--border-subtle);">
                <div class="news-meta" style="margin-bottom:4px;">
                  <span class="tag ${item.category === 'Oficial' ? 'tag-especifico' : item.category === 'Banca' ? 'tag-amber' : 'tag-basico'}">${escapeHtml(item.category)}</span>
                  <span class="mono">${formatDateBR(item.date)}</span>
                  <span>· ${escapeHtml(item.source)}</span>
                </div>
                <a href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer" style="font-size:13.5px;font-weight:600;color:var(--text-primary);display:block;line-height:1.35;">
                  ${escapeHtml(item.title)}
                </a>
              </article>
            `
              )
              .join('')}
          </div>
        </section>

        <section class="card" aria-label="Sessões recentes">
          <div class="card-header">
            <div>
              <h2 class="card-title">Últimas Sessões</h2>
              <p class="card-subtitle">Registros mais recentes</p>
            </div>
            <button type="button" class="btn btn-secondary btn-sm" id="btn-goto-analytics">Histórico</button>
          </div>
          ${
            recentSessions.length === 0
              ? `<div class="empty-state" style="padding:18px 8px;">Nenhuma sessão registrada ainda. Inicie o cronômetro ou adicione uma sessão manual.</div>`
              : `
            <div style="display:flex;flex-direction:column;gap:10px;">
              ${recentSessions
                .map((ses) => {
                  const sub = store.getSubjectById(ses.subjectId);
                  const typeObj = STUDY_TYPES.find((t) => t.id === ses.studyType);
                  return `
                    <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px;background:var(--bg-surface-subtle);border-radius:var(--radius-sm);">
                      <div style="min-width:0;">
                        <div style="font-size:13.5px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
                          <span style="display:inline-block;width:8px;height:8px;border-radius:2px;background:${sub?.color || '#0F766E'};margin-right:6px;"></span>
                          ${escapeHtml(sub?.shortName || 'Matéria')}
                        </div>
                        <div style="font-size:12px;color:var(--text-muted);">
                          ${formatDateBR(ses.date)} · ${escapeHtml(typeObj?.label || ses.studyType)}
                          ${ses.questionsTotal > 0 ? ` · ${ses.questionsCorrect}/${ses.questionsTotal}q` : ''}
                        </div>
                      </div>
                      <strong class="mono" style="font-size:13.5px;color:var(--accent-teal);flex-shrink:0;">
                        ${formatMinutesToHours(ses.durationMinutes)}
                      </strong>
                    </div>
                  `;
                })
                .join('')}
            </div>
          `
          }
        </section>
      </div>
    </div>
  `;

  // Event listeners
  container.querySelector('#btn-load-sample')?.addEventListener('click', async () => {
    try {
      const ok = await store.loadSampleData();
      if (ok) showToast('Dados de exemplo salvos na sua conta! Você pode limpar tudo em Estatísticas.');
    } catch {
      showToast('Erro ao carregar dados de exemplo.');
    }
  });

  container.querySelector('#btn-edit-daily-goal')?.addEventListener('click', async () => {
    const currentHours = (state.dailyGoalMinutes / 60).toFixed(1);
    const input = window.prompt('Qual sua meta diária de estudo (em horas)? Ex.: 3, 4 ou 4.5', currentHours);
    if (input === null) return;
    const parsed = parseFloat(input.replace(',', '.'));
    if (!Number.isFinite(parsed) || parsed < 0.5 || parsed > 12) {
      showToast('Informe um valor entre 0,5h e 12h.');
      return;
    }
    try {
      const ok = await store.setDailyGoalMinutes(Math.round(parsed * 60));
      if (ok) showToast(`Meta diária atualizada para ${formatMinutesToHours(Math.round(parsed * 60))}.`);
    } catch {
      showToast('Não foi possível salvar a meta diária.');
    }
  });

  container.querySelectorAll('[data-timer-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      timerEngine.setMode(btn.dataset.timerMode);
      renderOverviewView(container, { onNavigate, showToast });
    });
  });

  container.querySelector('#btn-timer-toggle')?.addEventListener('click', () => {
    timerEngine.toggle();
    const toggleBtn = container.querySelector('#btn-timer-toggle');
    const s = timerEngine.getSnapshot();
    if (toggleBtn) {
      toggleBtn.textContent = s.running ? 'Pausar' : s.elapsedFocusSeconds > 0 ? 'Retomar' : 'Iniciar Estudo';
    }
  });

  container.querySelector('#btn-timer-reset')?.addEventListener('click', () => {
    timerEngine.reset();
    renderOverviewView(container, { onNavigate, showToast });
  });

  container.querySelector('#btn-timer-finish')?.addEventListener('click', () => {
    timerEngine.pause();
    const s = timerEngine.getSnapshot();
    const minutes = Math.max(1, Math.round(s.elapsedFocusSeconds / 60));
    if (s.elapsedFocusSeconds < 30) {
      showToast('Cronômetro com menos de 30s. Use o registro manual para sessões rápidas.');
      return;
    }
    openFinishSessionModal(minutes, s, showToast);
  });

  container.querySelector('#timer-subject-select')?.addEventListener('change', (e) => {
    timerEngine.setContext({ subjectId: e.target.value, topic: '' });
    renderOverviewView(container, { onNavigate, showToast });
  });

  container.querySelector('#timer-study-type')?.addEventListener('change', (e) => {
    timerEngine.setContext({ studyType: e.target.value });
  });

  container.querySelector('#timer-topic-select')?.addEventListener('change', (e) => {
    timerEngine.setContext({ topic: e.target.value });
  });

  container.querySelector('#manual-session-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const s = timerEngine.getSnapshot();
    const mins = Number(container.querySelector('#manual-minutes').value);
    const date = container.querySelector('#manual-date').value;
    const qTotal = Number(container.querySelector('#manual-q-total').value || 0);
    const qCorrect = Number(container.querySelector('#manual-q-correct').value || 0);
    const notes = container.querySelector('#manual-notes').value;

    try {
      const saved = await store.addSession({
        subjectId: s.subjectId,
        topic: s.topic,
        durationMinutes: mins,
        studyType: s.studyType,
        questionsTotal: qTotal,
        questionsCorrect: qCorrect,
        notes,
        date,
      });
      if (saved) showToast(`Sessão de ${formatMinutesToHours(mins)} registrada com sucesso!`);
    } catch {
      showToast('Erro ao registrar sessão.');
    }
  });

  container.querySelector('#btn-goto-news')?.addEventListener('click', () => onNavigate('news'));
  container.querySelector('#btn-goto-analytics')?.addEventListener('click', () => onNavigate('analytics'));
}

/**
 * Atualiza apenas os elementos visuais do relógio sem re-renderizar a página inteira
 */
export function updateTimerVisualsInDOM(snap) {
  const clockEl = document.getElementById('timer-clock-readout');
  const elapsedEl = document.getElementById('timer-elapsed-readout');
  const phaseEl = document.getElementById('timer-phase-readout');
  const ringEl = document.getElementById('timer-ring-fg');
  const toggleBtn = document.getElementById('btn-timer-toggle');

  if (clockEl) clockEl.textContent = formatTimerClock(snap.displaySeconds);
  if (elapsedEl) elapsedEl.textContent = formatTimerClock(snap.elapsedFocusSeconds);
  if (phaseEl) {
    phaseEl.textContent =
      snap.mode === 'stopwatch' ? 'Cronômetro' : snap.phase === 'focus' ? 'Foco' : 'Pausa';
  }
  if (ringEl) {
    const dashOffset = RING_CIRCUMFERENCE * (1 - snap.progress);
    ringEl.setAttribute('stroke-dashoffset', dashOffset.toFixed(2));
  }
  if (toggleBtn) {
    toggleBtn.textContent = snap.running
      ? 'Pausar'
      : snap.elapsedFocusSeconds > 0
      ? 'Retomar'
      : 'Iniciar Estudo';
  }
}

function openFinishSessionModal(defaultMinutes, snap, showToast) {
  const sub = store.getSubjectById(snap.subjectId);
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  backdrop.innerHTML = `
    <div class="modal-box" role="dialog" aria-modal="true" aria-labelledby="finish-modal-title">
      <h2 id="finish-modal-title" class="card-title" style="font-size:17px;margin-bottom:4px;">Registrar Sessão Concluída</h2>
      <p class="card-subtitle" style="margin-bottom:16px;">${escapeHtml(sub?.name || '')}</p>
      <form id="finish-session-form" style="display:flex;flex-direction:column;gap:12px;">
        <div class="form-grid-3">
          <div>
            <label class="field-label" for="fin-mins">Duração (min)</label>
            <input class="input mono" id="fin-mins" type="number" min="1" max="720" value="${defaultMinutes}" required />
          </div>
          <div>
            <label class="field-label" for="fin-q-total">Questões feitas</label>
            <input class="input mono" id="fin-q-total" type="number" min="0" value="0" />
          </div>
          <div>
            <label class="field-label" for="fin-q-correct">Acertos</label>
            <input class="input mono" id="fin-q-correct" type="number" min="0" value="0" />
          </div>
        </div>
        <div>
          <label class="field-label" for="fin-notes">Anotações da sessão (opcional)</label>
          <textarea class="textarea" id="fin-notes" rows="3" placeholder="Principais pontos revisados, erros recorrentes ou lei seca..."></textarea>
        </div>
        <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:6px;">
          <button type="button" class="btn btn-secondary" id="fin-cancel">Cancelar</button>
          <button type="submit" class="btn btn-teal">Confirmar Registro</button>
        </div>
      </form>
    </div>
  `;

  document.body.appendChild(backdrop);

  const close = () => backdrop.remove();
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) close();
  });
  backdrop.querySelector('#fin-cancel').addEventListener('click', close);

  backdrop.querySelector('#finish-session-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const mins = Number(backdrop.querySelector('#fin-mins').value);
    const qTotal = Number(backdrop.querySelector('#fin-q-total').value || 0);
    const qCorrect = Number(backdrop.querySelector('#fin-q-correct').value || 0);
    const notes = backdrop.querySelector('#fin-notes').value;

    try {
      const saved = await store.addSession({
        subjectId: snap.subjectId,
        topic: snap.topic,
        durationMinutes: mins,
        studyType: snap.studyType,
        questionsTotal: qTotal,
        questionsCorrect: qCorrect,
        notes,
        date: getTodayISO(),
      });
      if (saved) {
        timerEngine.reset();
        close();
        showToast(`Sessão de ${formatMinutesToHours(mins)} salva em ${sub?.shortName || 'Matéria'}!`);
      }
    } catch {
      showToast('Erro ao salvar sessão.');
    }
  });
}
