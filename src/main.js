import './styles/main.css';
import { store } from './state/store.js';
import { timerEngine } from './state/timerEngine.js';
import { getStandaloneUrl } from './firebase.js';
import { renderOverviewView, updateTimerVisualsInDOM } from './components/timer.js';
import { renderSubjectsView } from './components/subjects.js';
import { renderAnalyticsView } from './components/analytics.js';
import { renderNewsView } from './components/news.js';
import { CONCURSO_OVERVIEW } from './data/news.js';
import { escapeHtml, formatMinutesToHours, formatTimerClock } from './utils/format.js';

const VIEWS = [
  {
    id: 'overview',
    label: 'Painel & Timer',
    shortLabel: 'Painel',
    title: 'Painel de Estudos',
    subtitle: 'Auditor de Controle Externo · Ciências Contábeis (TCE-RJ)',
    icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5"/><path d="M9 2h6"/></svg>`,
  },
  {
    id: 'subjects',
    label: 'Matérias & Edital',
    shortLabel: 'Edital',
    title: 'Matérias & Edital Verticalizado',
    subtitle: 'Controle sua carga horária semanal e os tópicos de Ciências Contábeis',
    icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>`,
  },
  {
    id: 'analytics',
    label: 'Estatísticas',
    shortLabel: 'Dados',
    title: 'Histórico & Estatísticas',
    subtitle: 'Evolução diária, distribuição por disciplina e desempenho em questões',
    icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3v18h18"/><rect x="7" y="10" width="3" height="7"/><rect x="12" y="6" width="3" height="11"/><rect x="17" y="13" width="3" height="4"/></svg>`,
  },
  {
    id: 'news',
    label: 'Radar TCE-RJ',
    shortLabel: 'Notícias',
    title: 'Radar de Notícias TCE-RJ',
    subtitle: 'Andamento oficial, definição de banca, orçamento 2027 e recortes salvos',
    icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-2 2Zm0 0a2 2 0 0 1-2-2v-9c0-1.1.9-2 2-2h2"/><path d="M18 14h-8"/><path d="M15 18h-5"/><path d="M10 6h8v4h-8V6Z"/></svg>`,
  },
];

let activeView = 'overview';

function showToast(message) {
  let stack = document.getElementById('toast-stack');
  if (!stack) {
    stack = document.createElement('div');
    stack.id = 'toast-stack';
    stack.className = 'toast-stack';
    document.body.appendChild(stack);
  }
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = message;
  stack.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity 250ms ease';
    setTimeout(() => el.remove(), 260);
  }, 3400);
}

