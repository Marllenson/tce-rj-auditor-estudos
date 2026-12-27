/**
 * Store reativo sincronizado com Firebase Auth (Google Sign-In) e Firestore Enterprise.
 * Sem fallback em localStorage: visitantes visualizam a interface completa e fazem login
 * com Google sob demanda no primeiro salvamento (ou clicando em "Entrar com Google").
 */

import { onAuthStateChanged } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutUser,
} from '../firebase.js';
import { DEFAULT_SYLLABUS } from '../data/syllabus.js';
import { CURATED_NEWS } from '../data/news.js';
import { getTodayISO, toLocalISODate } from '../utils/format.js';

const VALID_GROUPS = new Set(['especificos', 'basicos']);
const VALID_WEIGHTS = new Set(['Alta', 'Média', 'Baixa']);
const VALID_STUDY_TYPES = new Set(['teoria', 'questoes', 'revisao', 'lei_seca', 'discursiva']);
const VALID_NEWS_CATS = new Set(['Oficial', 'Banca', 'Edital', 'Carreira']);
const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function createPreviewState() {
  return {
    user: null,
    authReady: false,
    syncing: false,
    authFallbackVisible: false,
    authErrorMessage: '',
    theme: 'light',
    dailyGoalMinutes: 240,
    subjects: structuredClone(DEFAULT_SYLLABUS),
    sessions: [],
    completedTopics: [],
    customNews: [],
    liveNews: [],
    liveNewsUpdatedAt: null,
    bookmarkedNews: ['news_2026_12_14_orcamento'],
    readNews: [],
  };
}

class AppStore {
  constructor() {
    this.state = createPreviewState();
    this.listeners = new Set();
    this.unsubscribes = [];
    this.seedingUsers = new Set();
    this.initAuthListener();
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  notify() {
    document.documentElement.setAttribute('data-theme', this.state.theme || 'light');
    this.listeners.forEach((fn) => fn(this.state));
  }

  getState() {
    return this.state;
  }

  clearListeners() {
    this.unsubscribes.forEach((fn) => {
      try {
        fn();
      } catch {
        // Ignore cleanup errors
      }
    });
    this.unsubscribes = [];
  }

  initAuthListener() {
    onAuthStateChanged(auth, async (user) => {
      this.clearListeners();
      if (!user) {
        const preservedLive = this.state.liveNews;
        const preservedLiveAt = this.state.liveNewsUpdatedAt;
        const preservedTheme = this.state.theme;
        this.state = {
          ...createPreviewState(),
          authReady: true,
          theme: preservedTheme,
          liveNews: preservedLive,
          liveNewsUpdatedAt: preservedLiveAt,
        };
        this.notify();
        return;
      }

      this.state.user = {
        uid: user.uid,
        displayName: user.displayName || 'Candidato TCE-RJ',
        email: user.email || '',
        photoURL: user.photoURL || '',
      };
      this.state.authReady = true;
      this.state.syncing = true;
      this.state.authFallbackVisible = false;
      this.state.authErrorMessage = '';
      this.notify();

      try {
        await this.ensureUserInitialized(user.uid);
        this.attachFirestoreListeners(user.uid);
      } catch (err) {
        this.state.syncing = false;
        this.notify();
        console.error(err);
      }
    });
  }

  async ensureUserInitialized(uid) {
    if (this.seedingUsers.has(uid)) return;
    this.seedingUsers.add(uid);

    try {
      // 1. User config document
      const configRef = doc(db, 'userConfigs', uid);
      let configSnap;
      try {
        configSnap = await getDoc(configRef);
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, `userConfigs/${uid}`);
      }

      if (!configSnap.exists()) {
        const defaultConfig = {
          ownerId: uid,
          dailyGoalMinutes: 240,
          theme: this.state.theme === 'dark' ? 'dark' : 'light',
          completedTopics: [],
          bookmarkedNews: ['news_2026_12_14_orcamento'],
          updatedAt: new Date().toISOString(),
        };
        try {
          await setDoc(configRef, defaultConfig);
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `userConfigs/${uid}`);
        }
      }

      // 2. Seed default TCE-RJ Ciências Contábeis subjects if user has none
      const subQ = query(collection(db, 'studySubjects'), where('ownerId', '==', uid));
      let subSnap;
      try {
        subSnap = await getDocs(subQ);
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'studySubjects');
      }

