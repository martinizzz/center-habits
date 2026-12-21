(() => {
  'use strict';

  const STORAGE_KEY = 'centro.journal.v1';
  const WEEKDAYS_ES = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  const WEEKDAYS_SHORT = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];
  const MONTHS_SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

  const GLYPHS = ['○', '◐', '●'];
  const STATE_LABELS = ['Pendiente', 'Piso mínimo', 'Estándar'];

  const HABITS = [
    {
      id: 'sueno',
      name: 'Sueño anclado y primera hora',
      short: 'Sueño',
      standard: '7–8 h reales, luz natural, agua y 45 min sin redes ni videos cortos al despertar.',
      floor: 'No mover tu hora de despertar más de 1 h y sostener 15 min sin celular.'
    },
    {
      id: 'enfoque',
      name: 'Bloque diario de enfoque puro',
      short: 'Enfoque',
      standard: '90 min en una sola tarea de alto impacto, celular fuera y una sola ventana.',
      floor: '25 min ininterrumpidos en tu tarea principal antes de distraerte.'
    },
    {
      id: 'fisico',
      name: 'Esfuerzo físico no negociable',
      short: 'Físico',
      standard: 'Fuerza, calistenia o cardio intenso (4–5 días/semana) sin negociarlo con tus ganas.',
      floor: '20 min de movimiento exigente (lagartijas, sentadillas, planchas o caminata rápida).'
    },
    {
      id: 'cierre',
      name: 'Cierre nocturno y lista corta',
      short: 'Cierre',
      standard: '5 min antes de dormir: vaciar la cabeza, despejar tu espacio y definir 3 prioridades.',
      floor: 'Escribir una sola tarea —la más importante— para abrir tu bloque de mañana.'
    }
  ];

  const PHYSICAL_TAGS = ['Fuerza', 'Calistenia', 'Cardio', 'Caminata rápida', 'Movilidad'];

  const RESET_STEPS = [
    {
      meta: 'Hoy antes de dormir · 15 minutos',
      title: 'Corta el ruido esta noche y saca todo de tu cabeza',
      desc: 'Escribe en crudo todos tus pendientes abiertos en el vaciado mental. Elige una sola prioridad para mañana y deja el celular cargando lejos de la cama.'
    },
    {
      meta: 'Mañana por la mañana · primeros 60 minutos',
      title: 'Gana la primera hora del día',
      desc: 'Despierta a tu alarma sin posponerla. Toma agua, tiende la cama, sal a la luz de la mañana y haz 10 minutos de activación antes de abrir cualquier app.'
    },
    {
      meta: 'Días 1 a 3 · una sola meta por sesión',
      title: 'Blinda tu primer bloque de enfoque de 90 minutos',
      desc: 'Ejecuta la prioridad que dejaste escrita la noche anterior. Si surge una distracción, apúntala al margen y sigue hasta que suene la campana.'
    },
    {
      meta: 'Día 3 o 4 · máximo 45 minutos',
      title: 'Ordena tu entorno y reduce frentes activos',
      desc: 'Limpia tu escritorio, silencia distracciones obvias y separa tus pendientes en «Esta semana» y «Estacionado».'
    },
    {
      meta: 'Semanas 1 y 2 · regla de continuidad',
      title: 'Sostén el piso mínimo durante 14 días',
      desc: 'Un mal día se permite; dos seguidos no. Si hoy caíste al piso mínimo en un hábito, mañana regresas al estándar sin dramatismos ni culpa.'
    }
  ];

  // ---------- Utilidades de fecha (zona horaria local, nunca UTC shift) ----------
  function toDateKey(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function parseDateKey(key) {
    const [y, m, d] = key.split('-').map(Number);
    return new Date(y, m - 1, d, 12, 0, 0, 0);
  }

  function addDays(key, delta) {
    const d = parseDateKey(key);
    d.setDate(d.getDate() + delta);
    return toDateKey(d);
  }

  function formatShortDate(key) {
    const d = parseDateKey(key);
    return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]} ${d.getFullYear()}`;
  }

  function formatWeekday(key) {
    const d = parseDateKey(key);
    return WEEKDAYS_ES[d.getDay()];
  }

  function todayKey() {
    return toDateKey(new Date());
  }

  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // ---------- Estado ----------
  function createEmptyDay() {
    return {
      habits: {
        sueno: { state: 0, hours: '', wakeOnTime: false, noScrollMin: '' },
        enfoque: { state: 0, minutes: 0, sessions: 0 },
        fisico: { state: 0, type: '', minutes: '' },
        cierre: { state: 0 }
      },
      priorities: ['', '', ''],
      prioritiesDone: [false, false, false],
      parkedNotes: []
    };
  }

  function createDefaultState() {
    return {
      version: 1,
      prefs: {
        theme: 'papel',
        texture: true,
        sound: true,
        wakeLock: true,
        lastPresetMin: 90
      },
      days: {},
      dump: {
        week: [],
        parked: []
      },
      resetSteps: [false, false, false, false, false],
      timer: {
        status: 'idle',
        durationSec: 90 * 60,
        remainingSec: 90 * 60,
        endAt: null,
        loggedCurrent: false
      }
    };
  }

  function normalizeState(raw) {
    const base = createDefaultState();
    if (!raw || typeof raw !== 'object') return base;
    base.prefs = { ...base.prefs, ...(raw.prefs || {}) };
    base.days = raw.days && typeof raw.days === 'object' ? raw.days : {};
    base.dump = {
      week: Array.isArray(raw.dump?.week) ? raw.dump.week : [],
      parked: Array.isArray(raw.dump?.parked) ? raw.dump.parked : []
    };
    base.resetSteps = Array.isArray(raw.resetSteps) && raw.resetSteps.length === 5
      ? raw.resetSteps.map(Boolean)
      : [false, false, false, false, false];
    base.timer = { ...base.timer, ...(raw.timer || {}) };
    return base;
  }

  function loadState() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (!saved) return createDefaultState();
      return normalizeState(JSON.parse(saved));
    } catch {
      return createDefaultState();
    }
  }

  let state = loadState();
  let selectedDayKey = todayKey();
  let activeTab = 'hoy';
  let openHabits = new Set();
  let timerInterval = null;
  let wakeLockSentinel = null;
  let deferredInstallPrompt = null;
  let pendingConfirmAction = null;
  let toastTimeout = null;

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      showToast('No se pudo guardar localmente (espacio lleno o modo privado).');
    }
  }

  function getDay(key) {
    if (!state.days[key]) {
      state.days[key] = createEmptyDay();
    }
    const day = state.days[key];
    // Asegurar integridad
    const tpl = createEmptyDay();
    day.habits = {
      sueno: { ...tpl.habits.sueno, ...(day.habits?.sueno || {}) },
      enfoque: { ...tpl.habits.enfoque, ...(day.habits?.enfoque || {}) },
      fisico: { ...tpl.habits.fisico, ...(day.habits?.fisico || {}) },
      cierre: { ...tpl.habits.cierre, ...(day.habits?.cierre || {}) }
    };
    if (!Array.isArray(day.priorities)) day.priorities = ['', '', ''];
    if (!Array.isArray(day.prioritiesDone)) day.prioritiesDone = [false, false, false];
    if (!Array.isArray(day.parkedNotes)) day.parkedNotes = [];
    return day;
  }

  function dayHasAnyActivity(key) {
    const day = state.days[key];
    if (!day || !day.habits) return false;
    return HABITS.some((h) => (day.habits[h.id]?.state || 0) > 0)
      || (day.habits.enfoque?.minutes || 0) > 0
      || (day.priorities || []).some((p) => p && p.trim().length > 0);
  }

  function hasRecordedHistoryBefore(key) {
    return Object.keys(state.days).some((k) => k < key && dayHasAnyActivity(k));
  }

  function isDoubleMiss(key, habitId) {
    const curState = state.days[key]?.habits?.[habitId]?.state || 0;
    if (curState > 0) return false;
    const prevKey = addDays(key, -1);
    const prevState = state.days[prevKey]?.habits?.[habitId]?.state || 0;
    if (prevState > 0) return false;
    // Solo marcar doble fallo si el usuario ya llevaba registro ese día previo o antes
    return dayHasAnyActivity(prevKey) || hasRecordedHistoryBefore(prevKey);
  }

  // ---------- Toast ----------
  function showToast(msg) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => {
      el.hidden = true;
    }, 2600);
  }

  // ---------- Apariencia ----------
  function applyPrefs() {
    const theme = state.prefs.theme === 'noche' ? 'noche' : 'papel';
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.setAttribute('data-texture', state.prefs.texture ? 'on' : 'off');

    const metaTheme = document.getElementById('metaThemeColor');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'noche' ? '#1B1A17' : '#FBF9F4');
    }

    const nextThemeLabel = theme === 'noche' ? 'Papel' : 'Noche';
    document.getElementById('labelTheme').textContent = nextThemeLabel;
    document.getElementById('btnArchiveTheme').textContent = `Cambiar a ${nextThemeLabel}`;
    document.getElementById('labelTexture').textContent = state.prefs.texture ? 'Textura' : 'Liso';
    document.getElementById('btnArchiveTexture').textContent = state.prefs.texture ? 'Activada' : 'Desactivada';
    document.getElementById('btnArchiveSound').textContent = state.prefs.sound ? 'Activada' : 'Silenciada';
    document.getElementById('btnArchiveWake').textContent = state.prefs.wakeLock ? 'Activado' : 'Desactivado';
  }

  // ---------- Navegación de pestañas ----------
  function switchTab(tabId) {
    activeTab = tabId;
    document.querySelectorAll('.index-tab').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.tab === tabId);
    });
    document.querySelectorAll('.tab-panel').forEach((panel) => {
      panel.classList.toggle('is-active', panel.id === `panel-${tabId}`);
    });
    if (tabId !== 'enfoque' && document.body.classList.contains('is-reading-mode')) {
      document.body.classList.remove('is-reading-mode');
      document.getElementById('btnReadingMode').textContent = 'Modo lectura';
    }
    renderActiveView();
  }

  // ---------- Render: Hoy ----------
  function renderHoy() {
    const tKey = todayKey();
    const isToday = selectedDayKey === tKey;
    const day = getDay(selectedDayKey);

    document.getElementById('mastheadDate').textContent = `${formatWeekday(tKey)} · ${formatShortDate(tKey)}`;
    document.getElementById('hoyWeekday').textContent = isToday
      ? `Hoy · ${formatWeekday(selectedDayKey)}`
      : formatWeekday(selectedDayKey);
    document.getElementById('hoyDateText').textContent = formatShortDate(selectedDayKey);

    const completedCount = HABITS.filter((h) => (day.habits[h.id].state || 0) > 0).length;
    document.getElementById('hoyScore').textContent = `${completedCount} / 4`;

    // Aviso silencioso de continuidad
    const missedYesterday = HABITS.filter((h) => isDoubleMiss(selectedDayKey, h.id));
    const noticeEl = document.getElementById('continuityNotice');
    const noticeText = document.getElementById('continuityText');
    if (missedYesterday.length > 0) {
      const names = missedYesterday.map((h) => h.short).join(', ');
      noticeText.textContent = `Ayer quedó pendiente: ${names}. Hoy basta sostener el piso mínimo para no encadenar dos días seguidos.`;
      noticeEl.hidden = false;
    } else {
      noticeEl.hidden = true;
    }

    // Prioridades del folio
    const pList = document.getElementById('hoyPriorities');
    pList.innerHTML = '';
    for (let i = 0; i < 3; i++) {
      const text = (day.priorities[i] || '').trim();
      const done = !!day.prioritiesDone[i];
      const li = document.createElement('li');
      li.className = `ruled-item${done ? ' is-done' : ''}`;
      li.innerHTML = `
        <button type="button" class="priority-check${done ? ' is-done' : ''}" data-pidx="${i}" aria-label="Marcar prioridad ${i + 1}">
          ${done ? '●' : '○'}
        </button>
        <span class="item-text${text ? '' : ' is-empty'}">
          ${text ? escapeHtml(text) : (i === 0 ? 'Sin definir — escríbela en Cierre o Enfoque' : 'Prioridad secundaria sin definir')}
          ${i === 0 ? '<span class="item-badge">90 min</span>' : ''}
        </span>
      `;
      pList.appendChild(li);
    }

    // Libro mayor de los 4 hábitos
    const ledger = document.getElementById('hoyLedger');
    ledger.innerHTML = '';

    HABITS.forEach((h) => {
      const rec = day.habits[h.id];
      const st = rec.state || 0;
      const doubleMiss = isDoubleMiss(selectedDayKey, h.id);
      const isOpen = openHabits.has(h.id);

      let subText = '';
      if (h.id === 'sueno') {
        const parts = [];
        if (rec.hours) parts.push(`${rec.hours} h`);
        if (rec.wakeOnTime) parts.push('despertar fijo');
        if (rec.noScrollMin) parts.push(`${rec.noScrollMin} min sin redes`);
        subText = parts.length ? parts.join(' · ') : 'Estándar: 7–8 h + 45 min sin redes';
      } else if (h.id === 'enfoque') {
        const mins = rec.minutes || 0;
        subText = mins > 0 ? `${mins} min registrados (${rec.sessions || 0} sesión/es)` : 'Estándar: 90 min · Piso: 25 min';
      } else if (h.id === 'fisico') {
        const parts = [];
        if (rec.type) parts.push(rec.type);
        if (rec.minutes) parts.push(`${rec.minutes} min`);
        subText = parts.length ? parts.join(' · ') : 'Estándar: intenso 4–5 d/sem · Piso: 20 min';
      } else if (h.id === 'cierre') {
        const tomorrow = getDay(addDays(selectedDayKey, 1));
        const count = (tomorrow.priorities || []).filter((x) => x && x.trim()).length;
        subText = count > 0
          ? `${count} / 3 prioridades escritas para mañana`
          : 'Sin prioridades escritas aún para mañana';
      }

      const row = document.createElement('div');
      row.className = `ledger-row${isOpen ? ' is-open' : ''}`;
      row.dataset.habit = h.id;

      const glyphChar = doubleMiss ? '✕' : GLYPHS[st];
      const glyphClasses = ['glyph-btn', `state-${st}`, doubleMiss ? 'is-double-miss' : ''].filter(Boolean).join(' ');

      let detailHtml = `
        <div class="rule-pairs">
          <div><strong>Estándar:</strong> ${escapeHtml(h.standard)}</div>
          <div><strong>Piso mínimo:</strong> ${escapeHtml(h.floor)}</div>
        </div>
      `;

      if (h.id === 'sueno') {
        detailHtml += `
          <div class="micro-controls">
            <label class="micro-field">Horas
              <input type="number" step="0.5" min="0" max="16" class="micro-input" data-field="sueno.hours" value="${escapeHtml(rec.hours)}" placeholder="7.5" />
            </label>
            <label class="micro-field">Sin redes (min)
              <input type="number" step="5" min="0" max="240" class="micro-input" data-field="sueno.noScrollMin" value="${escapeHtml(rec.noScrollMin)}" placeholder="45" />
            </label>
            <button type="button" class="tag-btn${rec.wakeOnTime ? ' is-active' : ''}" data-action="toggle-wake">
              ${rec.wakeOnTime ? '● Hora fija' : '○ Hora fija'}
            </button>
          </div>
        `;
      } else if (h.id === 'enfoque') {
        detailHtml += `
          <div class="micro-controls">
            <button type="button" class="btn-quiet" data-action="go-focus">Ir al reloj →</button>
            <button type="button" class="tag-btn" data-add-min="25">+25 min</button>
            <button type="button" class="tag-btn" data-add-min="45">+45 min</button>
            <button type="button" class="tag-btn" data-add-min="90">+90 min</button>
            <button type="button" class="text-btn" data-action="clear-focus-min">Poner en 0</button>
          </div>
        `;
      } else if (h.id === 'fisico') {
        detailHtml += `
          <div class="tag-row">
            ${PHYSICAL_TAGS.map((tag) => `
              <button type="button" class="tag-btn${rec.type === tag ? ' is-active' : ''}" data-phys-tag="${escapeHtml(tag)}">${escapeHtml(tag)}</button>
            `).join('')}
          </div>
          <div class="micro-controls">
            <label class="micro-field">Duración (min)
              <input type="number" step="5" min="0" max="240" class="micro-input" data-field="fisico.minutes" value="${escapeHtml(rec.minutes)}" placeholder="40" />
            </label>
          </div>
        `;
      } else if (h.id === 'cierre') {
        detailHtml += `
          <div class="micro-controls">
            <button type="button" class="btn-quiet" data-action="go-cierre">Abrir cierre →</button>
          </div>
        `;
      }

      row.innerHTML = `
        <div class="ledger-main">
          <button type="button" class="${glyphClasses}" data-cycle="${h.id}" aria-label="Cambiar estado de ${escapeHtml(h.name)}: actualmente ${doubleMiss ? 'doble fallo' : STATE_LABELS[st]}">${glyphChar}</button>
          <div class="ledger-info" data-toggle="${h.id}">
            <div class="ledger-name">
              <span>${escapeHtml(h.name)}</span>
              <span class="ledger-state-tag state-${st}">${doubleMiss ? 'Doble fallo' : STATE_LABELS[st]}</span>
            </div>
            <div class="ledger-sub">${escapeHtml(subText)}</div>
          </div>
          <button type="button" class="ledger-expand-btn" data-toggle="${h.id}" aria-label="Mostrar detalles de ${escapeHtml(h.name)}">${isOpen ? '−' : '+'}</button>
        </div>
        <div class="ledger-detail">${detailHtml}</div>
      `;
      ledger.appendChild(row);
    });
  }

  // ---------- Render: Enfoque (Timer con timestamp real Date.now()) ----------
  function formatClock(totalSec) {
    const clamped = Math.max(0, Math.ceil(totalSec));
    const m = Math.floor(clamped / 60);
    const s = clamped % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function getRemainingSeconds() {
    if (state.timer.status === 'running' && state.timer.endAt) {
      return Math.max(0, (state.timer.endAt - Date.now()) / 1000);
    }
    return state.timer.remainingSec;
  }

  function renderEnfoque() {
    const tKey = todayKey();
    const day = getDay(tKey);
    document.getElementById('focusDateMeta').textContent = `Hoy · ${day.habits.enfoque.minutes || 0} min registrados`;

    const taskInput = document.getElementById('focusTaskInput');
    if (document.activeElement !== taskInput) {
      taskInput.value = day.priorities[0] || '';
    }

    const rem = getRemainingSeconds();
    const dur = Math.max(60, state.timer.durationSec);
    const elapsed = Math.max(0, dur - rem);
    const pct = Math.min(100, (elapsed / dur) * 100);

    document.getElementById('timerClock').textContent = formatClock(rem);
    document.getElementById('timerThreadFill').style.width = `${pct.toFixed(2)}%`;

    const toggleBtn = document.getElementById('btnTimerToggle');
    const statusEl = document.getElementById('timerStatus');

    if (state.timer.status === 'running') {
      toggleBtn.textContent = 'Pausar';
      statusEl.textContent = 'Bloque en curso · una sola ventana, celular fuera.';
    } else if (state.timer.status === 'paused') {
      toggleBtn.textContent = 'Continuar';
      statusEl.textContent = `En pausa · ${Math.round(elapsed / 60)} min transcurridos.`;
    } else if (state.timer.status === 'done') {
      toggleBtn.textContent = 'Iniciar otro bloque';
      statusEl.textContent = 'Bloque completado y listo.';
    } else {
      toggleBtn.textContent = 'Iniciar bloque';
      const minDur = Math.round(dur / 60);
      statusEl.textContent = `Listo · ${minDur} min (${minDur >= 90 ? 'Estándar' : minDur >= 25 ? 'Piso mínimo' : 'Activación'})`;
    }

    document.querySelectorAll('.preset-btn').forEach((btn) => {
      const m = Number(btn.dataset.min);
      btn.classList.toggle('is-active', Math.round(dur / 60) === m);
    });

    // Apuntes al margen
    const list = document.getElementById('parkedNotesList');
    list.innerHTML = '';
    const notes = day.parkedNotes || [];
    if (notes.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'ruled-item';
      empty.innerHTML = '<span class="item-text is-empty">Sin apuntes estacionados en este folio.</span>';
      list.appendChild(empty);
    } else {
      notes.forEach((n) => {
        const li = document.createElement('li');
        li.className = 'ruled-item';
        li.innerHTML = `
          <span class="item-text">${escapeHtml(n.text)}</span>
          <span class="item-actions">
            <button type="button" class="mini-btn" title="Enviar a Vaciado mental → Estacionado" data-park-to-dump="${escapeHtml(n.id)}">→</button>
            <button type="button" class="mini-btn" title="Borrar" data-del-note="${escapeHtml(n.id)}">×</button>
          </span>
        `;
        list.appendChild(li);
      });
    }
  }

  function playChime() {
    if (!state.prefs.sound) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;
      const freqs = [396, 792, 1188];
      freqs.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);
        const peak = 0.14 / (i + 1);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(peak, now + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 3.2 - i * 0.6);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 3.4);
      });
      setTimeout(() => ctx.close?.(), 3600);
    } catch {
      // Silencio si el navegador bloquea autoplay de audio
    }
  }

  async function requestWakeLock() {
    if (!state.prefs.wakeLock || !('wakeLock' in navigator)) return;
    try {
      if (wakeLockSentinel) return;
      wakeLockSentinel = await navigator.wakeLock.request('screen');
      wakeLockSentinel.addEventListener('release', () => {
        wakeLockSentinel = null;
      });
    } catch {
      wakeLockSentinel = null;
    }
  }

  async function releaseWakeLock() {
    if (!wakeLockSentinel) return;
    try {
      await wakeLockSentinel.release();
    } catch {}
    wakeLockSentinel = null;
  }

  function logFocusMinutes(minutesToAdd, dayKey = todayKey()) {
    const mins = Math.max(1, Math.round(minutesToAdd));
    const day = getDay(dayKey);
    day.habits.enfoque.minutes = (day.habits.enfoque.minutes || 0) + mins;
    day.habits.enfoque.sessions = (day.habits.enfoque.sessions || 0) + 1;
    if (day.habits.enfoque.minutes >= 90) {
      day.habits.enfoque.state = 2;
    } else if (day.habits.enfoque.minutes >= 25 && day.habits.enfoque.state < 1) {
      day.habits.enfoque.state = 1;
    }
    saveState();
    showToast(`+${mins} min registrados en Enfoque (${day.habits.enfoque.minutes} min total).`);
  }

  function startTimerTick() {
    stopTimerTick();
    timerInterval = setInterval(() => {
      if (state.timer.status !== 'running') {
        stopTimerTick();
        return;
      }
      const rem = getRemainingSeconds();
      if (rem <= 0) {
        completeTimer();
      } else if (activeTab === 'enfoque') {
        const dur = Math.max(60, state.timer.durationSec);
        const pct = Math.min(100, ((dur - rem) / dur) * 100);
        document.getElementById('timerClock').textContent = formatClock(rem);
        document.getElementById('timerThreadFill').style.width = `${pct.toFixed(2)}%`;
      }
    }, 250);
  }

  function stopTimerTick() {
    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = null;
    }
  }

  function completeTimer() {
    stopTimerTick();
    state.timer.status = 'done';
    state.timer.remainingSec = 0;
    state.timer.endAt = null;
    releaseWakeLock();

    if (!state.timer.loggedCurrent) {
      const mins = Math.max(1, Math.round(state.timer.durationSec / 60));
      logFocusMinutes(mins, todayKey());
      state.timer.loggedCurrent = true;
    }
    saveState();
    playChime();
    renderActiveView();
    if ('Notification' in window && Notification.permission === 'granted') {
      try {
        new Notification('CENTRO', { body: 'Bloque de enfoque completado.' });
      } catch {}
    }
  }

  function toggleTimer() {
    if (state.timer.status === 'running') {
      state.timer.remainingSec = getRemainingSeconds();
      state.timer.status = 'paused';
      state.timer.endAt = null;
      stopTimerTick();
      releaseWakeLock();
    } else {
      if (state.timer.status === 'done' || state.timer.remainingSec <= 0) {
        state.timer.remainingSec = state.timer.durationSec;
        state.timer.loggedCurrent = false;
      }
      state.timer.status = 'running';
      state.timer.endAt = Date.now() + state.timer.remainingSec * 1000;
      startTimerTick();
      requestWakeLock();
    }
    saveState();
    renderEnfoque();
  }

  function resetTimer(newMinutes) {
    stopTimerTick();
    releaseWakeLock();
    const mins = typeof newMinutes === 'number' ? newMinutes : state.prefs.lastPresetMin || 90;
    state.prefs.lastPresetMin = mins;
    state.timer.durationSec = mins * 60;
    state.timer.remainingSec = mins * 60;
    state.timer.endAt = null;
    state.timer.status = 'idle';
    state.timer.loggedCurrent = false;
    saveState();
    renderEnfoque();
  }

  // ---------- Render: Cierre ----------
  function renderCierre() {
    const tKey = todayKey();
    const tomorrowKey = addDays(tKey, 1);
    const tomorrow = getDay(tomorrowKey);

    document.getElementById('tomorrowLabel').textContent =
      `Mañana · ${formatWeekday(tomorrowKey)} ${formatShortDate(tomorrowKey)} (sincronizado con Hoy)`;

    const p1 = document.getElementById('cierreP1');
    const p2 = document.getElementById('cierreP2');
    const p3 = document.getElementById('cierreP3');
    if (document.activeElement !== p1) p1.value = tomorrow.priorities[0] || '';
    if (document.activeElement !== p2) p2.value = tomorrow.priorities[1] || '';
    if (document.activeElement !== p3) p3.value = tomorrow.priorities[2] || '';

    const today = getDay(tKey);
    const cState = today.habits.cierre.state || 0;
    document.getElementById('btnMarkCierre').textContent =
      cState === 2 ? '● Cierre estándar' : cState === 1 ? '◐ Piso marcado' : 'Marcar cierre';

    renderDumpList('dumpWeekList', state.dump.week, 'week');
    renderDumpList('dumpParkedList', state.dump.parked, 'parked');
  }

  function renderDumpList(elementId, items, bucket) {
    const ul = document.getElementById(elementId);
    ul.innerHTML = '';
    if (!items.length) {
      const li = document.createElement('li');
      li.className = 'ruled-item';
      li.innerHTML = `<span class="item-text is-empty">${bucket === 'week' ? 'Sin frentes activos.' : 'Nada estacionado.'}</span>`;
      ul.appendChild(li);
      return;
    }
    items.forEach((item) => {
      const li = document.createElement('li');
      li.className = `ruled-item${item.done ? ' is-done' : ''}`;
      li.innerHTML = `
        <button type="button" class="priority-check${item.done ? ' is-done' : ''}" data-dump-toggle="${bucket}:${escapeHtml(item.id)}" aria-label="Completar">${item.done ? '●' : '○'}</button>
        <span class="item-text">${escapeHtml(item.text)}</span>
        <span class="item-actions">
          <button type="button" class="mini-btn" title="${bucket === 'week' ? 'Mover a Estacionado' : 'Mover a Esta semana'}" data-dump-move="${bucket}:${escapeHtml(item.id)}">${bucket === 'week' ? '→' : '←'}</button>
          <button type="button" class="mini-btn" title="Eliminar" data-dump-del="${bucket}:${escapeHtml(item.id)}">×</button>
        </span>
      `;
      ul.appendChild(li);
    });
  }

  // ---------- Render: Registro (14 días) ----------
  function renderRegistro() {
    const tKey = todayKey();
    const keys = [];
    for (let i = -13; i <= 0; i++) {
      keys.push(addDays(tKey, i));
    }

    // KPIs honestos sobre los últimos 14 días
    let totalSlots = 0;
    let completedSlots = 0;
    let standardCount = 0;
    let focusMinutes = 0;

    keys.forEach((k) => {
      const d = state.days[k];
      focusMinutes += d?.habits?.enfoque?.minutes || 0;
      HABITS.forEach((h) => {
        totalSlots++;
        const st = d?.habits?.[h.id]?.state || 0;
        if (st > 0) completedSlots++;
        if (st === 2) standardCount++;
      });
    });

    // Racha actual de días sosteniendo ≥ 3/4 (contando desde hoy hacia atrás; si hoy aún va en curso y no lleva 3, permite empezar ayer)
    let streak = 0;
    for (let offset = 0; offset < 365; offset++) {
      const k = addDays(tKey, -offset);
      const d = state.days[k];
      const count = d ? HABITS.filter((h) => (d.habits?.[h.id]?.state || 0) > 0).length : 0;
      if (count >= 3) {
        streak++;
      } else if (offset === 0) {
        continue;
      } else {
        break;
      }
    }

    const consistencyPct = totalSlots > 0 ? Math.round((completedSlots / totalSlots) * 100) : 0;
    document.getElementById('kpiConsistency').textContent = `${consistencyPct}%`;
    document.getElementById('kpiStandards').textContent = String(standardCount);
    document.getElementById('kpiStreak').textContent = String(streak);
    document.getElementById('kpiFocusMin').textContent = String(focusMinutes);

    // Matriz 14 días
    const thead = document.getElementById('matrixHead');
    thead.innerHTML = `
      <tr>
        <th class="col-habit">Pilar</th>
        ${keys.map((k) => {
          const d = parseDateKey(k);
          const isT = k === tKey;
          return `<th class="matrix-day-head${isT ? ' is-today' : ''}" title="${formatShortDate(k)}">${WEEKDAYS_SHORT[d.getDay()]}<br/>${d.getDate()}</th>`;
        }).join('')}
      </tr>
    `;

    const tbody = document.getElementById('matrixBody');
    tbody.innerHTML = '';
    HABITS.forEach((h) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td class="col-habit">${escapeHtml(h.short)}</td>
        ${keys.map((k) => {
          const st = state.days[k]?.habits?.[h.id]?.state || 0;
          const dm = isDoubleMiss(k, h.id);
          const ch = dm ? '✕' : GLYPHS[st];
          const cls = `matrix-cell-btn state-${st}${dm ? ' is-double-miss' : ''}`;
          return `<td><button type="button" class="${cls}" data-matrix="${h.id}:${k}" aria-label="${h.short} ${formatShortDate(k)}: ${dm ? 'doble fallo' : STATE_LABELS[st]}" title="${h.short} · ${formatShortDate(k)}">${ch}</button></td>`;
        }).join('')}
      `;
      tbody.appendChild(tr);
    });

    // Secuencia de 5 pasos
    const doneCount = state.resetSteps.filter(Boolean).length;
    document.getElementById('resetProgressMeta').textContent = `${doneCount} / 5`;

    const rList = document.getElementById('resetStepsList');
    rList.innerHTML = '';
    RESET_STEPS.forEach((step, idx) => {
      const done = !!state.resetSteps[idx];
      const li = document.createElement('li');
      li.className = `reset-item${done ? ' is-done' : ''}`;
      li.innerHTML = `
        <button type="button" class="priority-check${done ? ' is-done' : ''}" data-reset-step="${idx}" aria-label="Marcar paso ${idx + 1}">${done ? '●' : '○'}</button>
        <div class="reset-body">
          <div class="reset-meta">${idx + 1}. ${escapeHtml(step.meta)}</div>
          <div class="reset-title">${escapeHtml(step.title)}</div>
          <p class="reset-desc">${escapeHtml(step.desc)}</p>
        </div>
      `;
      rList.appendChild(li);
    });
  }

  // ---------- Render: Archivo ----------
  function renderArchivo() {
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
    document.getElementById('pwaDisplayMode').textContent = isStandalone ? 'App instalada' : 'Navegador';
    document.getElementById('pwaSecureStatus').textContent = window.isSecureContext ? 'HTTPS / localhost' : 'No seguro (requiere HTTPS)';

    const swEl = document.getElementById('pwaSwStatus');
    if (!('serviceWorker' in navigator)) {
      swEl.textContent = 'No soportado';
    } else if (navigator.serviceWorker.controller) {
      swEl.textContent = 'Activo (offline listo)';
    } else {
      navigator.serviceWorker.getRegistration().then((reg) => {
        swEl.textContent = reg ? 'Registrado' : 'Pendiente';
      }).catch(() => {
        swEl.textContent = 'No disponible';
      });
    }

    document.getElementById('btnInstallPwa').hidden = !deferredInstallPrompt;
  }

  function renderActiveView() {
    applyPrefs();
    if (activeTab === 'hoy') renderHoy();
    else if (activeTab === 'enfoque') renderEnfoque();
    else if (activeTab === 'cierre') renderCierre();
    else if (activeTab === 'registro') renderRegistro();
    else if (activeTab === 'archivo') renderArchivo();
  }

  // ---------- Confirmación en línea ----------
  function askInlineConfirm(text, onConfirm) {
    pendingConfirmAction = onConfirm;
    document.getElementById('inlineConfirmText').textContent = text;
    document.getElementById('inlineConfirm').hidden = false;
  }

  function hideInlineConfirm() {
    pendingConfirmAction = null;
    document.getElementById('inlineConfirm').hidden = true;
  }

  // ---------- Datos de ejemplo (7 días) ----------
  function seedSampleData() {
    const tKey = todayKey();
    const pattern = [
      { off: -6, sueno: 2, enfoque: 2, eMin: 90, fisico: 2, fType: 'Fuerza', fMin: 45, cierre: 2 },
      { off: -5, sueno: 2, enfoque: 1, eMin: 30, fisico: 1, fType: 'Caminata rápida', fMin: 25, cierre: 2 },
      { off: -4, sueno: 1, enfoque: 2, eMin: 95, fisico: 0, fType: '', fMin: '', cierre: 1 },
      { off: -3, sueno: 2, enfoque: 2, eMin: 90, fisico: 2, fType: 'Calistenia', fMin: 35, cierre: 2 },
      { off: -2, sueno: 1, enfoque: 0, eMin: 0,  fisico: 2, fType: 'Cardio', fMin: 30, cierre: 1 },
      { off: -1, sueno: 2, enfoque: 0, eMin: 0,  fisico: 1, fType: 'Movilidad', fMin: 20, cierre: 0 },
      { off: 0,  sueno: 1, enfoque: 0, eMin: 0,  fisico: 0, fType: '', fMin: '', cierre: 0 }
    ];

    pattern.forEach((p) => {
      const k = addDays(tKey, p.off);
      const d = createEmptyDay();
      d.habits.sueno = { state: p.sueno, hours: p.sueno === 2 ? '7.5' : '6.5', wakeOnTime: p.sueno === 2, noScrollMin: p.sueno === 2 ? '45' : '15' };
      d.habits.enfoque = { state: p.enfoque, minutes: p.eMin, sessions: p.eMin >= 90 ? 1 : p.eMin > 0 ? 1 : 0 };
      d.habits.fisico = { state: p.fisico, type: p.fType, minutes: String(p.fMin) };
      d.habits.cierre = { state: p.cierre };
      if (p.off === 0) {
        d.priorities = ['Terminar bloque principal de 90 min sin distracciones', 'Avanzar pendiente clave de la semana', 'Salir a entrenar 40 min'];
      }
      state.days[k] = d;
    });

    const tomorrow = getDay(addDays(tKey, 1));
    tomorrow.priorities = ['Abrir el día con 90 min de enfoque puro', 'Revisar agenda de la semana', ''];

    state.dump.week = [
      { id: uid(), text: 'Cerrar módulo pendiente principal', done: false },
      { id: uid(), text: 'Ordenar escritorio y silenciar notificaciones', done: false }
    ];
    state.dump.parked = [
      { id: uid(), text: 'Idea secundaria para próximo mes', done: false }
    ];
    state.resetSteps = [true, true, false, false, false];
    saveState();
    document.getElementById('archiveStatus').textContent = 'Se cargaron 7 días de ejemplo (incluye ejemplo de doble fallo en Enfoque).';
    showToast('Datos de ejemplo cargados.');
    renderActiveView();
  }

  // ---------- Eventos ----------
  document.getElementById('bookIndex').addEventListener('click', (e) => {
    const btn = e.target.closest('.index-tab');
    if (btn) switchTab(btn.dataset.tab);
  });

  document.getElementById('btnToggleTheme').addEventListener('click', () => {
    state.prefs.theme = state.prefs.theme === 'noche' ? 'papel' : 'noche';
    saveState();
    applyPrefs();
  });

  document.getElementById('btnToggleTexture').addEventListener('click', () => {
    state.prefs.texture = !state.prefs.texture;
    saveState();
    applyPrefs();
  });

  // Hoy: navegación de días
  document.getElementById('btnPrevDay').addEventListener('click', () => {
    selectedDayKey = addDays(selectedDayKey, -1);
    renderHoy();
  });

  document.getElementById('btnNextDay').addEventListener('click', () => {
    selectedDayKey = addDays(selectedDayKey, 1);
    renderHoy();
  });

  document.getElementById('btnGoToday').addEventListener('click', () => {
    selectedDayKey = todayKey();
    renderHoy();
  });

  // Hoy: prioridades check
  document.getElementById('hoyPriorities').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-pidx]');
    if (!btn) return;
    const idx = Number(btn.dataset.pidx);
    const day = getDay(selectedDayKey);
    day.prioritiesDone[idx] = !day.prioritiesDone[idx];
    saveState();
    renderHoy();
  });

  // Hoy: ledger interacciones
  document.getElementById('hoyLedger').addEventListener('click', (e) => {
    const cycleBtn = e.target.closest('[data-cycle]');
    if (cycleBtn) {
      const hId = cycleBtn.dataset.cycle;
      const day = getDay(selectedDayKey);
      day.habits[hId].state = ((day.habits[hId].state || 0) + 1) % 3;
      saveState();
      renderHoy();
      return;
    }

    const toggleEl = e.target.closest('[data-toggle]');
    if (toggleEl) {
      const hId = toggleEl.dataset.toggle;
      if (openHabits.has(hId)) openHabits.delete(hId);
      else openHabits.add(hId);
      renderHoy();
      return;
    }

    const wakeBtn = e.target.closest('[data-action="toggle-wake"]');
    if (wakeBtn) {
      const day = getDay(selectedDayKey);
      day.habits.sueno.wakeOnTime = !day.habits.sueno.wakeOnTime;
      saveState();
      renderHoy();
      return;
    }

    const addMinBtn = e.target.closest('[data-add-min]');
    if (addMinBtn) {
      logFocusMinutes(Number(addMinBtn.dataset.addMin), selectedDayKey);
      renderHoy();
      return;
    }

    if (e.target.closest('[data-action="clear-focus-min"]')) {
      const day = getDay(selectedDayKey);
      day.habits.enfoque.minutes = 0;
      day.habits.enfoque.sessions = 0;
      saveState();
      renderHoy();
      return;
    }

    if (e.target.closest('[data-action="go-focus"]')) {
      switchTab('enfoque');
      return;
    }

    if (e.target.closest('[data-action="go-cierre"]')) {
      switchTab('cierre');
      return;
    }

    const physBtn = e.target.closest('[data-phys-tag]');
    if (physBtn) {
      const day = getDay(selectedDayKey);
      const tag = physBtn.dataset.physTag;
      day.habits.fisico.type = day.habits.fisico.type === tag ? '' : tag;
      saveState();
      renderHoy();
    }
  });

  document.getElementById('hoyLedger').addEventListener('change', (e) => {
    const field = e.target.dataset.field;
    if (!field) return;
    const [hId, key] = field.split('.');
    const day = getDay(selectedDayKey);
    day.habits[hId][key] = e.target.value;
    saveState();
    renderHoy();
  });

  // Enfoque eventos
  document.getElementById('focusTaskInput').addEventListener('input', (e) => {
    const day = getDay(todayKey());
    day.priorities[0] = e.target.value;
    saveState();
  });

  document.getElementById('focusPresets').addEventListener('click', (e) => {
    const btn = e.target.closest('.preset-btn');
    if (!btn) return;
    resetTimer(Number(btn.dataset.min));
  });

  document.getElementById('btnTimerToggle').addEventListener('click', toggleTimer);
  document.getElementById('btnTimerReset').addEventListener('click', () => resetTimer());

  document.getElementById('btnTimerLog').addEventListener('click', () => {
    const rem = getRemainingSeconds();
    const elapsedMin = Math.round((state.timer.durationSec - rem) / 60);
    const toLog = elapsedMin > 0 ? elapsedMin : Math.round(state.timer.durationSec / 60);
    logFocusMinutes(toLog, todayKey());
    state.timer.loggedCurrent = true;
    saveState();
    renderEnfoque();
  });

  document.getElementById('btnReadingMode').addEventListener('click', () => {
    const active = document.body.classList.toggle('is-reading-mode');
    document.getElementById('btnReadingMode').textContent = active ? 'Salir (Esc)' : 'Modo lectura';
  });

  document.getElementById('parkThoughtForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const input = document.getElementById('parkThoughtInput');
    const text = input.value.trim();
    if (!text) return;
    const day = getDay(todayKey());
    day.parkedNotes.unshift({ id: uid(), text });
    input.value = '';
    saveState();
    renderEnfoque();
  });

  document.getElementById('parkedNotesList').addEventListener('click', (e) => {
    const day = getDay(todayKey());
    const delBtn = e.target.closest('[data-del-note]');
    if (delBtn) {
      day.parkedNotes = day.parkedNotes.filter((n) => n.id !== delBtn.dataset.delNote);
      saveState();
      renderEnfoque();
      return;
    }
    const moveBtn = e.target.closest('[data-park-to-dump]');
    if (moveBtn) {
      const idx = day.parkedNotes.findIndex((n) => n.id === moveBtn.dataset.parkToDump);
      if (idx >= 0) {
        const [item] = day.parkedNotes.splice(idx, 1);
        state.dump.parked.unshift({ id: uid(), text: item.text, done: false });
        saveState();
        showToast('Movido a Cierre → Estacionado.');
        renderEnfoque();
      }
    }
  });

  // Cierre eventos
  ['cierreP1', 'cierreP2', 'cierreP3'].forEach((id, idx) => {
    document.getElementById(id).addEventListener('input', (e) => {
      const tomorrow = getDay(addDays(todayKey(), 1));
      tomorrow.priorities[idx] = e.target.value;
      saveState();
    });
  });

  document.getElementById('btnMarkCierre').addEventListener('click', () => {
    const tKey = todayKey();
    const today = getDay(tKey);
    const tomorrow = getDay(addDays(tKey, 1));
    const filled = tomorrow.priorities.filter((p) => p && p.trim()).length;
    if (today.habits.cierre.state === 2) {
      today.habits.cierre.state = 0;
    } else if (filled >= 3) {
      today.habits.cierre.state = 2;
    } else if (filled >= 1) {
      today.habits.cierre.state = 1;
    } else {
      today.habits.cierre.state = 1;
    }
    saveState();
    renderCierre();
    showToast(`Cierre marcado como ${STATE_LABELS[today.habits.cierre.state]}.`);
  });

  function setupDumpForm(formId, inputId, bucket) {
    document.getElementById(formId).addEventListener('submit', (e) => {
      e.preventDefault();
      const input = document.getElementById(inputId);
      const text = input.value.trim();
      if (!text) return;
      state.dump[bucket].unshift({ id: uid(), text, done: false });
      input.value = '';
      saveState();
      renderCierre();
    });
  }
  setupDumpForm('dumpWeekForm', 'dumpWeekInput', 'week');
  setupDumpForm('dumpParkedForm', 'dumpParkedInput', 'parked');

  document.getElementById('panel-cierre').addEventListener('click', (e) => {
    const tBtn = e.target.closest('[data-dump-toggle]');
    if (tBtn) {
      const [bucket, id] = tBtn.dataset.dumpToggle.split(':');
      const item = state.dump[bucket].find((x) => x.id === id);
      if (item) {
        item.done = !item.done;
        saveState();
        renderCierre();
      }
      return;
    }
    const mBtn = e.target.closest('[data-dump-move]');
    if (mBtn) {
      const [bucket, id] = mBtn.dataset.dumpMove.split(':');
      const other = bucket === 'week' ? 'parked' : 'week';
      const idx = state.dump[bucket].findIndex((x) => x.id === id);
      if (idx >= 0) {
        const [item] = state.dump[bucket].splice(idx, 1);
        state.dump[other].unshift(item);
        saveState();
        renderCierre();
      }
      return;
    }
    const dBtn = e.target.closest('[data-dump-del]');
    if (dBtn) {
      const [bucket, id] = dBtn.dataset.dumpDel.split(':');
      state.dump[bucket] = state.dump[bucket].filter((x) => x.id !== id);
      saveState();
      renderCierre();
    }
  });

  // Registro eventos
  document.getElementById('matrixBody').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-matrix]');
    if (!btn) return;
    const [hId, key] = btn.dataset.matrix.split(':');
    const day = getDay(key);
    day.habits[hId].state = ((day.habits[hId].state || 0) + 1) % 3;
    saveState();
    renderRegistro();
  });

  document.getElementById('resetStepsList').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-reset-step]');
    if (!btn) return;
    const idx = Number(btn.dataset.resetStep);
    state.resetSteps[idx] = !state.resetSteps[idx];
    saveState();
    renderRegistro();
  });

  // Archivo eventos
  document.getElementById('btnArchiveTheme').addEventListener('click', () => {
    state.prefs.theme = state.prefs.theme === 'noche' ? 'papel' : 'noche';
    saveState();
    applyPrefs();
  });

  document.getElementById('btnArchiveTexture').addEventListener('click', () => {
    state.prefs.texture = !state.prefs.texture;
    saveState();
    applyPrefs();
  });

  document.getElementById('btnArchiveSound').addEventListener('click', () => {
    state.prefs.sound = !state.prefs.sound;
    saveState();
    applyPrefs();
    if (state.prefs.sound) playChime();
  });

  document.getElementById('btnArchiveWake').addEventListener('click', () => {
    state.prefs.wakeLock = !state.prefs.wakeLock;
    if (!state.prefs.wakeLock) releaseWakeLock();
    else if (state.timer.status === 'running') requestWakeLock();
    saveState();
    applyPrefs();
  });

  document.getElementById('btnExportJson').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `centro-respaldo-${todayKey()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    document.getElementById('archiveStatus').textContent = `Respaldo exportado (${todayKey()}).`;
  });

  document.getElementById('inputImportJson').addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!parsed || typeof parsed !== 'object' || typeof parsed.days !== 'object') {
          throw new Error('Formato inválido');
        }
        state = normalizeState(parsed);
        saveState();
        document.getElementById('archiveStatus').textContent = 'Respaldo importado correctamente.';
        showToast('Datos restaurados.');
        renderActiveView();
      } catch {
        document.getElementById('archiveStatus').textContent = 'No se pudo leer el archivo JSON. Verifica que sea un respaldo válido de CENTRO.';
      }
      e.target.value = '';
    };
    reader.readAsText(file);
  });

  document.getElementById('btnSeedData').addEventListener('click', () => {
    askInlineConfirm('¿Cargar 7 días de datos de ejemplo? Se reemplazarán los registros de esos 7 días.', () => {
      seedSampleData();
      hideInlineConfirm();
    });
  });

  document.getElementById('btnResetAll').addEventListener('click', () => {
    askInlineConfirm('¿Borrar por completo todos los registros y empezar un cuaderno en blanco? Esta acción no se puede deshacer.', () => {
      stopTimerTick();
      releaseWakeLock();
      state = createDefaultState();
      localStorage.removeItem(STORAGE_KEY);
      saveState();
      selectedDayKey = todayKey();
      hideInlineConfirm();
      document.getElementById('archiveStatus').textContent = 'Cuaderno reiniciado en blanco.';
      showToast('Cuaderno reiniciado.');
      renderActiveView();
    });
  });

  document.getElementById('btnConfirmYes').addEventListener('click', () => {
    if (typeof pendingConfirmAction === 'function') pendingConfirmAction();
  });
  document.getElementById('btnConfirmNo').addEventListener('click', hideInlineConfirm);

  // Atajos de teclado (ignorados cuando se escribe en un input)
  document.addEventListener('keydown', (e) => {
    const tag = document.activeElement?.tagName;
    const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || document.activeElement?.isContentEditable;

    if (e.key === 'Escape' && document.body.classList.contains('is-reading-mode')) {
      document.body.classList.remove('is-reading-mode');
      document.getElementById('btnReadingMode').textContent = 'Modo lectura';
      return;
    }

    if (e.code === 'Space' && !isTyping && activeTab === 'enfoque') {
      e.preventDefault();
      toggleTimer();
    }
  });

  // Visibilidad de pestaña / reanudar Wake Lock y recalcular reloj exacto
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      if (state.timer.status === 'running') {
        const rem = getRemainingSeconds();
        if (rem <= 0) completeTimer();
        else {
          requestWakeLock();
          renderActiveView();
        }
      }
    }
  });

  // Instalación PWA
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    const btn = document.getElementById('btnInstallPwa');
    if (btn) btn.hidden = false;
  });

  document.getElementById('btnInstallPwa').addEventListener('click', async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    const choice = await deferredInstallPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      showToast('Instalando CENTRO…');
    }
    deferredInstallPrompt = null;
    document.getElementById('btnInstallPwa').hidden = true;
  });

  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    showToast('CENTRO instalado.');
    renderArchivo();
  });

  // Registro del Service Worker (ruta relativa compatible con GitHub Pages y Netlify)
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js', { scope: './' })
        .then(() => {
          if (activeTab === 'archivo') renderArchivo();
        })
        .catch(() => {
          const swEl = document.getElementById('pwaSwStatus');
          if (swEl) swEl.textContent = 'Error al registrar';
        });
    });
  }

  // Inicialización
  if (state.timer.status === 'running') {
    const rem = getRemainingSeconds();
    if (rem <= 0) {
      completeTimer();
    } else {
      startTimerTick();
    }
  }

  renderActiveView();
})();
