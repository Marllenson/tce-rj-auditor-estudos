/**
 * View: Histórico, Estatísticas de Estudo, Heatmap de Constância e Backup JSON
 */

import { STUDY_TYPES } from '../data/syllabus.js';
import { store } from '../state/store.js';
import {
  escapeHtml,
  formatDateBR,
  formatDateShortBR,
  formatMinutesDecimal,
  formatMinutesToHours,
  getTodayISO,
  toLocalISODate,
} from '../utils/format.js';

let periodDays = 14;
let historySubjectFilter = 'all';

export function renderAnalyticsView(container, { showToast }) {
  const state = store.getState();
  const totalMins = store.getTotalMinutes();
  const dailySeries = store.getDailySeries(periodDays);
  const periodTotalMins = dailySeries.reduce((sum, d) => sum + d.minutes, 0);
  const avgDailyMins = periodDays > 0 ? Math.round(periodTotalMins / periodDays) : 0;
  const qStats = store.getQuestionStats();

  // Horas por matéria
  const subjectTotals = state.subjects
    .map((sub) => ({
      ...sub,
      minutes: store.getTotalMinutes(sub.id),
      q: store.getQuestionStats(sub.id),
    }))
    .filter((s) => s.minutes > 0)
    .sort((a, b) => b.minutes - a.minutes);

  const maxSubMins = subjectTotals[0]?.minutes || 1;

  // Divisão Básicos vs Específicos
  let especificosMins = 0;
  let basicosMins = 0;
  state.sessions.forEach((ses) => {
    const sub = store.getSubjectById(ses.subjectId);
    if (sub?.group === 'especificos') especificosMins += ses.durationMinutes;
    else basicosMins += ses.durationMinutes;
  });
  const espPct = totalMins > 0 ? Math.round((especificosMins / totalMins) * 100) : 0;
  const basPct = totalMins > 0 ? 100 - espPct : 0;

  // Distribuição por modalidade
  const typeTotals = STUDY_TYPES.map((t) => {
    const mins = state.sessions
      .filter((s) => s.studyType === t.id)
      .reduce((acc, s) => acc + s.durationMinutes, 0);
    return { ...t, minutes: mins, pct: totalMins > 0 ? Math.round((mins / totalMins) * 100) : 0 };
  }).filter((t) => t.minutes > 0);

  // Sessões filtradas para tabela
  const filteredSessions = state.sessions.filter(
    (s) => historySubjectFilter === 'all' || s.subjectId === historySubjectFilter
  );

  container.innerHTML = `
    <section class="kpi-grid" aria-label="Indicadores analíticos">
      <article class="kpi-card">
        <span class="kpi-label">Total Acumulado</span>
        <div class="kpi-value">${formatMinutesToHours(totalMins)}</div>
        <div class="kpi-meta">${state.sessions.length} ${state.sessions.length === 1 ? 'sessão registrada' : 'sessões registradas'}</div>
      </article>
      <article class="kpi-card">
        <span class="kpi-label">Média (${periodDays} dias)</span>
        <div class="kpi-value">${formatMinutesToHours(avgDailyMins)}</div>
        <div class="kpi-meta">No período: <strong class="mono">${formatMinutesToHours(periodTotalMins)}</strong></div>
      </article>
      <article class="kpi-card">
        <span class="kpi-label">Específicos vs. Básicos</span>
        <div class="kpi-value">${espPct}% / ${basPct}%</div>
        <div class="kpi-meta">${formatMinutesDecimal(especificosMins)} esp. · ${formatMinutesDecimal(basicosMins)} bás.</div>
      </article>
      <article class="kpi-card">
        <span class="kpi-label">Desempenho em Questões</span>
        <div class="kpi-value">${qStats.accuracy !== null ? `${qStats.accuracy}%` : '—'}</div>
        <div class="kpi-meta">${qStats.correct} acertos de ${qStats.total} questões</div>
      </article>
    </section>

    <div class="analytics-grid">
      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Horas Estudadas por Dia</h2>
            <p class="card-subtitle">Linha tracejada indica sua meta diária (${formatMinutesToHours(state.dailyGoalMinutes)})</p>
          </div>
          <div class="mode-tabs">
            ${[7, 14, 30]
              .map(
                (d) =>
                  `<button type="button" class="mode-tab ${periodDays === d ? 'active' : ''}" data-period="${d}">${d}d</button>`
              )
              .join('')}
          </div>
        </div>
        <div class="chart-wrap">
          ${renderDailyBarChartSVG(dailySeries, state.dailyGoalMinutes)}
        </div>
      </section>

      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Constância (12 Semanas)</h2>
            <p class="card-subtitle">Intensidade diária de horas líquidas</p>
          </div>
          <span class="tag tag-especifico mono">Streak: ${store.getStreakDays()}d</span>
        </div>
        ${renderHeatmapHTML(state.sessions, state.dailyGoalMinutes)}
        <div style="display:flex;align-items:center;justify-content:flex-end;gap:6px;margin-top:12px;font-size:11.5px;color:var(--text-muted);">
          <span>Menos</span>
          <span style="width:11px;height:11px;border-radius:2px;background:var(--heat-0);display:inline-block;"></span>
          <span style="width:11px;height:11px;border-radius:2px;background:var(--heat-1);display:inline-block;"></span>
          <span style="width:11px;height:11px;border-radius:2px;background:var(--heat-2);display:inline-block;"></span>
          <span style="width:11px;height:11px;border-radius:2px;background:var(--heat-3);display:inline-block;"></span>
          <span style="width:11px;height:11px;border-radius:2px;background:var(--heat-4);display:inline-block;"></span>
          <span>Meta+</span>
        </div>
      </section>
    </div>

    <div class="analytics-grid">
      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Distribuição por Disciplina</h2>
            <p class="card-subtitle">Tempo líquido acumulado e taxa de acerto por matéria</p>
          </div>
        </div>
        ${
          subjectTotals.length === 0
            ? `<div class="empty-state">Registre sessões de estudo para visualizar a distribuição por disciplina.</div>`
            : subjectTotals
                .map((sub) => {
                  const pct = Math.round((sub.minutes / maxSubMins) * 100);
                  const share = totalMins > 0 ? Math.round((sub.minutes / totalMins) * 100) : 0;
                  return `
                    <div class="bar-row">
                      <div class="bar-row-head">
                        <span style="font-weight:600;">
                          <span style="display:inline-block;width:9px;height:9px;border-radius:2px;background:${escapeHtml(sub.color)};margin-right:7px;"></span>
                          ${escapeHtml(sub.name)}
                        </span>
                        <span class="mono" style="color:var(--text-secondary);white-space:nowrap;">
                          ${formatMinutesToHours(sub.minutes)} (${share}%)${sub.q.total > 0 ? ` · ${sub.q.accuracy}%` : ''}
                        </span>
                      </div>
                      <div class="progress-track">
                        <div class="progress-fill" style="width:${pct}%;background:${escapeHtml(sub.color)}"></div>
                      </div>
                    </div>
                  `;
                })
                .join('')
        }
      </section>

      <section class="card" style="display:flex;flex-direction:column;justify-content:space-between;gap:18px;">
        <div>
          <div class="card-header">
            <div>
              <h2 class="card-title">Modalidades de Estudo</h2>
              <p class="card-subtitle">Equilíbrio entre teoria, questões, revisão e discursiva</p>
            </div>
          </div>
          ${
            typeTotals.length === 0
              ? `<div class="empty-state" style="padding:18px 8px;">Sem registros por modalidade ainda.</div>`
              : typeTotals
                  .map(
                    (t) => `
                  <div class="bar-row">
                    <div class="bar-row-head">
                      <span style="font-weight:600;">${escapeHtml(t.label)}</span>
                      <span class="mono" style="color:var(--text-secondary);">${formatMinutesToHours(t.minutes)} (${t.pct}%)</span>
                    </div>
                    <div class="progress-track">
                      <div class="progress-fill" style="width:${t.pct}%"></div>
                    </div>
                  </div>
                `
                  )
                  .join('')
          }
        </div>

        <div style="border-top:1px solid var(--border-subtle);padding-top:14px;">
          <div style="font-size:13px;font-weight:700;margin-bottom:8px;">Backup &amp; Gestão de Dados</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn btn-secondary btn-sm" id="btn-export-json">Exportar JSON</button>
            <label class="btn btn-secondary btn-sm" style="cursor:pointer;">
              Importar JSON
              <input type="file" id="input-import-json" accept="application/json" style="display:none;" />
            </label>
            <button type="button" class="btn btn-danger-soft btn-sm" id="btn-reset-all">Limpar Dados</button>
          </div>
        </div>
      </section>
    </div>

    <section class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">Histórico de Sessões</h2>
          <p class="card-subtitle">${filteredSessions.length} registros exibidos</p>
        </div>
        <select class="select" id="history-subject-filter" style="width:auto;min-width:220px;">
          <option value="all">Todas as disciplinas</option>
          ${state.subjects
            .map(
              (s) =>
                `<option value="${s.id}" ${historySubjectFilter === s.id ? 'selected' : ''}>${escapeHtml(s.name)}</option>`
            )
            .join('')}
        </select>
      </div>

      ${
        filteredSessions.length === 0
          ? `<div class="empty-state">Nenhuma sessão encontrada para este filtro.</div>`
          : `
        <div class="session-table-wrap">
          <table class="session-table">
            <thead>
              <tr>
                <th>Data</th>
                <th>Disciplina / Tópico</th>
                <th>Tipo</th>
                <th>Duração</th>
                <th>Questões</th>
                <th>Notas</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              ${filteredSessions
                .map((ses) => {
                  const sub = store.getSubjectById(ses.subjectId);
                  const typeObj = STUDY_TYPES.find((t) => t.id === ses.studyType);
                  const acc =
                    ses.questionsTotal > 0 ? Math.round((ses.questionsCorrect / ses.questionsTotal) * 100) : null;
                  return `
                    <tr>
                      <td class="mono" style="white-space:nowrap;">${formatDateBR(ses.date)}</td>
                      <td>
                        <div style="font-weight:600;">
                          <span style="display:inline-block;width:8px;height:8px;border-radius:2px;background:${escapeHtml(sub?.color || '#0F766E')};margin-right:6px;"></span>
                          ${escapeHtml(sub?.name || 'Disciplina removida')}
                        </div>
                        ${ses.topic ? `<div style="font-size:12px;color:var(--text-muted);margin-top:2px;">${escapeHtml(ses.topic)}</div>` : ''}
                      </td>
                      <td><span class="tag">${escapeHtml(typeObj?.label || ses.studyType)}</span></td>
                      <td class="mono" style="font-weight:700;color:var(--accent-teal);white-space:nowrap;">${formatMinutesToHours(ses.durationMinutes)}</td>
                      <td class="mono" style="white-space:nowrap;">${ses.questionsTotal > 0 ? `${ses.questionsCorrect}/${ses.questionsTotal} (${acc}%)` : '—'}</td>
                      <td style="max-width:220px;color:var(--text-secondary);font-size:12.5px;">${escapeHtml(ses.notes || '—')}</td>
                      <td>
                        <button type="button" class="btn btn-ghost btn-sm" data-delete-session="${ses.id}" title="Excluir sessão">✕</button>
                      </td>
                    </tr>
                  `;
                })
                .join('')}
            </tbody>
          </table>
        </div>
      `
      }
    </section>
  `;

  // Events
  container.querySelectorAll('[data-period]').forEach((btn) => {
    btn.addEventListener('click', () => {
      periodDays = Number(btn.dataset.period);
      renderAnalyticsView(container, { showToast });
    });
  });

  container.querySelector('#history-subject-filter')?.addEventListener('change', (e) => {
    historySubjectFilter = e.target.value;
    renderAnalyticsView(container, { showToast });
  });

  container.querySelectorAll('[data-delete-session]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (!window.confirm('Excluir esta sessão do histórico?')) return;
      try {
        const ok = await store.deleteSession(btn.dataset.deleteSession);
        if (ok) showToast('Sessão removida do histórico.');
      } catch {
        showToast('Erro ao remover sessão.');
      }
    });
  });

  container.querySelector('#btn-export-json')?.addEventListener('click', () => {
    const blob = new Blob([store.exportBackupJSON()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tce-rj-estudos-backup-${getTodayISO()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Backup JSON exportado!');
  });

  container.querySelector('#input-import-json')?.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const ok = await store.importBackupJSON(String(reader.result));
        if (ok) showToast('Backup importado com sucesso!');
      } catch (err) {
        showToast(err.message || 'Erro ao importar backup.');
      }
    };
    reader.readAsText(file);
  });

  container.querySelector('#btn-reset-all')?.addEventListener('click', async () => {
    if (!window.confirm('Tem certeza? Isso apagará todas as sessões, notas e marcações do edital da sua conta.')) {
      return;
    }
    try {
      const ok = await store.resetAllData();
      if (ok) showToast('Dados limpos com sucesso.');
    } catch {
      showToast('Erro ao limpar dados.');
    }
  });
}

