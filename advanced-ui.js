(function () {
  'use strict';

  const Adv = window.SciAdvanced;
  const SciMath = window.SciMath;
  const fmt = Adv.fmt;

  const canvasRedraws = [];
  window.SciRegisterCanvasRedraw = function (fn) {
    canvasRedraws.push(fn);
  };
  window.SciRedrawCanvases = function () {
    canvasRedraws.forEach((fn) => { try { fn(); } catch {} });
  };

  function cssVar(name, fallback) {
    const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return v || fallback;
  }

  function parseNumericExpr(raw, fallback) {
    const s = String(raw || '').trim().replace(/,/g, '.');
    if (!s) return fallback !== undefined ? fallback : 0;
    const direct = Number(s);
    if (Number.isFinite(direct)) return direct;
    return SciMath.evaluate(s, { angleMode: 'RAD', ans: 0 });
  }

  function escHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function setupSubTabs(container, tabAttr, paneAttr, onSwitch) {
    const btns = container.querySelectorAll(`[${tabAttr}]`);
    const panes = container.querySelectorAll(`[${paneAttr}]`);
    btns.forEach((b) => {
      b.addEventListener('click', () => {
        const key = b.getAttribute(tabAttr);
        btns.forEach((x) => x.classList.toggle('is-active', x.getAttribute(tabAttr) === key));
        panes.forEach((p) => p.classList.toggle('is-active', p.getAttribute(paneAttr) === key));
        if (onSwitch) onSwitch(key);
        requestAnimationFrame(() => window.SciRedrawCanvases());
      });
    });
  }

  /* =========================================================================
     STUDIO 1: EQUAZIONI (1°, 2°, 3° grado) & SISTEMI LINEARI (2..5 incognite)
     ========================================================================= */
  function initEquationsStudio() {
    const root = document.getElementById('studioEquations');
    if (!root) return;

    root.innerHTML = `
      <div class="studio-subbar">
        <div class="seg-track" role="tablist">
          <button type="button" data-eq-sub="poly" class="seg-btn is-active">Equazioni 1° · 2° · 3° grado</button>
          <button type="button" data-eq-sub="sys" class="seg-btn">Sistemi Lineari (2–5 incognite)</button>
        </div>
      </div>

      <!-- SUB-PANE A: POLYNOMIAL EQUATIONS -->
      <div data-eq-pane="poly" class="sub-pane is-active">
        <div class="adv-grid-2">
          <div class="card-shell">
            <div class="pane-header">
              <span class="pane-label">Grado dell'equazione</span>
              <div class="angle-group">
                <button type="button" data-deg="1" class="pill-btn">1° grado</button>
                <button type="button" data-deg="2" class="pill-btn is-active">2° grado</button>
                <button type="button" data-deg="3" class="pill-btn">3° grado</button>
              </div>
            </div>

            <div id="eqFormulaPreview" class="formula-banner mono">1x² − 5x + 6 = 0</div>

            <div id="eqCoeffGrid" class="coeff-grid"></div>

            <div class="action-row">
              <button type="button" id="eqSolveBtn" class="key key-eq adv-btn-primary">Risolvi</button>
              <button type="button" id="eqPreset1" class="pill-btn pill-outlined">Esempio reale</button>
              <button type="button" id="eqPreset2" class="pill-btn pill-outlined">Esempio complesso</button>
              <button type="button" id="eqClearBtn" class="pill-btn pill-outlined">Azzera</button>
            </div>

            <div id="eqResultBox" class="result-stack"></div>
          </div>

          <div class="card-shell">
            <div class="pane-header flex-wrap-gap">
              <span class="pane-label">Grafico del polinomio P(x)</span>
              <div class="flex-row-gap">
                <span id="eqPlotBadge" class="mini-tag mono">Trascina o passa il cursore</span>
                <button type="button" id="eqZoomIn" class="pill-btn pill-outlined mono" title="Zoom avanti">+</button>
                <button type="button" id="eqZoomOut" class="pill-btn pill-outlined mono" title="Zoom indietro">−</button>
                <button type="button" id="eqZoomReset" class="pill-btn pill-outlined mono" title="Ripristina vista">Auto</button>
              </div>
            </div>
            <div id="eqCanvasWrap" class="canvas-wrap canvas-wrap-graph">
              <canvas id="eqCanvas"></canvas>
            </div>
            <div id="eqDetailsGrid" class="metrics-grid"></div>
          </div>
        </div>
      </div>

      <!-- SUB-PANE B: LINEAR SYSTEMS 2..5 -->
      <div data-eq-pane="sys" class="sub-pane">
        <div class="card-shell">
          <div class="pane-header flex-wrap-gap">
            <div class="flex-row-gap">
              <span class="pane-label">Numero incognite</span>
              <div class="angle-group">
                <button type="button" data-sys-n="2" class="pill-btn">2</button>
                <button type="button" data-sys-n="3" class="pill-btn is-active">3</button>
                <button type="button" data-sys-n="4" class="pill-btn">4</button>
                <button type="button" data-sys-n="5" class="pill-btn">5</button>
              </div>
            </div>
            <div class="flex-row-gap">
              <button type="button" id="sysSampleBtn" class="pill-btn pill-outlined">Esempio</button>
              <button type="button" id="sysClearBtn" class="pill-btn pill-outlined">Pulisci</button>
              <button type="button" id="sysSolveBtn" class="key key-eq adv-btn-primary">Risolvi Sistema</button>
            </div>
          </div>

          <div class="matrix-scroll">
            <div id="sysGrid" class="sys-grid"></div>
          </div>

          <div id="sysResultBox" class="result-stack"></div>
        </div>
      </div>
    `;

    setupSubTabs(root, 'data-eq-sub', 'data-eq-pane');

    /* --- Polynomial Logic --- */
    let degree = 2;
    let lastPolyResult = null;
    const eqCoeffGrid = document.getElementById('eqCoeffGrid');
    const eqFormulaPreview = document.getElementById('eqFormulaPreview');
    const eqResultBox = document.getElementById('eqResultBox');
    const eqDetailsGrid = document.getElementById('eqDetailsGrid');
    const eqCanvas = document.getElementById('eqCanvas');
    const eqCanvasWrap = document.getElementById('eqCanvasWrap');
    const eqPlotBadge = document.getElementById('eqPlotBadge');
    const polyView = { minX: -6, maxX: 6, minY: -10, maxY: 10, custom: false, hoverPx: null, dragging: false, startPx: 0, startPy: 0, origBounds: null };
    let lastEqCoeffs = [1, -5, 6];

    const EQ_PRESETS = {
      1: { real: [2, -7], complex: [3, 12] },
      2: { real: [1, -5, 6], complex: [1, 2, 5] },
      3: { real: [1, -6, 11, -6], complex: [1, 0, 0, -8] },
    };

    function renderEqInputs(vals) {
      const specs = degree === 1
        ? [{ id: 'a', lbl: 'a (coeff. x)' }, { id: 'b', lbl: 'b (termine noto)' }]
        : degree === 2
        ? [{ id: 'a', lbl: 'a (x²)' }, { id: 'b', lbl: 'b (x)' }, { id: 'c', lbl: 'c (noto)' }]
        : [{ id: 'a', lbl: 'a (x³)' }, { id: 'b', lbl: 'b (x²)' }, { id: 'c', lbl: 'c (x)' }, { id: 'd', lbl: 'd (noto)' }];

      eqCoeffGrid.innerHTML = specs.map((s, idx) => `
        <label class="field-box">
          <span class="field-label">${s.lbl}</span>
          <input type="text" data-eq-coeff="${s.id}" value="${vals[idx] !== undefined ? vals[idx] : 0}" class="adv-input mono" />
        </label>
      `).join('');

      eqCoeffGrid.querySelectorAll('input').forEach((inp) => {
        inp.addEventListener('input', solvePoly);
      });
      solvePoly();
    }

    function readEqCoeffs() {
      const ids = degree === 1 ? ['a', 'b'] : degree === 2 ? ['a', 'b', 'c'] : ['a', 'b', 'c', 'd'];
      return ids.map((id) => parseNumericExpr(eqCoeffGrid.querySelector(`[data-eq-coeff="${id}"]`).value, 0));
    }

    function formatPolyFormula(c) {
      const powers = degree === 1 ? ['x', ''] : degree === 2 ? ['x²', 'x', ''] : ['x³', 'x²', 'x', ''];
      const parts = [];
      c.forEach((v, i) => {
        if (Math.abs(v) < 1e-12) return;
        const p = powers[i];
        const absV = Math.abs(v);
        const numStr = p && Math.abs(absV - 1) < 1e-12 ? '' : fmt(absV);
        if (parts.length === 0) {
          parts.push(`${v < 0 ? '−' : ''}${numStr}${p}`);
        } else {
          parts.push(`${v < 0 ? ' − ' : ' + '}${numStr}${p}`);
        }
      });
      return (parts.length ? parts.join('') : '0') + ' = 0';
    }

    function computePolyAutoBounds(fn, coeffs, realRoots) {
      const interestingX = realRoots.slice();
      interestingX.push(0);
      // Include critical points (vertex for deg 2, local extrema & inflection for deg 3)
      if (degree === 2 && Math.abs(coeffs[0]) > 1e-12) {
        interestingX.push(-coeffs[1] / (2 * coeffs[0]));
      } else if (degree === 3 && Math.abs(coeffs[0]) > 1e-12) {
        const a = coeffs[0], b = coeffs[1], c = coeffs[2];
        interestingX.push(-b / (3 * a)); // inflection
        const disc = b * b - 3 * a * c;
        if (disc >= 0) {
          interestingX.push((-b + Math.sqrt(disc)) / (3 * a));
          interestingX.push((-b - Math.sqrt(disc)) / (3 * a));
        }
      }
      const loX = Math.min(...interestingX);
      const hiX = Math.max(...interestingX);
      const spanX = Math.max(hiX - loX, 4);
      const minX = loX - spanX * 0.45;
      const maxX = hiX + spanX * 0.45;

      // Sample interior points + interesting points for clean Y bounds without cubic edge blow-up
      const keyYs = [0];
      interestingX.forEach((x) => { const y = fn(x); if (Number.isFinite(y)) keyYs.push(y); });
      const innerStart = loX - spanX * 0.2;
      const innerEnd = hiX + spanX * 0.2;
      for (let i = 0; i <= 40; i++) {
        const y = fn(innerStart + (i / 40) * (innerEnd - innerStart));
        if (Number.isFinite(y)) keyYs.push(y);
      }
      let minY = Math.min(...keyYs);
      let maxY = Math.max(...keyYs);
      const spanY = Math.max(maxY - minY, 4);
      minY -= spanY * 0.22;
      maxY += spanY * 0.22;
      return { minX, maxX, minY, maxY };
    }

    function drawPolyCanvas() {
      const C = window.SciChart;
      const hi = C.setupHiDPI(eqCanvas, eqCanvasWrap);
      if (!hi || !lastPolyResult || !lastPolyResult.evalPoly) return;
      const { ctx, w, h } = hi;
      const fn = lastPolyResult.evalPoly;
      const realRoots = lastPolyResult.roots.filter((r) => Math.abs(r.im) < 1e-9).map((r) => r.re);

      if (!polyView.custom) {
        const auto = computePolyAutoBounds(fn, lastEqCoeffs, realRoots);
        polyView.minX = auto.minX; polyView.maxX = auto.maxX;
        polyView.minY = auto.minY; polyView.maxY = auto.maxY;
      }

      const frame = C.drawCartesianFrame(ctx, w, h, polyView, { xLabel: 'x', yLabel: 'P(x)' });
      const pal = frame.pal;

      const N = Math.max(260, Math.floor(frame.plotW * 1.4));
      const pts = [];
      for (let i = 0; i <= N; i++) {
        const x = polyView.minX + (i / N) * (polyView.maxX - polyView.minX);
        pts.push({ x, y: fn(x) });
      }
      C.plotSampledSeries(ctx, frame, pts, { color: pal.primary, width: 2.5, fill: true });

      // Special points: Vertex / Local Extrema / Inflection
      const specials = [];
      if (degree === 2 && Math.abs(lastEqCoeffs[0]) > 1e-12) {
        const vx = -lastEqCoeffs[1] / (2 * lastEqCoeffs[0]);
        specials.push({ x: vx, y: fn(vx), tag: `V(${fmt(vx, 2)}, ${fmt(fn(vx), 2)})` });
      } else if (degree === 3 && Math.abs(lastEqCoeffs[0]) > 1e-12) {
        const a = lastEqCoeffs[0], b = lastEqCoeffs[1], c = lastEqCoeffs[2];
        const disc = b * b - 3 * a * c;
        if (disc > 1e-9) {
          const e1 = (-b - Math.sqrt(disc)) / (3 * a);
          const e2 = (-b + Math.sqrt(disc)) / (3 * a);
          specials.push({ x: e1, y: fn(e1), tag: `E₁(${fmt(e1, 2)}, ${fmt(fn(e1), 2)})` });
          specials.push({ x: e2, y: fn(e2), tag: `E₂(${fmt(e2, 2)}, ${fmt(fn(e2), 2)})` });
        }
      }

      const pillBounds = { minX: frame.padL + 4, maxX: frame.padL + frame.plotW - 4, minY: frame.padT + 4, maxY: frame.padT + frame.plotH - 4 };

      // Draw extrema diamonds
      specials.forEach((sp) => {
        const px = frame.toX(sp.x), py = frame.toY(sp.y);
        if (px < frame.padL || px > frame.padL + frame.plotW || py < frame.padT || py > frame.padT + frame.plotH) return;
        ctx.save();
        ctx.fillStyle = pal.warning;
        ctx.strokeStyle = pal.card;
        ctx.lineWidth = 2;
        ctx.translate(px, py);
        ctx.rotate(Math.PI / 4);
        ctx.fillRect(-4.5, -4.5, 9, 9);
        ctx.strokeRect(-4.5, -4.5, 9, 9);
        ctx.restore();
      });

      // Draw real roots with non-overlapping pills
      const placedRootXs = [];
      realRoots.forEach((rx, idx) => {
        const px = frame.toX(rx), py = frame.toY(0);
        if (px < frame.padL - 4 || px > frame.padL + frame.plotW + 4 || py < frame.padT - 4 || py > frame.padT + frame.plotH + 4) return;
        ctx.save();
        ctx.fillStyle = pal.success;
        ctx.strokeStyle = pal.card;
        ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.arc(px, py, 5.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.restore();

        const tooClose = placedRootXs.some((prev) => Math.abs(prev - px) < 62);
        const yOff = tooClose ? (idx % 2 === 0 ? -24 : 24) : -19;
        placedRootXs.push(px);
        C.drawPill(ctx, `x=${fmt(rx, 2)}`, px, py + yOff, { color: pal.success, border: pal.success, bounds: pillBounds });
      });

      const legendItems = [{ label: 'P(x)', color: pal.primary }];
      if (realRoots.length) legendItems.push({ label: 'Radici', color: pal.success, dot: true });
      if (specials.length) legendItems.push({ label: degree === 2 ? 'Vertice' : 'Estremi', color: pal.warning, dot: true });
      C.drawLegend(ctx, legendItems, w);

      // Hover crosshair
      if (polyView.hoverPx !== null && polyView.hoverPx >= frame.padL && polyView.hoverPx <= frame.padL + frame.plotW) {
        const hx = frame.toMathX(polyView.hoverPx);
        const hy = fn(hx);
        const py = frame.toY(hy);
        C.drawCrosshair(ctx, frame, polyView.hoverPx, py, pal.primary);
        C.drawPill(ctx, `x = ${fmt(hx, 3)} · P(x) = ${fmt(hy, 3)}`, frame.padL + 115, 18, { bounds: { minX: 8, maxX: w - 8, minY: 4, maxY: 34 } });
      }
    }

    window.SciChart.observeCanvas(eqCanvasWrap, drawPolyCanvas);

    eqCanvas.addEventListener('pointerdown', (e) => {
      polyView.dragging = true;
      polyView.custom = true;
      polyView.startPx = e.clientX;
      polyView.startPy = e.clientY;
      polyView.origBounds = { minX: polyView.minX, maxX: polyView.maxX, minY: polyView.minY, maxY: polyView.maxY };
      eqCanvas.setPointerCapture(e.pointerId);
    });
    eqCanvas.addEventListener('pointermove', (e) => {
      const rect = eqCanvas.getBoundingClientRect();
      polyView.hoverPx = e.clientX - rect.left;
      if (polyView.dragging && polyView.origBounds) {
        const plotW = Math.max(40, rect.width - 70);
        const plotH = Math.max(40, rect.height - 68);
        const dx = ((e.clientX - polyView.startPx) / plotW) * (polyView.origBounds.maxX - polyView.origBounds.minX);
        const dy = ((e.clientY - polyView.startPy) / plotH) * (polyView.origBounds.maxY - polyView.origBounds.minY);
        polyView.minX = polyView.origBounds.minX - dx;
        polyView.maxX = polyView.origBounds.maxX - dx;
        polyView.minY = polyView.origBounds.minY + dy;
        polyView.maxY = polyView.origBounds.maxY + dy;
      }
      drawPolyCanvas();
    });
    eqCanvas.addEventListener('pointerup', () => { polyView.dragging = false; });
    eqCanvas.addEventListener('pointerleave', () => { polyView.dragging = false; polyView.hoverPx = null; drawPolyCanvas(); });
    eqCanvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      polyView.custom = true;
      const f = e.deltaY < 0 ? 0.84 : 1.18;
      const cx = (polyView.minX + polyView.maxX) / 2, cy = (polyView.minY + polyView.maxY) / 2;
      const rx = ((polyView.maxX - polyView.minX) / 2) * f, ry = ((polyView.maxY - polyView.minY) / 2) * f;
      polyView.minX = cx - rx; polyView.maxX = cx + rx; polyView.minY = cy - ry; polyView.maxY = cy + ry;
      drawPolyCanvas();
    }, { passive: false });

    document.getElementById('eqZoomIn').addEventListener('click', () => {
      polyView.custom = true;
      const cx = (polyView.minX + polyView.maxX) / 2, cy = (polyView.minY + polyView.maxY) / 2;
      const rx = (polyView.maxX - polyView.minX) * 0.36, ry = (polyView.maxY - polyView.minY) * 0.36;
      polyView.minX = cx - rx; polyView.maxX = cx + rx; polyView.minY = cy - ry; polyView.maxY = cy + ry;
      drawPolyCanvas();
    });
    document.getElementById('eqZoomOut').addEventListener('click', () => {
      polyView.custom = true;
      const cx = (polyView.minX + polyView.maxX) / 2, cy = (polyView.minY + polyView.maxY) / 2;
      const rx = (polyView.maxX - polyView.minX) * 0.72, ry = (polyView.maxY - polyView.minY) * 0.72;
      polyView.minX = cx - rx; polyView.maxX = cx + rx; polyView.minY = cy - ry; polyView.maxY = cy + ry;
      drawPolyCanvas();
    });
    document.getElementById('eqZoomReset').addEventListener('click', () => {
      polyView.custom = false;
      drawPolyCanvas();
    });

    function solvePoly() {
      try {
        const c = readEqCoeffs();
        lastEqCoeffs = c;
        polyView.custom = false;
        eqFormulaPreview.textContent = formatPolyFormula(c);
        const res = degree === 1
          ? Adv.solveLinear(c[0], c[1])
          : degree === 2
          ? Adv.solveQuadratic(c[0], c[1], c[2])
          : Adv.solveCubic(c[0], c[1], c[2], c[3]);
        lastPolyResult = res;

        const badgeClass = res.status === 'NONE' ? 'status-danger' : res.status === 'COMPLEX' ? 'status-primary' : 'status-success';
        let html = `<div class="status-banner ${badgeClass}">${escHtml(res.summary)}${res.note ? ' · ' + escHtml(res.note) : ''}</div>`;
        if (res.roots.length) {
          html += `<div class="roots-grid">${res.roots.map((r) => `
            <div class="root-card">
              <span class="root-label mono">${escHtml(r.label)}</span>
              <span class="root-val mono">${escHtml(r.text)}</span>
              ${r.frac ? `<span class="root-frac mono">≈ ${escHtml(r.frac)}</span>` : ''}
            </div>
          `).join('')}</div>`;
        }
        eqResultBox.innerHTML = html;

        eqDetailsGrid.innerHTML = (res.details || []).map((d) => `
          <div class="metric-tile">
            <span class="metric-lbl">${escHtml(d.label)}</span>
            <span class="metric-val mono">${escHtml(d.value)}</span>
          </div>
        `).join('');

        drawPolyCanvas();
      } catch (err) {
        eqResultBox.innerHTML = `<div class="status-banner status-danger">${escHtml(err.message)}</div>`;
      }
    }

    root.querySelectorAll('[data-deg]').forEach((b) => {
      b.addEventListener('click', () => {
        degree = Number(b.dataset.deg);
        root.querySelectorAll('[data-deg]').forEach((x) => x.classList.toggle('is-active', Number(x.dataset.deg) === degree));
        renderEqInputs(EQ_PRESETS[degree].real);
      });
    });

    document.getElementById('eqSolveBtn').addEventListener('click', solvePoly);
    document.getElementById('eqPreset1').addEventListener('click', () => renderEqInputs(EQ_PRESETS[degree].real));
    document.getElementById('eqPreset2').addEventListener('click', () => renderEqInputs(EQ_PRESETS[degree].complex));
    document.getElementById('eqClearBtn').addEventListener('click', () => renderEqInputs(new Array(degree + 1).fill(0)));

    /* --- Linear Systems Logic (2..5) --- */
    let sysN = 3;
    const VAR_NAMES = ['x', 'y', 'z', 'w', 't'];
    const sysGrid = document.getElementById('sysGrid');
    const sysResultBox = document.getElementById('sysResultBox');

    const SYS_SAMPLES = {
      2: { A: [[2, 3], [4, -1]], b: [8, 2] },
      3: { A: [[2, 1, -1], [-3, -1, 2], [-2, 1, 2]], b: [8, -11, -3] },
      4: { A: [[1, 2, -1, 1], [2, -1, 3, -1], [-1, 3, 1, 2], [3, 1, -2, 1]], b: [6, 5, 11, 4] },
      5: {
        A: [
          [2, 1, -1, 0, 1],
          [1, -2, 3, 1, -1],
          [3, 1, 1, -2, 2],
          [-1, 2, -1, 3, 1],
          [1, 1, 2, 1, -3],
        ],
        b: [5, 2, 7, 11, -1],
      },
    };

    function renderSysGrid(sample) {
      const rows = [];
      for (let i = 0; i < sysN; i++) {
        const cells = [];
        for (let j = 0; j < sysN; j++) {
          const val = sample ? sample.A[i][j] : (i === j ? 1 : 0);
          cells.push(`
            <div class="sys-term">
              <input type="text" data-sys-a="${i}-${j}" value="${val}" class="adv-input adv-input-sm mono" aria-label="a${i + 1}${j + 1}" />
              <span class="sys-var mono">${VAR_NAMES[j]}${j < sysN - 1 ? ' +' : ''}</span>
            </div>
          `);
        }
        const bVal = sample ? sample.b[i] : 0;
        cells.push(`
          <div class="sys-term sys-rhs">
            <span class="sys-eq mono">=</span>
            <input type="text" data-sys-b="${i}" value="${bVal}" class="adv-input adv-input-sm mono" aria-label="b${i + 1}" />
          </div>
        `);
        rows.push(`<div class="sys-row">${cells.join('')}</div>`);
      }
      sysGrid.innerHTML = rows.join('');
      solveSystem();
    }

    function solveSystem() {
      try {
        const A = [], b = [];
        for (let i = 0; i < sysN; i++) {
          const row = [];
          for (let j = 0; j < sysN; j++) {
            row.push(parseNumericExpr(sysGrid.querySelector(`[data-sys-a="${i}-${j}"]`).value, 0));
          }
          A.push(row);
          b.push(parseNumericExpr(sysGrid.querySelector(`[data-sys-b="${i}"]`).value, 0));
        }

        const res = Adv.solveLinearSystem(A, b, VAR_NAMES.slice(0, sysN));
        const cls = res.status === 'UNIQUE' ? 'status-success' : res.status === 'INFINITE' ? 'status-primary' : 'status-danger';
        let html = `<div class="status-banner ${cls}">${escHtml(res.summary)}</div>`;

        if (res.status === 'UNIQUE') {
          html += `<div class="roots-grid">${res.values.map((v) => `
            <div class="root-card">
              <span class="root-label mono">${escHtml(v.name)}</span>
              <span class="root-val mono">${escHtml(v.text)}</span>
              ${v.frac ? `<span class="root-frac mono">= ${escHtml(v.frac)}</span>` : ''}
            </div>
          `).join('')}</div>`;
          html += `<div class="metrics-grid">
            <div class="metric-tile"><span class="metric-lbl">Determinante det(A)</span><span class="metric-val mono">${escHtml(fmt(res.det))}</span></div>
            <div class="metric-tile"><span class="metric-lbl">Rango(A)</span><span class="metric-val mono">${res.rankA}</span></div>
            <div class="metric-tile"><span class="metric-lbl">Residuo ‖Ax − b‖</span><span class="metric-val mono">${escHtml(fmt(res.residual))}</span></div>
          </div>`;
        } else if (res.status === 'INFINITE') {
          html += `<div class="roots-grid">${res.parametric.map((p) => `
            <div class="root-card">
              <span class="root-label mono">${escHtml(p.name)}</span>
              <span class="root-val mono" style="font-size:0.92rem">${escHtml(p.expr)}</span>
            </div>
          `).join('')}</div>`;
        }
        sysResultBox.innerHTML = html;
      } catch (err) {
        sysResultBox.innerHTML = `<div class="status-banner status-danger">${escHtml(err.message)}</div>`;
      }
    }

    root.querySelectorAll('[data-sys-n]').forEach((b) => {
      b.addEventListener('click', () => {
        sysN = Number(b.dataset.sysN);
        root.querySelectorAll('[data-sys-n]').forEach((x) => x.classList.toggle('is-active', Number(x.dataset.sysN) === sysN));
        renderSysGrid(SYS_SAMPLES[sysN]);
      });
    });

    document.getElementById('sysSolveBtn').addEventListener('click', solveSystem);
    document.getElementById('sysSampleBtn').addEventListener('click', () => renderSysGrid(SYS_SAMPLES[sysN]));
    document.getElementById('sysClearBtn').addEventListener('click', () => {
      renderSysGrid({
        A: Array.from({ length: sysN }, () => new Array(sysN).fill(0)),
        b: new Array(sysN).fill(0),
      });
    });

    renderEqInputs(EQ_PRESETS[2].real);
    renderSysGrid(SYS_SAMPLES[3]);
  }

  /* =========================================================================
     STUDIO 2: MATRICI (fino a 5×5)
     ========================================================================= */
  function initMatrixStudio() {
    const root = document.getElementById('studioMatrices');
    if (!root) return;

    root.innerHTML = `
      <div class="adv-grid-2">
        <!-- Matrix A -->
        <div class="card-shell">
          <div class="pane-header flex-wrap-gap">
            <span class="pane-label">Matrice A</span>
            <div class="flex-row-gap">
              <select id="matARows" class="adv-select mono" aria-label="Righe A">${[2, 3, 4, 5].map((n) => `<option value="${n}" ${n === 3 ? 'selected' : ''}>${n}</option>`).join('')}</select>
              <span class="mono" style="font-size:0.8rem">×</span>
              <select id="matACols" class="adv-select mono" aria-label="Colonne A">${[2, 3, 4, 5].map((n) => `<option value="${n}" ${n === 3 ? 'selected' : ''}>${n}</option>`).join('')}</select>
              <button type="button" data-mat-fill="A-id" class="pill-btn pill-outlined" title="Matrice Identità">I</button>
              <button type="button" data-mat-fill="A-rnd" class="pill-btn pill-outlined" title="Casuale">Rnd</button>
              <button type="button" data-mat-fill="A-zero" class="pill-btn pill-outlined" title="Azzera">0</button>
            </div>
          </div>
          <div class="matrix-scroll"><div id="matAGrid" class="mat-bracket"></div></div>
        </div>

        <!-- Matrix B -->
        <div class="card-shell">
          <div class="pane-header flex-wrap-gap">
            <span class="pane-label">Matrice B</span>
            <div class="flex-row-gap">
              <select id="matBRows" class="adv-select mono" aria-label="Righe B">${[2, 3, 4, 5].map((n) => `<option value="${n}" ${n === 3 ? 'selected' : ''}>${n}</option>`).join('')}</select>
              <span class="mono" style="font-size:0.8rem">×</span>
              <select id="matBCols" class="adv-select mono" aria-label="Colonne B">${[2, 3, 4, 5].map((n) => `<option value="${n}" ${n === 3 ? 'selected' : ''}>${n}</option>`).join('')}</select>
              <button type="button" data-mat-fill="B-id" class="pill-btn pill-outlined" title="Matrice Identità">I</button>
              <button type="button" data-mat-fill="B-rnd" class="pill-btn pill-outlined" title="Casuale">Rnd</button>
              <button type="button" data-mat-fill="B-zero" class="pill-btn pill-outlined" title="Azzera">0</button>
            </div>
          </div>
          <div class="matrix-scroll"><div id="matBGrid" class="mat-bracket"></div></div>
        </div>
      </div>

      <!-- Operations Bar & Result -->
      <div class="card-shell">
        <div class="pane-header flex-wrap-gap">
          <span class="pane-label">Operazioni matriciali</span>
          <button type="button" id="matSwapBtn" class="pill-btn pill-outlined">Scambia A ⇄ B</button>
        </div>

        <div class="mat-ops-wrap">
          <button type="button" data-mat-op="add" class="key key-op mat-op-btn">A + B</button>
          <button type="button" data-mat-op="sub" class="key key-op mat-op-btn">A − B</button>
          <button type="button" data-mat-op="mul" class="key key-op mat-op-btn">A × B</button>
          <button type="button" data-mat-op="det" class="key key-sci mat-op-btn">det(A)</button>
          <button type="button" data-mat-op="inv" class="key key-sci mat-op-btn">A⁻¹</button>
          <button type="button" data-mat-op="trans" class="key key-sci mat-op-btn">Aᵀ</button>
          <button type="button" data-mat-op="rref" class="key key-sci mat-op-btn">RREF(A)</button>
          <button type="button" data-mat-op="rank" class="key key-sci mat-op-btn">Rango(A)</button>
          <button type="button" data-mat-op="trace" class="key key-sci mat-op-btn">Traccia(A)</button>
          <button type="button" data-mat-op="eigen" class="key key-sci mat-op-btn">Autovalori 2×2</button>
          <div class="inline-op-group">
            <input type="text" id="matScalarVal" value="2" class="adv-input adv-input-xs mono" aria-label="Scalare k" />
            <button type="button" data-mat-op="scale" class="key key-sci mat-op-btn">k · A</button>
          </div>
          <div class="inline-op-group">
            <input type="text" id="matPowVal" value="2" class="adv-input adv-input-xs mono" aria-label="Esponente n" />
            <button type="button" data-mat-op="pow" class="key key-sci mat-op-btn">Aⁿ</button>
          </div>
        </div>

        <div id="matResultBox" class="result-stack"></div>
      </div>
    `;

    const matAGrid = document.getElementById('matAGrid');
    const matBGrid = document.getElementById('matBGrid');
    const matARows = document.getElementById('matARows');
    const matACols = document.getElementById('matACols');
    const matBRows = document.getElementById('matBRows');
    const matBCols = document.getElementById('matBCols');
    const matResultBox = document.getElementById('matResultBox');

    let lastResultMatrix = null;

    function buildMatInputs(container, prefix, rows, cols, preset) {
      container.style.gridTemplateColumns = `repeat(${cols}, minmax(56px, 1fr))`;
      const cells = [];
      for (let i = 0; i < rows; i++) {
        for (let j = 0; j < cols; j++) {
          let val = 0;
          if (preset && preset[i] && preset[i][j] !== undefined) val = preset[i][j];
          else if (preset === 'id') val = i === j ? 1 : 0;
          else if (preset === 'rnd') val = Math.floor(Math.random() * 11) - 5;
          cells.push(`<input type="text" data-mat="${prefix}-${i}-${j}" value="${val}" class="adv-input adv-input-sm mono" aria-label="${prefix}${i + 1}${j + 1}" />`);
        }
      }
      container.innerHTML = cells.join('');
    }

    function readMat(container, prefix, rows, cols) {
      const M = [];
      for (let i = 0; i < rows; i++) {
        const row = [];
        for (let j = 0; j < cols; j++) {
          row.push(parseNumericExpr(container.querySelector(`[data-mat="${prefix}-${i}-${j}"]`).value, 0));
        }
        M.push(row);
      }
      return M;
    }

    function renderMatResult(title, res, isMatrix) {
      if (!isMatrix) {
        lastResultMatrix = null;
        matResultBox.innerHTML = `
          <div class="status-banner status-success">${escHtml(title)}</div>
          <div class="root-card"><span class="root-label">${escHtml(title)}</span><span class="root-val mono">${escHtml(res)}</span></div>
        `;
        return;
      }
      lastResultMatrix = res;
      const rows = res.length, cols = res[0].length;
      const cells = [];
      for (let i = 0; i < rows; i++) {
        for (let j = 0; j < cols; j++) {
          const frac = Adv.toFraction(res[i][j]);
          cells.push(`<div class="mat-res-cell mono" title="${frac ? 'Frazione: ' + frac : ''}">${escHtml(fmt(res[i][j]))}${frac ? `<span class="cell-frac">${escHtml(frac)}</span>` : ''}</div>`);
        }
      }
      matResultBox.innerHTML = `
        <div class="pane-header flex-wrap-gap">
          <div class="status-banner status-success" style="margin:0">${escHtml(title)} (${rows}×${cols})</div>
          <button type="button" id="copyResToA" class="pill-btn pill-outlined">Copia risultato → A</button>
        </div>
        <div class="matrix-scroll">
          <div class="mat-bracket mat-res-grid" style="grid-template-columns: repeat(${cols}, minmax(64px, 1fr))">${cells.join('')}</div>
        </div>
      `;
      document.getElementById('copyResToA').addEventListener('click', () => {
        if (!lastResultMatrix) return;
        const r = lastResultMatrix.length, c = lastResultMatrix[0].length;
        if (r >= 2 && r <= 5 && c >= 2 && c <= 5) {
          matARows.value = String(r);
          matACols.value = String(c);
          buildMatInputs(matAGrid, 'A', r, c, lastResultMatrix);
        }
      });
    }

    function runMatOp(op) {
      try {
        const A = readMat(matAGrid, 'A', Number(matARows.value), Number(matACols.value));
        const B = readMat(matBGrid, 'B', Number(matBRows.value), Number(matBCols.value));
        if (op === 'add') renderMatResult('A + B', Adv.matrix.add(A, B), true);
        else if (op === 'sub') renderMatResult('A − B', Adv.matrix.sub(A, B), true);
        else if (op === 'mul') renderMatResult('A × B', Adv.matrix.mul(A, B), true);
        else if (op === 'trans') renderMatResult('Trasposta Aᵀ', Adv.matrix.transpose(A), true);
        else if (op === 'inv') renderMatResult('Inversa A⁻¹', Adv.matrix.inverse(A), true);
        else if (op === 'rref') renderMatResult('Forma ridotta RREF(A)', Adv.matrix.rref(A), true);
        else if (op === 'det') renderMatResult('Determinante det(A)', fmt(Adv.matrix.det(A)), false);
        else if (op === 'rank') renderMatResult('Rango(A)', String(Adv.matrix.rank(A)), false);
        else if (op === 'trace') renderMatResult('Traccia tr(A)', fmt(Adv.matrix.trace(A)), false);
        else if (op === 'scale') {
          const k = parseNumericExpr(document.getElementById('matScalarVal').value, 2);
          renderMatResult(`${fmt(k)} · A`, Adv.matrix.scale(A, k), true);
        } else if (op === 'pow') {
          const n = parseInt(document.getElementById('matPowVal').value, 10);
          renderMatResult(`Potenza A^${n}`, Adv.matrix.power(A, n), true);
        } else if (op === 'eigen') {
          const eig = Adv.matrix.eigenvalues2x2(A);
          const list = eig.roots.map((r, idx) => `λ${idx + 1} = ${r.text}`).join('   ·   ');
          renderMatResult('Autovalori di A (2×2)', list, false);
        }
      } catch (err) {
        matResultBox.innerHTML = `<div class="status-banner status-danger">${escHtml(err.message)}</div>`;
      }
    }

    matARows.addEventListener('change', () => buildMatInputs(matAGrid, 'A', Number(matARows.value), Number(matACols.value), 'id'));
    matACols.addEventListener('change', () => buildMatInputs(matAGrid, 'A', Number(matARows.value), Number(matACols.value), 'id'));
    matBRows.addEventListener('change', () => buildMatInputs(matBGrid, 'B', Number(matBRows.value), Number(matBCols.value), 'id'));
    matBCols.addEventListener('change', () => buildMatInputs(matBGrid, 'B', Number(matBRows.value), Number(matBCols.value), 'id'));

    root.querySelectorAll('[data-mat-fill]').forEach((b) => {
      b.addEventListener('click', () => {
        const [which, mode] = b.dataset.matFill.split('-');
        if (which === 'A') buildMatInputs(matAGrid, 'A', Number(matARows.value), Number(matACols.value), mode === 'zero' ? null : mode);
        else buildMatInputs(matBGrid, 'B', Number(matBRows.value), Number(matBCols.value), mode === 'zero' ? null : mode);
      });
    });

    document.getElementById('matSwapBtn').addEventListener('click', () => {
      const rA = Number(matARows.value), cA = Number(matACols.value);
      const rB = Number(matBRows.value), cB = Number(matBCols.value);
      const A = readMat(matAGrid, 'A', rA, cA);
      const B = readMat(matBGrid, 'B', rB, cB);
      matARows.value = String(rB); matACols.value = String(cB);
      matBRows.value = String(rA); matBCols.value = String(cA);
      buildMatInputs(matAGrid, 'A', rB, cB, B);
      buildMatInputs(matBGrid, 'B', rA, cA, A);
    });

    root.querySelectorAll('[data-mat-op]').forEach((b) => {
      b.addEventListener('click', () => runMatOp(b.dataset.matOp));
    });

    buildMatInputs(matAGrid, 'A', 3, 3, [[2, -1, 0], [1, 3, 2], [0, -2, 4]]);
    buildMatInputs(matBGrid, 'B', 3, 3, [[1, 0, 2], [-1, 2, 1], [3, 1, 0]]);
    runMatOp('mul');
  }

  /* =========================================================================
     STUDIO 3: CONVERTITORI (Basi DEC/BIN/HEX/OCT · Angoli · Unità)
     ========================================================================= */
  function initConvertersStudio() {
    const root = document.getElementById('studioConverters');
    if (!root) return;

    root.innerHTML = `
      <div class="studio-subbar">
        <div class="seg-track" role="tablist">
          <button type="button" data-conv-sub="bases" class="seg-btn is-active">Basi (DEC · BIN · HEX · OCT)</button>
          <button type="button" data-conv-sub="angles" class="seg-btn">Angoli (DEG · RAD · GRAD · DMS)</button>
          <button type="button" data-conv-sub="units" class="seg-btn">Unità Fisiche</button>
        </div>
      </div>

      <!-- SUB-PANE A: NUMBER BASES + BITWISE -->
      <div data-conv-pane="bases" class="sub-pane is-active">
        <div class="adv-grid-2">
          <div class="card-shell">
            <div class="pane-header flex-wrap-gap">
              <span class="pane-label">Conversione istantanea tra basi</span>
              <div class="angle-group">
                <button type="button" data-bitw="8" class="pill-btn">8-bit</button>
                <button type="button" data-bitw="16" class="pill-btn">16-bit</button>
                <button type="button" data-bitw="32" class="pill-btn is-active">32-bit</button>
                <button type="button" data-bitw="64" class="pill-btn">64-bit</button>
              </div>
            </div>

            <div class="stack-gap">
              <label class="field-box">
                <span class="field-label">Decimale (Base 10)</span>
                <input type="text" id="baseDec" value="255" class="adv-input mono" autocomplete="off" spellcheck="false" />
              </label>
              <label class="field-box">
                <span class="field-label">Binario (Base 2)</span>
                <input type="text" id="baseBin" value="1111 1111" class="adv-input mono" autocomplete="off" spellcheck="false" />
              </label>
              <label class="field-box">
                <span class="field-label">Esadecimale (Base 16)</span>
                <input type="text" id="baseHex" value="FF" class="adv-input mono" autocomplete="off" spellcheck="false" />
              </label>
              <label class="field-box">
                <span class="field-label">Ottale (Base 8)</span>
                <input type="text" id="baseOct" value="377" class="adv-input mono" autocomplete="off" spellcheck="false" />
              </label>
            </div>

            <div class="preset-row">
              <button type="button" data-base-ex="255" class="pill-btn pill-outlined mono">255</button>
              <button type="button" data-base-ex="42.625" class="pill-btn pill-outlined mono">42.625</button>
              <button type="button" data-base-ex="-42" class="pill-btn pill-outlined mono">−42</button>
              <button type="button" data-base-ex="65535" class="pill-btn pill-outlined mono">65535</button>
              <button type="button" data-base-ex="3735928559" class="pill-btn pill-outlined mono">0xDEADBEEF</button>
            </div>

            <div id="baseError" class="result-stack"></div>
            <div id="twosCompBox" class="metrics-grid"></div>
          </div>

          <div class="card-shell">
            <div class="pane-header">
              <span class="pane-label">Calcolatrice Bitwise</span>
              <div class="angle-group">
                <button type="button" data-bw-base="10" class="pill-btn is-active">DEC</button>
                <button type="button" data-bw-base="16" class="pill-btn">HEX</button>
                <button type="button" data-bw-base="2" class="pill-btn">BIN</button>
              </div>
            </div>

            <div class="stack-gap">
              <label class="field-box">
                <span class="field-label">Operando A</span>
                <input type="text" id="bwA" value="240" class="adv-input mono" />
              </label>
              <div class="preset-row">
                <button type="button" data-bw-op="AND" class="key key-op mat-op-btn is-toggle-on">AND (&amp;)</button>
                <button type="button" data-bw-op="OR" class="key key-sci mat-op-btn">OR (|)</button>
                <button type="button" data-bw-op="XOR" class="key key-sci mat-op-btn">XOR (^)</button>
                <button type="button" data-bw-op="NOT" class="key key-sci mat-op-btn">NOT (~A)</button>
                <button type="button" data-bw-op="SHL" class="key key-sci mat-op-btn">A &lt;&lt; B</button>
                <button type="button" data-bw-op="SHR" class="key key-sci mat-op-btn">A &gt;&gt; B</button>
              </div>
              <label class="field-box" id="bwBWrap">
                <span class="field-label">Operando B</span>
                <input type="text" id="bwB" value="170" class="adv-input mono" />
              </label>
            </div>

            <div id="bwResult" class="metrics-grid"></div>
          </div>
        </div>
      </div>

      <!-- SUB-PANE B: ANGLES + UNIT CIRCLE -->
      <div data-conv-pane="angles" class="sub-pane">
        <div class="adv-grid-2">
          <div class="card-shell">
            <div class="pane-header">
              <span class="pane-label">Trasformazione Angoli</span>
              <span id="anglePiBadge" class="mini-tag mono">π/4 rad</span>
            </div>

            <div class="stack-gap">
              <label class="field-box">
                <span class="field-label">Gradi sessagesimali (DEG °)</span>
                <input type="text" id="angDeg" value="45" class="adv-input mono" />
              </label>
              <label class="field-box">
                <span class="field-label">Radianti (RAD — accetta anche es. pi/3, 2π/5)</span>
                <input type="text" id="angRad" value="0.7853981634" class="adv-input mono" />
              </label>
              <div class="adv-grid-2-tight">
                <label class="field-box">
                  <span class="field-label">Gradienti (GRAD / gon)</span>
                  <input type="text" id="angGrad" value="50" class="adv-input mono" />
                </label>
                <label class="field-box">
                  <span class="field-label">Giri (Turns)</span>
                  <input type="text" id="angTurn" value="0.125" class="adv-input mono" />
                </label>
              </div>
              <div class="field-box">
                <span class="field-label">Gradi · Primi · Secondi (DMS)</span>
                <div class="dms-row">
                  <input type="number" id="dmsD" value="45" class="adv-input adv-input-sm mono" aria-label="Gradi" /><span class="mono">°</span>
                  <input type="number" id="dmsM" value="0" class="adv-input adv-input-sm mono" aria-label="Primi" /><span class="mono">′</span>
                  <input type="number" id="dmsS" value="0" step="any" class="adv-input adv-input-sm mono" aria-label="Secondi" /><span class="mono">″</span>
                </div>
              </div>
            </div>

            <div class="preset-row">
              ${[0, 30, 45, 60, 90, 120, 135, 180, 270, 360].map((d) => `<button type="button" data-ang-preset="${d}" class="pill-btn pill-outlined mono">${d}°</button>`).join('')}
            </div>
          </div>

          <div class="card-shell">
            <div class="pane-header flex-wrap-gap">
              <span class="pane-label">Cerchio Goniometrico interattivo</span>
              <span id="angQuadBadge" class="mini-tag">I quadrante</span>
            </div>
            <div id="angCanvasWrap" class="canvas-wrap canvas-wrap-graph">
              <canvas id="angCanvas" style="cursor:grab"></canvas>
            </div>
            <div id="angTrigGrid" class="metrics-grid"></div>
          </div>
        </div>
      </div>

      <!-- SUB-PANE C: PHYSICAL UNITS -->
      <div data-conv-pane="units" class="sub-pane">
        <div class="card-shell">
          <div class="preset-row" id="unitCatPills">
            ${Object.entries(Adv.UNIT_CATEGORIES).map(([k, v], i) => `<button type="button" data-ucat="${k}" class="pill-btn pill-outlined ${i === 0 ? 'is-active' : ''}">${v.name}</button>`).join('')}
          </div>

          <div class="unit-conv-row">
            <div class="field-box" style="flex:1">
              <span class="field-label">Valore</span>
              <input type="text" id="unitValInput" value="1" class="adv-input mono" />
            </div>
            <div class="field-box" style="flex:1">
              <span class="field-label">Da</span>
              <select id="unitFromSel" class="adv-select"></select>
            </div>
            <button type="button" id="unitSwapBtn" class="key key-sci" style="height:40px;padding:0 12px;align-self:end" title="Inverti unità">⇄</button>
            <div class="field-box" style="flex:1">
              <span class="field-label">A</span>
              <select id="unitToSel" class="adv-select"></select>
            </div>
          </div>

          <div id="unitMainOut" class="formula-banner mono"></div>
          <div id="unitAllGrid" class="metrics-grid"></div>
        </div>
      </div>
    `;

    setupSubTabs(root, 'data-conv-sub', 'data-conv-pane');

    /* --- Base Converter Logic --- */
    let bitWidth = 32;
    let lastBaseSource = 10;
    const baseDec = document.getElementById('baseDec');
    const baseBin = document.getElementById('baseBin');
    const baseHex = document.getElementById('baseHex');
    const baseOct = document.getElementById('baseOct');
    const baseError = document.getElementById('baseError');
    const twosCompBox = document.getElementById('twosCompBox');

    function syncBases(raw, fromBase, skipInput) {
      lastBaseSource = fromBase;
      try {
        const res = Adv.convertBases(raw, fromBase, bitWidth);
        baseError.innerHTML = '';
        if (!res) {
          twosCompBox.innerHTML = '';
          return;
        }
        if (skipInput !== baseDec) baseDec.value = res.dec;
        if (skipInput !== baseBin) baseBin.value = res.binGrouped;
        if (skipInput !== baseHex) baseHex.value = res.hexGrouped;
        if (skipInput !== baseOct) baseOct.value = res.oct;

        const tiles = [
          { lbl: 'Bit significativi', val: `${res.bitCount} bit` },
        ];
        if (res.twosCompHex) {
          tiles.push({ lbl: `Complemento a 2 (${bitWidth}-bit HEX)`, val: '0x' + res.twosCompHex });
          tiles.push({ lbl: `Complemento a 2 (${bitWidth}-bit BIN)`, val: res.twosCompBin });
        }
        twosCompBox.innerHTML = tiles.map((t) => `
          <div class="metric-tile"><span class="metric-lbl">${escHtml(t.lbl)}</span><span class="metric-val mono">${escHtml(t.val)}</span></div>
        `).join('');
      } catch (err) {
        baseError.innerHTML = `<div class="status-banner status-danger">${escHtml(err.message)}</div>`;
      }
    }

    baseDec.addEventListener('input', () => syncBases(baseDec.value, 10, baseDec));
    baseBin.addEventListener('input', () => syncBases(baseBin.value, 2, baseBin));
    baseHex.addEventListener('input', () => syncBases(baseHex.value, 16, baseHex));
    baseOct.addEventListener('input', () => syncBases(baseOct.value, 8, baseOct));

    root.querySelectorAll('[data-bitw]').forEach((b) => {
      b.addEventListener('click', () => {
        bitWidth = Number(b.dataset.bitw);
        root.querySelectorAll('[data-bitw]').forEach((x) => x.classList.toggle('is-active', Number(x.dataset.bitw) === bitWidth));
        const src = lastBaseSource === 2 ? baseBin.value : lastBaseSource === 16 ? baseHex.value : lastBaseSource === 8 ? baseOct.value : baseDec.value;
        syncBases(src, lastBaseSource, null);
        runBitwise();
      });
    });

    root.querySelectorAll('[data-base-ex]').forEach((b) => {
      b.addEventListener('click', () => {
        baseDec.value = b.dataset.baseEx;
        syncBases(baseDec.value, 10, null);
      });
    });

    /* --- Bitwise Logic --- */
    let bwBase = 10;
    let bwOp = 'AND';
    const bwA = document.getElementById('bwA');
    const bwB = document.getElementById('bwB');
    const bwBWrap = document.getElementById('bwBWrap');
    const bwResult = document.getElementById('bwResult');

    function runBitwise() {
      bwBWrap.style.display = bwOp === 'NOT' ? 'none' : 'flex';
      try {
        const r = Adv.bitwiseCalc(bwA.value, bwB.value, bwOp, bwBase, bitWidth);
        bwResult.innerHTML = `
          <div class="metric-tile"><span class="metric-lbl">DEC (${bitWidth}-bit)</span><span class="metric-val mono">${escHtml(r.dec)}</span></div>
          <div class="metric-tile"><span class="metric-lbl">HEX</span><span class="metric-val mono">${escHtml(r.hex)}</span></div>
          <div class="metric-tile"><span class="metric-lbl">OCT</span><span class="metric-val mono">${escHtml(r.oct)}</span></div>
          <div class="metric-tile"><span class="metric-lbl">BIN</span><span class="metric-val mono">${escHtml(r.bin)}</span></div>
        `;
      } catch (err) {
        bwResult.innerHTML = `<div class="status-banner status-danger" style="grid-column:1/-1">${escHtml(err.message)}</div>`;
      }
    }

    root.querySelectorAll('[data-bw-base]').forEach((b) => {
      b.addEventListener('click', () => {
        bwBase = Number(b.dataset.bwBase);
        root.querySelectorAll('[data-bw-base]').forEach((x) => x.classList.toggle('is-active', Number(x.dataset.bwBase) === bwBase));
        runBitwise();
      });
    });
    root.querySelectorAll('[data-bw-op]').forEach((b) => {
      b.addEventListener('click', () => {
        bwOp = b.dataset.bwOp;
        root.querySelectorAll('[data-bw-op]').forEach((x) => {
          const active = x.dataset.bwOp === bwOp;
          x.classList.toggle('is-toggle-on', active);
          x.classList.toggle('key-op', active);
          x.classList.toggle('key-sci', !active);
        });
        runBitwise();
      });
    });
    bwA.addEventListener('input', runBitwise);
    bwB.addEventListener('input', runBitwise);

    /* --- Angle Converter + Unit Circle Logic --- */
    let currentAngle = Adv.convertAngle(45, 'DEG');
    const angDeg = document.getElementById('angDeg');
    const angRad = document.getElementById('angRad');
    const angGrad = document.getElementById('angGrad');
    const angTurn = document.getElementById('angTurn');
    const dmsD = document.getElementById('dmsD');
    const dmsM = document.getElementById('dmsM');
    const dmsS = document.getElementById('dmsS');
    const anglePiBadge = document.getElementById('anglePiBadge');
    const angQuadBadge = document.getElementById('angQuadBadge');
    const angTrigGrid = document.getElementById('angTrigGrid');
    const angCanvas = document.getElementById('angCanvas');
    const angCanvasWrap = document.getElementById('angCanvasWrap');
    let angDragging = false;

    function drawUnitCircle() {
      const C = window.SciChart;
      const hi = C.setupHiDPI(angCanvas, angCanvasWrap);
      if (!hi) return;
      const { ctx, w, h } = hi;
      const pal = C.getPalette();

      const cx = w / 2;
      const cy = h / 2 + 12;
      const R = Math.max(46, Math.min(w * 0.34, (h - 70) * 0.44));
      const rad = currentAngle.rad;
      const normRad = (currentAngle.normDeg * Math.PI) / 180;
      const cosV = Math.cos(rad);
      const sinV = Math.sin(rad);
      const px = cx + R * cosV;
      const py = cy - R * sinV;

      // Subtle 45° radial guidelines
      ctx.save();
      ctx.strokeStyle = pal.grid;
      ctx.globalAlpha = 0.4;
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 4]);
      for (let d = 0; d < 180; d += 45) {
        const a = (d * Math.PI) / 180;
        ctx.beginPath();
        ctx.moveTo(cx - R * Math.cos(a), cy + R * Math.sin(a));
        ctx.lineTo(cx + R * Math.cos(a), cy - R * Math.sin(a));
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;

      // Axes with arrowheads
      C.drawArrow(ctx, cx - R - 28, cy, cx + R + 32, cy, pal.border, 1.3, 8);
      C.drawArrow(ctx, cx, cy + R + 24, cx, cy - R - 28, pal.border, 1.3, 8);

      // Protractor tick marks every 15° around unit circle
      for (let d = 0; d < 360; d += 15) {
        const a = (d * Math.PI) / 180;
        const major = d % 45 === 0;
        const rIn = R - (major ? 6 : 3);
        const rOut = R + (major ? 4 : 2);
        ctx.strokeStyle = major ? pal.muted : pal.grid;
        ctx.lineWidth = major ? 1.4 : 1;
        ctx.beginPath();
        ctx.moveTo(cx + rIn * Math.cos(a), cy - rIn * Math.sin(a));
        ctx.lineTo(cx + rOut * Math.cos(a), cy - rOut * Math.sin(a));
        ctx.stroke();
      }

      // Unit circle rim
      ctx.strokeStyle = pal.muted;
      ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();

      // Right triangle soft fill
      ctx.fillStyle = pal.primary;
      ctx.globalAlpha = 0.08;
      ctx.beginPath();
      ctx.moveTo(cx, cy); ctx.lineTo(px, cy); ctx.lineTo(px, py); ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;

      // Angle sector arc
      if (currentAngle.normDeg > 0.2) {
        ctx.fillStyle = pal.primary;
        ctx.globalAlpha = 0.18;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, R * 0.3, 0, -normRad, true);
        ctx.closePath();
        ctx.fill();
        ctx.globalAlpha = 1;

        ctx.strokeStyle = pal.primary;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(cx, cy, R * 0.3, 0, -normRad, true);
        ctx.stroke();
      }

      // Tangent line at x = +1 when |tan| <= 2.4
      if (currentAngle.tan !== null && Math.abs(currentAngle.tan) <= 2.4) {
        const tx = cx + R;
        const ty = cy - R * currentAngle.tan;
        ctx.save();
        ctx.strokeStyle = pal.warning;
        ctx.globalAlpha = 0.45;
        ctx.lineWidth = 1.2;
        ctx.setLineDash([4, 4]);
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(tx, ty); ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;
        ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.moveTo(tx, cy); ctx.lineTo(tx, ty); ctx.stroke();
        ctx.fillStyle = pal.warning;
        ctx.beginPath(); ctx.arc(tx, ty, 3.8, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      // Right angle marker at (px, cy)
      if (Math.abs(cosV) > 0.14 && Math.abs(sinV) > 0.14) {
        const sq = 8;
        const sx = cosV > 0 ? -sq : sq;
        const sy = sinV > 0 ? -sq : sq;
        ctx.strokeStyle = pal.muted;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(px + sx, cy); ctx.lineTo(px + sx, cy + sy); ctx.lineTo(px, cy + sy);
        ctx.stroke();
      }

      // cos(θ) horizontal leg
      ctx.strokeStyle = pal.success;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(px, cy); ctx.stroke();

      // sin(θ) vertical leg
      ctx.strokeStyle = pal.danger;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(px, cy); ctx.lineTo(px, py); ctx.stroke();

      // Radius vector r = 1
      C.drawArrow(ctx, cx, cy, px, py, pal.primary, 2.6, 9);

      // Interactive draggable handle
      ctx.fillStyle = pal.primary;
      ctx.strokeStyle = pal.card;
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(px, py, 6.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

      // Cardinal angle labels (>= 12px)
      ctx.font = '600 12px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillStyle = pal.muted;
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left'; ctx.fillText('0°', cx + R + 10, cy - 12);
      ctx.textAlign = 'center'; ctx.fillText('90° (π/2)', cx, cy - R - 18);
      ctx.textAlign = 'right'; ctx.fillText('180° (π)', cx - R - 10, cy - 12);
      ctx.textAlign = 'center'; ctx.fillText('270°', cx, cy + R + 16);
      ctx.restore();

      // Floating HUD & Legend
      const angleLabel = `θ = ${fmt(currentAngle.deg, 1)}°` + (currentAngle.exactPi ? ` (${currentAngle.exactPi})` : '');
      C.drawPill(ctx, `${angleLabel} · Trascina`, 96, 18, { bounds: { minX: 8, maxX: w - 8, minY: 4, maxY: 34 } });
      C.drawLegend(ctx, [
        { label: `cos ${fmt(currentAngle.cos, 2)}`, color: pal.success },
        { label: `sin ${fmt(currentAngle.sin, 2)}`, color: pal.danger },
        { label: 'tan', color: pal.warning },
      ], w);
    }

    window.SciChart.observeCanvas(angCanvasWrap, drawUnitCircle);

    function setAngleFromPointer(e) {
      const rect = angCanvas.getBoundingClientRect();
      const x = e.clientX - rect.left - rect.width / 2;
      const y = -(e.clientY - rect.top - (rect.height / 2 + 12));
      let deg = (Math.atan2(y, x) * 180) / Math.PI;
      if (deg < 0) deg += 360;
      // Gentle snap within 1.5° of multiples of 15°
      const nearest15 = Math.round(deg / 15) * 15;
      if (Math.abs(deg - nearest15) < 1.8) deg = nearest15 % 360;
      updateAngleUI(Adv.convertAngle(Math.round(deg * 10) / 10, 'DEG'), null);
    }
    angCanvas.addEventListener('pointerdown', (e) => {
      angDragging = true;
      angCanvas.style.cursor = 'grabbing';
      angCanvas.setPointerCapture(e.pointerId);
      setAngleFromPointer(e);
    });
    angCanvas.addEventListener('pointermove', (e) => { if (angDragging) setAngleFromPointer(e); });
    angCanvas.addEventListener('pointerup', () => { angDragging = false; angCanvas.style.cursor = 'grab'; });
    angCanvas.addEventListener('pointercancel', () => { angDragging = false; angCanvas.style.cursor = 'grab'; });

    function updateAngleUI(angObj, skipEl) {
      currentAngle = angObj;
      if (skipEl !== angDeg) angDeg.value = fmt(angObj.deg);
      if (skipEl !== angRad) angRad.value = fmt(angObj.rad);
      if (skipEl !== angGrad) angGrad.value = fmt(angObj.grad);
      if (skipEl !== angTurn) angTurn.value = fmt(angObj.turns);
      if (skipEl !== 'dms') {
        dmsD.value = String(angObj.dms.sign < 0 ? -angObj.dms.d : angObj.dms.d);
        dmsM.value = String(angObj.dms.m);
        dmsS.value = String(angObj.dms.s);
      }

      anglePiBadge.textContent = angObj.exactPi ? `${angObj.exactPi} rad` : `${fmt(angObj.rad, 4)} rad`;
      angQuadBadge.textContent = `${angObj.quadrant} (${fmt(angObj.normDeg)}°)`;
      angTrigGrid.innerHTML = `
        <div class="metric-tile"><span class="metric-lbl">sin(θ)</span><span class="metric-val mono">${escHtml(fmt(angObj.sin))}</span></div>
        <div class="metric-tile"><span class="metric-lbl">cos(θ)</span><span class="metric-val mono">${escHtml(fmt(angObj.cos))}</span></div>
        <div class="metric-tile"><span class="metric-lbl">tan(θ)</span><span class="metric-val mono">${angObj.tan === null ? 'Indefinita' : escHtml(fmt(angObj.tan))}</span></div>
        <div class="metric-tile"><span class="metric-lbl">DMS</span><span class="metric-val mono">${escHtml(angObj.dms.text)}</span></div>
      `;
      drawUnitCircle();
    }

    angDeg.addEventListener('input', () => { try { updateAngleUI(Adv.convertAngle(parseNumericExpr(angDeg.value, 0), 'DEG'), angDeg); } catch {} });
    angRad.addEventListener('input', () => { try { updateAngleUI(Adv.convertAngle(parseNumericExpr(angRad.value, 0), 'RAD'), angRad); } catch {} });
    angGrad.addEventListener('input', () => { try { updateAngleUI(Adv.convertAngle(parseNumericExpr(angGrad.value, 0), 'GRAD'), angGrad); } catch {} });
    angTurn.addEventListener('input', () => { try { updateAngleUI(Adv.convertAngle(parseNumericExpr(angTurn.value, 0), 'TURN'), angTurn); } catch {} });
    [dmsD, dmsM, dmsS].forEach((el) => {
      el.addEventListener('input', () => {
        const d = Number(dmsD.value) || 0;
        const m = Math.abs(Number(dmsM.value) || 0);
        const s = Math.abs(Number(dmsS.value) || 0);
        const sign = d < 0 ? -1 : 1;
        const decDeg = sign * (Math.abs(d) + m / 60 + s / 3600);
        updateAngleUI(Adv.convertAngle(decDeg, 'DEG'), 'dms');
      });
    });
    root.querySelectorAll('[data-ang-preset]').forEach((b) => {
      b.addEventListener('click', () => updateAngleUI(Adv.convertAngle(Number(b.dataset.angPreset), 'DEG'), null));
    });

    /* --- Physical Units Logic --- */
    let activeUnitCat = 'length';
    const unitValInput = document.getElementById('unitValInput');
    const unitFromSel = document.getElementById('unitFromSel');
    const unitToSel = document.getElementById('unitToSel');
    const unitMainOut = document.getElementById('unitMainOut');
    const unitAllGrid = document.getElementById('unitAllGrid');

    function populateUnitSelects() {
      const cat = Adv.UNIT_CATEGORIES[activeUnitCat];
      const entries = Object.entries(cat.units);
      const opts = entries.map(([k, u]) => `<option value="${k}">${u.label}</option>`).join('');
      unitFromSel.innerHTML = opts;
      unitToSel.innerHTML = opts;
      if (entries.length > 1) unitToSel.value = entries[1][0];
      updateUnitConversion();
    }

    function updateUnitConversion() {
      try {
        const val = parseNumericExpr(unitValInput.value, 0);
        const cat = Adv.UNIT_CATEGORIES[activeUnitCat];
        const fk = unitFromSel.value, tk = unitToSel.value;
        const out = Adv.convertUnit(val, activeUnitCat, fk, tk);
        unitMainOut.textContent = `${fmt(val)} ${fk} = ${fmt(out)} ${tk}`;
        unitAllGrid.innerHTML = Object.entries(cat.units).map(([k, u]) => `
          <div class="metric-tile">
            <span class="metric-lbl">${escHtml(u.label)}</span>
            <span class="metric-val mono">${escHtml(fmt(Adv.convertUnit(val, activeUnitCat, fk, k)))}</span>
          </div>
        `).join('');
      } catch (err) {
        unitMainOut.textContent = err.message;
      }
    }

    root.querySelectorAll('[data-ucat]').forEach((b) => {
      b.addEventListener('click', () => {
        activeUnitCat = b.dataset.ucat;
        root.querySelectorAll('[data-ucat]').forEach((x) => x.classList.toggle('is-active', x.dataset.ucat === activeUnitCat));
        populateUnitSelects();
      });
    });
    unitValInput.addEventListener('input', updateUnitConversion);
    unitFromSel.addEventListener('change', updateUnitConversion);
    unitToSel.addEventListener('change', updateUnitConversion);
    document.getElementById('unitSwapBtn').addEventListener('click', () => {
      const tmp = unitFromSel.value;
      unitFromSel.value = unitToSel.value;
      unitToSel.value = tmp;
      updateUnitConversion();
    });

    syncBases('255', 10, null);
    runBitwise();
    updateAngleUI(Adv.convertAngle(45, 'DEG'), null);
    populateUnitSelects();
  }

  /* =========================================================================
     STUDIO 4: AVANZATE (Analisi · Complessi · Statistica · Teoria dei Numeri)
     ========================================================================= */
  function initAdvancedStudio() {
    const root = document.getElementById('studioAdvanced');
    if (!root) return;

    root.innerHTML = `
      <div class="studio-subbar">
        <div class="seg-track" role="tablist">
          <button type="button" data-adv-sub="complex" class="seg-btn is-active">Numeri Complessi</button>
          <button type="button" data-adv-sub="stats" class="seg-btn">Statistica &amp; Regressione</button>
          <button type="button" data-adv-sub="num" class="seg-btn">Teoria dei Numeri</button>
        </div>
      </div>

      <!-- SUB-PANE A: NUMERICAL CALCULUS (kept hidden; full suite lives in Analisi 1-4) -->
      <div data-adv-pane="calc" class="sub-pane" style="display:none">
        <div class="card-shell">
          <div class="pane-header flex-wrap-gap">
            <div class="angle-group">
              <button type="button" data-calcm="deriv" class="pill-btn is-active">Derivata f′(x₀)</button>
              <button type="button" data-calcm="integ" class="pill-btn">Integrale ∫ f(x)dx</button>
              <button type="button" data-calcm="roots" class="pill-btn">Zeri f(x) = 0</button>
              <button type="button" data-calcm="sum" class="pill-btn">Sommatoria ∑</button>
              <button type="button" data-calcm="prod" class="pill-btn">Produttoria ∏</button>
            </div>
            <div class="angle-group">
              <button type="button" data-calca="RAD" class="pill-btn is-active">RAD</button>
              <button type="button" data-calca="DEG" class="pill-btn">DEG</button>
            </div>
          </div>

          <div class="adv-grid-2-tight">
            <label class="field-box">
              <span class="field-label" id="calcFnLabel">Funzione f(x)</span>
              <input type="text" id="calcFnInput" value="sin(x) + x^2" class="adv-input mono" />
            </label>
            <div id="calcParamsWrap" class="adv-grid-2-tight"></div>
          </div>

          <div class="action-row">
            <button type="button" id="calcRunBtn" class="key key-eq adv-btn-primary">Calcola</button>
            <button type="button" data-calc-ex="deriv|x^3 - 3x|2" class="pill-btn pill-outlined mono">d/dx (x³−3x) in 2</button>
            <button type="button" data-calc-ex="integ|sin(x)|0|pi" class="pill-btn pill-outlined mono">∫₀^π sin(x)dx</button>
            <button type="button" data-calc-ex="roots|cos(x) - x|0|2" class="pill-btn pill-outlined mono">cos(x) = x</button>
            <button type="button" data-calc-ex="sum|1/k^2|1|100" class="pill-btn pill-outlined mono">∑ 1/k² (1..100)</button>
          </div>

          <div id="calcResultBox" class="result-stack"></div>
        </div>
      </div>

      <!-- SUB-PANE B: COMPLEX NUMBERS -->
      <div data-adv-pane="complex" class="sub-pane is-active">
        <div class="adv-grid-2">
          <div class="card-shell">
            <span class="pane-label">Operazioni in ℂ (a + bi)</span>
            <div class="stack-gap">
              <div class="field-box">
                <span class="field-label">z₁ = a₁ + b₁i</span>
                <div class="dms-row">
                  <input type="text" id="z1Re" value="3" class="adv-input mono" aria-label="Re(z1)" />
                  <span class="mono">+</span>
                  <input type="text" id="z1Im" value="4" class="adv-input mono" aria-label="Im(z1)" />
                  <span class="mono">i</span>
                </div>
              </div>
              <div class="field-box">
                <span class="field-label">z₂ = a₂ + b₂i</span>
                <div class="dms-row">
                  <input type="text" id="z2Re" value="1" class="adv-input mono" aria-label="Re(z2)" />
                  <span class="mono">+</span>
                  <input type="text" id="z2Im" value="-2" class="adv-input mono" aria-label="Im(z2)" />
                  <span class="mono">i</span>
                </div>
              </div>
              <div class="preset-row">
                <button type="button" data-cop="add" class="key key-op mat-op-btn is-toggle-on">z₁ + z₂</button>
                <button type="button" data-cop="sub" class="key key-sci mat-op-btn">z₁ − z₂</button>
                <button type="button" data-cop="mul" class="key key-sci mat-op-btn">z₁ · z₂</button>
                <button type="button" data-cop="div" class="key key-sci mat-op-btn">z₁ / z₂</button>
                <button type="button" data-cop="sqrt" class="key key-sci mat-op-btn">√z₁</button>
                <button type="button" data-cop="conj" class="key key-sci mat-op-btn">z̄₁</button>
                <div class="inline-op-group">
                  <input type="text" id="zPowN" value="2" class="adv-input adv-input-xs mono" aria-label="Esponente n" />
                  <button type="button" data-cop="pow" class="key key-sci mat-op-btn">z₁ⁿ</button>
                </div>
              </div>
            </div>
            <div id="complexResultBox" class="result-stack"></div>
          </div>

          <div class="card-shell">
            <div class="pane-header">
              <span class="pane-label">Piano di Argand-Gauss</span>
              <span class="mini-tag mono">Vettori &amp; coordinate polari</span>
            </div>
            <div id="argandWrap" class="canvas-wrap canvas-wrap-graph">
              <canvas id="argandCanvas"></canvas>
            </div>
            <div id="complexPolarGrid" class="metrics-grid"></div>
          </div>
        </div>
      </div>

      <!-- SUB-PANE C: STATISTICS & LINEAR REGRESSION -->
      <div data-adv-pane="stats" class="sub-pane">
        <div class="adv-grid-2">
          <div class="card-shell">
            <div class="pane-header">
              <span class="pane-label">Statistica descrittiva</span>
              <button type="button" id="statsSampleBtn" class="pill-btn pill-outlined">Dati esempio</button>
            </div>
            <label class="field-box">
              <span class="field-label">Valori separati da virgola, spazio o a capo</span>
              <textarea id="statsInput" rows="3" class="adv-textarea mono">12, 15, 18, 18, 22, 25, 29, 31</textarea>
            </label>
            <div id="statsGrid" class="metrics-grid"></div>
          </div>

          <div class="card-shell">
            <div class="pane-header">
              <span class="pane-label">Regressione Lineare (y = mx + q)</span>
              <button type="button" id="regSampleBtn" class="pill-btn pill-outlined">Coppie esempio</button>
            </div>
            <label class="field-box">
              <span class="field-label">Coppie x, y (una per riga)</span>
              <textarea id="regInput" rows="5" class="adv-textarea mono">1, 2.1
2, 3.9
3, 6.2
4, 8.1
5, 9.8</textarea>
            </label>
            <div id="regOut" class="result-stack"></div>
          </div>
        </div>
      </div>

      <!-- SUB-PANE D: NUMBER THEORY -->
      <div data-adv-pane="num" class="sub-pane">
        <div class="adv-grid-2">
          <div class="card-shell">
            <span class="pane-label">Scomposizione in fattori primi &amp; Primalità</span>
            <div class="plot-form">
              <input type="text" id="primeInput" value="360" class="adv-input mono" style="flex:1" aria-label="Numero intero" />
              <button type="button" id="primeRunBtn" class="key key-eq adv-btn-primary">Analizza</button>
            </div>
            <div class="preset-row">
              ${[360, 1024, 7919, 123456, 999983].map((n) => `<button type="button" data-prime-ex="${n}" class="pill-btn pill-outlined mono">${n}</button>`).join('')}
            </div>
            <div id="primeResultBox" class="result-stack"></div>
          </div>

          <div class="card-shell">
            <span class="pane-label">MCD (Massimo Comun Divisore) &amp; mcm</span>
            <label class="field-box">
              <span class="field-label">Inserisci 2 o più interi separati da virgola</span>
              <input type="text" id="gcdInput" value="48, 180, 72" class="adv-input mono" />
            </label>
            <div id="gcdResultBox" class="metrics-grid"></div>
          </div>
        </div>
      </div>
    `;

    setupSubTabs(root, 'data-adv-sub', 'data-adv-pane');

    /* --- Calculus Logic --- */
    let calcMode = 'deriv';
    let calcAngle = 'RAD';
    const calcFnInput = document.getElementById('calcFnInput');
    const calcFnLabel = document.getElementById('calcFnLabel');
    const calcParamsWrap = document.getElementById('calcParamsWrap');
    const calcResultBox = document.getElementById('calcResultBox');

    function renderCalcParams(aDef, bDef) {
      if (calcMode === 'deriv') {
        calcFnLabel.textContent = 'Funzione f(x)';
        calcParamsWrap.innerHTML = `
          <label class="field-box" style="grid-column:1/-1">
            <span class="field-label">Punto x₀</span>
            <input type="text" id="calcParamA" value="${aDef !== undefined ? aDef : '1'}" class="adv-input mono" />
          </label>
        `;
      } else if (calcMode === 'integ' || calcMode === 'roots') {
        calcFnLabel.textContent = 'Funzione f(x)';
        calcParamsWrap.innerHTML = `
          <label class="field-box">
            <span class="field-label">Estremo inferiore a</span>
            <input type="text" id="calcParamA" value="${aDef !== undefined ? aDef : '0'}" class="adv-input mono" />
          </label>
          <label class="field-box">
            <span class="field-label">Estremo superiore b</span>
            <input type="text" id="calcParamB" value="${bDef !== undefined ? bDef : 'pi'}" class="adv-input mono" />
          </label>
        `;
      } else {
        calcFnLabel.textContent = 'Termine generale f(k)';
        calcParamsWrap.innerHTML = `
          <label class="field-box">
            <span class="field-label">Indice iniziale k =</span>
            <input type="text" id="calcParamA" value="${aDef !== undefined ? aDef : '1'}" class="adv-input mono" />
          </label>
          <label class="field-box">
            <span class="field-label">Indice finale n =</span>
            <input type="text" id="calcParamB" value="${bDef !== undefined ? bDef : '10'}" class="adv-input mono" />
          </label>
        `;
      }
    }

    function runCalculus() {
      try {
        const expr = calcFnInput.value.trim();
        const a = parseNumericExpr(document.getElementById('calcParamA').value, 0);
        if (calcMode === 'deriv') {
          const d = Adv.derivative(expr, a, calcAngle);
          calcResultBox.innerHTML = `
            <div class="metrics-grid">
              <div class="metric-tile"><span class="metric-lbl">f(${escHtml(fmt(a))})</span><span class="metric-val mono">${escHtml(fmt(d.fx0))}</span></div>
              <div class="metric-tile"><span class="metric-lbl">Derivata prima f′(${escHtml(fmt(a))})</span><span class="metric-val mono">${escHtml(fmt(d.first))}</span></div>
              <div class="metric-tile"><span class="metric-lbl">Derivata seconda f″(${escHtml(fmt(a))})</span><span class="metric-val mono">${escHtml(fmt(d.second))}</span></div>
            </div>
          `;
        } else if (calcMode === 'integ') {
          const b = parseNumericExpr(document.getElementById('calcParamB').value, 1);
          const val = Adv.integrate(expr, a, b, calcAngle);
          calcResultBox.innerHTML = `
            <div class="root-card">
              <span class="root-label">Integrale definito ∫[${fmt(a)}, ${fmt(b)}] f(x) dx</span>
              <span class="root-val mono">${escHtml(fmt(val))}</span>
              ${Adv.toFraction(val) ? `<span class="root-frac mono">≈ ${escHtml(Adv.toFraction(val))}</span>` : ''}
            </div>
          `;
        } else if (calcMode === 'roots') {
          const b = parseNumericExpr(document.getElementById('calcParamB').value, 5);
          const rts = Adv.findRoots(expr, a, b, calcAngle);
          if (!rts.length) {
            calcResultBox.innerHTML = `<div class="status-banner status-primary">Nessuno zero trovato nell'intervallo [${fmt(a)}, ${fmt(b)}]</div>`;
          } else {
            calcResultBox.innerHTML = `
              <div class="status-banner status-success">Trovati ${rts.length} zeri in [${fmt(a)}, ${fmt(b)}]</div>
              <div class="roots-grid">${rts.map((r, i) => `
                <div class="root-card"><span class="root-label mono">x${i + 1}</span><span class="root-val mono">${escHtml(fmt(r))}</span></div>
              `).join('')}</div>
            `;
          }
        } else {
          const b = parseNumericExpr(document.getElementById('calcParamB').value, 10);
          const val = Adv.seriesEval(expr, a, b, calcMode, calcAngle);
          const sym = calcMode === 'sum' ? '∑' : '∏';
          calcResultBox.innerHTML = `
            <div class="root-card">
              <span class="root-label">${sym} (k = ${Math.round(a)} .. ${Math.round(b)})</span>
              <span class="root-val mono">${escHtml(fmt(val))}</span>
            </div>
          `;
        }
      } catch (err) {
        calcResultBox.innerHTML = `<div class="status-banner status-danger">${escHtml(err.message)}</div>`;
      }
    }

    root.querySelectorAll('[data-calcm]').forEach((b) => {
      b.addEventListener('click', () => {
        calcMode = b.dataset.calcm;
        root.querySelectorAll('[data-calcm]').forEach((x) => x.classList.toggle('is-active', x.dataset.calcm === calcMode));
        renderCalcParams();
        runCalculus();
      });
    });
    root.querySelectorAll('[data-calca]').forEach((b) => {
      b.addEventListener('click', () => {
        calcAngle = b.dataset.calca;
        root.querySelectorAll('[data-calca]').forEach((x) => x.classList.toggle('is-active', x.dataset.calca === calcAngle));
        runCalculus();
      });
    });
    document.getElementById('calcRunBtn').addEventListener('click', runCalculus);
    root.querySelectorAll('[data-calc-ex]').forEach((b) => {
      b.addEventListener('click', () => {
        const [m, fn, pa, pb] = b.dataset.calcEx.split('|');
        calcMode = m;
        root.querySelectorAll('[data-calcm]').forEach((x) => x.classList.toggle('is-active', x.dataset.calcm === calcMode));
        calcFnInput.value = fn;
        renderCalcParams(pa, pb);
        runCalculus();
      });
    });

    /* --- Complex Numbers + Argand Plane --- */
    let cOp = 'add';
    let lastZ1 = { re: 3, im: 4 }, lastZ2 = { re: 1, im: -2 }, lastZRes = { re: 4, im: 2 };
    const z1Re = document.getElementById('z1Re');
    const z1Im = document.getElementById('z1Im');
    const z2Re = document.getElementById('z2Re');
    const z2Im = document.getElementById('z2Im');
    const zPowN = document.getElementById('zPowN');
    const complexResultBox = document.getElementById('complexResultBox');
    const complexPolarGrid = document.getElementById('complexPolarGrid');
    const argandCanvas = document.getElementById('argandCanvas');
    const argandWrap = document.getElementById('argandWrap');
    let argHover = null;

    function drawArgand() {
      const C = window.SciChart;
      const hi = C.setupHiDPI(argandCanvas, argandWrap);
      if (!hi) return;
      const { ctx, w, h } = hi;

      const showZ2 = ['add', 'sub', 'mul', 'div'].includes(cOp);
      const activePts = [lastZ1, ...(showZ2 ? [lastZ2] : []), lastZRes].filter((z) => z && Number.isFinite(z.re) && Number.isFinite(z.im));
      const maxMod = Math.max(2, ...activePts.map((z) => Math.max(Math.abs(z.re), Math.abs(z.im), Math.hypot(z.re, z.im) * 0.92)));
      const padL = 52, padR = 18, padT = 36, padB = 30;
      const plotW = Math.max(40, w - padL - padR);
      const plotH = Math.max(40, h - padT - padB);
      // Enforce true 1:1 square aspect ratio in complex plane
      const halfSpanY = maxMod * 1.25;
      const halfSpanX = halfSpanY * (plotW / plotH);
      const step = C.niceStep(halfSpanY * 2, Math.max(4, Math.floor(plotH / 52)));

      const frame = C.drawCartesianFrame(ctx, w, h, { minX: -halfSpanX, maxX: halfSpanX, minY: -halfSpanY, maxY: halfSpanY }, {
        padL, padR, padT, padB,
        xStep: step,
        yStep: step,
        xLabel: 'Re(z)',
        yLabel: 'Im(z)',
        yTickFmt: (v) => (Math.abs(v) < 1e-10 ? '0' : `${C.formatTick(v)}i`),
      });
      const pal = frame.pal;
      const ox = frame.toX(0), oy = frame.toY(0);
      const pxPerUnit = frame.plotH / (halfSpanY * 2);

      // Concentric polar modulus rings & angle arc clipped inside plot
      ctx.save();
      ctx.beginPath();
      ctx.rect(frame.padL, frame.padT, frame.plotW, frame.plotH);
      ctx.clip();

      ctx.strokeStyle = pal.border;
      ctx.globalAlpha = 0.28;
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 4]);
      for (let r = step; r <= Math.hypot(halfSpanX, halfSpanY); r += step) {
        ctx.beginPath(); ctx.arc(ox, oy, r * pxPerUnit, 0, Math.PI * 2); ctx.stroke();
      }
      // Modulus circle of result
      const resMod = Math.hypot(lastZRes.re, lastZRes.im);
      if (resMod > 1e-6) {
        ctx.strokeStyle = pal.primary;
        ctx.globalAlpha = 0.35;
        ctx.beginPath(); ctx.arc(ox, oy, resMod * pxPerUnit, 0, Math.PI * 2); ctx.stroke();

        // Shaded argument sector for result
        const arg = Math.atan2(lastZRes.im, lastZRes.re);
        const arcR = Math.min(34, resMod * pxPerUnit * 0.45);
        ctx.fillStyle = pal.primary;
        ctx.globalAlpha = 0.16;
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.moveTo(ox, oy);
        ctx.arc(ox, oy, arcR, 0, -arg, arg > 0);
        ctx.closePath();
        ctx.fill();
      }

      // Parallelogram construction guides for addition / subtraction
      if (cOp === 'add') {
        ctx.strokeStyle = pal.muted;
        ctx.globalAlpha = 0.45;
        ctx.lineWidth = 1.2;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(frame.toX(lastZ1.re), frame.toY(lastZ1.im));
        ctx.lineTo(frame.toX(lastZRes.re), frame.toY(lastZRes.im));
        ctx.moveTo(frame.toX(lastZ2.re), frame.toY(lastZ2.im));
        ctx.lineTo(frame.toX(lastZRes.re), frame.toY(lastZRes.im));
        ctx.stroke();
      } else if (cOp === 'sub') {
        ctx.strokeStyle = pal.muted;
        ctx.globalAlpha = 0.45;
        ctx.lineWidth = 1.2;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(frame.toX(lastZ2.re), frame.toY(lastZ2.im));
        ctx.lineTo(frame.toX(lastZ1.re), frame.toY(lastZ1.im));
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;

      const pillBounds = { minX: frame.padL + 4, maxX: frame.padL + frame.plotW - 4, minY: frame.padT + 4, maxY: frame.padT + frame.plotH - 4 };

      function drawVec(z, color, label, width) {
        if (!z) return;
        const px = frame.toX(z.re), py = frame.toY(z.im);
        C.drawArrow(ctx, ox, oy, px, py, color, width || 2.4, 10);
        ctx.fillStyle = color;
        ctx.strokeStyle = pal.card;
        ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.arc(px, py, 4.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        const offX = z.re >= 0 ? 22 : -22;
        const offY = z.im >= 0 ? -14 : 16;
        C.drawPill(ctx, label, px + offX, py + offY, { color, border: color, bounds: pillBounds });
      }

      drawVec(lastZ1, pal.secondary, 'z₁', 2.3);
      if (showZ2) drawVec(lastZ2, pal.warning, 'z₂', 2.3);
      drawVec(lastZRes, pal.primary, 'Ris.', 3.0);
      ctx.restore();

      const leg = [{ label: 'z₁', color: pal.secondary }];
      if (showZ2) leg.push({ label: 'z₂', color: pal.warning });
      leg.push({ label: 'Risultato', color: pal.primary });
      C.drawLegend(ctx, leg, w);

      if (argHover && argHover.px >= frame.padL && argHover.px <= frame.padL + frame.plotW && argHover.py >= frame.padT && argHover.py <= frame.padT + frame.plotH) {
        const re = frame.toMathX(argHover.px);
        const im = frame.toMathY(argHover.py);
        const r = Math.hypot(re, im);
        const deg = (Math.atan2(im, re) * 180) / Math.PI;
        C.drawCrosshair(ctx, frame, argHover.px, argHover.py, pal.muted);
        C.drawPill(ctx, `${Adv.fmtComplex(re, im)} · |z|=${fmt(r, 2)} ∠ ${fmt(deg, 1)}°`, frame.padL + 130, 18, { bounds: { minX: 8, maxX: w - 8, minY: 4, maxY: 34 } });
      }
    }

    window.SciChart.observeCanvas(argandWrap, drawArgand);
    argandCanvas.addEventListener('pointermove', (e) => {
      const rect = argandCanvas.getBoundingClientRect();
      argHover = { px: e.clientX - rect.left, py: e.clientY - rect.top };
      drawArgand();
    });
    argandCanvas.addEventListener('pointerleave', () => { argHover = null; drawArgand(); });

    function runComplex() {
      try {
        lastZ1 = { re: parseNumericExpr(z1Re.value, 0), im: parseNumericExpr(z1Im.value, 0) };
        lastZ2 = { re: parseNumericExpr(z2Re.value, 0), im: parseNumericExpr(z2Im.value, 0) };
        if (cOp === 'add') lastZRes = Adv.complex.add(lastZ1, lastZ2);
        else if (cOp === 'sub') lastZRes = Adv.complex.sub(lastZ1, lastZ2);
        else if (cOp === 'mul') lastZRes = Adv.complex.mul(lastZ1, lastZ2);
        else if (cOp === 'div') lastZRes = Adv.complex.div(lastZ1, lastZ2);
        else if (cOp === 'sqrt') lastZRes = Adv.complex.sqrt(lastZ1);
        else if (cOp === 'conj') lastZRes = Adv.complex.conj(lastZ1);
        else if (cOp === 'pow') lastZRes = Adv.complex.pow(lastZ1, parseNumericExpr(zPowN.value, 2));

        const polar = Adv.complex.formatPolar(lastZRes);
        complexResultBox.innerHTML = `
          <div class="root-card">
            <span class="root-label">Forma cartesiana (a + bi)</span>
            <span class="root-val mono">${escHtml(Adv.complex.format(lastZRes))}</span>
          </div>
        `;
        complexPolarGrid.innerHTML = `
          <div class="metric-tile"><span class="metric-lbl">Forma polare</span><span class="metric-val mono">${escHtml(polar.text)}</span></div>
          <div class="metric-tile"><span class="metric-lbl">Forma esponenziale</span><span class="metric-val mono">${escHtml(polar.expText)}</span></div>
          <div class="metric-tile"><span class="metric-lbl">Modulo |z|</span><span class="metric-val mono">${escHtml(fmt(polar.r))}</span></div>
          <div class="metric-tile"><span class="metric-lbl">Argomento arg(z)</span><span class="metric-val mono">${escHtml(fmt(polar.deg))}° (${escHtml(fmt(polar.rad))} rad)</span></div>
        `;
        drawArgand();
      } catch (err) {
        complexResultBox.innerHTML = `<div class="status-banner status-danger">${escHtml(err.message)}</div>`;
      }
    }

    [z1Re, z1Im, z2Re, z2Im, zPowN].forEach((el) => el.addEventListener('input', runComplex));
    root.querySelectorAll('[data-cop]').forEach((b) => {
      b.addEventListener('click', () => {
        cOp = b.dataset.cop;
        root.querySelectorAll('[data-cop]').forEach((x) => {
          const active = x.dataset.cop === cOp;
          x.classList.toggle('is-toggle-on', active);
          x.classList.toggle('key-op', active);
          x.classList.toggle('key-sci', !active);
        });
        runComplex();
      });
    });

    /* --- Statistics & Regression --- */
    const statsInput = document.getElementById('statsInput');
    const statsGrid = document.getElementById('statsGrid');
    const regInput = document.getElementById('regInput');
    const regOut = document.getElementById('regOut');

    function runStats() {
      try {
        const nums = statsInput.value
          .split(/[\s,;]+/)
          .map((s) => s.trim())
          .filter(Boolean)
          .map((s) => Number(s));
        if (nums.some((n) => !Number.isFinite(n))) throw new Error('Uno o più valori non sono numeri validi');
        const st = Adv.describeStats(nums);
        const tiles = [
          ['Conteggio (n)', st.n],
          ['Media (μ)', fmt(st.mean)],
          ['Mediana', fmt(st.median)],
          ['Moda', st.modes.length ? st.modes.map((m) => fmt(m)).join(', ') : 'Nessuna'],
          ['Dev. Std (σ)', fmt(st.stdPop)],
          ['Dev. Std camp. (s)', fmt(st.stdSample)],
          ['Varianza (σ²)', fmt(st.varPop)],
          ['Min / Max', `${fmt(st.min)} / ${fmt(st.max)}`],
          ['Quartili Q₁ · Q₃', `${fmt(st.q1)} · ${fmt(st.q3)}`],
          ['IQR (Q₃ − Q₁)', fmt(st.iqr)],
          ['Somma (∑x)', fmt(st.sum)],
          ['Somma quadrati (∑x²)', fmt(st.sumSq)],
        ];
        statsGrid.innerHTML = tiles.map(([l, v]) => `
          <div class="metric-tile"><span class="metric-lbl">${escHtml(l)}</span><span class="metric-val mono">${escHtml(v)}</span></div>
        `).join('');
      } catch (err) {
        statsGrid.innerHTML = `<div class="status-banner status-danger" style="grid-column:1/-1">${escHtml(err.message)}</div>`;
      }
    }

    function runRegression() {
      try {
        const lines = regInput.value.split(/\n|;/).map((l) => l.trim()).filter(Boolean);
        const pairs = lines.map((line) => {
          const parts = line.split(/[,\s]+/).filter(Boolean).map(Number);
          if (parts.length < 2 || !Number.isFinite(parts[0]) || !Number.isFinite(parts[1])) {
            throw new Error(`Coppia non valida: "${line}"`);
          }
          return [parts[0], parts[1]];
        });
        const r = Adv.linearRegression(pairs);
        const sign = r.q < 0 ? ' − ' : ' + ';
        regOut.innerHTML = `
          <div class="formula-banner mono">y = ${fmt(r.m)}x${sign}${fmt(Math.abs(r.q))}</div>
          <div class="metrics-grid">
            <div class="metric-tile"><span class="metric-lbl">Pendenza (m)</span><span class="metric-val mono">${escHtml(fmt(r.m))}</span></div>
            <div class="metric-tile"><span class="metric-lbl">Intercetta (q)</span><span class="metric-val mono">${escHtml(fmt(r.q))}</span></div>
            <div class="metric-tile"><span class="metric-lbl">Correlazione (r)</span><span class="metric-val mono">${escHtml(fmt(r.r))}</span></div>
            <div class="metric-tile"><span class="metric-lbl">Determinazione (R²)</span><span class="metric-val mono">${escHtml(fmt(r.r2))}</span></div>
          </div>
        `;
      } catch (err) {
        regOut.innerHTML = `<div class="status-banner status-danger">${escHtml(err.message)}</div>`;
      }
    }

    statsInput.addEventListener('input', runStats);
    regInput.addEventListener('input', runRegression);
    document.getElementById('statsSampleBtn').addEventListener('click', () => {
      statsInput.value = '14, 17, 19, 19, 21, 24, 28, 30, 35';
      runStats();
    });
    document.getElementById('regSampleBtn').addEventListener('click', () => {
      regInput.value = '1, 2.1\n2, 3.9\n3, 6.2\n4, 8.1\n5, 9.8';
      runRegression();
    });

    /* --- Number Theory --- */
    const primeInput = document.getElementById('primeInput');
    const primeResultBox = document.getElementById('primeResultBox');
    const gcdInput = document.getElementById('gcdInput');
    const gcdResultBox = document.getElementById('gcdResultBox');

    function runPrime() {
      try {
        const val = Number(primeInput.value.trim());
        const r = Adv.analyzeInteger(val);
        primeResultBox.innerHTML = `
          <div class="status-banner ${r.isPrime ? 'status-success' : 'status-primary'}">
            ${r.n} ${r.isPrime ? 'è un numero primo!' : 'è un numero composto'}
          </div>
          <div class="formula-banner mono">${r.n} = ${escHtml(r.formula)}</div>
          <div class="metrics-grid">
            <div class="metric-tile"><span class="metric-lbl">Numero di divisori</span><span class="metric-val mono">${r.divisorCount}</span></div>
            ${r.divisors.length ? `<div class="metric-tile" style="grid-column:1/-1"><span class="metric-lbl">Divisori</span><span class="metric-val mono" style="white-space:normal">${r.divisors.join(', ')}</span></div>` : ''}
          </div>
        `;
      } catch (err) {
        primeResultBox.innerHTML = `<div class="status-banner status-danger">${escHtml(err.message)}</div>`;
      }
    }

    function runGcdLcm() {
      try {
        const nums = gcdInput.value.split(/[\s,;]+/).filter(Boolean).map(Number);
        if (nums.some((n) => !Number.isFinite(n))) throw new Error('Inserisci solo numeri interi positivi');
        const r = Adv.gcdLcmList(nums);
        gcdResultBox.innerHTML = `
          <div class="metric-tile"><span class="metric-lbl">MCD (Massimo Comun Divisore)</span><span class="metric-val mono">${r.gcd}</span></div>
          <div class="metric-tile"><span class="metric-lbl">mcm (Minimo Comune Multiplo)</span><span class="metric-val mono">${r.lcm}</span></div>
        `;
      } catch (err) {
        gcdResultBox.innerHTML = `<div class="status-banner status-danger" style="grid-column:1/-1">${escHtml(err.message)}</div>`;
      }
    }

    document.getElementById('primeRunBtn').addEventListener('click', runPrime);
    primeInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') runPrime(); });
    root.querySelectorAll('[data-prime-ex]').forEach((b) => {
      b.addEventListener('click', () => { primeInput.value = b.dataset.primeEx; runPrime(); });
    });
    gcdInput.addEventListener('input', runGcdLcm);

    renderCalcParams('1');
    runCalculus();
    runComplex();
    runStats();
    runRegression();
    runPrime();
    runGcdLcm();
  }

  /* =========================================================================
     TOP-LEVEL MODE SWITCHER (Scientifica · Equazioni · Matrici · Convertitori · Avanzate)
     ========================================================================= */
  function initTopModes() {
    const modeBtns = document.querySelectorAll('[data-app-mode]');
    const sections = {
      scientific: document.getElementById('modeScientific'),
      equations: document.getElementById('studioEquations'),
      matrices: document.getElementById('studioMatrices'),
      converters: document.getElementById('studioConverters'),
      analisi: document.getElementById('studioAnalisi'),
      formulas: document.getElementById('studioFormulas'),
      advanced: document.getElementById('studioAdvanced'),
    };
    const mobileCalcNav = document.getElementById('mobileCalcNav');

    function setMode(mode) {
      window.SciActiveMode = mode;
      modeBtns.forEach((b) => b.classList.toggle('is-active', b.dataset.appMode === mode));
      Object.entries(sections).forEach(([k, el]) => {
        if (!el) return;
        el.classList.toggle('is-mode-hidden', k !== mode);
      });
      if (mobileCalcNav) {
        mobileCalcNav.style.display = mode === 'scientific' ? '' : 'none';
      }
      requestAnimationFrame(() => window.SciRedrawCanvases());
    }

    modeBtns.forEach((b) => b.addEventListener('click', () => setMode(b.dataset.appMode)));
    window.addEventListener('resize', () => window.SciRedrawCanvases());
    setMode('scientific');
  }

  initEquationsStudio();
  initMatrixStudio();
  initConvertersStudio();
  initAdvancedStudio();
  initTopModes();
})();