      if (subSnap.empty) {
        const batch = writeBatch(db);
        const nowIso = new Date().toISOString();
        DEFAULT_SYLLABUS.forEach((sub, idx) => {
          const docId = `${uid}__${sub.id}`;
          batch.set(doc(db, 'studySubjects', docId), {
            ownerId: uid,
            slug: sub.id,
            name: sub.name.slice(0, 120),
            shortName: sub.shortName.slice(0, 40),
            group: sub.group,
            color: sub.color,
            weeklyGoalHours: Number(sub.weeklyGoalHours),
            weight: sub.weight,
            topics: sub.topics.slice(0, 60),
            order: idx,
            createdAt: nowIso,
          });
        });
        try {
          await batch.commit();
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, 'studySubjects');
        }
      }
    } finally {
      this.seedingUsers.delete(uid);
    }
  }

  attachFirestoreListeners(uid) {
    const configRef = doc(db, 'userConfigs', uid);
    const unsubConfig = onSnapshot(
      configRef,
      (snap) => {
        if (snap.exists()) {
          const d = snap.data();
          this.state.dailyGoalMinutes = Number(d.dailyGoalMinutes) || 240;
          this.state.theme = d.theme === 'dark' ? 'dark' : 'light';
          this.state.completedTopics = Array.isArray(d.completedTopics) ? d.completedTopics : [];
          this.state.bookmarkedNews = Array.isArray(d.bookmarkedNews) ? d.bookmarkedNews : [];
        }
        this.state.syncing = false;
        this.notify();
      },
      (err) => handleFirestoreError(err, OperationType.GET, `userConfigs/${uid}`)
    );

    const subQ = query(collection(db, 'studySubjects'), where('ownerId', '==', uid));
    const unsubSubjects = onSnapshot(
      subQ,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => (a.order ?? 999) - (b.order ?? 999) || (a.createdAt || '').localeCompare(b.createdAt || ''));
        if (list.length > 0) {
          this.state.subjects = list;
        }
        this.state.syncing = false;
        this.notify();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'studySubjects')
    );

    const sesQ = query(collection(db, 'studySessions'), where('ownerId', '==', uid));
    const unsubSessions = onSnapshot(
      sesQ,
      (snap) => {
        this.state.sessions = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt || '').localeCompare(a.createdAt || ''));
        this.notify();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'studySessions')
    );

    const clipQ = query(collection(db, 'newsClippings'), where('ownerId', '==', uid));
    const unsubClips = onSnapshot(
      clipQ,
      (snap) => {
        this.state.customNews = snap.docs
          .map((d) => ({ id: d.id, ...d.data(), isCustom: true }))
          .sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt || '').localeCompare(a.createdAt || ''));
        this.notify();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'newsClippings')
    );

    this.unsubscribes = [unsubConfig, unsubSubjects, unsubSessions, unsubClips];
  }

  async signIn() {
    const res = await signInWithGoogle();
    if (res.redirected) return null;
    if (!res.user) {
      if (res.needsExternalBrowser) {
        this.state.authFallbackVisible = true;
        this.state.authErrorMessage =
          'O login pop-up foi bloqueado ou está em visualização embutida. Abra o app diretamente no navegador para entrar com sua conta Google.';
        this.notify();
      }
      return null;
    }
    this.state.authFallbackVisible = false;
    this.state.authErrorMessage = '';
    await this.ensureUserInitialized(res.user.uid);
    return res.user;
  }

  async signOut() {
    this.clearListeners();
    await signOutUser();
  }

  dismissAuthFallback() {
    this.state.authFallbackVisible = false;
    this.state.authErrorMessage = '';
    this.notify();
  }

  async ensureAuthenticated() {
    if (auth.currentUser) {
      return auth.currentUser;
    }
    return this.signIn();
  }

  resolveSubjectDocId(subjectId, uid) {
    const direct = this.state.subjects.find((s) => s.id === subjectId);
    if (direct && direct.id.startsWith(`${uid}__`)) return direct.id;
    const bySlug = this.state.subjects.find((s) => s.slug === subjectId || s.id === `${uid}__${subjectId}`);
    if (bySlug) return bySlug.id;
    return subjectId.includes('__') ? subjectId : `${uid}__${subjectId}`;
  }

  async updateUserConfigPatch(uid, patch) {
    const configRef = doc(db, 'userConfigs', uid);
    const payload = {
      ownerId: uid,
      dailyGoalMinutes: this.state.dailyGoalMinutes,
      theme: this.state.theme,
      completedTopics: this.state.completedTopics.slice(0, 500),
      bookmarkedNews: this.state.bookmarkedNews.slice(0, 200),
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    try {
      await setDoc(configRef, payload);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `userConfigs/${uid}`);
    }
  }

  // ==================== THEME & DAILY GOAL ====================

  async toggleTheme() {
    const nextTheme = this.state.theme === 'dark' ? 'light' : 'dark';
    this.state.theme = nextTheme;
    this.notify();
    if (auth.currentUser) {
      await this.updateUserConfigPatch(auth.currentUser.uid, { theme: nextTheme });
    }
  }

  async setDailyGoalMinutes(minutes) {
    const user = await this.ensureAuthenticated();
    if (!user) return false;
    const clamped = Math.max(30, Math.min(720, Math.round(Number(minutes) || 240)));
    await this.updateUserConfigPatch(user.uid, { dailyGoalMinutes: clamped });
    return true;
  }

  // ==================== SESSIONS ====================

  async addSession({
    subjectId,
    topic = '',
    durationMinutes,
    studyType = 'teoria',
    questionsTotal = 0,
    questionsCorrect = 0,
    notes = '',
    date = getTodayISO(),
  }) {
    const user = await this.ensureAuthenticated();
    if (!user) return null;

    const mins = Math.max(1, Math.min(720, Math.round(Number(durationMinutes) || 1)));
    const qTotal = Math.max(0, Math.min(1000, Math.round(Number(questionsTotal) || 0)));
    const qCorrect = Math.max(0, Math.min(qTotal, Math.round(Number(questionsCorrect) || 0)));
    const cleanDate = ISO_DATE_RE.test(date) ? date : getTodayISO();
    const cleanType = VALID_STUDY_TYPES.has(studyType) ? studyType : 'teoria';
    const resolvedSubId = this.resolveSubjectDocId(subjectId, user.uid);

    const docData = {
      ownerId: user.uid,
      subjectId: resolvedSubId.slice(0, 100),
      topic: String(topic || '').trim().slice(0, 240),
      durationMinutes: mins,
      studyType: cleanType,
      questionsTotal: qTotal,
      questionsCorrect: qCorrect,
      notes: String(notes || '').trim().slice(0, 1000),
      date: cleanDate,
      createdAt: new Date().toISOString(),
    };

    try {
      const ref = await addDoc(collection(db, 'studySessions'), docData);
      return { id: ref.id, ...docData };
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'studySessions');
    }
  }

  async deleteSession(sessionId) {
    const user = await this.ensureAuthenticated();
    if (!user) return false;
    try {
      await deleteDoc(doc(db, 'studySessions', sessionId));
      return true;
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `studySessions/${sessionId}`);
    }
  }

  // ==================== SUBJECTS & TOPICS ====================

  getSubjectById(id) {
    return (
      this.state.subjects.find((s) => s.id === id) ||
      this.state.subjects.find((s) => s.slug === id) ||
      null
    );
  }

  async addSubject({
    name,
    shortName,
    group = 'especificos',
    color = '#0F766E',
    weeklyGoalHours = 2,
    weight = 'Média',
    topics = [],
  }) {
    const user = await this.ensureAuthenticated();
    if (!user) return null;

    const cleanName = String(name || '').trim().slice(0, 120);
    if (!cleanName) return null;

    const cleanShort = String(shortName || cleanName.slice(0, 18)).trim().slice(0, 40);
    const cleanGroup = VALID_GROUPS.has(group) ? group : 'especificos';
    const cleanColor = HEX_COLOR_RE.test(color) ? color : '#0F766E';
    const cleanGoal = Math.max(0.5, Math.min(40, Number(weeklyGoalHours) || 2));
    const cleanWeight = VALID_WEIGHTS.has(weight) ? weight : 'Média';
    const cleanTopics = (topics.length > 0 ? topics : ['Tópico inicial — personalize conforme seu material'])
      .map((t) => String(t).trim().slice(0, 220))
      .filter(Boolean)
      .slice(0, 60);

    const slug = cleanName
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 60) || `materia-${Date.now()}`;

    const docData = {
      ownerId: user.uid,
      slug,
      name: cleanName,
      shortName: cleanShort,
      group: cleanGroup,
      color: cleanColor,
      weeklyGoalHours: cleanGoal,
      weight: cleanWeight,
      topics: cleanTopics,
      order: Math.min(200, this.state.subjects.length),
      createdAt: new Date().toISOString(),
    };

    try {
      const ref = await addDoc(collection(db, 'studySubjects'), docData);
      return { id: ref.id, ...docData };
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'studySubjects');
    }
  }

  async updateSubjectGoal(subjectId, weeklyGoalHours) {
    const user = await this.ensureAuthenticated();
    if (!user) return false;
    const resolvedId = this.resolveSubjectDocId(subjectId, user.uid);
    const clamped = Math.max(0.5, Math.min(40, Number(weeklyGoalHours) || 1));
    try {
      await updateDoc(doc(db, 'studySubjects', resolvedId), { weeklyGoalHours: clamped });
      return true;
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `studySubjects/${resolvedId}`);
    }
  }

  async addTopicToSubject(subjectId, topicText) {
    const user = await this.ensureAuthenticated();
    if (!user) return false;
    const resolvedId = this.resolveSubjectDocId(subjectId, user.uid);
    const sub = this.getSubjectById(resolvedId) || this.getSubjectById(subjectId);
    const clean = String(topicText || '').trim().slice(0, 220);
    if (!sub || !clean) return false;
    const nextTopics = [...(sub.topics || []), clean].slice(0, 60);
    try {
      await updateDoc(doc(db, 'studySubjects', resolvedId), { topics: nextTopics });
      return true;
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `studySubjects/${resolvedId}`);
    }
  }

  async deleteSubject(subjectId) {
    const user = await this.ensureAuthenticated();
    if (!user) return false;
    if (this.state.subjects.length <= 1) return false;
    const resolvedId = this.resolveSubjectDocId(subjectId, user.uid);
    try {
      await deleteDoc(doc(db, 'studySubjects', resolvedId));
      return true;
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `studySubjects/${resolvedId}`);
    }
  }

  async toggleTopic(subjectId, topicIndex) {
    const user = await this.ensureAuthenticated();
    if (!user) return false;
    const resolvedId = this.resolveSubjectDocId(subjectId, user.uid);
    const key = `${resolvedId}::${topicIndex}`;
    const set = new Set(this.state.completedTopics);
    if (set.has(key)) set.delete(key);
    else set.add(key);
    await this.updateUserConfigPatch(user.uid, { completedTopics: [...set].slice(0, 500) });
    return true;
  }

  isTopicCompleted(subjectId, topicIndex) {
    const key = `${subjectId}::${topicIndex}`;
    return this.state.completedTopics.includes(key);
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

  async addCustomNews({ title, source, url, category = 'Oficial', summary = '', date = getTodayISO() }) {
    const user = await this.ensureAuthenticated();
    if (!user) return null;

    const cleanTitle = String(title || '').trim().slice(0, 220);
    if (!cleanTitle) return null;

    const docData = {
      ownerId: user.uid,
      title: cleanTitle,
      source: (String(source || '').trim() || 'Nota Pessoal').slice(0, 80),
      category: VALID_NEWS_CATS.has(category) ? category : 'Oficial',
      url: String(url || '').trim().slice(0, 500),
      summary: String(summary || '').trim().slice(0, 800),
      date: ISO_DATE_RE.test(date) ? date : getTodayISO(),
      createdAt: new Date().toISOString(),
    };

    try {
      const ref = await addDoc(collection(db, 'newsClippings'), docData);
      return { id: ref.id, ...docData, isCustom: true };
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'newsClippings');
    }
  }

  async deleteCustomNews(id) {
    const user = await this.ensureAuthenticated();
    if (!user) return false;
    try {
      await deleteDoc(doc(db, 'newsClippings', id));
      if (this.state.bookmarkedNews.includes(id)) {
        const next = this.state.bookmarkedNews.filter((b) => b !== id);
        await this.updateUserConfigPatch(user.uid, { bookmarkedNews: next });
      }
      return true;
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `newsClippings/${id}`);
    }
  }

  async toggleBookmarkNews(id) {
    const user = await this.ensureAuthenticated();
    if (!user) return false;
    const set = new Set(this.state.bookmarkedNews);
    if (set.has(id)) set.delete(id);
    else set.add(id);
    await this.updateUserConfigPatch(user.uid, { bookmarkedNews: [...set].slice(0, 200) });
    return true;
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
    const day = now.getDay();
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

  async loadSampleData() {
    const user = await this.ensureAuthenticated();
    if (!user) return false;

    const now = new Date();
    const dayOffset = (n) => {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - n);
      return toLocalISODate(d);
    };

    const sampleSessions = [
      { slug: 'contabilidade-publica', topic: 'Plano de Contas Aplicado ao Setor Público (PCASP) e Natureza da Informação', durationMinutes: 95, studyType: 'teoria', questionsTotal: 25, questionsCorrect: 21, notes: 'Revisar contas de controle 7 e 8 no PCASP.', date: dayOffset(0) },
      { slug: 'afo', topic: 'Lei Complementar nº 101/2000 (LRF): RCL, Despesa com Pessoal, Dívida e RREO/RGF', durationMinutes: 65, studyType: 'questoes', questionsTotal: 40, questionsCorrect: 34, notes: 'Bateria Cebraspe LRF — atenção aos limites do TCE.', date: dayOffset(0) },
      { slug: 'contabilidade-geral', topic: 'Elaboração de BP, DRE, DRA, DMPL, DFC (CPC 03) e DVA (CPC 09)', durationMinutes: 120, studyType: 'questoes', questionsTotal: 32, questionsCorrect: 26, notes: 'Método indireto da DFC e ajustes de depreciação.', date: dayOffset(1) },
      { slug: 'controle-externo', topic: 'Lei Orgânica do TCE-RJ (LC Estadual nº 63/1990)', durationMinutes: 80, studyType: 'lei_seca', questionsTotal: 20, questionsCorrect: 18, notes: 'Artigos sobre competências e tomada de contas especial.', date: dayOffset(1) },
      { slug: 'auditoria-governamental', topic: 'Normas Brasileiras de Auditoria do Setor Público (NBASP — Níveis 1 a 4 / ISSAI)', durationMinutes: 75, studyType: 'teoria', questionsTotal: 18, questionsCorrect: 15, notes: 'Diferença entre auditoria de conformidade e operacional.', date: dayOffset(2) },
      { slug: 'licitacoes-contratos', topic: 'Nova Lei de Licitações e Contratos (Lei nº 14.133/2021): Princípios e Fase Preparatória', durationMinutes: 90, studyType: 'revisao', questionsTotal: 30, questionsCorrect: 27, notes: 'ETP, matriz de riscos e modalidades.', date: dayOffset(2) },
      { slug: 'peca-tecnica', topic: 'Achados de Auditoria: Critério, Situação Encontrada, Causas, Efeitos e Proposta de Encaminhamento', durationMinutes: 110, studyType: 'discursiva', questionsTotal: 0, questionsCorrect: 0, notes: 'Simulado de peça técnica (48 linhas) sobre dispensa indevida.', date: dayOffset(3) },
      { slug: 'contabilidade-publica', topic: 'Procedimentos Contábeis Patrimoniais (PCP): Ativo Imobilizado, Intangível e Depreciação', durationMinutes: 105, studyType: 'questoes', questionsTotal: 35, questionsCorrect: 30, notes: 'MCASP parte II — mensuração subsequente.', date: dayOffset(4) },
    ];

    const batch = writeBatch(db);
    const createdAt = new Date().toISOString();
    sampleSessions.forEach((s) => {
      const ref = doc(collection(db, 'studySessions'));
      batch.set(ref, {
        ownerId: user.uid,
        subjectId: `${user.uid}__${s.slug}`,
        topic: s.topic,
        durationMinutes: s.durationMinutes,
        studyType: s.studyType,
        questionsTotal: s.questionsTotal,
        questionsCorrect: s.questionsCorrect,
        notes: s.notes,
        date: s.date,
        createdAt,
      });
    });

    const sampleTopics = [
      `${user.uid}__contabilidade-publica::0`,
      `${user.uid}__contabilidade-publica::1`,
      `${user.uid}__contabilidade-publica::2`,
      `${user.uid}__contabilidade-geral::0`,
      `${user.uid}__contabilidade-geral::1`,
      `${user.uid}__afo::0`,
      `${user.uid}__afo::1`,
      `${user.uid}__controle-externo::0`,
      `${user.uid}__controle-externo::1`,
      `${user.uid}__auditoria-governamental::0`,
      `${user.uid}__licitacoes-contratos::0`,
      `${user.uid}__peca-tecnica::0`,
    ];

    batch.set(doc(db, 'userConfigs', user.uid), {
      ownerId: user.uid,
      dailyGoalMinutes: this.state.dailyGoalMinutes,
      theme: this.state.theme,
      completedTopics: [...new Set([...this.state.completedTopics, ...sampleTopics])].slice(0, 500),
      bookmarkedNews: this.state.bookmarkedNews.slice(0, 200),
      updatedAt: createdAt,
    });

    try {
      await batch.commit();
      return true;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'studySessions');
    }
  }

  exportBackupJSON() {
    return JSON.stringify(
      {
        dailyGoalMinutes: this.state.dailyGoalMinutes,
        theme: this.state.theme,
        subjects: this.state.subjects,
        sessions: this.state.sessions,
        completedTopics: this.state.completedTopics,
        bookmarkedNews: this.state.bookmarkedNews,
        customNews: this.state.customNews,
      },
      null,
      2
    );
  }

  async importBackupJSON(jsonString) {
    const user = await this.ensureAuthenticated();
    if (!user) return false;
    const parsed = JSON.parse(jsonString);
    if (!parsed || !Array.isArray(parsed.sessions)) {
      throw new Error('Arquivo de backup inválido.');
    }

    const batch = writeBatch(db);
    const nowIso = new Date().toISOString();
    parsed.sessions.slice(0, 150).forEach((s) => {
      const ref = doc(collection(db, 'studySessions'));
      const qTotal = Math.max(0, Math.min(1000, Math.round(Number(s.questionsTotal) || 0)));
      const qCorrect = Math.max(0, Math.min(qTotal, Math.round(Number(s.questionsCorrect) || 0)));
      batch.set(ref, {
        ownerId: user.uid,
        subjectId: this.resolveSubjectDocId(String(s.subjectId || 'contabilidade-publica'), user.uid).slice(0, 100),
        topic: String(s.topic || '').trim().slice(0, 240),
        durationMinutes: Math.max(1, Math.min(720, Math.round(Number(s.durationMinutes) || 30))),
        studyType: VALID_STUDY_TYPES.has(s.studyType) ? s.studyType : 'teoria',
        questionsTotal: qTotal,
        questionsCorrect: qCorrect,
        notes: String(s.notes || '').trim().slice(0, 1000),
        date: ISO_DATE_RE.test(s.date) ? s.date : getTodayISO(),
        createdAt: nowIso,
      });
    });

    try {
      await batch.commit();
      return true;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'studySessions');
    }
  }

  async resetAllData() {
    const user = await this.ensureAuthenticated();
    if (!user) return false;

    const batch = writeBatch(db);
    this.state.sessions.forEach((s) => batch.delete(doc(db, 'studySessions', s.id)));
    this.state.customNews.forEach((c) => batch.delete(doc(db, 'newsClippings', c.id)));
    batch.set(doc(db, 'userConfigs', user.uid), {
      ownerId: user.uid,
      dailyGoalMinutes: 240,
      theme: this.state.theme,
      completedTopics: [],
      bookmarkedNews: ['news_2026_12_14_orcamento'],
      updatedAt: new Date().toISOString(),
    });

    try {
      await batch.commit();
      return true;
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, 'studySessions');
    }
  }
}

export const store = new AppStore();