function renderDailyBarChartSVG(series, goalMinutes) {
  const width = 620;
  const height = 210;
  const padL = 36;
  const padR = 14;
  const padT = 16;
  const padB = 30;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const maxVal = Math.max(goalMinutes * 1.15, ...series.map((d) => d.minutes), 60);
  const slotW = plotW / series.length;
  const barW = Math.max(6, Math.min(28, slotW * 0.62));
  const goalY = padT + plotH - (goalMinutes / maxVal) * plotH;

  const labelEvery = series.length > 16 ? 5 : series.length > 8 ? 2 : 1;

  const bars = series
    .map((d, idx) => {
      const h = (d.minutes / maxVal) * plotH;
      const x = padL + idx * slotW + (slotW - barW) / 2;
      const y = padT + plotH - h;
      const hitGoal = d.minutes >= goalMinutes;
      const label =
        idx % labelEvery === 0 || idx === series.length - 1
          ? `<text x="${x + barW / 2}" y="${height - 8}" text-anchor="middle" font-size="11" fill="var(--text-muted)" font-family="var(--font-mono)">${formatDateShortBR(d.date)}</text>`
          : '';
      return `
        <g>
          <title>${formatDateBR(d.date)}: ${formatMinutesToHours(d.minutes)}</title>
          <rect
            x="${x.toFixed(1)}"
            y="${y.toFixed(1)}"
            width="${barW.toFixed(1)}"
            height="${Math.max(2, h).toFixed(1)}"
            rx="3"
            fill="${d.minutes === 0 ? 'var(--border-subtle)' : hitGoal ? 'var(--accent-teal)' : 'var(--accent-blue)'}"
          />
          ${label}
        </g>
      `;
    })
    .join('');

  const yTicks = [0, 0.5, 1].map((ratio) => {
    const mins = Math.round(maxVal * ratio);
    const y = padT + plotH - ratio * plotH;
    return `
      <line x1="${padL}" y1="${y.toFixed(1)}" x2="${width - padR}" y2="${y.toFixed(1)}" stroke="var(--border-subtle)" stroke-width="1" />
      <text x="${padL - 6}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="11" fill="var(--text-muted)" font-family="var(--font-mono)">${(mins / 60).toFixed(0)}h</text>
    `;
  });

  return `
    <svg viewBox="0 0 ${width} ${height}" width="100%" style="display:block;min-width:420px;" role="img" aria-label="Gráfico de horas estudadas por dia">
      ${yTicks.join('')}
      <line
        x1="${padL}"
        y1="${goalY.toFixed(1)}"
        x2="${width - padR}"
        y2="${goalY.toFixed(1)}"
        stroke="var(--accent-amber)"
        stroke-width="1.5"
        stroke-dasharray="5 4"
      />
      ${bars}
    </svg>
  `;
}

function renderHeatmapHTML(sessions, goalMinutes) {
  const byDate = {};
  sessions.forEach((s) => {
    byDate[s.date] = (byDate[s.date] || 0) + s.durationMinutes;
  });

  // 12 semanas = 84 dias terminando hoje
  const today = new Date();
  const cols = [];
  for (let w = 11; w >= 0; w--) {
    const cells = [];
    for (let d = 6; d >= 0; d--) {
      const offset = w * 7 + d;
      const dt = new Date(today.getFullYear(), today.getMonth(), today.getDate() - offset);
      const iso = toLocalISODate(dt);
      const mins = byDate[iso] || 0;
      let level = 0;
      if (mins > 0) {
        const ratio = mins / Math.max(60, goalMinutes);
        if (ratio >= 1) level = 4;
        else if (ratio >= 0.65) level = 3;
        else if (ratio >= 0.3) level = 2;
        else level = 1;
      }
      cells.push(
        `<div class="heat-cell heat-${level}" title="${formatDateBR(iso)}: ${formatMinutesToHours(mins)}"></div>`
      );
    }
    cols.push(`<div class="heatmap-col">${cells.join('')}</div>`);
  }

  return `<div class="heatmap-grid">${cols.join('')}</div>`;
}
