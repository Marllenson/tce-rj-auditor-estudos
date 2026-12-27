/**
 * Store reativo com persistência em localStorage, cálculo de métricas, streak e backup JSON
 */

import { DEFAULT_SYLLABUS } from '../data/syllabus.js';
import { CURATED_NEWS } from '../data/news.js';
import { generateId, getTodayISO, toLocalISODate } from '../utils/format.js';

const STORAGE_KEY = 'tce_rj_auditor_contabeis_v1';

function createDefaultState() {
  return {
    theme: 'light',
    dailyGoalMinutes: 240, // 4h por dia
    subjects: structuredClone(DEFAULT_SYLLABUS),
    sessions: [],
    completedTopics: {}, // { "subjectId::topicIndex": true }
    customNews: [],
    liveNews: [],
    liveNewsUpdatedAt: null,
    bookmarkedNews: ['news_2026_12_14_orcamento'],
    readNews: [],
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();
    const parsed = JSON.parse(raw);
    const defaults = createDefaultState();
    return {
      ...defaults,
      ...parsed,
      subjects: Array.isArray(parsed.subjects) && parsed.subjects.length > 0 ? parsed.subjects : defaults.subjects,
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
      completedTopics: parsed.completedTopics && typeof parsed.completedTopics === 'object' ? parsed.completedTopics : {},
      customNews: Array.isArray(parsed.customNews) ? parsed.customNews : [],
      liveNews: Array.isArray(parsed.liveNews) ? parsed.liveNews : [],
      bookmarkedNews: Array.isArray(parsed.bookmarkedNews) ? parsed.bookmarkedNews : defaults.bookmarkedNews,
      readNews: Array.isArray(parsed.readNews) ? parsed.readNews : [],
    };
  } catch {
    return createDefaultState();
  }
}

class AppStore {
  constructor() {
    this.state = loadState();
    this.listeners = new Set();
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  notify() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch {
      // Ignore quota errors
    }
    this.listeners.forEach((fn) => fn(this.state));
  }

  getState() {
    return this.state;
  }

  setTheme(theme) {
    this.state.theme = theme;
    document.documentElement.setAttribute('data-theme', theme);
    this.notify();
  }

  toggleTheme() {
    this.setTheme(this.state.theme === 'dark' ? 'light' : 'dark');
  }

  setDailyGoalMinutes(minutes) {
    const clamped = Math.max(30, Math.min(720, Math.round(minutes)));
    this.state.dailyGoalMinutes = clamped;
    this.notify();
  }

  // ==================== SESSIONS ====================

  addSession({
    subjectId,
    topic = '',
    durationMinutes,
    studyType = 'teoria',
    questionsTotal = 0,
    questionsCorrect = 0,
    notes = '',
    date = getTodayISO(),
  }) {
    const mins = Math.max(1, Math.round(Number(durationMinutes) || 0));
    const qTotal = Math.max(0, Math.round(Number(questionsTotal) || 0));
    const qCorrect = Math.max(0, Math.min(qTotal, Math.round(Number(questionsCorrect) || 0)));

    const session = {
      id: generateId('ses'),
      subjectId,
      topic: topic.trim(),
      durationMinutes: mins,
      studyType,
      questionsTotal: qTotal,
      questionsCorrect: qCorrect,
      notes: notes.trim(),
      date: date || getTodayISO(),
      createdAt: new Date().toISOString(),
    };

    this.state.sessions.unshift(session);
    this.notify();
    return session;
  }

  deleteSession(sessionId) {
    this.state.sessions = this.state.sessions.filter((s) => s.id !== sessionId);
    this.notify();
  }

  // ==================== SUBJECTS & TOPICS ====================

  getSubjectById(id) {
    return this.state.subjects.find((s) => s.id === id);
  }