function navigate(viewId) {
  if (!VIEWS.some((v) => v.id === viewId)) return;
  activeView = viewId;
  renderApp();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function updateLiveHeaderPill(snap) {
  const pill = document.getElementById('topbar-live-pill');
  if (!pill) return;
  if (snap.running || snap.elapsedFocusSeconds > 0) {
    const sub = store.getSubjectById(snap.subjectId);
    pill.style.display = 'inline-flex';
    pill.innerHTML = `
      <span class="live-dot" style="opacity:${snap.running ? '1' : '0.45'}"></span>
      <span class="mono">${formatTimerClock(snap.displaySeconds)}</span>
      <span>· ${escapeHtml(sub?.shortName || 'Estudo')}</span>
    `;
  } else {
    pill.style.display = 'none';
  }
}

function renderApp() {
  const app = document.getElementById('app');
  const state = store.getState();
  const currentViewMeta = VIEWS.find((v) => v.id === activeView) || VIEWS[0];
  const newsCount = store.getAllNews().length;
  const edital = store.getEditalProgress();

  document.documentElement.setAttribute('data-theme', state.theme || 'light');

  const authTopbarHtml = state.user
    ? `
      <div style="display:inline-flex;align-items:center;gap:8px;">
        <span class="tag tag-especifico" title="${escapeHtml(state.user.email)}">
          ${state.syncing ? 'Sincronizando...' : `● ${escapeHtml(state.user.displayName.split(' ')[0])}`}
        </span>
        <button type="button" class="btn btn-secondary btn-sm" id="btn-sign-out">Sair</button>
      </div>
    `
    : `
      <button type="button" class="btn btn-primary btn-sm" id="btn-sign-in-top">
        Entrar com Google
      </button>
    `;

  const authFallbackBanner = state.authFallbackVisible
    ? `
      <div role="alert" class="banner-sample" style="background:var(--accent-amber-soft);border:1px solid var(--accent-amber);">
        <div>
          <strong>Conclua o login no navegador</strong>
          <span>${escapeHtml(state.authErrorMessage)}</span>
        </div>
        <div style="display:flex;gap:8px;align-items:center;">
          <a href="${escapeHtml(getStandaloneUrl())}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-sm">
            Abrir no Navegador para Entrar ↗
          </a>
          <button type="button" class="btn btn-ghost btn-sm" id="btn-dismiss-auth-fallback">Fechar</button>
        </div>
      </div>
    `
    : '';

  app.innerHTML = `
    <div class="app-shell">
      <aside class="sidebar" aria-label="Navegação principal">
        <div class="brand">
          <div class="brand-mark">TCE</div>
          <div>
            <div class="brand-title">TCE-RJ Auditor</div>
            <div class="brand-sub">Ciências Contábeis</div>
          </div>
        </div>

        <nav class="nav-list">
          ${VIEWS.map((v) => {
            let badge = '';
            if (v.id === 'subjects') badge = `<span class="nav-badge">${edital.percent}%</span>`;
            if (v.id === 'news') badge = `<span class="nav-badge">${newsCount}</span>`;
            return `
              <button
                type="button"
                class="nav-btn ${activeView === v.id ? 'active' : ''}"
                data-nav="${v.id}"
                id="nav-${v.id}"
              >
                ${v.icon}
                <span>${v.label}</span>
                ${badge}
              </button>
            `;
          }).join('')}
        </nav>

        <div class="sidebar-footer">
          <div class="exam-mini-box">
            <div class="exam-mini-label">Status TCE-RJ</div>
            <div class="exam-mini-text">
              Orçamento 2027 aprovado · ${CONCURSO_OVERVIEW.vagasContabeis} vagas Contábeis · Inicial ${CONCURSO_OVERVIEW.remuneracaoInicial}
            </div>
          </div>
          ${
            state.user
              ? `
            <div style="font-size:12px;color:#cbd5e1;padding:2px 4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="${escapeHtml(state.user.email)}">
              Conta: <strong>${escapeHtml(state.user.email)}</strong>
            </div>
          `
              : `
            <button type="button" class="btn btn-teal btn-sm" id="btn-sign-in-side" style="width:100%;">
              Entrar com Google
            </button>
          `
          }
          <div class="sidebar-actions">
            <button type="button" class="icon-action-btn" id="btn-theme-toggle">
              ${state.theme === 'dark' ? '☀ Tema Claro' : '☾ Tema Escuro'}
            </button>
          </div>
        </div>
      </aside>

      <div class="main-content">
        <header class="topbar">
          <div class="topbar-title-group">
            <h1>${currentViewMeta.title}</h1>
            <p class="topbar-subtitle">${currentViewMeta.subtitle}</p>
          </div>
          <div class="topbar-right">
            <button
              type="button"
              id="topbar-live-pill"
              class="live-timer-pill"
              style="display:none;"
              title="Voltar ao cronômetro ativo"
            ></button>
            <span class="tag mono" title="Horas estudadas hoje">Hoje: ${formatMinutesToHours(store.getTodayMinutes())}</span>
            ${authTopbarHtml}
            <button type="button" class="btn btn-secondary btn-sm" id="btn-topbar-theme" style="display:none;">
              ${state.theme === 'dark' ? '☀' : '☾'}
            </button>
          </div>
        </header>

        <main class="page-body" id="page-body"></main>
      </div>
    </div>

    <nav class="mobile-nav" aria-label="Navegação mobile">
      ${VIEWS.map(
        (v) => `
        <button
          type="button"
          class="mobile-nav-btn ${activeView === v.id ? 'active' : ''}"
          data-nav="${v.id}"
        >
          <span style="width:20px;height:20px;display:inline-flex;">${v.icon}</span>
          <span>${v.shortLabel}</span>
        </button>
      `
      ).join('')}
    </nav>
  `;

  // Navigation listeners
  app.querySelectorAll('[data-nav]').forEach((btn) => {
    btn.addEventListener('click', () => navigate(btn.dataset.nav));
  });

  app.querySelector('#btn-theme-toggle')?.addEventListener('click', () => store.toggleTheme());
  app.querySelector('#btn-topbar-theme')?.addEventListener('click', () => store.toggleTheme());
  app.querySelector('#topbar-live-pill')?.addEventListener('click', () => navigate('overview'));

  const handleSignIn = async () => {
    const user = await store.signIn();
    if (user) {
      showToast(`Bem-vindo, ${user.displayName || user.email}! Seus dados estão sincronizados.`);
    }
  };

  app.querySelector('#btn-sign-in-top')?.addEventListener('click', handleSignIn);
  app.querySelector('#btn-sign-in-side')?.addEventListener('click', handleSignIn);
  app.querySelector('#btn-sign-out')?.addEventListener('click', async () => {
    await store.signOut();
    showToast('Você saiu da sua conta.');
  });

  // Render active page
  const pageBody = document.getElementById('page-body');
  const ctx = { onNavigate: navigate, showToast };
  if (activeView === 'overview') renderOverviewView(pageBody, ctx);
  else if (activeView === 'subjects') renderSubjectsView(pageBody, ctx);
  else if (activeView === 'analytics') renderAnalyticsView(pageBody, ctx);
  else if (activeView === 'news') renderNewsView(pageBody, ctx);

  if (authFallbackBanner) {
    pageBody.insertAdjacentHTML('afterbegin', authFallbackBanner);
    pageBody.querySelector('#btn-dismiss-auth-fallback')?.addEventListener('click', () => {
      store.dismissAuthFallback();
    });
  }

  updateLiveHeaderPill(timerEngine.getSnapshot());
}

// Re-render on store mutations
store.subscribe(() => renderApp());

// Lightweight tick updates for timer
timerEngine.subscribe((snap) => {
  updateTimerVisualsInDOM(snap);
  updateLiveHeaderPill(snap);
});

timerEngine.onPhaseComplete = (completedPhase) => {
  if (completedPhase === 'focus') {
    showToast('Bloco de foco concluído! Faça sua pausa ou clique em "Concluir e Registrar".');
  } else {
    showToast('Pausa finalizada! Pronto para o próximo bloco de foco.');
  }
};

// Initial mount
renderApp();
