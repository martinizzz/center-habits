(() => {
  'use strict';

  const STORAGE_KEY = 'centro.journal.v1';
  const BASE_TITLE = 'CENTRO — Cuaderno de hábitos';
  const WEEKDAYS_ES = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  const WEEKDAYS_SHORT = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];
  const MONTHS_ES = [
    'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
    'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'
  ];
  const MONTHS_SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

  const GLYPHS = ['○', '◐', '●'];
  const STATE_LABELS = ['Pendiente', 'Piso mínimo', 'Estándar'];
  const TAB_ORDER = ['hoy', 'enfoque', 'cierre', 'registro', 'archivo'];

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

  function formatTimeNow() {
    const now = new Date();
    return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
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
      events: [],
      parkedNotes: [],
      focusSessions: [],
      note: ''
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
        mode: 'focus', // 'focus' | 'break'
        durationSec: 90 * 60,
        remainingSec: 90 * 60,
        endAt: null,
        loggedCurrent: false,
        task: ''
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
    if (base.timer.mode !== 'break') base.timer.mode = 'focus';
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
  let toastTimeout = null;
  let pendingUndoFn = null;
  let noteSaveTimeout = null;

  // Estado de modales
  const modalStack = [];
  let confirmCallback = null;
  let editingEventId = null;
  let editItemContext = null;
  let calendarCursor = parseDateKey(todayKey());
  let dayDetailKey = null;
  let lastLoggedSessionRef = null; // { dayKey, sessionId }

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
    const tpl = createEmptyDay();
    day.habits = {
      sueno: { ...tpl.habits.sueno, ...(day.habits?.sueno || {}) },
      enfoque: { ...tpl.habits.enfoque, ...(day.habits?.enfoque || {}) },
      fisico: { ...tpl.habits.fisico, ...(day.habits?.fisico || {}) },
      cierre: { ...tpl.habits.cierre, ...(day.habits?.cierre || {}) }
    };
    if (!Array.isArray(day.priorities)) day.priorities = ['', '', ''];
    if (!Array.isArray(day.prioritiesDone)) day.prioritiesDone = [false, false, false];
    if (!Array.isArray(day.events)) day.events = [];
    if (!Array.isArray(day.parkedNotes)) day.parkedNotes = [];
    if (!Array.isArray(day.focusSessions)) day.focusSessions = [];
    if (typeof day.note !== 'string') day.note = '';
    return day;
  }

  function dayHasAnyActivity(key) {
    const day = state.days[key];
    if (!day) return false;
    return HABITS.some((h) => (day.habits?.[h.id]?.state || 0) > 0)
      || (day.habits?.enfoque?.minutes || 0) > 0
      || (day.priorities || []).some((p) => p && p.trim().length > 0)
      || (Array.isArray(day.events) && day.events.length > 0)
      || (typeof day.note === 'string' && day.note.trim().length > 0);
  }

  function dayHasTextContent(key) {
    const day = state.days[key];
    if (!day) return false;
    return (Array.isArray(day.events) && day.events.length > 0)
      || (typeof day.note === 'string' && day.note.trim().length > 0)
      || (day.priorities || []).some((p) => p && p.trim().length > 0);
  }

  function hasRecordedHistoryBefore(key) {
    return Object.keys(state.days).some((k) => k < key && dayHasAnyActivity(k));
  }

  function isDoubleMiss(key, habitId) {
    // Nunca marcar días futuros como doble fallo
    if (key > todayKey()) return false;
    const curState = state.days[key]?.habits?.[habitId]?.state || 0;
    if (curState > 0) return false;
    const prevKey = addDays(key, -1);
    const prevState = state.days[prevKey]?.habits?.[habitId]?.state || 0;
    if (prevState > 0) return false;
    return dayHasAnyActivity(prevKey) || hasRecordedHistoryBefore(prevKey);
  }

  function sortEvents(events) {
    return [...events].sort((a, b) => {
      const ta = (a.time || '').trim();
      const tb = (b.time || '').trim();
      if (ta && !tb) return -1;
      if (!ta && tb) return 1;
      if (ta !== tb) return ta.localeCompare(tb);
      return (a.title || '').localeCompare(b.title || '');
    });
  }

  // ---------- Toast con Deshacer ----------
  function showToast(msg, options = {}) {
    const el = document.getElementById('toast');
    const msgEl = document.getElementById('toastMsg');
    const undoBtn = document.getElementById('btnToastUndo');
    if (!el || !msgEl || !undoBtn) return;

    msgEl.textContent = msg;
    if (typeof options.onUndo === 'function') {
      pendingUndoFn = options.onUndo;
      undoBtn.textContent = options.undoLabel || 'Deshacer';
      undoBtn.hidden = false;
    } else {
      pendingUndoFn = null;
      undoBtn.hidden = true;
    }

    el.hidden = false;
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => {
      el.hidden = true;
      pendingUndoFn = null;
      undoBtn.hidden = true;
    }, typeof options.onUndo === 'function' ? 4800 : 2600);
  }

  document.getElementById('btnToastUndo').addEventListener('click', () => {
    const fn = pendingUndoFn;
    pendingUndoFn = null;
    clearTimeout(toastTimeout);
    document.getElementById('toast').hidden = true;
    if (typeof fn === 'function') {
      fn();
      saveState();
      renderActiveView();
    }
  });

  // ---------- Gestor de Modales Editoriales ----------
  function getFocusableElements(container) {
    return [...container.querySelectorAll(
      'a[href], button:not([disabled]):not([hidden]), textarea:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )].filter((el) => el.offsetParent !== null);
  }

  function openModal(id, focusEl = null) {
    const backdrop = document.getElementById(id);
    if (!backdrop) return;
    if (!modalStack.some((item) => item.id === id)) {
      modalStack.push({ id, lastFocus: document.activeElement });
    }
    backdrop.hidden = false;
    backdrop.setAttribute('aria-hidden', 'false');
    document.body.classList.add('has-modal');

    requestAnimationFrame(() => {
      if (focusEl && typeof focusEl.focus === 'function') {
        focusEl.focus();
      } else {
        const focusables = getFocusableElements(backdrop);
        if (focusables.length) focusables[0].focus();
      }
    });
  }

  function closeModal(id) {
    const backdrop = document.getElementById(id);
    if (!backdrop) return;
    backdrop.hidden = true;
    backdrop.setAttribute('aria-hidden', 'true');

    const idx = modalStack.findIndex((item) => item.id === id);
    let lastFocus = null;
    if (idx >= 0) {
      lastFocus = modalStack[idx].lastFocus;
      modalStack.splice(idx, 1);
    }
    if (modalStack.length === 0) {
      document.body.classList.remove('has-modal');
    }
    if (lastFocus && typeof lastFocus.focus === 'function' && document.contains(lastFocus)) {
      try { lastFocus.focus(); } catch {}
    }
  }

  function closeTopModal() {
    if (modalStack.length === 0) return false;
    closeModal(modalStack[modalStack.length - 1].id);
    return true;
  }

  // Delegación global de cierre (clic en fondo o botón X / data-modal-close)
  document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) {
        closeModal(backdrop.id);
        return;
      }
      if (e.target.closest('[data-modal-close]')) {
        closeModal(backdrop.id);
      }
    });
  });

  // Confirmación reutilizable
  function openConfirmModal({
    kicker = 'Confirmación',
    title = 'Confirmar acción',
    body = '',
    extraHtml = '',
    confirmLabel = 'Confirmar',
    cancelLabel = 'Cancelar',
    danger = false,
    onConfirm
  }) {
    confirmCallback = onConfirm;
    document.getElementById('modalConfirmKicker').textContent = kicker;
    document.getElementById('modalConfirmTitle').textContent = title;
    document.getElementById('modalConfirmBody').textContent = body;

    const extraEl = document.getElementById('modalConfirmExtra');
    if (extraHtml) {
      extraEl.innerHTML = extraHtml;
      extraEl.hidden = false;
    } else {
      extraEl.innerHTML = '';
      extraEl.hidden = true;
    }

    const okBtn = document.getElementById('btnModalConfirmOk');
    okBtn.textContent = confirmLabel;
    okBtn.classList.toggle('btn-danger', !!danger);
    document.getElementById('btnModalConfirmCancel').textContent = cancelLabel;

    openModal('modalConfirm', okBtn);
  }

  document.getElementById('btnModalConfirmOk').addEventListener('click', () => {
    const fn = confirmCallback;
    confirmCallback = null;
    closeModal('modalConfirm');
    if (typeof fn === 'function') fn();
  });

  document.getElementById('btnModalConfirmCancel').addEventListener('click', () => {
    confirmCallback = null;
    closeModal('modalConfirm');
  });

  // ---------- Apariencia y título vivo ----------
  function applyPrefs() {
    const theme = state.prefs.theme === 'noche' ? 'noche' : 'papel';
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.setAttribute('data-texture', state.prefs.texture ? 'on' : 'off');

    const metaTheme = document.getElementById('metaThemeColor');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'noche' ? '#191815' : '#FCFBF7');
    }

    const nextThemeLabel = theme === 'noche' ? 'Papel' : 'Noche';
    document.getElementById('labelTheme').textContent = nextThemeLabel;
    document.getElementById('btnArchiveTheme').textContent = `Cambiar a ${nextThemeLabel}`;
    document.getElementById('labelTexture').textContent = state.prefs.texture ? 'Textura' : 'Liso';

    const moonIco = document.getElementById('themeIconMoon');
    const sunIco = document.getElementById('themeIconSun');
    if (moonIco && sunIco) {
      moonIco.classList.toggle('hidden', theme === 'noche');
      sunIco.classList.toggle('hidden', theme !== 'noche');
    }

    const setSwitch = (id, checked) => {
      const el = document.getElementById(id);
      if (el) el.setAttribute('aria-checked', checked ? 'true' : 'false');
    };
    setSwitch('btnArchiveTexture', !!state.prefs.texture);
    setSwitch('btnArchiveSound', !!state.prefs.sound);
    setSwitch('btnArchiveWake', !!state.prefs.wakeLock);
  }

  function updateLiveTimerIndicators() {
    const running = state.timer.status === 'running';
    const dot = document.getElementById('focusLiveDot');
    if (dot) dot.hidden = !running;
    if (running) {
      const rem = getRemainingSeconds();
      document.title = `${formatClock(rem)} · ${state.timer.mode === 'break' ? 'Descanso' : 'Enfoque'} — CENTRO`;
    } else {
      document.title = BASE_TITLE;
    }
  }

  // ---------- Navegación de pestañas ----------
  function switchTab(tabId) {
    activeTab = tabId;
    document.querySelectorAll('.index-tab').forEach((btn) => {
      const isAct = btn.dataset.tab === tabId;
      btn.classList.toggle('is-active', isAct);
      btn.setAttribute('aria-selected', isAct ? 'true' : 'false');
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

  // ---------- Helpers de texto resumen por pilar ----------
  function habitSubSummary(day, hId) {
    const rec = day.habits[hId];
    if (hId === 'sueno') {
      const parts = [];
      if (rec.hours) parts.push(`${rec.hours} h`);
      if (rec.wakeOnTime) parts.push('despertar fijo');
      if (rec.noScrollMin) parts.push(`${rec.noScrollMin} min sin redes`);
      return parts.length ? parts.join(' · ') : 'Estándar: 7–8 h + 45 min sin redes';
    }
    if (hId === 'enfoque') {
      const mins = rec.minutes || 0;
      const sessions = rec.sessions || (day.focusSessions?.length || 0);
      return mins > 0 ? `${mins} min registrados (${sessions} sesión/es)` : 'Estándar: 90 min · Piso: 25 min';
    }
    if (hId === 'fisico') {
      const parts = [];
      if (rec.type) parts.push(rec.type);
      if (rec.minutes) parts.push(`${rec.minutes} min`);
      return parts.length ? parts.join(' · ') : 'Estándar: intenso 4–5 d/sem · Piso: 20 min';
    }
    if (hId === 'cierre') {
      const tomorrow = getDay(addDays(selectedDayKey, 1));
      const count = (tomorrow.priorities || []).filter((x) => x && x.trim()).length;
      return count > 0
        ? `${count} / 3 prioridades escritas para mañana`
        : 'Sin prioridades escritas aún para mañana';
    }
    return '';
  }

  // ---------- Render: Hoy ----------
  function renderHoy() {
    const tKey = todayKey();
    const isToday = selectedDayKey === tKey;
    const isTomorrow = selectedDayKey === addDays(tKey, 1);
    const isYesterday = selectedDayKey === addDays(tKey, -1);
    const day = getDay(selectedDayKey);

    document.getElementById('mastheadDate').textContent = `${formatWeekday(tKey)} · ${formatShortDate(tKey)}`;

    let weekdayText = formatWeekday(selectedDayKey);
    if (isToday) weekdayText = `Hoy · ${weekdayText}`;
    else if (isYesterday) weekdayText = `Ayer · ${weekdayText}`;
    else if (isTomorrow) weekdayText = `Mañana · ${weekdayText}`;
    document.getElementById('hoyWeekday').textContent = weekdayText;
    document.getElementById('hoyDateText').textContent = formatShortDate(selectedDayKey);
    document.getElementById('btnGoToday').hidden = isToday;

    const stdCount = HABITS.filter((h) => (day.habits[h.id].state || 0) === 2).length;
    const floorCount = HABITS.filter((h) => (day.habits[h.id].state || 0) === 1).length;
    const completedCount = stdCount + floorCount;
    const ratio = completedCount / 4;
    document.getElementById('hoyScore').textContent = `${completedCount} / 4`;
    document.getElementById('hoyScoreDetail').textContent = `${stdCount}● · ${floorCount}◐`;
    document.getElementById('hoyThreadFill').style.width = `${ratio * 100}%`;

    const hoyRing = document.getElementById('hoyRingProgress');
    if (hoyRing) {
      const circ = 2 * Math.PI * 16; // 100.53
      hoyRing.style.strokeDasharray = circ.toFixed(2);
      hoyRing.style.strokeDashoffset = (circ * (1 - ratio)).toFixed(2);
    }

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

    // Prioridades del folio (editables en sitio con modal)
    const pList = document.getElementById('hoyPriorities');
    pList.innerHTML = '';
    for (let i = 0; i < 3; i++) {
      const text = (day.priorities[i] || '').trim();
      const done = !!day.prioritiesDone[i];
      const li = document.createElement('li');
      li.className = `ruled-item${done ? ' is-done' : ''}${i === 0 ? ' is-priority-primary' : ''}`;
      li.innerHTML = `
        <button type="button" class="priority-check${done ? ' is-done' : ''}" data-pidx="${i}" aria-label="Marcar prioridad ${i + 1}">
          ${done ? '●' : '○'}
        </button>
        <span class="font-mono text-[0.7rem] text-ink-faint pt-1.5 shrink-0 select-none">0${i + 1}</span>
        <span class="item-text is-editable${text ? '' : ' is-empty'}" data-edit-priority="${i}" role="button" tabindex="0" aria-label="Editar prioridad ${i + 1}">
          ${text ? escapeHtml(text) : (i === 0 ? 'Sin definir — toca para escribir tu #1' : 'Toca para añadir prioridad secundaria')}
          ${i === 0 ? '<span class="item-badge">90 min</span>' : ''}
        </span>
        <span class="item-actions">
          ${i === 0 && text ? `<button type="button" class="mini-btn" data-focus-priority="0" title="Abrir en Enfoque" aria-label="Enfocar prioridad 1">→</button>` : ''}
          ${i > 0 && text ? `<button type="button" class="mini-btn" data-promote-priority="${i}" title="Subir a Prioridad #1" aria-label="Promover a prioridad 1">↑</button>` : ''}
        </span>
      `;
      pList.appendChild(li);
    }

    // Agenda del día (compromisos / bloques con hora)
    const events = sortEvents(day.events || []);
    const eventsCountEl = document.getElementById('hoyEventsCount');
    eventsCountEl.textContent = events.length === 1 ? '1 bloque' : `${events.length} bloques`;

    const eList = document.getElementById('hoyEventsList');
    eList.innerHTML = '';
    if (events.length === 0) {
      const li = document.createElement('li');
      li.className = 'ruled-item';
      li.innerHTML = '<span class="item-text is-empty">Sin compromisos con hora en este folio.</span>';
      eList.appendChild(li);
    } else {
      events.forEach((ev) => {
        const li = document.createElement('li');
        li.className = `ruled-item${ev.done ? ' is-done' : ''}`;
        li.innerHTML = `
          <button type="button" class="priority-check${ev.done ? ' is-done' : ''}" data-event-toggle="${escapeHtml(ev.id)}" aria-label="Marcar compromiso">
            ${ev.done ? '●' : '○'}
          </button>
          <span class="event-time">${ev.time ? escapeHtml(ev.time) : '——'}</span>
          <div class="event-body" data-event-edit="${escapeHtml(ev.id)}" role="button" tabindex="0">
            <div class="item-text">${escapeHtml(ev.title)}</div>
            ${ev.note ? `<div class="event-note">${escapeHtml(ev.note)}</div>` : ''}
          </div>
          <span class="item-actions">
            <button type="button" class="mini-btn" data-event-edit="${escapeHtml(ev.id)}" title="Editar compromiso" aria-label="Editar">✎</button>
          </span>
        `;
        eList.appendChild(li);
      });
    }

    // Libro mayor de los 4 hábitos
    const ledger = document.getElementById('hoyLedger');
    ledger.innerHTML = '';

    HABITS.forEach((h) => {
      const rec = day.habits[h.id];
      const st = rec.state || 0;
      const doubleMiss = isDoubleMiss(selectedDayKey, h.id);
      const isOpen = openHabits.has(h.id);
      const subText = habitSubSummary(day, h.id);

      const row = document.createElement('div');
      row.className = `ledger-row state-${st}${isOpen ? ' is-open' : ''}`;
      row.dataset.habit = h.id;

      const glyphChar = doubleMiss ? '✕' : GLYPHS[st];
      const glyphClasses = ['glyph-btn', `state-${st}`, doubleMiss ? 'is-double-miss' : ''].filter(Boolean).join(' ');
      const stateBtnClasses = ['ledger-state-btn', `state-${st}`, doubleMiss ? 'is-double-miss' : ''].filter(Boolean).join(' ');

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
          <div class="quick-chip-row">
            <span class="quick-chip-label">Rápido:</span>
            ${['6', '7', '7.5', '8'].map((hr) => `<button type="button" class="tag-btn${String(rec.hours) === hr ? ' is-active' : ''}" data-sueno-hrs="${hr}">${hr} h</button>`).join('')}
            <span class="quick-chip-label">Sin redes:</span>
            ${['15', '30', '45'].map((m) => `<button type="button" class="tag-btn${String(rec.noScrollMin) === m ? ' is-active' : ''}" data-sueno-noscroll="${m}">${m}m</button>`).join('')}
          </div>
        `;
      } else if (h.id === 'enfoque') {
        detailHtml += `
          <div class="micro-controls">
            <button type="button" class="btn-quiet" data-action="go-focus">Ir al reloj →</button>
            <button type="button" class="tag-btn" data-add-min="15">+15 min</button>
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
            ${['20', '30', '45', '60'].map((m) => `<button type="button" class="tag-btn${String(rec.minutes) === m ? ' is-active' : ''}" data-phys-min="${m}">${m}m</button>`).join('')}
          </div>
        `;
      } else if (h.id === 'cierre') {
        const tomorrow = getDay(addDays(selectedDayKey, 1));
        const filledP = (tomorrow.priorities || []).filter((p) => p && p.trim());
        detailHtml += `
          <div class="micro-controls">
            <button type="button" class="btn-quiet" data-action="go-cierre">Abrir cierre →</button>
            ${filledP.length > 0 ? `<span class="section-meta mono">Mañana: #1 ${escapeHtml(filledP[0].slice(0, 32))}${filledP[0].length > 32 ? '…' : ''}</span>` : ''}
          </div>
        `;
      }

      row.innerHTML = `
        <div class="ledger-main">
          <button type="button" class="${glyphClasses}" data-cycle="${h.id}" aria-label="Cambiar estado de ${escapeHtml(h.name)}: actualmente ${doubleMiss ? 'doble fallo' : STATE_LABELS[st]}" title="Tocar para alternar estado">${glyphChar}</button>
          <div class="ledger-info" data-toggle="${h.id}">
            <div class="ledger-name">
              <span>${escapeHtml(h.name)}</span>
              <button type="button" class="${stateBtnClasses}" data-pick-state="${h.id}" title="Elegir estado directo">${doubleMiss ? 'Doble fallo' : STATE_LABELS[st]}</button>
            </div>
            <div class="ledger-sub">${escapeHtml(subText)}</div>
          </div>
          <button type="button" class="ledger-expand-btn" data-toggle="${h.id}" aria-label="Mostrar detalles de ${escapeHtml(h.name)}">${isOpen ? '−' : '+'}</button>
        </div>
        <div class="ledger-detail">${detailHtml}</div>
      `;
      ledger.appendChild(row);
    });

    // Nota rápida del folio
    const noteEl = document.getElementById('hoyNoteInput');
    if (document.activeElement !== noteEl) {
      noteEl.value = day.note || '';
    }
    autoSizeTextarea(noteEl);
  }

  function autoSizeTextarea(el) {
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(60, el.scrollHeight)}px`;
  }

  function evaluateSleepSuggestion(day) {
    const hrs = parseFloat(day.habits.sueno.hours);
    const noScr = parseFloat(day.habits.sueno.noScrollMin);
    if (day.habits.sueno.state === 0) {
      if ((hrs >= 7 && (noScr >= 45 || day.habits.sueno.wakeOnTime)) || (hrs >= 7 && isNaN(noScr))) {
        day.habits.sueno.state = 2;
        showToast('Sueño actualizado a Estándar (●).');
      } else if (hrs >= 5 || noScr >= 15 || day.habits.sueno.wakeOnTime) {
        day.habits.sueno.state = 1;
        showToast('Sueño actualizado a Piso mínimo (◐).');
      }
    }
  }

  function evaluatePhysicalSuggestion(day) {
    const mins = parseFloat(day.habits.fisico.minutes);
    if (day.habits.fisico.state === 0 && !isNaN(mins) && mins > 0) {
      if (mins >= 35) {
        day.habits.fisico.state = 2;
        showToast('Físico actualizado a Estándar (●).');
      } else if (mins >= 15) {
        day.habits.fisico.state = 1;
        showToast('Físico actualizado a Piso mínimo (◐).');
      }
    }
  }

  // ---------- Modal: Selector directo de estado de pilar ----------
  function openHabitStateModal(key, habitId) {
    const habit = HABITS.find((h) => h.id === habitId);
    if (!habit) return;
    const day = getDay(key);
    const cur = day.habits[habitId].state || 0;

    document.getElementById('modalHabitStateKicker').textContent = formatShortDate(key);
    document.getElementById('modalHabitStateTitle').textContent = habit.name;

    const options = [
      { value: 0, glyph: '○', title: 'Pendiente', desc: 'Aún no registrado para este día.' },
      { value: 1, glyph: '◐', title: 'Piso mínimo', desc: habit.floor },
      { value: 2, glyph: '●', title: 'Estándar', desc: habit.standard }
    ];

    const body = document.getElementById('modalHabitStateBody');
    body.innerHTML = `<div class="state-option-list">${options.map((opt) => `
      <button type="button" class="state-option-btn${cur === opt.value ? ' is-active' : ''}" data-set-habit-state="${opt.value}">
        <span class="state-option-glyph">${opt.glyph}</span>
        <div>
          <div class="state-option-title">${opt.title}</div>
          <div class="state-option-desc">${escapeHtml(opt.desc)}</div>
        </div>
      </button>
    `).join('')}</div>`;

    body.querySelectorAll('[data-set-habit-state]').forEach((btn) => {
      btn.addEventListener('click', () => {
        day.habits[habitId].state = Number(btn.dataset.setHabitState);
        saveState();
        closeModal('modalHabitState');
        renderActiveView();
      });
    });

    openModal('modalHabitState');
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

  function hasTimerProgress() {
    if (state.timer.status === 'running' || state.timer.status === 'paused') {
      const rem = getRemainingSeconds();
      return (state.timer.durationSec - rem) >= 20;
    }
    return false;
  }

  function renderEnfoque() {
    const tKey = todayKey();
    const day = getDay(tKey);
    document.getElementById('focusDateMeta').textContent = `Hoy · ${day.habits.enfoque.minutes || 0} min registrados`;

    const taskInput = document.getElementById('focusTaskInput');
    if (document.activeElement !== taskInput) {
      taskInput.value = state.timer.task || day.priorities[0] || '';
    }

    // Chips de prioridades del folio de hoy
    const chipsEl = document.getElementById('focusTaskChips');
    chipsEl.innerHTML = '';
    const currentTask = (taskInput.value || '').trim();
    day.priorities.forEach((p, idx) => {
      const txt = (p || '').trim();
      if (!txt) return;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `focus-task-chip${currentTask === txt ? ' is-active' : ''}`;
      btn.textContent = `#${idx + 1}: ${txt}`;
      btn.dataset.focusChip = txt;
      chipsEl.appendChild(btn);
    });

    const isBreak = state.timer.mode === 'break';
    document.getElementById('timerModeTag').hidden = !isBreak;

    const rem = getRemainingSeconds();
    const dur = Math.max(60, state.timer.durationSec);
    const elapsed = Math.max(0, dur - rem);
    const progress = Math.min(1, Math.max(0, elapsed / dur));
    const pct = progress * 100;

    document.getElementById('timerClock').textContent = formatClock(rem);
    document.getElementById('timerThreadFill').style.width = `${pct.toFixed(2)}%`;

    const timerRing = document.getElementById('timerRingProgress');
    if (timerRing) {
      const circ = 2 * Math.PI * 116; // 728.85
      timerRing.style.strokeDasharray = circ.toFixed(2);
      timerRing.style.strokeDashoffset = (circ * progress).toFixed(2);
    }

    const dialCaption = document.getElementById('timerDialCaption');
    if (dialCaption) {
      dialCaption.textContent = isBreak
        ? 'Descanso breve'
        : state.timer.status === 'running'
          ? 'En curso'
          : state.timer.status === 'paused'
            ? 'En pausa'
            : state.timer.status === 'done'
              ? 'Completado'
              : 'Enfoque puro';
    }

    const toggleLabel = document.getElementById('timerToggleLabel');
    const toggleIcon = document.getElementById('timerToggleIcon');
    const statusEl = document.getElementById('timerStatus');
    const logBtn = document.getElementById('btnTimerLog');
    const setPlayIcon = (isPause) => {
      if (!toggleIcon) return;
      toggleIcon.innerHTML = isPause
        ? '<rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/>'
        : '<path d="M8 5.5v13l11-6.5L8 5.5Z"/>';
    };

    if (state.timer.status === 'running') {
      toggleLabel.textContent = 'Pausar';
      setPlayIcon(true);
      statusEl.textContent = isBreak
        ? 'Descanso breve · estírate, hidrátate y descansa la vista.'
        : 'Bloque en curso · una sola ventana, celular fuera.';
    } else if (state.timer.status === 'paused') {
      toggleLabel.textContent = 'Continuar';
      setPlayIcon(false);
      statusEl.textContent = `En pausa · ${Math.round(elapsed / 60)} min transcurridos.`;
    } else if (state.timer.status === 'done') {
      toggleLabel.textContent = isBreak ? 'Iniciar otro descanso' : 'Iniciar otro bloque';
      setPlayIcon(false);
      statusEl.textContent = isBreak ? 'Descanso terminado · listo para volver.' : 'Bloque completado y registrado.';
    } else {
      toggleLabel.textContent = isBreak ? 'Iniciar descanso' : 'Iniciar bloque';
      setPlayIcon(false);
      const minDur = Math.round(dur / 60);
      statusEl.textContent = isBreak
        ? `Listo · ${minDur} min de descanso`
        : `Listo · ${minDur} min (${minDur >= 90 ? 'Estándar' : minDur >= 25 ? 'Piso mínimo' : 'Activación'})`;
    }

    const elapsedMin = Math.round(elapsed / 60);
    if (isBreak) {
      logBtn.hidden = true;
    } else {
      logBtn.hidden = false;
      logBtn.textContent = elapsedMin > 0 ? `Registrar ${elapsedMin} min` : 'Registrar en Hoy';
    }

    const presetMin = Math.round(dur / 60);
    let matchedPreset = false;
    document.querySelectorAll('#focusPresets .preset-btn[data-min]').forEach((btn) => {
      const m = Number(btn.dataset.min);
      const btnMode = btn.dataset.mode === 'break' ? 'break' : 'focus';
      const active = m === presetMin && btnMode === state.timer.mode;
      btn.classList.toggle('is-active', active);
      if (active) matchedPreset = true;
    });
    document.getElementById('btnCustomTimer').classList.toggle('is-active', !matchedPreset);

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
            <button type="button" class="mini-btn" title="Enviar a Esta semana" data-park-to-week="${escapeHtml(n.id)}" aria-label="Mover a esta semana">↑</button>
            <button type="button" class="mini-btn" title="Enviar a Estacionado" data-park-to-dump="${escapeHtml(n.id)}" aria-label="Mover a estacionado">→</button>
            <button type="button" class="mini-btn" title="Borrar" data-del-note="${escapeHtml(n.id)}" aria-label="Borrar apunte">×</button>
          </span>
        `;
        list.appendChild(li);
      });
    }

    // Historial de bloques de enfoque de hoy
    const sessions = day.focusSessions || [];
    const histBlock = document.getElementById('focusHistoryBlock');
    const histList = document.getElementById('focusHistoryList');
    if (sessions.length === 0) {
      histBlock.hidden = true;
    } else {
      histBlock.hidden = false;
      document.getElementById('focusHistoryTotal').textContent = `${day.habits.enfoque.minutes || 0} min`;
      histList.innerHTML = '';
      sessions.slice(0, 8).forEach((s) => {
        const li = document.createElement('li');
        li.className = 'ruled-item';
        li.innerHTML = `
          <span class="session-meta">${escapeHtml(s.time || '——')}</span>
          <div class="item-text">
            <div>${escapeHtml(s.task || 'Bloque de enfoque')}</div>
            ${s.note ? `<div class="event-note">${escapeHtml(s.note)}</div>` : ''}
          </div>
          <span class="session-meta">${escapeHtml(s.minutes)} min</span>
        `;
        histList.appendChild(li);
      });
    }

    updateLiveTimerIndicators();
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
    } catch {}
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

  function logFocusMinutes(minutesToAdd, dayKey = todayKey(), meta = {}) {
    const mins = Math.max(1, Math.round(minutesToAdd));
    const day = getDay(dayKey);
    day.habits.enfoque.minutes = (day.habits.enfoque.minutes || 0) + mins;
    day.habits.enfoque.sessions = (day.habits.enfoque.sessions || 0) + 1;
    if (day.habits.enfoque.minutes >= 90) {
      day.habits.enfoque.state = 2;
    } else if (day.habits.enfoque.minutes >= 25 && day.habits.enfoque.state < 1) {
      day.habits.enfoque.state = 1;
    }
    const sessionId = uid();
    const taskName = (meta.task ?? state.timer.task ?? day.priorities[0] ?? '').trim();
    day.focusSessions.unshift({
      id: sessionId,
      time: formatTimeNow(),
      minutes: mins,
      task: taskName,
      note: meta.note || ''
    });
    lastLoggedSessionRef = { dayKey, sessionId };
    saveState();
    showToast(`+${mins} min registrados en Enfoque (${day.habits.enfoque.minutes} min total).`);
    return sessionId;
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
      } else {
        if (activeTab === 'enfoque') {
          const dur = Math.max(60, state.timer.durationSec);
          const progress = Math.min(1, Math.max(0, (dur - rem) / dur));
          document.getElementById('timerClock').textContent = formatClock(rem);
          document.getElementById('timerThreadFill').style.width = `${(progress * 100).toFixed(2)}%`;
          const timerRing = document.getElementById('timerRingProgress');
          if (timerRing) {
            const circ = 2 * Math.PI * 116;
            timerRing.style.strokeDasharray = circ.toFixed(2);
            timerRing.style.strokeDashoffset = (circ * progress).toFixed(2);
          }
        }
        updateLiveTimerIndicators();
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

    const isBreak = state.timer.mode === 'break';
    const mins = Math.max(1, Math.round(state.timer.durationSec / 60));

    if (!isBreak && !state.timer.loggedCurrent) {
      logFocusMinutes(mins, todayKey());
      state.timer.loggedCurrent = true;
    } else {
      lastLoggedSessionRef = null;
    }

    saveState();
    playChime();
    updateLiveTimerIndicators();
    renderActiveView();

    if ('Notification' in window && Notification.permission === 'granted') {
      try {
        new Notification('CENTRO', { body: isBreak ? 'Descanso terminado.' : 'Bloque de enfoque completado.' });
      } catch {}
    }

    // Abrir modal editorial de cierre de bloque
    document.getElementById('focusCompleteKicker').textContent = isBreak ? 'Descanso terminado' : 'Campana de enfoque';
    document.getElementById('modalFocusCompleteTitle').textContent = isBreak ? 'Listo para retomar' : `${mins} min completados`;
    const taskLabel = (state.timer.task || getDay(todayKey()).priorities[0] || '').trim();
    document.getElementById('focusCompleteSummary').textContent = isBreak
      ? 'Tu descanso breve concluyó. Regresa a una sola tarea.'
      : `Se registraron ${mins} min en el folio de hoy${taskLabel ? ` («${taskLabel}»)` : ''}.`;
    document.getElementById('focusCompleteNoteWrap').hidden = isBreak;
    document.getElementById('focusCompleteNote').value = '';
    document.getElementById('btnFocusStartBreak').hidden = isBreak;
    document.getElementById('btnFocusExtend5').textContent = isBreak ? '+2 min descanso' : '+5 min extra';
    openModal('modalFocusComplete');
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

  function resetTimer(newMinutes, mode = 'focus', force = false) {
    const mins = typeof newMinutes === 'number' ? newMinutes : (state.prefs.lastPresetMin || 90);
    const apply = () => {
      stopTimerTick();
      releaseWakeLock();
      state.timer.mode = mode === 'break' ? 'break' : 'focus';
      if (state.timer.mode === 'focus') state.prefs.lastPresetMin = mins;
      state.timer.durationSec = mins * 60;
      state.timer.remainingSec = mins * 60;
      state.timer.endAt = null;
      state.timer.status = 'idle';
      state.timer.loggedCurrent = false;
      saveState();
      renderEnfoque();
    };

    if (!force && hasTimerProgress()) {
      const elapsedMin = Math.max(1, Math.round((state.timer.durationSec - getRemainingSeconds()) / 60));
      openConfirmModal({
        kicker: 'Reloj en curso',
        title: '¿Reiniciar el bloque actual?',
        body: `Llevas aproximadamente ${elapsedMin} min en este bloque. Si cambias o reinicias, el tiempo no registrado se perderá.`,
        confirmLabel: 'Sí, reiniciar',
        onConfirm: apply
      });
      return;
    }
    apply();
  }

  // ---------- Render: Cierre ----------
  function renderCierre() {
    const tKey = todayKey();
    const today = getDay(tKey);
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

    // Mostrar botón "Traer pendientes de hoy" si hay prioridades de hoy sin terminar que no estén ya mañana
    const tomorrowNorm = new Set((tomorrow.priorities || []).map((x) => (x || '').trim().toLowerCase()).filter(Boolean));
    const unfinishedToday = today.priorities.filter((p, idx) => {
      const t = (p || '').trim();
      return t && !today.prioritiesDone[idx] && !tomorrowNorm.has(t.toLowerCase());
    });
    const hasEmptySlot = tomorrow.priorities.some((p) => !(p || '').trim());
    document.getElementById('btnPullUnfinished').hidden = !(unfinishedToday.length > 0 && hasEmptySlot);

    // Control explícito de estado del cierre (bug fix del antiguo toggle cíclico)
    const cState = today.habits.cierre.state || 0;
    document.querySelectorAll('#cierreStateControl [data-cierre-state]').forEach((btn) => {
      btn.classList.toggle('is-active', Number(btn.dataset.cierreState) === cState);
    });

    const filledCount = tomorrow.priorities.filter((p) => p && p.trim()).length;
    document.getElementById('cierreHintText').textContent = filledCount >= 3
      ? 'Listo: 3/3 prioridades definidas para mañana (Estándar).'
      : filledCount >= 1
        ? `Llevas ${filledCount}/3 prioridades para mañana (al menos piso mínimo).`
        : 'Escribe al menos 1 prioridad para el piso mínimo, o las 3 para el estándar.';

    renderDumpList('dumpWeekList', state.dump.week, 'week');
    renderDumpList('dumpParkedList', state.dump.parked, 'parked');
    document.getElementById('dumpWeekCount').textContent = `(${state.dump.week.length})`;
    document.getElementById('dumpParkedCount').textContent = `(${state.dump.parked.length})`;
    document.getElementById('btnClearWeekDone').hidden = !state.dump.week.some((x) => x.done);
    document.getElementById('btnClearParkedDone').hidden = !state.dump.parked.some((x) => x.done);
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
        <span class="item-text is-editable" data-dump-edit="${bucket}:${escapeHtml(item.id)}" role="button" tabindex="0" title="Tocar para editar">${escapeHtml(item.text)}</span>
        <span class="item-actions">
          ${bucket === 'week' ? `<button type="button" class="mini-btn" title="Enviar a prioridades de mañana" data-dump-promote="${bucket}:${escapeHtml(item.id)}" aria-label="Priorizar mañana">↑</button>` : ''}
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
          return `<th class="matrix-day-head${isT ? ' is-today' : ''}"><button type="button" class="matrix-day-head-btn" data-day-detail="${k}" title="Ver folio del ${formatShortDate(k)}">${WEEKDAYS_SHORT[d.getDay()]}<br/>${d.getDate()}</button></th>`;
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

    // Fila de totales diarios
    const tfoot = document.getElementById('matrixFoot');
    tfoot.innerHTML = `
      <tr>
        <td class="col-habit">Total</td>
        ${keys.map((k) => {
          const cnt = HABITS.filter((h) => (state.days[k]?.habits?.[h.id]?.state || 0) > 0).length;
          return `<td>${cnt}/4</td>`;
        }).join('')}
      </tr>
    `;

    // Balance por pilar (14 días)
    const barsEl = document.getElementById('pillarBars');
    barsEl.innerHTML = '';
    HABITS.forEach((h) => {
      let std = 0;
      let floor = 0;
      keys.forEach((k) => {
        const st = state.days[k]?.habits?.[h.id]?.state || 0;
        if (st === 2) std++;
        else if (st === 1) floor++;
      });
      const total = std + floor;
      const pct = Math.round((total / 14) * 100);
      const stdPct = (std / 14) * 100;
      const floorPct = (floor / 14) * 100;
      const row = document.createElement('div');
      row.className = 'pillar-bar-row';
      row.innerHTML = `
        <div class="pillar-bar-head">
          <span>${escapeHtml(h.name)}</span>
          <span class="mono section-meta">${std}● · ${floor}◐ (${pct}%)</span>
        </div>
        <div class="pillar-bar-track" aria-hidden="true">
          <div class="pillar-bar-std" style="width:${stdPct.toFixed(1)}%"></div>
          <div class="pillar-bar-floor" style="width:${floorPct.toFixed(1)}%"></div>
        </div>
      `;
      barsEl.appendChild(row);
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

  // ---------- Modal: Detalle de día / ajuste de celda ----------
  function openDayDetailModal(key) {
    dayDetailKey = key;
    const day = getDay(key);
    const completedCount = HABITS.filter((h) => (day.habits[h.id].state || 0) > 0).length;

    document.getElementById('modalDayDetailKicker').textContent = `${formatWeekday(key)} · ${completedCount} / 4 pilares`;
    document.getElementById('modalDayDetailTitle').textContent = formatShortDate(key);

    const body = document.getElementById('modalDayDetailBody');
    const habitRows = HABITS.map((h) => {
      const st = day.habits[h.id].state || 0;
      const summary = habitSubSummary(day, h.id);
      return `
        <div class="day-detail-habit">
          <div class="day-detail-habit-info">
            <div class="day-detail-habit-name">${escapeHtml(h.short)}</div>
            <div class="day-detail-habit-meta">${escapeHtml(summary)}</div>
          </div>
          <div class="segmented-state" role="group" aria-label="Estado de ${escapeHtml(h.short)}">
            ${[0, 1, 2].map((val) => `
              <button type="button" class="seg-btn${st === val ? ' is-active' : ''}" data-detail-set="${h.id}:${val}" aria-label="${STATE_LABELS[val]}">${GLYPHS[val]}</button>
            `).join('')}
          </div>
        </div>
      `;
    }).join('');

    const filledPriorities = day.priorities.map((p, i) => ({ text: (p || '').trim(), done: !!day.prioritiesDone[i], idx: i })).filter((x) => x.text);
    const prioritiesHtml = filledPriorities.length ? `
      <div class="day-detail-section">
        <div class="small-label">Prioridades</div>
        <ul class="ruled-list compact-list">
          ${filledPriorities.map((p) => `<li class="ruled-item${p.done ? ' is-done' : ''}"><span class="mono">${p.done ? '●' : '○'}</span><span class="item-text">${escapeHtml(p.text)}</span></li>`).join('')}
        </ul>
      </div>
    ` : '';

    const events = sortEvents(day.events || []);
    const eventsHtml = events.length ? `
      <div class="day-detail-section">
        <div class="small-label">Agenda</div>
        <ul class="ruled-list compact-list">
          ${events.map((ev) => `<li class="ruled-item${ev.done ? ' is-done' : ''}"><span class="event-time">${escapeHtml(ev.time || '——')}</span><span class="item-text">${escapeHtml(ev.title)}</span></li>`).join('')}
        </ul>
      </div>
    ` : '';

    const noteHtml = day.note.trim() ? `
      <div class="day-detail-section">
        <div class="small-label">Nota del folio</div>
        <div class="day-detail-note">${escapeHtml(day.note)}</div>
      </div>
    ` : '';

    body.innerHTML = `
      <div class="day-detail-section">${habitRows}</div>
      ${prioritiesHtml}
      ${eventsHtml}
      ${noteHtml}
    `;

    body.querySelectorAll('[data-detail-set]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [hId, val] = btn.dataset.detailSet.split(':');
        day.habits[hId].state = Number(val);
        saveState();
        openDayDetailModal(key);
        renderActiveView();
      });
    });

    if (!modalStack.some((m) => m.id === 'modalDayDetail')) {
      openModal('modalDayDetail');
    }
  }

  document.getElementById('btnDayDetailOpenFolio').addEventListener('click', () => {
    if (dayDetailKey) {
      selectedDayKey = dayDetailKey;
      closeModal('modalDayDetail');
      switchTab('hoy');
    }
  });

  // ---------- Modal: Calendario e índice de folios ----------
  function renderCalendarModal() {
    const year = calendarCursor.getFullYear();
    const month = calendarCursor.getMonth();
    document.getElementById('calMonthLabel').textContent = `${MONTHS_ES[month]} ${year}`;

    const firstOfMonth = new Date(year, month, 1, 12, 0, 0, 0);
    // Lunes = 0 .. Domingo = 6
    const startOffset = (firstOfMonth.getDay() + 6) % 7;
    const startDate = new Date(year, month, 1 - startOffset, 12, 0, 0, 0);
    const tKey = todayKey();

    const grid = document.getElementById('calGrid');
    grid.innerHTML = '';

    for (let i = 0; i < 42; i++) {
      const d = new Date(startDate);
      d.setDate(startDate.getDate() + i);
      const key = toDateKey(d);
      const isOther = d.getMonth() !== month;
      const isToday = key === tKey;
      const isSelected = key === selectedDayKey;

      const dayData = state.days[key];
      const count = dayData ? HABITS.filter((h) => (dayData.habits?.[h.id]?.state || 0) > 0).length : 0;
      const hasDoubleMiss = HABITS.some((h) => isDoubleMiss(key, h.id));
      const hasText = dayHasTextContent(key);

      const dots = [];
      if (count === 4) dots.push('<i class="cal-dot dot-full"></i>');
      else if (count > 0) dots.push('<i class="cal-dot dot-mid"></i>');
      if (hasText) dots.push('<i class="cal-dot dot-note"></i>');
      if (hasDoubleMiss && count === 0) dots.push('<i class="cal-dot dot-miss"></i>');

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `cal-day${isOther ? ' is-other-month' : ''}${isToday ? ' is-today' : ''}${isSelected ? ' is-selected' : ''}`;
      btn.dataset.calPick = key;
      btn.setAttribute('aria-label', `${formatShortDate(key)}: ${count} de 4 pilares`);
      btn.innerHTML = `<span>${d.getDate()}</span><span class="cal-dots">${dots.join('')}</span>`;
      grid.appendChild(btn);
    }
  }

  function renderFolioSearch(query) {
    const q = query.trim().toLowerCase();
    const ul = document.getElementById('folioSearchResults');
    ul.innerHTML = '';
    if (!q) return;

    const results = [];
    const keys = Object.keys(state.days).sort().reverse();
    keys.forEach((k) => {
      const d = state.days[k];
      if (!d) return;
      const snippets = [];
      (d.priorities || []).forEach((p) => {
        if (p && p.toLowerCase().includes(q)) snippets.push(`Prioridad: ${p}`);
      });
      (d.events || []).forEach((ev) => {
        if ((ev.title || '').toLowerCase().includes(q) || (ev.note || '').toLowerCase().includes(q)) {
          snippets.push(`Agenda${ev.time ? ` ${ev.time}` : ''}: ${ev.title}`);
        }
      });
      if ((d.note || '').toLowerCase().includes(q)) {
        snippets.push(`Nota: ${d.note.slice(0, 80)}`);
      }
      (d.parkedNotes || []).forEach((n) => {
        if ((n.text || '').toLowerCase().includes(q)) snippets.push(`Apunte: ${n.text}`);
      });
      if (snippets.length) {
        results.push({ key: k, snippet: snippets[0] });
      }
    });

    if (results.length === 0) {
      ul.innerHTML = '<li class="ruled-item"><span class="item-text is-empty">Sin coincidencias en tus folios.</span></li>';
      return;
    }

    results.slice(0, 12).forEach((r) => {
      const li = document.createElement('li');
      li.className = 'ruled-item';
      li.innerHTML = `
        <button type="button" class="search-result-btn" data-cal-pick="${r.key}">
          <span class="search-result-date">${formatShortDate(r.key)} · ${formatWeekday(r.key)}</span>
          <span class="search-result-snippet">${escapeHtml(r.snippet)}</span>
        </button>
      `;
      ul.appendChild(li);
    });
  }

  function openCalendarModal() {
    calendarCursor = parseDateKey(selectedDayKey);
    document.getElementById('folioSearchInput').value = '';
    document.getElementById('folioSearchResults').innerHTML = '';
    renderCalendarModal();
    openModal('modalCalendar');
  }

  document.getElementById('btnOpenCalendar').addEventListener('click', openCalendarModal);

  document.getElementById('btnCalPrevMonth').addEventListener('click', () => {
    calendarCursor.setMonth(calendarCursor.getMonth() - 1);
    renderCalendarModal();
  });

  document.getElementById('btnCalNextMonth').addEventListener('click', () => {
    calendarCursor.setMonth(calendarCursor.getMonth() + 1);
    renderCalendarModal();
  });

  document.getElementById('btnCalToday').addEventListener('click', () => {
    selectedDayKey = todayKey();
    closeModal('modalCalendar');
    switchTab('hoy');
  });

  document.getElementById('folioSearchInput').addEventListener('input', (e) => {
    renderFolioSearch(e.target.value);
  });

  document.getElementById('modalCalendar').addEventListener('click', (e) => {
    const pick = e.target.closest('[data-cal-pick]');
    if (!pick) return;
    selectedDayKey = pick.dataset.calPick;
    closeModal('modalCalendar');
    switchTab('hoy');
  });

  // ---------- Modal: Compromiso / Bloque de agenda ----------
  function openEventModal(eventId = null) {
    editingEventId = eventId;
    const day = getDay(selectedDayKey);
    const titleInput = document.getElementById('eventTitleInput');
    const timeInput = document.getElementById('eventTimeInput');
    const noteInput = document.getElementById('eventNoteInput');
    const delBtn = document.getElementById('btnEventDelete');

    document.getElementById('modalEventDateKicker').textContent = `Agenda · ${formatShortDate(selectedDayKey)}`;

    if (eventId) {
      const ev = (day.events || []).find((x) => x.id === eventId);
      if (!ev) return;
      document.getElementById('modalEventTitle').textContent = 'Editar compromiso';
      titleInput.value = ev.title || '';
      timeInput.value = ev.time || '';
      noteInput.value = ev.note || '';
      delBtn.hidden = false;
    } else {
      document.getElementById('modalEventTitle').textContent = 'Nuevo compromiso';
      titleInput.value = '';
      timeInput.value = '';
      noteInput.value = '';
      delBtn.hidden = true;
    }

    openModal('modalEvent', titleInput);
  }

  document.getElementById('btnAddEvent').addEventListener('click', () => openEventModal(null));
  document.getElementById('btnEventClearTime').addEventListener('click', () => {
    document.getElementById('eventTimeInput').value = '';
  });

  document.getElementById('eventForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const title = document.getElementById('eventTitleInput').value.trim();
    if (!title) return;
    const time = document.getElementById('eventTimeInput').value.trim();
    const note = document.getElementById('eventNoteInput').value.trim();
    const day = getDay(selectedDayKey);

    if (editingEventId) {
      const ev = day.events.find((x) => x.id === editingEventId);
      if (ev) {
        ev.title = title;
        ev.time = time;
        ev.note = note;
      }
      showToast('Compromiso actualizado.');
    } else {
      day.events.push({ id: uid(), title, time, note, done: false });
      showToast('Compromiso añadido al folio.');
    }
    saveState();
    closeModal('modalEvent');
    renderHoy();
  });

  document.getElementById('btnEventDelete').addEventListener('click', () => {
    if (!editingEventId) return;
    const day = getDay(selectedDayKey);
    const idx = day.events.findIndex((x) => x.id === editingEventId);
    if (idx < 0) return;
    const [removed] = day.events.splice(idx, 1);
    saveState();
    closeModal('modalEvent');
    renderHoy();
    showToast('Compromiso eliminado.', {
      onUndo: () => {
        day.events.splice(idx, 0, removed);
      }
    });
  });

  // ---------- Modal: Editar prioridad o ítem de vaciado ----------
  function openEditItemModal({ kicker, title, label, value, placeholder = '', showDelete = false, quickActions = [], onSave, onDelete }) {
    editItemContext = { onSave, onDelete };
    document.getElementById('modalEditItemKicker').textContent = kicker;
    document.getElementById('modalEditItemTitle').textContent = title;
    document.getElementById('editItemLabel').textContent = label;
    const input = document.getElementById('editItemInput');
    input.value = value || '';
    input.placeholder = placeholder;

    document.getElementById('btnEditItemDelete').hidden = !showDelete;

    const qaEl = document.getElementById('editItemQuickActions');
    if (quickActions.length) {
      qaEl.innerHTML = '';
      quickActions.forEach((qa) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn-quiet';
        btn.textContent = qa.label;
        btn.addEventListener('click', () => {
          closeModal('modalEditItem');
          qa.onClick(input.value.trim());
        });
        qaEl.appendChild(btn);
      });
      qaEl.hidden = false;
    } else {
      qaEl.innerHTML = '';
      qaEl.hidden = true;
    }

    openModal('modalEditItem', input);
  }

  document.getElementById('editItemForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const ctx = editItemContext;
    editItemContext = null;
    const val = document.getElementById('editItemInput').value.trim();
    closeModal('modalEditItem');
    if (ctx && typeof ctx.onSave === 'function') ctx.onSave(val);
  });

  document.getElementById('btnEditItemDelete').addEventListener('click', () => {
    const ctx = editItemContext;
    editItemContext = null;
    closeModal('modalEditItem');
    if (ctx && typeof ctx.onDelete === 'function') ctx.onDelete();
  });

  // ---------- Render: Archivo ----------
  function renderArchivo() {
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
    document.getElementById('pwaDisplayMode').textContent = isStandalone ? 'App instalada' : 'Navegador';
    document.getElementById('pwaSecureStatus').textContent = window.isSecureContext ? 'HTTPS / localhost' : 'No seguro (requiere HTTPS)';

    const swEl = document.getElementById('pwaSwStatus');
    const swDot = document.getElementById('pwaSwDot');
    const setDot = (mode) => {
      if (!swDot) return;
      swDot.className = 'w-2 h-2 rounded-full';
      if (mode === 'ok') swDot.classList.add('bg-accent');
      else if (mode === 'warn') swDot.classList.add('bg-warn');
      else swDot.classList.add('bg-ink-faint');
    };
    if (!('serviceWorker' in navigator)) {
      swEl.textContent = 'No soportado';
      setDot('warn');
    } else if (navigator.serviceWorker.controller) {
      swEl.textContent = 'Activo (offline listo)';
      setDot('ok');
    } else {
      navigator.serviceWorker.getRegistration().then((reg) => {
        swEl.textContent = reg ? 'Registrado' : 'Pendiente';
        setDot(reg ? 'ok' : 'idle');
      }).catch(() => {
        swEl.textContent = 'No disponible';
        setDot('warn');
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

  // ---------- Exportación Markdown ----------
  function buildMarkdownExport() {
    const lines = ['# CENTRO — Resumen del cuaderno', `Exportado el ${formatShortDate(todayKey())}`, ''];
    const keys = Object.keys(state.days).filter((k) => dayHasAnyActivity(k)).sort().reverse();
    if (!keys.length) {
      lines.push('_Sin registros aún._');
    } else {
      keys.forEach((k) => {
        const d = state.days[k];
        const score = HABITS.filter((h) => (d.habits?.[h.id]?.state || 0) > 0).length;
        lines.push(`## ${formatWeekday(k)} ${formatShortDate(k)} (${score}/4)`);
        HABITS.forEach((h) => {
          const st = d.habits?.[h.id]?.state || 0;
          lines.push(`- ${GLYPHS[st]} **${h.short}**: ${STATE_LABELS[st]}`);
        });
        const filledP = (d.priorities || []).filter((p) => p && p.trim());
        if (filledP.length) {
          lines.push('', 'Prioridades:');
          d.priorities.forEach((p, idx) => {
            if (p && p.trim()) lines.push(`- [${d.prioritiesDone?.[idx] ? 'x' : ' '}] ${p.trim()}`);
          });
        }
        const evs = sortEvents(d.events || []);
        if (evs.length) {
          lines.push('', 'Agenda:');
          evs.forEach((ev) => lines.push(`- [${ev.done ? 'x' : ' '}] ${ev.time ? `${ev.time} · ` : ''}${ev.title}${ev.note ? ` — _${ev.note}_` : ''}`));
        }
        if (d.note && d.note.trim()) {
          lines.push('', `> ${d.note.trim().replace(/\n/g, '\n> ')}`);
        }
        lines.push('');
      });
    }
    if (state.dump.week.length || state.dump.parked.length) {
      lines.push('## Vaciado mental');
      if (state.dump.week.length) {
        lines.push('### Esta semana');
        state.dump.week.forEach((x) => lines.push(`- [${x.done ? 'x' : ' '}] ${x.text}`));
      }
      if (state.dump.parked.length) {
        lines.push('### Estacionado');
        state.dump.parked.forEach((x) => lines.push(`- [${x.done ? 'x' : ' '}] ${x.text}`));
      }
    }
    return lines.join('\n');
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
      d.habits.enfoque = { state: p.enfoque, minutes: p.eMin, sessions: p.eMin > 0 ? 1 : 0 };
      d.habits.fisico = { state: p.fisico, type: p.fType, minutes: String(p.fMin) };
      d.habits.cierre = { state: p.cierre };
      if (p.eMin > 0) {
        d.focusSessions = [{ id: uid(), time: '09:30', minutes: p.eMin, task: 'Bloque principal de trabajo profundo', note: '' }];
      }
      if (p.off === 0) {
        d.priorities = ['Terminar bloque principal de 90 min sin distracciones', 'Avanzar pendiente clave de la semana', 'Salir a entrenar 40 min'];
        d.events = [
          { id: uid(), title: 'Bloque de enfoque profundo', time: '09:00', note: 'Celular fuera del escritorio', done: false },
          { id: uid(), title: 'Revisión de pendientes de la semana', time: '16:30', note: 'Máximo 20 min', done: false }
        ];
        d.note = 'Día para recuperar el ritmo de Enfoque aunque sea con el piso mínimo de 25 min.';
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

  document.getElementById('btnOpenHelp').addEventListener('click', () => openModal('modalHelp'));
  document.getElementById('btnArchiveHelp').addEventListener('click', () => openModal('modalHelp'));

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

  // Hoy: prioridades (check, editar, enfocar, promover)
  document.getElementById('hoyPriorities').addEventListener('click', (e) => {
    const checkBtn = e.target.closest('[data-pidx]');
    if (checkBtn) {
      const idx = Number(checkBtn.dataset.pidx);
      const day = getDay(selectedDayKey);
      day.prioritiesDone[idx] = !day.prioritiesDone[idx];
      saveState();
      renderHoy();
      return;
    }

    const focusBtn = e.target.closest('[data-focus-priority]');
    if (focusBtn) {
      const day = getDay(selectedDayKey);
      state.timer.task = (day.priorities[0] || '').trim();
      saveState();
      switchTab('enfoque');
      return;
    }

    const promoteBtn = e.target.closest('[data-promote-priority]');
    if (promoteBtn) {
      const idx = Number(promoteBtn.dataset.promotePriority);
      const day = getDay(selectedDayKey);
      const prevFirst = day.priorities[0];
      const prevDone = day.prioritiesDone[0];
      day.priorities[0] = day.priorities[idx];
      day.prioritiesDone[0] = day.prioritiesDone[idx];
      day.priorities[idx] = prevFirst;
      day.prioritiesDone[idx] = prevDone;
      saveState();
      showToast('Promovida a Prioridad #1.');
      renderHoy();
      return;
    }

    const editEl = e.target.closest('[data-edit-priority]');
    if (editEl) {
      const idx = Number(editEl.dataset.editPriority);
      const day = getDay(selectedDayKey);
      const curText = day.priorities[idx] || '';
      const quickActions = [];
      if (idx === 0 && curText.trim()) {
        quickActions.push({
          label: 'Ir a Enfoque →',
          onClick: (val) => {
            day.priorities[0] = val;
            state.timer.task = val;
            saveState();
            switchTab('enfoque');
          }
        });
      }
      openEditItemModal({
        kicker: formatShortDate(selectedDayKey),
        title: `Prioridad #${idx + 1}`,
        label: idx === 0 ? 'Tarea principal (bloque de 90 min)' : 'Prioridad secundaria',
        value: curText,
        placeholder: idx === 0 ? '¿Qué es lo más importante de este día?' : 'Otra tarea relevante del folio',
        showDelete: Boolean(curText.trim()),
        quickActions,
        onSave: (val) => {
          day.priorities[idx] = val;
          saveState();
          renderHoy();
        },
        onDelete: () => {
          const prev = day.priorities[idx];
          const prevDone = day.prioritiesDone[idx];
          day.priorities[idx] = '';
          day.prioritiesDone[idx] = false;
          saveState();
          renderHoy();
          showToast('Prioridad limpiada.', {
            onUndo: () => {
              day.priorities[idx] = prev;
              day.prioritiesDone[idx] = prevDone;
            }
          });
        }
      });
    }
  });

  // Hoy: agenda del día
  document.getElementById('hoyEventsList').addEventListener('click', (e) => {
    const toggleBtn = e.target.closest('[data-event-toggle]');
    if (toggleBtn) {
      const day = getDay(selectedDayKey);
      const ev = day.events.find((x) => x.id === toggleBtn.dataset.eventToggle);
      if (ev) {
        ev.done = !ev.done;
        saveState();
        renderHoy();
      }
      return;
    }
    const editBtn = e.target.closest('[data-event-edit]');
    if (editBtn) {
      openEventModal(editBtn.dataset.eventEdit);
    }
  });

  // Hoy: teclado Enter sobre elementos editables
  document.getElementById('panel-hoy').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      const target = e.target.closest('[data-edit-priority], [data-event-edit]');
      if (target) {
        e.preventDefault();
        target.click();
      }
    }
  });

  // Hoy: ledger interacciones
  document.getElementById('hoyLedger').addEventListener('click', (e) => {
    const pickStateBtn = e.target.closest('[data-pick-state]');
    if (pickStateBtn) {
      openHabitStateModal(selectedDayKey, pickStateBtn.dataset.pickState);
      return;
    }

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
      evaluateSleepSuggestion(day);
      saveState();
      renderHoy();
      return;
    }

    const hrsBtn = e.target.closest('[data-sueno-hrs]');
    if (hrsBtn) {
      const day = getDay(selectedDayKey);
      day.habits.sueno.hours = hrsBtn.dataset.suenoHrs;
      evaluateSleepSuggestion(day);
      saveState();
      renderHoy();
      return;
    }

    const noScrBtn = e.target.closest('[data-sueno-noscroll]');
    if (noScrBtn) {
      const day = getDay(selectedDayKey);
      day.habits.sueno.noScrollMin = noScrBtn.dataset.suenoNoscroll;
      evaluateSleepSuggestion(day);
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
      const prevMin = day.habits.enfoque.minutes || 0;
      const prevSessions = day.habits.enfoque.sessions || 0;
      const prevState = day.habits.enfoque.state || 0;
      const prevList = [...(day.focusSessions || [])];
      if (prevMin === 0 && prevSessions === 0) return;

      openConfirmModal({
        kicker: 'Enfoque',
        title: '¿Poner minutos de hoy en 0?',
        body: `Se limpiarán los ${prevMin} min registrados en el folio del ${formatShortDate(selectedDayKey)}.`,
        confirmLabel: 'Limpiar',
        onConfirm: () => {
          day.habits.enfoque.minutes = 0;
          day.habits.enfoque.sessions = 0;
          day.habits.enfoque.state = 0;
          day.focusSessions = [];
          saveState();
          renderHoy();
          showToast('Minutos de enfoque puestos en 0.', {
            onUndo: () => {
              day.habits.enfoque.minutes = prevMin;
              day.habits.enfoque.sessions = prevSessions;
              day.habits.enfoque.state = prevState;
              day.focusSessions = prevList;
            }
          });
        }
      });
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
      return;
    }

    const physMinBtn = e.target.closest('[data-phys-min]');
    if (physMinBtn) {
      const day = getDay(selectedDayKey);
      day.habits.fisico.minutes = physMinBtn.dataset.physMin;
      evaluatePhysicalSuggestion(day);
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
    if (hId === 'sueno') evaluateSleepSuggestion(day);
    if (hId === 'fisico') evaluatePhysicalSuggestion(day);
    saveState();
    renderHoy();
  });

  // Hoy: nota rápida del folio
  document.getElementById('hoyNoteInput').addEventListener('input', (e) => {
    const day = getDay(selectedDayKey);
    day.note = e.target.value;
    autoSizeTextarea(e.target);
    const badge = document.getElementById('hoyNoteSaved');
    badge.textContent = 'Guardando…';
    clearTimeout(noteSaveTimeout);
    noteSaveTimeout = setTimeout(() => {
      saveState();
      badge.textContent = 'Guardado localmente';
    }, 280);
  });

  // Enfoque eventos
  document.getElementById('focusTaskInput').addEventListener('input', (e) => {
    const val = e.target.value;
    const prevTask = state.timer.task;
    state.timer.task = val;
    const day = getDay(todayKey());
    if (!day.priorities[0] || day.priorities[0] === prevTask) {
      day.priorities[0] = val;
    }
    saveState();
  });

  document.getElementById('focusTaskChips').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-focus-chip]');
    if (!btn) return;
    state.timer.task = btn.dataset.focusChip;
    saveState();
    renderEnfoque();
  });

  document.getElementById('focusPresets').addEventListener('click', (e) => {
    const customBtn = e.target.closest('#btnCustomTimer');
    if (customBtn) {
      document.getElementById('customTimerMinutes').value = String(Math.max(1, Math.round(state.timer.durationSec / 60)));
      document.getElementById('customTimerIsBreak').checked = state.timer.mode === 'break';
      openModal('modalCustomTimer', document.getElementById('customTimerMinutes'));
      return;
    }
    const btn = e.target.closest('.preset-btn[data-min]');
    if (!btn) return;
    const mode = btn.dataset.mode === 'break' ? 'break' : 'focus';
    resetTimer(Number(btn.dataset.min), mode);
  });

  document.getElementById('modalCustomTimer').addEventListener('click', (e) => {
    const tag = e.target.closest('[data-custom-min]');
    if (tag) {
      document.getElementById('customTimerMinutes').value = tag.dataset.customMin;
    }
  });

  document.getElementById('customTimerForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const raw = parseInt(document.getElementById('customTimerMinutes').value, 10);
    if (isNaN(raw) || raw < 1 || raw > 180) return;
    const isBreak = document.getElementById('customTimerIsBreak').checked;
    closeModal('modalCustomTimer');
    resetTimer(raw, isBreak ? 'break' : 'focus');
  });

  document.getElementById('btnTimerToggle').addEventListener('click', toggleTimer);
  document.getElementById('btnTimerReset').addEventListener('click', () => resetTimer(undefined, state.timer.mode));

  document.getElementById('btnTimerLog').addEventListener('click', () => {
    if (state.timer.mode === 'break') return;
    const rem = getRemainingSeconds();
    const elapsedMin = Math.round((state.timer.durationSec - rem) / 60);
    const toLog = elapsedMin > 0 ? elapsedMin : Math.round(state.timer.durationSec / 60);
    logFocusMinutes(toLog, todayKey(), { task: document.getElementById('focusTaskInput').value.trim() });
    state.timer.loggedCurrent = true;
    saveState();
    renderEnfoque();
  });

  // Modal de cierre de bloque
  document.getElementById('btnFocusCompleteSave').addEventListener('click', () => {
    const note = document.getElementById('focusCompleteNote').value.trim();
    if (note && lastLoggedSessionRef) {
      const day = getDay(lastLoggedSessionRef.dayKey);
      const s = day.focusSessions.find((x) => x.id === lastLoggedSessionRef.sessionId);
      if (s) s.note = note;
      saveState();
    }
    lastLoggedSessionRef = null;
    closeModal('modalFocusComplete');
    renderActiveView();
  });

  document.getElementById('btnFocusExtend5').addEventListener('click', () => {
    const addMin = state.timer.mode === 'break' ? 2 : 5;
    closeModal('modalFocusComplete');
    state.timer.durationSec = addMin * 60;
    state.timer.remainingSec = addMin * 60;
    state.timer.status = 'running';
    state.timer.endAt = Date.now() + addMin * 60 * 1000;
    state.timer.loggedCurrent = false;
    startTimerTick();
    requestWakeLock();
    saveState();
    renderEnfoque();
  });

  document.getElementById('btnFocusStartBreak').addEventListener('click', () => {
    const note = document.getElementById('focusCompleteNote').value.trim();
    if (note && lastLoggedSessionRef) {
      const day = getDay(lastLoggedSessionRef.dayKey);
      const s = day.focusSessions.find((x) => x.id === lastLoggedSessionRef.sessionId);
      if (s) s.note = note;
    }
    lastLoggedSessionRef = null;
    closeModal('modalFocusComplete');
    resetTimer(5, 'break', true);
    state.timer.status = 'running';
    state.timer.endAt = Date.now() + 5 * 60 * 1000;
    startTimerTick();
    requestWakeLock();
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
      const idx = day.parkedNotes.findIndex((n) => n.id === delBtn.dataset.delNote);
      if (idx >= 0) {
        const [removed] = day.parkedNotes.splice(idx, 1);
        saveState();
        renderEnfoque();
        showToast('Apunte borrado.', {
          onUndo: () => { day.parkedNotes.splice(idx, 0, removed); }
        });
      }
      return;
    }
    const moveWeekBtn = e.target.closest('[data-park-to-week]');
    if (moveWeekBtn) {
      const idx = day.parkedNotes.findIndex((n) => n.id === moveWeekBtn.dataset.parkToWeek);
      if (idx >= 0) {
        const [item] = day.parkedNotes.splice(idx, 1);
        state.dump.week.unshift({ id: uid(), text: item.text, done: false });
        saveState();
        showToast('Movido a Cierre → Esta semana.');
        renderEnfoque();
      }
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
      const filled = tomorrow.priorities.filter((p) => p && p.trim()).length;
      document.getElementById('cierreHintText').textContent = filled >= 3
        ? 'Listo: 3/3 prioridades definidas para mañana (Estándar).'
        : filled >= 1
          ? `Llevas ${filled}/3 prioridades para mañana (al menos piso mínimo).`
          : 'Escribe al menos 1 prioridad para el piso mínimo, o las 3 para el estándar.';
    });
  });

  document.getElementById('cierreStateControl').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-cierre-state]');
    if (!btn) return;
    const val = Number(btn.dataset.cierreState);
    const today = getDay(todayKey());
    today.habits.cierre.state = val;
    saveState();
    renderCierre();
    showToast(`Cierre marcado como ${STATE_LABELS[val]}.`);
  });

  document.getElementById('btnPullUnfinished').addEventListener('click', () => {
    const tKey = todayKey();
    const today = getDay(tKey);
    const tomorrow = getDay(addDays(tKey, 1));
    const existing = new Set(tomorrow.priorities.map((x) => (x || '').trim().toLowerCase()).filter(Boolean));
    let moved = 0;

    today.priorities.forEach((p, idx) => {
      const txt = (p || '').trim();
      if (!txt || today.prioritiesDone[idx] || existing.has(txt.toLowerCase())) return;
      const slot = tomorrow.priorities.findIndex((x) => !(x || '').trim());
      if (slot >= 0) {
        tomorrow.priorities[slot] = txt;
        existing.add(txt.toLowerCase());
        moved++;
      }
    });

    if (moved > 0) {
      saveState();
      renderCierre();
      showToast(`${moved} pendiente(s) copiados a mañana.`);
    }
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

  function clearDoneDump(bucket) {
    const prev = [...state.dump[bucket]];
    const removed = prev.filter((x) => x.done).length;
    if (!removed) return;
    state.dump[bucket] = prev.filter((x) => !x.done);
    saveState();
    renderCierre();
    showToast(`${removed} ítem(s) completados archivados.`, {
      onUndo: () => { state.dump[bucket] = prev; }
    });
  }
  document.getElementById('btnClearWeekDone').addEventListener('click', () => clearDoneDump('week'));
  document.getElementById('btnClearParkedDone').addEventListener('click', () => clearDoneDump('parked'));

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

    const editBtn = e.target.closest('[data-dump-edit]');
    if (editBtn) {
      const [bucket, id] = editBtn.dataset.dumpEdit.split(':');
      const idx = state.dump[bucket].findIndex((x) => x.id === id);
      if (idx < 0) return;
      const item = state.dump[bucket][idx];
      openEditItemModal({
        kicker: bucket === 'week' ? 'Esta semana' : 'Estacionado',
        title: 'Editar pendiente',
        label: 'Texto del pendiente',
        value: item.text,
        showDelete: true,
        onSave: (val) => {
          if (val) item.text = val;
          saveState();
          renderCierre();
        },
        onDelete: () => {
          const [removed] = state.dump[bucket].splice(idx, 1);
          saveState();
          renderCierre();
          showToast('Pendiente eliminado.', {
            onUndo: () => { state.dump[bucket].splice(idx, 0, removed); }
          });
        }
      });
      return;
    }

    const promoteBtn = e.target.closest('[data-dump-promote]');
    if (promoteBtn) {
      const [bucket, id] = promoteBtn.dataset.dumpPromote.split(':');
      const item = state.dump[bucket].find((x) => x.id === id);
      if (!item) return;
      const tomorrow = getDay(addDays(todayKey(), 1));
      const slot = tomorrow.priorities.findIndex((x) => !(x || '').trim());
      if (slot >= 0) {
        tomorrow.priorities[slot] = item.text;
        saveState();
        renderCierre();
        showToast(`Añadido a Prioridad #${slot + 1} de mañana.`);
      } else {
        showToast('Ya tienes las 3 prioridades de mañana llenas.');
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
      const idx = state.dump[bucket].findIndex((x) => x.id === id);
      if (idx >= 0) {
        const [removed] = state.dump[bucket].splice(idx, 1);
        saveState();
        renderCierre();
        showToast('Pendiente eliminado.', {
          onUndo: () => { state.dump[bucket].splice(idx, 0, removed); }
        });
      }
    }
  });

  document.getElementById('panel-cierre').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      const editEl = e.target.closest('[data-dump-edit]');
      if (editEl) {
        e.preventDefault();
        editEl.click();
      }
    }
  });

  // Registro eventos (tocar celda o fecha abre modal de detalle y edición directa)
  document.getElementById('matrixTable').addEventListener('click', (e) => {
    const dayHead = e.target.closest('[data-day-detail]');
    if (dayHead) {
      openDayDetailModal(dayHead.dataset.dayDetail);
      return;
    }
    const btn = e.target.closest('[data-matrix]');
    if (!btn) return;
    const [, key] = btn.dataset.matrix.split(':');
    openDayDetailModal(key);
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

  function downloadFile(content, filename, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  document.getElementById('btnExportJson').addEventListener('click', () => {
    downloadFile(JSON.stringify(state, null, 2), `centro-respaldo-${todayKey()}.json`, 'application/json');
    document.getElementById('archiveStatus').textContent = `Respaldo exportado (${todayKey()}).`;
    showToast('Respaldo JSON descargado.');
  });

  document.getElementById('btnExportMd').addEventListener('click', () => {
    downloadFile(buildMarkdownExport(), `centro-resumen-${todayKey()}.md`, 'text/markdown;charset=utf-8');
    document.getElementById('archiveStatus').textContent = `Resumen Markdown exportado (${todayKey()}).`;
    showToast('Resumen Markdown descargado.');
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
        const normalized = normalizeState(parsed);
        const dayCount = Object.keys(normalized.days).filter((k) => {
          const d = normalized.days[k];
          return d && (HABITS.some((h) => (d.habits?.[h.id]?.state || 0) > 0) || (d.priorities || []).some((p) => p && p.trim()) || (d.events || []).length > 0 || (d.note || '').trim().length > 0);
        }).length;
        const dumpCount = normalized.dump.week.length + normalized.dump.parked.length;

        openConfirmModal({
          kicker: 'Importar respaldo',
          title: '¿Restaurar datos desde este archivo?',
          body: 'Se reemplazarán los datos actuales guardados en este navegador por el contenido del respaldo seleccionado.',
          extraHtml: `Archivo: <strong>${escapeHtml(file.name)}</strong><br/>Folios con actividad: <strong>${dayCount}</strong> · Pendientes en vaciado: <strong>${dumpCount}</strong>`,
          confirmLabel: 'Restaurar respaldo',
          onConfirm: () => {
            state = normalized;
            saveState();
            selectedDayKey = todayKey();
            document.getElementById('archiveStatus').textContent = 'Respaldo importado correctamente.';
            showToast('Datos restaurados.');
            renderActiveView();
          }
        });
      } catch {
        document.getElementById('archiveStatus').textContent = 'No se pudo leer el archivo JSON. Verifica que sea un respaldo válido de CENTRO.';
        showToast('Archivo JSON inválido.');
      }
      e.target.value = '';
    };
    reader.readAsText(file);
  });

  document.getElementById('btnSeedData').addEventListener('click', () => {
    openConfirmModal({
      kicker: 'Datos de ejemplo',
      title: '¿Cargar 7 días de ejemplo?',
      body: 'Se reemplazarán los registros de los últimos 7 días con una muestra realista para explorar el cuaderno.',
      confirmLabel: 'Cargar ejemplo',
      onConfirm: seedSampleData
    });
  });

  document.getElementById('btnResetAll').addEventListener('click', () => {
    openConfirmModal({
      kicker: 'Zona irreversible',
      title: '¿Reiniciar cuaderno en blanco?',
      body: 'Se borrarán por completo todos tus folios, notas, agenda y preferencias locales. Esta acción no se puede deshacer.',
      confirmLabel: 'Borrar todo',
      danger: true,
      onConfirm: () => {
        stopTimerTick();
        releaseWakeLock();
        state = createDefaultState();
        localStorage.removeItem(STORAGE_KEY);
        saveState();
        selectedDayKey = todayKey();
        document.getElementById('archiveStatus').textContent = 'Cuaderno reiniciado en blanco.';
        showToast('Cuaderno reiniciado.');
        updateLiveTimerIndicators();
        renderActiveView();
      }
    });
  });

  // Atajos de teclado y focus trap en modales
  document.addEventListener('keydown', (e) => {
    // Trap de foco en modal superior
    if (e.key === 'Tab' && modalStack.length > 0) {
      const topBackdrop = document.getElementById(modalStack[modalStack.length - 1].id);
      const focusables = getFocusableElements(topBackdrop);
      if (focusables.length > 0) {
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
      return;
    }

    if (e.key === 'Escape') {
      if (closeTopModal()) {
        e.preventDefault();
        return;
      }
      if (document.body.classList.contains('is-reading-mode')) {
        document.body.classList.remove('is-reading-mode');
        document.getElementById('btnReadingMode').textContent = 'Modo lectura';
        return;
      }
    }

    if (modalStack.length > 0) return;

    const tag = document.activeElement?.tagName;
    const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || document.activeElement?.isContentEditable;
    if (isTyping || e.metaKey || e.ctrlKey || e.altKey) return;

    if (e.key === '?') {
      e.preventDefault();
      openModal('modalHelp');
      return;
    }

    if (e.key >= '1' && e.key <= '5') {
      const idx = Number(e.key) - 1;
      if (TAB_ORDER[idx]) {
        e.preventDefault();
        switchTab(TAB_ORDER[idx]);
      }
      return;
    }

    if (activeTab === 'hoy') {
      if (e.key === 'ArrowLeft') {
        selectedDayKey = addDays(selectedDayKey, -1);
        renderHoy();
        return;
      }
      if (e.key === 'ArrowRight') {
        selectedDayKey = addDays(selectedDayKey, 1);
        renderHoy();
        return;
      }
      if (e.key.toLowerCase() === 'h') {
        selectedDayKey = todayKey();
        renderHoy();
        return;
      }
    }

    if (e.code === 'Space' && activeTab === 'enfoque') {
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

  // Registro del Service Worker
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