  addSubject({ name, shortName, group = 'especificos', color = '#0F766E', weeklyGoalHours = 2, weight = 'Média', topics = [] }) {
    const cleanName = name.trim();
    if (!cleanName) return null;
    const subject = {
      id: generateId('sub'),
      name: cleanName,
      shortName: (shortName || cleanName.slice(0, 14)).trim(),
      group,
      color,
      weeklyGoalHours: Math.max(0.5, Number(weeklyGoalHours) || 2),
      weight,
      topics: topics.length > 0 ? topics : ['Tópico inicial — personalize conforme seu material'],
    };
    this.state.subjects.push(subject);
    this.notify();
    return subject;
  }

  updateSubjectGoal(subjectId, weeklyGoalHours) {
    const sub = this.getSubjectById(subjectId);
    if (!sub) return;
    sub.weeklyGoalHours = Math.max(0.5, Math.min(40, Number(weeklyGoalHours) || 1));
    this.notify();
  }

  addTopicToSubject(subjectId, topicText) {
    const sub = this.getSubjectById(subjectId);
    const clean = topicText.trim();
    if (!sub || !clean) return;
    sub.topics.push(clean);
    this.notify();
  }

  deleteSubject(subjectId) {
    if (this.state.subjects.length <= 1) return false;
    this.state.subjects = this.state.subjects.filter((s) => s.id !== subjectId);
    this.notify();
    return true;
  }

  toggleTopic(subjectId, topicIndex) {
    const key = `${subjectId}::${topicIndex}`;
    this.state.completedTopics[key] = !this.state.completedTopics[key];
    this.notify();
  }

  isTopicCompleted(subjectId, topicIndex) {
    return Boolean(this.state.completedTopics[`${subjectId}::${topicIndex}`]);
  }

  // ==================== NEWS ====================

  getAllNews() {
    const merged = [...this.state.customNews, ...this.state.liveNews, ...CURATED_NEWS];
    const seen = new Set();
    return merged
      .filter((item) => {
        const key = (item.title || '').toLowerCase().trim();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }

  setLiveNews(items) {
    this.state.liveNews = items;
    this.state.liveNewsUpdatedAt = new Date().toISOString();
    this.notify();
  }

  addCustomNews({ title, source, url, category = 'Oficial', summary = '', date = getTodayISO() }) {
    const item = {
      id: generateId('news_custom'),
      title: title.trim(),
      source: source.trim() || 'Nota Pessoal',
      url: url.trim(),
      category,
      summary: summary.trim(),
      date: date || getTodayISO(),
      isCustom: true,
    };
    this.state.customNews.unshift(item);
    this.notify();
    return item;
  }

  deleteCustomNews(id) {
    this.state.customNews = this.state.customNews.filter((n) => n.id !== id);
    this.state.bookmarkedNews = this.state.bookmarkedNews.filter((b) => b !== id);
    this.notify();
  }

  toggleBookmarkNews(id) {
    if (this.state.bookmarkedNews.includes(id)) {
      this.state.bookmarkedNews = this.state.bookmarkedNews.filter((b) => b !== id);
    } else {
      this.state.bookmarkedNews.push(id);
    }
    this.notify();
  }

  markNewsRead(id) {
    if (!this.state.readNews.includes(id)) {
      this.state.readNews.push(id);
      this.notify();
    }
  }

  // ==================== METRICS & ANALYTICS ====================

  getTodayMinutes() {
    const today = getTodayISO();
    return this.state.sessions
      .filter((s) => s.date === today)
      .reduce((sum, s) => sum + s.durationMinutes, 0);
  }

  getWeekStartISO() {
    const now = new Date();
    const day = now.getDay(); // 0=Dom, 1=Seg...
    const diffToMonday = day === 0 ? 6 : day - 1;
    const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - diffToMonday);
    return toLocalISODate(monday);
  }

  getWeekMinutes(subjectId = null) {
    const weekStart = this.getWeekStartISO();
    return this.state.sessions
      .filter((s) => s.date >= weekStart && (!subjectId || s.subjectId === subjectId))
      .reduce((sum, s) => sum + s.durationMinutes, 0);
  }

  getTotalMinutes(subjectId = null) {
    return this.state.sessions
      .filter((s) => !subjectId || s.subjectId === subjectId)
      .reduce((sum, s) => sum + s.durationMinutes, 0);
  }

  getQuestionStats(subjectId = null) {
    const list = this.state.sessions.filter((s) => !subjectId || s.subjectId === subjectId);
    const total = list.reduce((sum, s) => sum + (s.questionsTotal || 0), 0);
    const correct = list.reduce((sum, s) => sum + (s.questionsCorrect || 0), 0);
    const accuracy = total > 0 ? Math.round((correct / total) * 100) : null;
    return { total, correct, accuracy };
  }

  getEditalProgress(subjectId = null) {
    const targets = subjectId
      ? this.state.subjects.filter((s) => s.id === subjectId)
      : this.state.subjects;
    let total = 0;
    let done = 0;
    for (const sub of targets) {
      const topics = sub.topics || [];
      total += topics.length;
      topics.forEach((_, idx) => {
        if (this.isTopicCompleted(sub.id, idx)) done += 1;
      });
    }
    return {
      done,
      total,
      percent: total > 0 ? Math.round((done / total) * 100) : 0,
    };
  }

  getStreakDays() {
    const activeDates = new Set(this.state.sessions.map((s) => s.date));
    if (activeDates.size === 0) return 0;

    let streak = 0;
    const cursor = new Date();
    const todayISO = toLocalISODate(cursor);

    // Se ainda não estudou hoje, permite contar a sequência a partir de ontem
    if (!activeDates.has(todayISO)) {
      cursor.setDate(cursor.getDate() - 1);
    }

    while (activeDates.has(toLocalISODate(cursor))) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    }
    return streak;
  }

