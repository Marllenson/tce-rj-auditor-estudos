/**
 * Motor persistente do cronômetro / Pomodoro — continua ativo entre trocas de aba
 */

export const TIMER_MODES = {
  stopwatch: { label: 'Cronômetro Livre', focusSec: 0, breakSec: 0 },
  pomodoro50: { label: 'Pomodoro 50/10', focusSec: 50 * 60, breakSec: 10 * 60 },
  pomodoro25: { label: 'Pomodoro 25/5', focusSec: 25 * 60, breakSec: 5 * 60 },
};

function playSoftChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    [523.25, 659.25, 783.99].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.001, ctx.currentTime + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.08, ctx.currentTime + idx * 0.14 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + idx * 0.14 + 0.55);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + idx * 0.14);
      osc.stop(ctx.currentTime + idx * 0.14 + 0.6);
    });
  } catch {
    // AudioContext blocked or unavailable
  }
}

class TimerEngine {
  constructor() {
    this.mode = 'pomodoro50';
    this.phase = 'focus'; // 'focus' | 'break'
    this.running = false;
    this.elapsedFocusSeconds = 0;
    this.phaseRemainingSeconds = TIMER_MODES.pomodoro50.focusSec;
    this.subjectId = 'contabilidade-publica';
    this.topic = '';
    this.studyType = 'teoria';
    this.intervalId = null;
    this.lastTickMs = null;
    this.listeners = new Set();
    this.onPhaseComplete = null;
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit() {
    this.listeners.forEach((fn) => fn(this.getSnapshot()));
  }

  getSnapshot() {
    const cfg = TIMER_MODES[this.mode];
    let displaySeconds = this.elapsedFocusSeconds;
    let progress = 0;

    if (this.mode === 'stopwatch') {
      displaySeconds = this.elapsedFocusSeconds;
      progress = ((this.elapsedFocusSeconds % 3600) / 3600);
    } else {
      const total = this.phase === 'focus' ? cfg.focusSec : cfg.breakSec;
      displaySeconds = this.phaseRemainingSeconds;
      progress = total > 0 ? 1 - this.phaseRemainingSeconds / total : 0;
    }

    return {
      mode: this.mode,
      phase: this.phase,
      running: this.running,
      elapsedFocusSeconds: this.elapsedFocusSeconds,
      displaySeconds,
      progress: Math.max(0, Math.min(1, progress)),
      subjectId: this.subjectId,
      topic: this.topic,
      studyType: this.studyType,
    };
  }

  setMode(mode) {
    if (!TIMER_MODES[mode]) return;
    this.pause();
    this.mode = mode;
    this.phase = 'focus';
    this.elapsedFocusSeconds = 0;
    this.phaseRemainingSeconds = TIMER_MODES[mode].focusSec;
    this.emit();
  }

  setContext({ subjectId, topic, studyType }) {
    if (subjectId !== undefined) this.subjectId = subjectId;
    if (topic !== undefined) this.topic = topic;
    if (studyType !== undefined) this.studyType = studyType;
    this.emit();
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.lastTickMs = Date.now();
    this.intervalId = setInterval(() => this.tick(), 500);
    this.emit();
  }

  pause() {
    if (!this.running) return;
    this.running = false;
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    this.lastTickMs = null;
    this.emit();
  }

  toggle() {
    if (this.running) this.pause();
    else this.start();
  }

  reset() {
    this.pause();
    this.phase = 'focus';
    this.elapsedFocusSeconds = 0;
    this.phaseRemainingSeconds = TIMER_MODES[this.mode].focusSec;
    this.emit();
  }

  tick() {
    const now = Date.now();
    const deltaSec = Math.floor((now - this.lastTickMs) / 1000);
    if (deltaSec <= 0) return;
    this.lastTickMs += deltaSec * 1000;

    if (this.mode === 'stopwatch') {
      this.elapsedFocusSeconds += deltaSec;
    } else if (this.phase === 'focus') {
      const step = Math.min(deltaSec, this.phaseRemainingSeconds);
      this.elapsedFocusSeconds += step;
      this.phaseRemainingSeconds -= step;
      if (this.phaseRemainingSeconds <= 0) {
        this.pause();
        playSoftChime();
        this.phase = 'break';
        this.phaseRemainingSeconds = TIMER_MODES[this.mode].breakSec;
        if (this.onPhaseComplete) {
          this.onPhaseComplete('focus');
        }
      }
    } else {
      this.phaseRemainingSeconds = Math.max(0, this.phaseRemainingSeconds - deltaSec);
      if (this.phaseRemainingSeconds <= 0) {
        this.pause();
        playSoftChime();
        this.phase = 'focus';
        this.phaseRemainingSeconds = TIMER_MODES[this.mode].focusSec;
        if (this.onPhaseComplete) {
          this.onPhaseComplete('break');
        }
      }
    }
    this.emit();
  }
}

export const timerEngine = new TimerEngine();
