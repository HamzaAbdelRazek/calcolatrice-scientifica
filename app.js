(function () {
  'use strict';

  const SciMath = window.SciMath;
  const STORAGE_THEME = 'scicalc.theme';
  const STORAGE_HISTORY = 'scicalc.history';

  const state = {
    expr: '',
    lastEquation: '',
    ans: 0,
    memory: 0,
    angleMode: 'DEG',
    notation: 'NORM',
    shift: false,
    hyp: false,
    justEvaluated: false,
    errorMsg: '',
    history: [],
    activePanelTab: 'history',
    mobileView: 'calc',
  };

  try {
    const savedHist = JSON.parse(localStorage.getItem(STORAGE_HISTORY) || '[]');
    if (Array.isArray(savedHist)) state.history = savedHist.slice(0, 50);
  } catch {}

  const NOTATIONS = ['NORM', 'SCI', 'ENG'];

  const CONSTANTS_CATALOG = [
    { symbol: 'π', name: 'Pi greco', value: 'π', display: '3.14159265359', group: 'Matematica' },
    { symbol: 'e', name: 'Numero di Eulero', value: 'e', display: '2.71828182846', group: 'Matematica' },
    { symbol: 'φ', name: 'Sezione aurea', value: 'φ', display: '1.61803398875', group: 'Matematica' },
    { symbol: 'c', name: 'Velocità della luce', value: '299792458', display: '2.99792458 × 10⁸ m/s', group: 'Fisica' },
    { symbol: 'g', name: 'Gravità terrestre', value: '9.80665', display: '9.80665 m/s²', group: 'Fisica' },
    { symbol: 'G', name: 'Costante gravitazionale', value: '6.6743E-11', display: '6.6743 × 10⁻¹¹ m³/(kg·s²)', group: 'Fisica' },
    { symbol: 'h', name: 'Costante di Planck', value: '6.62607015E-34', display: '6.62607015 × 10⁻³⁴ J·s', group: 'Fisica' },
    { symbol: 'Nₐ', name: 'Numero di Avogadro', value: '6.02214076E23', display: '6.02214076 × 10²³ mol⁻¹', group: 'Fisica' },
    { symbol: 'k_B', name: 'Costante di Boltzmann', value: '1.380649E-23', display: '1.380649 × 10⁻²³ J/K', group: 'Fisica' },
    { symbol: 'qₑ', name: 'Carica elementare', value: '1.602176634E-19', display: '1.602176634 × 10⁻¹⁹ C', group: 'Fisica' },
    { symbol: 'R', name: 'Costante dei gas', value: '8.314462618', display: '8.314462618 J/(mol·K)', group: 'Fisica' },
  ];

  const SAMPLE_EXPRESSIONS = [
    { label: 'Identità trigonometrica', expr: 'sin(30)² + cos(30)²' },
    { label: 'Ipotenusa 3-4-5', expr: '√(3² + 4²)' },
    { label: 'Combinazioni C(10, 3)', expr: '10 nCr 3' },
    { label: 'Logaritmo e fattoriale', expr: 'ln(e^5) + 5!' },
  ];

  const SCI_MAP = {
    sin: {
      norm: { label: 'sin', insert: 'sin(' },
      shift: { label: 'sin⁻¹', insert: 'sin⁻¹(' },
      hyp: { label: 'sinh', insert: 'sinh(' },
      shiftHyp: { label: 'sinh⁻¹', insert: 'sinh⁻¹(' },
    },
    cos: {
      norm: { label: 'cos', insert: 'cos(' },
      shift: { label: 'cos⁻¹', insert: 'cos⁻¹(' },
      hyp: { label: 'cosh', insert: 'cosh(' },
      shiftHyp: { label: 'cosh⁻¹', insert: 'cosh⁻¹(' },
    },
    tan: {
      norm: { label: 'tan', insert: 'tan(' },
      shift: { label: 'tan⁻¹', insert: 'tan⁻¹(' },
      hyp: { label: 'tanh', insert: 'tanh(' },
      shiftHyp: { label: 'tanh⁻¹', insert: 'tanh⁻¹(' },
    },
    ln: { norm: { label: 'ln', insert: 'ln(' }, shift: { label: 'log₂', insert: 'log2(' } },
    log: { norm: { label: 'log', insert: 'log(' }, shift: { label: '10ˣ', insert: '10^' } },
    sq: { norm: { label: 'x²', insert: '²', postfix: true }, shift: { label: 'x³', insert: '³', postfix: true } },
    pow: { norm: { label: 'xʸ', insert: '^', binary: true }, shift: { label: 'ʸ√x', insert: ' ʸ√ ', binary: true } },
    sqrt: { norm: { label: '√x', insert: '√(' }, shift: { label: '∛x', insert: '∛(' } },
    exp: { norm: { label: 'eˣ', insert: 'e^' }, shift: { label: '2ˣ', insert: '2^' } },
    inv: { norm: { label: '1/x', insert: '⁻¹', postfix: true }, shift: { label: 'floor', insert: 'floor(' } },
    fact: { norm: { label: 'x!', insert: '!', postfix: true }, shift: { label: 'nCr', insert: ' nCr ', binary: true } },
    pi: { norm: { label: 'π', insert: 'π' }, shift: { label: 'φ', insert: 'φ' } },
    euler: { norm: { label: 'e', insert: 'e' }, shift: { label: 'rand', insert: 'rand()' } },
    abs: { norm: { label: '|x|', insert: 'abs(' }, shift: { label: 'nPr', insert: ' nPr ', binary: true } },
    mod: { norm: { label: 'mod', insert: ' mod ', binary: true }, shift: { label: 'round', insert: 'round(' } },
  };

  const DELETE_TOKENS = [
    'sinh⁻¹(', 'cosh⁻¹(', 'tanh⁻¹(',
    'sin⁻¹(', 'cos⁻¹(', 'tan⁻¹(',
    'asinh(', 'acosh(', 'atanh(',
    'sinh(', 'cosh(', 'tanh(',
    'asin(', 'acos(', 'atan(',
    'floor(', 'round(', 'ceil(', 'sqrt(', 'cbrt(', 'log2(', 'rand()',
    'sin(', 'cos(', 'tan(', 'log(', 'abs(', 'exp(', 'ln(',
    ' nCr ', ' nPr ', ' mod ', ' ʸ√ ',
    ' + ', ' − ', ' × ', ' ÷ ',
    'Ans', '⁻¹', '√(', '∛(', '10^', '2^', 'e^',
  ];

  // DOM References
  const displayWell = document.getElementById('displayWell');
  const mainReadout = document.getElementById('mainReadout');
  const exprScroller = document.getElementById('exprScroller');
  const exprText = document.getElementById('exprText');
  const caretEl = document.getElementById('caretEl');
  const prevLine = document.getElementById('prevLine');
  const previewLine = document.getElementById('previewLine');
  const shiftStatus = document.getElementById('shiftStatus');
  const notationBtn = document.getElementById('notationBtn');
  const memBadge = document.getElementById('memBadge');
  const copyBtn = document.getElementById('copyBtn');
  const copyLabel = document.getElementById('copyLabel');
  const btn2nd = document.getElementById('btn2nd');
  const btnHyp = document.getElementById('btnHyp');
  const historyList = document.getElementById('historyList');
  const histCountBadge = document.getElementById('histCountBadge');
  const clearHistBtn = document.getElementById('clearHistBtn');
  const constantsList = document.getElementById('constantsList');
  const constToast = document.getElementById('constToast');
  const themeToggle = document.getElementById('themeToggle');
  const themeIcon = document.getElementById('themeIcon');
  const themeLabel = document.getElementById('themeLabel');

  const calcSection = document.getElementById('calcSection');
  const sideSection = document.getElementById('sideSection');
  const tabHistory = document.getElementById('tabHistory');
  const tabGraph = document.getElementById('tabGraph');
  const tabConstants = document.getElementById('tabConstants');

  /* Theme Management */
  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    themeIcon.textContent = theme === 'dark' ? '☀' : '☾';
    themeLabel.textContent = theme === 'dark' ? 'Chiaro' : 'Scuro';
    try { localStorage.setItem(STORAGE_THEME, theme); } catch {}
    drawPlot();
    if (window.SciRedrawCanvases) window.SciRedrawCanvases();
  }

  (function initTheme() {
    let saved = null;
    try { saved = localStorage.getItem(STORAGE_THEME); } catch {}
    const prefersLight = window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches;
    const initial = saved || (prefersLight ? 'light' : 'dark');
    document.documentElement.setAttribute('data-theme', initial);
    themeIcon.textContent = initial === 'dark' ? '☀' : '☾';
    themeLabel.textContent = initial === 'dark' ? 'Chiaro' : 'Scuro';
  })();

  themeToggle.addEventListener('click', () => {
    const cur = document.documentElement.getAttribute('data-theme') || 'dark';
    applyTheme(cur === 'dark' ? 'light' : 'dark');
  });

  function saveHistory() {
    try { localStorage.setItem(STORAGE_HISTORY, JSON.stringify(state.history)); } catch {}
  }

  function getSciDef(key) {
    const entry = SCI_MAP[key];
    if (!entry) return null;
    if (state.shift && state.hyp && entry.shiftHyp) return entry.shiftHyp;
    if (state.hyp && entry.hyp) return entry.hyp;
    if (state.shift && entry.shift) return entry.shift;
    return entry.norm;
  }

  function updateSciLabels() {
    document.querySelectorAll('[data-sci]').forEach((btn) => {
      const def = getSciDef(btn.dataset.sci);
      if (def) btn.textContent = def.label;
    });
    btn2nd.classList.toggle('is-toggle-on', state.shift);
    btnHyp.classList.toggle('is-toggle-on', state.hyp);

    const parts = [];
    if (state.shift) parts.push('2nd attivo');
    if (state.hyp) parts.push('HYP attivo');
    shiftStatus.textContent = parts.join(' · ');
  }

  function computeLivePreview() {
    if (!state.expr || state.errorMsg || state.justEvaluated) return '';
    if (/^-?\d+(\.\d+)?(E[+-]?\d+)?$/.test(state.expr.trim())) return '';
    try {
      const val = SciMath.evaluate(state.expr, { angleMode: state.angleMode, ans: state.ans });
      return '= ' + SciMath.formatNumber(val, state.notation);
    } catch {
      return '';
    }
  }

  function renderDisplay() {
    const shown = state.expr || '0';
    exprText.textContent = shown;

    mainReadout.classList.remove('size-md', 'size-sm');
    if (shown.length > 22) mainReadout.classList.add('size-sm');
    else if (shown.length > 14) mainReadout.classList.add('size-md');

    caretEl.style.display = state.justEvaluated ? 'none' : 'inline-block';
    prevLine.textContent = state.lastEquation;

    if (state.errorMsg) {
      previewLine.textContent = state.errorMsg;
      previewLine.classList.add('is-error');
    } else {
      previewLine.textContent = computeLivePreview();
      previewLine.classList.remove('is-error');
    }

    notationBtn.textContent = state.notation;

    document.querySelectorAll('[data-angle]').forEach((b) => {
      b.classList.toggle('is-active', b.dataset.angle === state.angleMode);
    });

    if (state.memory !== 0) {
      memBadge.classList.add('is-visible');
      memBadge.title = 'Memoria: ' + SciMath.formatNumber(state.memory, state.notation);
      memBadge.textContent = 'M = ' + SciMath.formatNumber(state.memory, 'NORM');
    } else {
      memBadge.classList.remove('is-visible');
    }

    exprScroller.scrollLeft = exprScroller.scrollWidth;
  }

  function clearError() {
    state.errorMsg = '';
  }

  function appendDigit(d) {
    clearError();
    if (state.justEvaluated) {
      state.expr = d;
      state.justEvaluated = false;
    } else if (state.expr === '0') {
      state.expr = d;
    } else {
      state.expr += d;
    }
    renderDisplay();
  }

  function appendDot() {
    clearError();
    if (state.justEvaluated) {
      state.expr = '0.';
      state.justEvaluated = false;
      renderDisplay();
      return;
    }
    const match = state.expr.match(/[0-9.E+-]+$/);
    if (match && match[0].includes('E')) return;
    const numTail = state.expr.match(/[0-9.]+$/);
    if (numTail && numTail[0].includes('.')) return;
    if (!state.expr || !/[0-9]$/.test(state.expr)) {
      state.expr += '0.';
    } else {
      state.expr += '.';
    }
    renderDisplay();
  }

  function appendOperator(op) {
    clearError();
    if (op === '−' && state.expr.endsWith('E')) {
      state.expr += '-';
      renderDisplay();
      return;
    }
    if (op === '+' && state.expr.endsWith('E')) {
      state.expr += '+';
      renderDisplay();
      return;
    }
    if (state.justEvaluated) {
      state.expr = SciMath.formatRawNumber(state.ans);
      state.justEvaluated = false;
    }
    if (!state.expr) {
      state.expr = op === '−' ? '-' : '0 ' + op + ' ';
      renderDisplay();
      return;
    }
    if (op === '−' && /(\(|\^|× |÷ |mod |ʸ√ )$/.test(state.expr)) {
      state.expr += '-';
      renderDisplay();
      return;
    }
    const replaced = state.expr.replace(/\s*(\+|−|×|÷|mod|nCr|nPr|ʸ√)\s*$/, ' ' + op + ' ');
    if (replaced !== state.expr) {
      state.expr = replaced;
    } else if (state.expr.endsWith('^')) {
      state.expr = state.expr.slice(0, -1) + ' ' + op + ' ';
    } else {
      state.expr += ' ' + op + ' ';
    }
    renderDisplay();
  }

  function insertRaw(token, opts) {
    clearError();
    const isPostfix = opts && opts.postfix;
    const isBinary = opts && opts.binary;

    if (state.justEvaluated) {
      state.expr = isPostfix || isBinary ? SciMath.formatRawNumber(state.ans) : '';
      state.justEvaluated = false;
    }
    if ((isPostfix || isBinary) && !state.expr) {
      state.expr = '0';
    }
    if (isBinary) {
      state.expr = state.expr.replace(/\s*(\+|−|×|÷|\^|mod|nCr|nPr|ʸ√)\s*$/, '') + token;
    } else {
      state.expr += token;
    }
    renderDisplay();
  }

  function insertEE() {
    clearError();
    if (state.justEvaluated) {
      state.expr = SciMath.formatRawNumber(state.ans);
      state.justEvaluated = false;
    }
    if (!state.expr || !/[0-9]$/.test(state.expr)) {
      state.expr += '1E';
    } else {
      const tail = state.expr.match(/[0-9.E+-]+$/);
      if (tail && tail[0].includes('E')) return;
      state.expr += 'E';
    }
    renderDisplay();
  }

  function toggleNegate() {
    clearError();
    if (state.justEvaluated) {
      state.ans = -state.ans;
      state.expr = SciMath.formatRawNumber(state.ans);
      renderDisplay();
      return;
    }
    if (!state.expr) {
      state.expr = '-';
      renderDisplay();
      return;
    }
    if (state.expr.endsWith('E')) {
      state.expr += '-';
      renderDisplay();
      return;
    }
    if (state.expr.endsWith('E-')) {
      state.expr = state.expr.slice(0, -1);
      renderDisplay();
      return;
    }
    if (/^-?[0-9.]+(E[+-]?[0-9]+)?$/.test(state.expr)) {
      state.expr = state.expr.startsWith('-') ? state.expr.slice(1) : '-' + state.expr;
      renderDisplay();
      return;
    }
    const negWrap = state.expr.match(/\(-([0-9.]+)\)$/);
    if (negWrap) {
      state.expr = state.expr.slice(0, -negWrap[0].length) + negWrap[1];
      renderDisplay();
      return;
    }
    const trailNum = state.expr.match(/([0-9.]+)$/);
    if (trailNum) {
      const prefix = state.expr.slice(0, -trailNum[0].length);
      if (prefix.endsWith(' + ')) state.expr = prefix.slice(0, -3) + ' − ' + trailNum[0];
      else if (prefix.endsWith(' − ')) state.expr = prefix.slice(0, -3) + ' + ' + trailNum[0];
      else if (prefix.endsWith('-')) state.expr = prefix.slice(0, -1) + trailNum[0];
      else state.expr = prefix + '(-' + trailNum[0] + ')';
      renderDisplay();
      return;
    }
    state.expr += '-';
    renderDisplay();
  }

  function doBackspace() {
    clearError();
    if (state.justEvaluated) {
      state.expr = '';
      state.lastEquation = '';
      state.justEvaluated = false;
      renderDisplay();
      return;
    }
    if (!state.expr) return;
    for (const tok of DELETE_TOKENS) {
      if (state.expr.endsWith(tok)) {
        state.expr = state.expr.slice(0, -tok.length);
        renderDisplay();
        return;
      }
    }
    state.expr = state.expr.slice(0, -1);
    renderDisplay();
  }

  function doClearAll() {
    state.expr = '';
    state.lastEquation = '';
    state.errorMsg = '';
    state.justEvaluated = false;
    renderDisplay();
  }

  function doEvaluate() {
    if (!state.expr.trim() || state.justEvaluated) return;
    try {
      const val = SciMath.evaluate(state.expr, { angleMode: state.angleMode, ans: state.ans });
      const rawExpr = state.expr.trim();
      state.lastEquation = rawExpr + ' =';
      state.ans = val;
      state.expr = SciMath.formatNumber(val, state.notation);
      state.errorMsg = '';
      state.justEvaluated = true;

      state.history.unshift({
        id: Date.now() + Math.random(),
        expr: rawExpr,
        value: val,
        angleMode: state.angleMode,
      });
      if (state.history.length > 50) state.history.pop();
      saveHistory();
      renderHistory();
      renderDisplay();
    } catch (err) {
      state.errorMsg = err instanceof SciMath.CalcError ? err.message : 'Errore di sintassi';
      displayWell.classList.remove('animate-shake');
      void displayWell.offsetWidth;
      displayWell.classList.add('animate-shake');
      renderDisplay();
    }
  }

  function getCurrentNumericValue() {
    if (state.justEvaluated) return state.ans;
    if (!state.expr.trim()) return 0;
    return SciMath.evaluate(state.expr, { angleMode: state.angleMode, ans: state.ans });
  }

  function handleMemory(action) {
    clearError();
    if (action === 'mc') {
      state.memory = 0;
    } else if (action === 'mr') {
      const valStr = SciMath.formatRawNumber(state.memory);
      if (state.justEvaluated) {
        state.expr = valStr;
        state.justEvaluated = false;
      } else {
        state.expr += valStr;
      }
    } else if (action === 'mplus' || action === 'mminus') {
      try {
        const cur = getCurrentNumericValue();
        state.memory = SciMath.cleanFloat(state.memory + (action === 'mplus' ? cur : -cur));
      } catch (err) {
        state.errorMsg = err instanceof SciMath.CalcError ? err.message : 'Valore non valido';
      }
    }
    renderDisplay();
  }

  function renderHistory() {
    histCountBadge.textContent = String(state.history.length);
    histCountBadge.classList.toggle('is-visible', state.history.length > 0);
    clearHistBtn.style.display = state.history.length > 0 ? 'inline-flex' : 'none';

    if (state.history.length === 0) {
      historyList.innerHTML = `
        <div class="empty-box">
          <p>Nessuna operazione ancora registrata. Prova uno di questi esempi:</p>
          ${SAMPLE_EXPRESSIONS.map((s) => `
            <button type="button" data-sample="${s.expr.replace(/"/g, '&quot;')}" class="sample-btn">
              <span class="sample-name">${s.label}</span>
              <span class="sample-expr mono">${s.expr}</span>
            </button>
          `).join('')}
        </div>
      `;
      return;
    }

    historyList.innerHTML = state.history.map((item) => `
      <div class="history-card">
        <div class="history-row-top">
          <span class="mini-tag">${item.angleMode}</span>
          <button type="button" data-load-expr="${item.expr.replace(/"/g, '&quot;')}" class="link-btn mono" title="Ricarica espressione">${item.expr} =</button>
        </div>
        <button type="button" data-insert-val="${SciMath.formatRawNumber(item.value)}" class="result-btn mono" title="Inserisci risultato">${SciMath.formatNumber(item.value, state.notation)}</button>
      </div>
    `).join('');
  }

  function renderConstants() {
    constantsList.innerHTML = CONSTANTS_CATALOG.map((c) => `
      <button type="button" data-const-val="${c.value}" class="const-card">
        <div class="const-left">
          <span class="const-sym mono">${c.symbol}</span>
          <div>
            <div class="const-name">${c.name}</div>
            <div class="const-val mono">${c.display}</div>
          </div>
        </div>
        <span class="const-group">${c.group}</span>
      </button>
    `).join('');
  }

  /* =========================================================================
     2D Interactive Function Plotter
     ========================================================================= */
  const plotForm = document.getElementById('plotForm');
  const plotInput = document.getElementById('plotInput');
  const plotCanvas = document.getElementById('plotCanvas');
  const canvasWrap = document.getElementById('canvasWrap');
  const plotCoords = document.getElementById('plotCoords');
  const plotError = document.getElementById('plotError');
  const ctx = plotCanvas.getContext('2d');

  const plotState = {
    expr: 'sin(x)',
    angleMode: 'RAD',
    compiled: null,
    compileErr: '',
    centerX: 0,
    centerY: 0,
    scale: 44,
    dragging: false,
    dragStartX: 0,
    dragStartY: 0,
    origCenterX: 0,
    origCenterY: 0,
    hoverPx: null,
  };

  function compilePlotExpr(exprStr) {
    plotState.expr = exprStr.trim();
    if (!plotState.expr) {
      plotState.compiled = null;
      plotState.compileErr = 'Inserisci una funzione di x, es. sin(x)';
      drawPlot();
      return;
    }
    try {
      plotState.compiled = SciMath.compile(plotState.expr);
      try { plotState.compiled({ angleMode: plotState.angleMode, ans: state.ans, x: 0.5 }); } catch (e) {
        if (e instanceof SciMath.CalcError && e.code === 'SYNTAX') throw e;
      }
      plotState.compileErr = '';
    } catch (err) {
      plotState.compiled = null;
      plotState.compileErr = err instanceof SciMath.CalcError ? err.message : 'Espressione non valida';
    }
    drawPlot();
  }

  function readCss(name) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  }

  function niceStep(pixelsPerUnit) {
    const raw = 68 / pixelsPerUnit;
    const pow10 = Math.pow(10, Math.floor(Math.log10(raw)));
    const frac = raw / pow10;
    if (frac <= 1.5) return pow10;
    if (frac <= 3.5) return 2 * pow10;
    if (frac <= 7.5) return 5 * pow10;
    return 10 * pow10;
  }

  function drawPlot() {
    const rect = canvasWrap.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;

    const dpr = window.devicePixelRatio || 1;
    const w = Math.floor(rect.width);
    const h = Math.floor(rect.height);
    if (plotCanvas.width !== Math.floor(w * dpr) || plotCanvas.height !== Math.floor(h * dpr)) {
      plotCanvas.width = Math.floor(w * dpr);
      plotCanvas.height = Math.floor(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const cBorder = readCss('--border-strong') || '#444';
    const cMuted = readCss('--fg-muted') || '#888';
    const cCurve = readCss('--curve-color') || '#6366f1';
    const cSurface = readCss('--surface') || '#131823';

    ctx.clearRect(0, 0, w, h);

    const toPxX = (x) => w / 2 + (x - plotState.centerX) * plotState.scale;
    const toPxY = (y) => h / 2 - (y - plotState.centerY) * plotState.scale;
    const toMathX = (px) => plotState.centerX + (px - w / 2) / plotState.scale;
    const toMathY = (py) => plotState.centerY - (py - h / 2) / plotState.scale;

    const step = niceStep(plotState.scale);
    const minX = toMathX(0), maxX = toMathX(w);
    const minY = toMathY(h), maxY = toMathY(0);

    // Grid
    ctx.save();
    ctx.strokeStyle = cBorder;
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 1;
    const startX = Math.floor(minX / step) * step;
    for (let gx = startX; gx <= maxX; gx += step) {
      const px = Math.round(toPxX(gx)) + 0.5;
      ctx.beginPath(); ctx.moveTo(px, 0); ctx.lineTo(px, h); ctx.stroke();
    }
    const startY = Math.floor(minY / step) * step;
    for (let gy = startY; gy <= maxY; gy += step) {
      const py = Math.round(toPxY(gy)) + 0.5;
      ctx.beginPath(); ctx.moveTo(0, py); ctx.lineTo(w, py); ctx.stroke();
    }
    ctx.restore();

    // Axes
    const axisX = toPxY(0);
    const axisY = toPxX(0);
    ctx.save();
    ctx.strokeStyle = cMuted;
    ctx.globalAlpha = 0.75;
    ctx.lineWidth = 1.25;
    if (axisX >= 0 && axisX <= h) { ctx.beginPath(); ctx.moveTo(0, axisX); ctx.lineTo(w, axisX); ctx.stroke(); }
    if (axisY >= 0 && axisY <= w) { ctx.beginPath(); ctx.moveTo(axisY, 0); ctx.lineTo(axisY, h); ctx.stroke(); }
    ctx.restore();

    // Labels
    ctx.save();
    ctx.font = '12px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = cMuted;
    const labelYPos = Math.min(Math.max(axisX + 15, 16), h - 8);
    const labelXPos = Math.min(Math.max(axisY + 6, 6), w - 42);
    for (let gx = startX; gx <= maxX; gx += step) {
      if (Math.abs(gx) < step * 1e-4) continue;
      const px = toPxX(gx);
      if (px > 24 && px < w - 24) {
        ctx.textAlign = 'center';
        ctx.fillText(String(SciMath.cleanFloat(gx)), px, labelYPos);
      }
    }
    ctx.textAlign = 'left';
    for (let gy = startY; gy <= maxY; gy += step) {
      if (Math.abs(gy) < step * 1e-4) continue;
      const py = toPxY(gy);
      if (py > 18 && py < h - 18) {
        ctx.fillText(String(SciMath.cleanFloat(gy)), labelXPos, py + 4);
      }
    }
    ctx.restore();

    if (plotState.compileErr) {
      plotError.textContent = plotState.compileErr;
      plotError.classList.add('is-visible');
      return;
    }
    plotError.classList.remove('is-visible');
    if (!plotState.compiled) return;

    // Curve
    ctx.save();
    ctx.strokeStyle = cCurve;
    ctx.lineWidth = 2.3;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();

    let penDown = false;
    let prevPy = null;
    const samples = Math.min(w * 2, 1200);
    for (let s = 0; s <= samples; s++) {
      const px = (s / samples) * w;
      const mx = toMathX(px);
      let my;
      try { my = plotState.compiled({ angleMode: plotState.angleMode, ans: state.ans, x: mx }); }
      catch { penDown = false; prevPy = null; continue; }
      if (!Number.isFinite(my)) { penDown = false; prevPy = null; continue; }

      const py = toPxY(my);
      if (penDown && prevPy !== null && Math.abs(py - prevPy) > h * 0.85) penDown = false;
      if (py < -h * 4 || py > h * 5) { penDown = false; prevPy = null; continue; }

      if (!penDown) { ctx.moveTo(px, py); penDown = true; }
      else ctx.lineTo(px, py);
      prevPy = py;
    }
    ctx.stroke();
    ctx.restore();

    // Crosshair
    if (plotState.hoverPx !== null) {
      const hx = toMathX(plotState.hoverPx);
      let hy = null;
      try { hy = plotState.compiled({ angleMode: plotState.angleMode, ans: state.ans, x: hx }); } catch {}

      ctx.save();
      ctx.strokeStyle = cMuted;
      ctx.globalAlpha = 0.45;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(plotState.hoverPx, 0);
      ctx.lineTo(plotState.hoverPx, h);
      ctx.stroke();
      ctx.restore();

      if (hy !== null && Number.isFinite(hy)) {
        const py = toPxY(hy);
        if (py >= -20 && py <= h + 20) {
          ctx.save();
          ctx.fillStyle = cCurve;
          ctx.strokeStyle = cSurface;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(plotState.hoverPx, py, 5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
        plotCoords.textContent = `x = ${SciMath.formatNumber(hx, 'NORM')}  ·  f(x) = ${SciMath.formatNumber(hy, 'NORM')}`;
      } else {
        plotCoords.textContent = `x = ${SciMath.formatNumber(hx, 'NORM')}  ·  f(x) = indefinito`;
      }
    }
  }

  plotCanvas.addEventListener('pointerdown', (e) => {
    plotState.dragging = true;
    plotState.dragStartX = e.clientX;
    plotState.dragStartY = e.clientY;
    plotState.origCenterX = plotState.centerX;
    plotState.origCenterY = plotState.centerY;
    plotCanvas.setPointerCapture(e.pointerId);
  });
  plotCanvas.addEventListener('pointermove', (e) => {
    const rect = plotCanvas.getBoundingClientRect();
    plotState.hoverPx = e.clientX - rect.left;
    if (plotState.dragging) {
      plotState.centerX = plotState.origCenterX - (e.clientX - plotState.dragStartX) / plotState.scale;
      plotState.centerY = plotState.origCenterY + (e.clientY - plotState.dragStartY) / plotState.scale;
    }
    drawPlot();
  });
  plotCanvas.addEventListener('pointerup', () => { plotState.dragging = false; });
  plotCanvas.addEventListener('pointerleave', () => {
    plotState.dragging = false;
    plotState.hoverPx = null;
    plotCoords.textContent = 'Trascina per spostare · Scorri per zoom';
    drawPlot();
  });
  plotCanvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.18 : 1 / 1.18;
    plotState.scale = Math.min(Math.max(plotState.scale * factor, 4), 1200);
    drawPlot();
  }, { passive: false });

  document.getElementById('zoomInBtn').addEventListener('click', () => {
    plotState.scale = Math.min(plotState.scale * 1.35, 1200);
    drawPlot();
  });
  document.getElementById('zoomOutBtn').addEventListener('click', () => {
    plotState.scale = Math.max(plotState.scale / 1.35, 4);
    drawPlot();
  });
  document.getElementById('zoomResetBtn').addEventListener('click', () => {
    plotState.centerX = 0; plotState.centerY = 0; plotState.scale = 44;
    drawPlot();
  });
  plotForm.addEventListener('submit', (e) => {
    e.preventDefault();
    compilePlotExpr(plotInput.value);
  });
  document.querySelectorAll('[data-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      plotInput.value = btn.dataset.preset;
      compilePlotExpr(btn.dataset.preset);
    });
  });
  document.querySelectorAll('[data-plot-angle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      plotState.angleMode = btn.dataset.plotAngle;
      document.querySelectorAll('[data-plot-angle]').forEach((b) => {
        b.classList.toggle('is-active', b.dataset.plotAngle === plotState.angleMode);
      });
      drawPlot();
    });
  });

  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(() => drawPlot()).observe(canvasWrap);
  } else {
    window.addEventListener('resize', drawPlot);
  }

  /* Navigation */
  function setPanelTab(tab) {
    state.activePanelTab = tab;
    tabHistory.classList.toggle('is-active', tab === 'history');
    tabGraph.classList.toggle('is-active', tab === 'graph');
    tabConstants.classList.toggle('is-active', tab === 'constants');
    document.querySelectorAll('[data-panel-tab]').forEach((b) => {
      b.classList.toggle('is-active', b.dataset.panelTab === tab);
    });
    if (tab === 'graph') requestAnimationFrame(drawPlot);
  }

  function setMobileView(view) {
    state.mobileView = view;
    document.querySelectorAll('[data-mobile-view]').forEach((b) => {
      b.classList.toggle('is-active', b.dataset.mobileView === view);
    });
    if (view === 'calc') {
      calcSection.classList.remove('is-hidden-mobile');
      sideSection.classList.add('is-hidden-mobile');
    } else {
      calcSection.classList.add('is-hidden-mobile');
      sideSection.classList.remove('is-hidden-mobile');
      setPanelTab(view);
    }
  }

  document.querySelectorAll('[data-panel-tab]').forEach((b) => {
    b.addEventListener('click', () => setPanelTab(b.dataset.panelTab));
  });
  document.querySelectorAll('[data-mobile-view]').forEach((b) => {
    b.addEventListener('click', () => setMobileView(b.dataset.mobileView));
  });

  /* Button Events */
  document.querySelectorAll('[data-angle]').forEach((b) => {
    b.addEventListener('click', () => {
      state.angleMode = b.dataset.angle;
      renderDisplay();
    });
  });

  notationBtn.addEventListener('click', () => {
    const idx = NOTATIONS.indexOf(state.notation);
    state.notation = NOTATIONS[(idx + 1) % NOTATIONS.length];
    if (state.justEvaluated) state.expr = SciMath.formatNumber(state.ans, state.notation);
    renderHistory();
    renderDisplay();
  });

  copyBtn.addEventListener('click', () => {
    let textToCopy = state.expr || '0';
    try { textToCopy = SciMath.formatRawNumber(getCurrentNumericValue()); } catch {}
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(textToCopy).catch(() => {});
    }
    copyLabel.textContent = 'Copiato';
    copyBtn.style.color = 'var(--success)';
    setTimeout(() => {
      copyLabel.textContent = 'Copia';
      copyBtn.style.color = '';
    }, 1200);
  });

  document.querySelectorAll('[data-digit]').forEach((b) => b.addEventListener('click', () => appendDigit(b.dataset.digit)));
  document.querySelectorAll('[data-op]').forEach((b) => b.addEventListener('click', () => appendOperator(b.dataset.op)));
  document.querySelectorAll('[data-insert]').forEach((b) => b.addEventListener('click', () => insertRaw(b.dataset.insert, { postfix: b.dataset.insert === '%' })));
  document.querySelectorAll('[data-sci]').forEach((b) => {
    b.addEventListener('click', () => {
      const def = getSciDef(b.dataset.sci);
      if (def) insertRaw(def.insert, { postfix: def.postfix, binary: def.binary });
    });
  });
  document.querySelectorAll('[data-action]').forEach((b) => {
    b.addEventListener('click', () => {
      const act = b.dataset.action;
      if (act === 'toggle-2nd') { state.shift = !state.shift; updateSciLabels(); }
      else if (act === 'toggle-hyp') { state.hyp = !state.hyp; updateSciLabels(); }
      else if (act === 'mc' || act === 'mr' || act === 'mplus' || act === 'mminus') handleMemory(act);
      else if (act === 'ac') doClearAll();
      else if (act === 'backspace') doBackspace();
      else if (act === 'dot') appendDot();
      else if (act === 'negate') toggleNegate();
      else if (act === 'ee') insertEE();
      else if (act === 'ans') insertRaw('Ans');
      else if (act === 'eval') doEvaluate();
    });
  });

  clearHistBtn.addEventListener('click', () => {
    state.history = [];
    saveHistory();
    renderHistory();
  });

  historyList.addEventListener('click', (e) => {
    const sampleBtn = e.target.closest('[data-sample]');
    if (sampleBtn) {
      state.expr = sampleBtn.dataset.sample;
      state.justEvaluated = false;
      state.errorMsg = '';
      if (window.innerWidth < 960) setMobileView('calc');
      doEvaluate();
      return;
    }
    const loadBtn = e.target.closest('[data-load-expr]');
    if (loadBtn) {
      state.expr = loadBtn.dataset.loadExpr;
      state.justEvaluated = false;
      state.errorMsg = '';
      if (window.innerWidth < 960) setMobileView('calc');
      renderDisplay();
      return;
    }
    const valBtn = e.target.closest('[data-insert-val]');
    if (valBtn) {
      insertRaw(valBtn.dataset.insertVal);
      if (window.innerWidth < 960) setMobileView('calc');
    }
  });

  constantsList.addEventListener('click', (e) => {
    const card = e.target.closest('[data-const-val]');
    if (!card) return;
    insertRaw(card.dataset.constVal);
    constToast.classList.add('is-visible');
    setTimeout(() => constToast.classList.remove('is-visible'), 1100);
    if (window.innerWidth < 960) setMobileView('calc');
  });

  function flashKey(selector) {
    const el = document.querySelector(selector);
    if (!el) return;
    el.classList.add('is-pressed');
    setTimeout(() => el.classList.remove('is-pressed'), 120);
  }

  window.addEventListener('keydown', (e) => {
    const tag = document.activeElement && document.activeElement.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (window.SciActiveMode && window.SciActiveMode !== 'scientific') return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    const k = e.key;
    if (/^[0-9]$/.test(k)) { e.preventDefault(); appendDigit(k); flashKey(`[data-key="${k}"]`); }
    else if (k === '.' || k === ',') { e.preventDefault(); appendDot(); flashKey('[data-key="."]'); }
    else if (k === '+') { e.preventDefault(); appendOperator('+'); flashKey('[data-key="+"]'); }
    else if (k === '-') { e.preventDefault(); appendOperator('−'); flashKey('[data-key="-"]'); }
    else if (k === '*') { e.preventDefault(); appendOperator('×'); flashKey('[data-key="*"]'); }
    else if (k === '/') { e.preventDefault(); appendOperator('÷'); flashKey('[data-key="/"]'); }
    else if (k === '^') { e.preventDefault(); insertRaw('^', { binary: true }); }
    else if (k === '(' || k === ')') { e.preventDefault(); insertRaw(k); flashKey(`[data-key="${k}"]`); }
    else if (k === '%') { e.preventDefault(); insertRaw('%', { postfix: true }); flashKey('[data-key="%"]'); }
    else if (k === '!') { e.preventDefault(); insertRaw('!', { postfix: true }); }
    else if (k === 'Enter' || k === '=') { e.preventDefault(); doEvaluate(); flashKey('[data-key="Enter"]'); }
    else if (k === 'Backspace') { e.preventDefault(); doBackspace(); flashKey('[data-key="Backspace"]'); }
    else if (k === 'Escape' || k === 'Delete') { e.preventDefault(); doClearAll(); flashKey('[data-key="Escape"]'); }
    else if (k === 'p') { e.preventDefault(); insertRaw('π'); }
  });

  // Init
  updateSciLabels();
  renderHistory();
  renderConstants();
  renderDisplay();
  compilePlotExpr('sin(x)');
  setPanelTab('history');
})();