  getDailySeries(days = 14) {
    const map = {};
    for (const s of this.state.sessions) {
      map[s.date] = (map[s.date] || 0) + s.durationMinutes;
    }

    const result = [];
    const now = new Date();
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const iso = toLocalISODate(d);
      result.push({
        date: iso,
        minutes: map[iso] || 0,
      });
    }
    return result;
  }

  // ==================== DEMO & BACKUP ====================

  loadSampleData() {
    const now = new Date();
    const dayOffset = (n) => {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - n);
      return toLocalISODate(d);
    };

    const sampleSessions = [
      { subjectId: 'contabilidade-publica', topic: 'Plano de Contas Aplicado ao Setor Público (PCASP) e Natureza da Informação', durationMinutes: 95, studyType: 'teoria', questionsTotal: 25, questionsCorrect: 21, notes: 'Revisar contas de controle 7 e 8 no PCASP.', date: dayOffset(0) },
      { subjectId: 'afo', topic: 'Lei Complementar nº 101/2000 (LRF): RCL, Despesa com Pessoal, Dívida e RREO/RGF', durationMinutes: 65, studyType: 'questoes', questionsTotal: 40, questionsCorrect: 34, notes: 'Bateria Cebraspe LRF — atenção aos limites do TCE.', date: dayOffset(0) },
      { subjectId: 'contabilidade-geral', topic: 'Elaboração de BP, DRE, DRA, DMPL, DFC (CPC 03) e DVA (CPC 09)', durationMinutes: 120, studyType: 'questoes', questionsTotal: 32, questionsCorrect: 26, notes: 'Método indireto da DFC e ajustes de depreciação.', date: dayOffset(1) },
      { subjectId: 'controle-externo', topic: 'Lei Orgânica do TCE-RJ (LC Estadual nº 63/1990)', durationMinutes: 80, studyType: 'lei_seca', questionsTotal: 20, questionsCorrect: 18, notes: 'Artigos sobre competências e tomada de contas especial.', date: dayOffset(1) },
      { subjectId: 'auditoria-governamental', topic: 'Normas Brasileiras de Auditoria do Setor Público (NBASP — Níveis 1 a 4 / ISSAI)', durationMinutes: 75, studyType: 'teoria', questionsTotal: 18, questionsCorrect: 15, notes: 'Diferença entre auditoria de conformidade e operacional.', date: dayOffset(2) },
      { subjectId: 'licitacoes-contratos', topic: 'Nova Lei de Licitações e Contratos (Lei nº 14.133/2021): Princípios e Fase Preparatória', durationMinutes: 90, studyType: 'revisao', questionsTotal: 30, questionsCorrect: 27, notes: 'ETP, matriz de riscos e modalidades.', date: dayOffset(2) },
      { subjectId: 'peca-tecnica', topic: 'Achados de Auditoria: Critério, Situação Encontrada, Causas, Efeitos e Proposta de Encaminhamento', durationMinutes: 110, studyType: 'discursiva', questionsTotal: 0, questionsCorrect: 0, notes: 'Simulado de peça técnica (48 linhas) sobre dispensa indevida.', date: dayOffset(3) },
      { subjectId: 'contabilidade-publica', topic: 'Procedimentos Contábeis Patrimoniais (PCP): Ativo Imobilizado, Intangível e Depreciação', durationMinutes: 105, studyType: 'questoes', questionsTotal: 35, questionsCorrect: 30, notes: 'MCASP parte II — mensuração subsequente.', date: dayOffset(4) },
      { subjectId: 'analise-demonstracoes', topic: 'Indicadores de Rentabilidade e Lucratividade (ROE, ROA, Margens e DuPont)', durationMinutes: 60, studyType: 'questoes', questionsTotal: 24, questionsCorrect: 20, notes: 'Decomposição DuPont e giro do ativo.', date: dayOffset(5) },
      { subjectId: 'analise-dados', topic: 'Banco de Dados Relacionais, Modelagem e Consultas SQL', durationMinutes: 70, studyType: 'teoria', questionsTotal: 15, questionsCorrect: 13, notes: 'JOINs, GROUP BY e funções de janela.', date: dayOffset(6) },
      { subjectId: 'contabilidade-geral', topic: 'CPC 00 (R2) — Estrutura Conceitual para Relatório Financeiro', durationMinutes: 85, studyType: 'revisao', questionsTotal: 28, questionsCorrect: 25, notes: 'Características qualitativas fundamentais e de melhoria.', date: dayOffset(7) },
      { subjectId: 'direito-administrativo', topic: 'Responsabilidade Civil do Estado e Improbidade Administrativa (Lei nº 8.429/92 atualizada)', durationMinutes: 60, studyType: 'lei_seca', questionsTotal: 22, questionsCorrect: 17, notes: 'Alterações da Lei 14.230/21 (exigência de dolo).', date: dayOffset(9) },
    ];

    this.state.sessions = sampleSessions.map((s) => ({
      ...s,
      id: generateId('ses'),
      createdAt: new Date().toISOString(),
    }));

    this.state.completedTopics = {
      'contabilidade-publica::0': true,
      'contabilidade-publica::1': true,
      'contabilidade-publica::2': true,
      'contabilidade-geral::0': true,
      'contabilidade-geral::1': true,
      'contabilidade-geral::2': true,
      'afo::0': true,
      'afo::1': true,
      'afo::2': true,
      'controle-externo::0': true,
      'controle-externo::1': true,
      'auditoria-governamental::0': true,
      'licitacoes-contratos::0': true,
      'peca-tecnica::0': true,
      'analise-demonstracoes::0': true,
      'analise-demonstracoes::1': true,
      'lingua-portuguesa::0': true,
    };

    this.notify();
  }

  exportBackupJSON() {
    return JSON.stringify(this.state, null, 2);
  }

  importBackupJSON(jsonString) {
    const parsed = JSON.parse(jsonString);
    if (!parsed || !Array.isArray(parsed.subjects) || !Array.isArray(parsed.sessions)) {
      throw new Error('Arquivo de backup inválido.');
    }
    this.state = {
      ...createDefaultState(),
      ...parsed,
    };
    document.documentElement.setAttribute('data-theme', this.state.theme || 'light');
    this.notify();
  }

  resetAllData() {
    this.state = createDefaultState();
    document.documentElement.setAttribute('data-theme', this.state.theme);
    this.notify();
  }
}

export const store = new AppStore();
