(function () {
  'use strict';

  const An = window.SciAnalisi;
  const Adv = window.SciAdvanced;
  const SciMath = window.SciMath;
  const fmt = Adv.fmt;

  function cssVar(name, fb) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fb;
  }

  function parseNum(raw, fb) {
    const s = String(raw || '').trim().replace(/,/g, '.');
    if (!s) return fb !== undefined ? fb : 0;
    const d = Number(s);
    if (Number.isFinite(d)) return d;
    return SciMath.evaluate(s, { angleMode: 'RAD', ans: 0 });
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function registerRedraw(fn) {
    if (window.SciRegisterCanvasRedraw) window.SciRegisterCanvasRedraw(fn);
  }

  function setupSubTabs(container, tabAttr, paneAttr) {
    const btns = container.querySelectorAll(`[${tabAttr}]`);
    const panes = container.querySelectorAll(`[${paneAttr}]`);
    btns.forEach((b) => {
      b.addEventListener('click', () => {
        const key = b.getAttribute(tabAttr);
        btns.forEach((x) => x.classList.toggle('is-active', x.getAttribute(tabAttr) === key));
        panes.forEach((p) => p.classList.toggle('is-active', p.getAttribute(paneAttr) === key));
        requestAnimationFrame(() => { if (window.SciRedrawCanvases) window.SciRedrawCanvases(); });
      });
    });
  }

  /* =========================================================================
     STUDIO: ANALISI MATEMATICA 1, 2, 3, 4 (Interactive Solvers)
     ========================================================================= */
  function initAnalisiStudio() {
    const root = document.getElementById('studioAnalisi');
    if (!root) return;

    root.innerHTML = `
      <div class="studio-subbar">
        <div class="seg-track" role="tablist">
          <button type="button" data-an-sub="a1" class="seg-btn is-active">Analisi 1 (d/dx · Limiti · Taylor)</button>
          <button type="button" data-an-sub="int" class="seg-btn">Integrali · Zeri · Serie</button>
          <button type="button" data-an-sub="a2" class="seg-btn">Analisi 2 (Multivariata &amp; EDO)</button>
          <button type="button" data-an-sub="a34" class="seg-btn">Analisi 3–4 (Fourier &amp; Laplace)</button>
        </div>
      </div>

      <!-- SUB-TAB 1: ANALISI 1 (Symbolic Derivative, Limits, Taylor) -->
      <div data-an-pane="a1" class="sub-pane is-active">
        <div class="adv-grid-2">
          <!-- Symbolic Differentiator -->
          <div class="card-shell">
            <div class="pane-header flex-wrap-gap">
              <span class="pane-label">Derivazione Simbolica d/dx</span>
              <span class="mini-tag mono">f′(x) · f″(x)</span>
            </div>
            <div class="adv-grid-2-tight">
              <label class="field-box">
                <span class="field-label">Funzione f(x)</span>
                <input type="text" id="symDiffExpr" value="x^2 * sin(x)" class="adv-input mono" />
              </label>
              <label class="field-box">
                <span class="field-label">Valuta nel punto x₀ (opzionale)</span>
                <input type="text" id="symDiffX0" value="pi/2" class="adv-input mono" />
              </label>
            </div>
            <div class="action-row">
              <button type="button" id="symDiffBtn" class="key key-eq adv-btn-primary">Deriva</button>
              <button type="button" data-sdiff-ex="x^3 - 3x^2 + 5x - 2" class="pill-btn pill-outlined mono">Polinomio</button>
              <button type="button" data-sdiff-ex="sin(x^2 + 1)" class="pill-btn pill-outlined mono">sin(x²+1)</button>
              <button type="button" data-sdiff-ex="ln(x^2 + 1)" class="pill-btn pill-outlined mono">ln(x²+1)</button>
              <button type="button" data-sdiff-ex="x^x" class="pill-btn pill-outlined mono">xˣ</button>
              <button type="button" data-sdiff-ex="(x^2 + 1)/(x - 1)" class="pill-btn pill-outlined mono">Quoziente</button>
            </div>
            <div id="symDiffOut" class="result-stack"></div>
          </div>

          <!-- Limits & Taylor -->
          <div class="stack-gap">
            <div class="card-shell">
              <span class="pane-label">Calcolo Limiti (x → x₀⁻, x₀⁺, ±∞)</span>
              <div class="adv-grid-2-tight">
                <label class="field-box">
                  <span class="field-label">Funzione f(x)</span>
                  <input type="text" id="limExpr" value="sin(x)/x" class="adv-input mono" />
                </label>
                <label class="field-box">
                  <span class="field-label">Punto x₀ (oppure +inf, -inf)</span>
                  <input type="text" id="limTarget" value="0" class="adv-input mono" />
                </label>
              </div>
              <div class="action-row">
                <button type="button" id="limBtn" class="key key-eq adv-btn-primary">Calcola Limite</button>
                <button type="button" data-lim-ex="sin(x)/x|0" class="pill-btn pill-outlined mono">sin(x)/x → 0</button>
                <button type="button" data-lim-ex="(1 + 1/x)^x|+inf" class="pill-btn pill-outlined mono">(1+1/x)ˣ → +∞</button>
                <button type="button" data-lim-ex="(1 - cos(x))/x^2|0" class="pill-btn pill-outlined mono">(1−cosx)/x² → 0</button>
                <button type="button" data-lim-ex="1/x|0" class="pill-btn pill-outlined mono">1/x → 0</button>
              </div>
              <div id="limOut" class="result-stack"></div>
            </div>

            <div class="card-shell">
              <span class="pane-label">Polinomio di Taylor / McLaurin Tₙ(x)</span>
              <div class="coeff-grid">
                <label class="field-box" style="grid-column:span 2">
                  <span class="field-label">f(x)</span>
                  <input type="text" id="tayExpr" value="e^x" class="adv-input mono" />
                </label>
                <label class="field-box">
                  <span class="field-label">Centro x₀</span>
                  <input type="text" id="tayX0" value="0" class="adv-input mono" />
                </label>
                <label class="field-box">
                  <span class="field-label">Ordine n (1–6)</span>
                  <input type="number" id="tayOrd" value="4" min="1" max="6" class="adv-input mono" />
                </label>
              </div>
              <div class="action-row">
                <button type="button" id="tayBtn" class="key key-eq adv-btn-primary">Sviluppa</button>
                <button type="button" data-tay-ex="sin(x)|0|5" class="pill-btn pill-outlined mono">sin(x)</button>
                <button type="button" data-tay-ex="cos(x)|0|4" class="pill-btn pill-outlined mono">cos(x)</button>
                <button type="button" data-tay-ex="ln(1+x)|0|4" class="pill-btn pill-outlined mono">ln(1+x)</button>
                <button type="button" data-tay-ex="e^x|0|4" class="pill-btn pill-outlined mono">eˣ</button>
              </div>
              <div id="tayOut" class="result-stack"></div>
            </div>
          </div>
        </div>
      </div>

      <!-- SUB-TAB 2: DEFINITE INTEGRALS, ROOTS, SERIES -->
      <div data-an-pane="int" class="sub-pane">
        <div class="card-shell">
          <div class="pane-header flex-wrap-gap">
            <div class="angle-group">
              <button type="button" data-an-cm="integ" class="pill-btn is-active">Integrale ∫ f(x)dx</button>
              <button type="button" data-an-cm="roots" class="pill-btn">Zeri f(x) = 0</button>
              <button type="button" data-an-cm="sum" class="pill-btn">Sommatoria ∑</button>
              <button type="button" data-an-cm="prod" class="pill-btn">Produttoria ∏</button>
            </div>
            <div class="angle-group">
              <button type="button" data-an-ca="RAD" class="pill-btn is-active">RAD</button>
              <button type="button" data-an-ca="DEG" class="pill-btn">DEG</button>
            </div>
          </div>

          <div class="adv-grid-2-tight">
            <label class="field-box">
              <span class="field-label" id="anCalcFnLbl">Funzione f(x)</span>
              <input type="text" id="anCalcFn" value="sin(x)" class="adv-input mono" />
            </label>
            <div class="adv-grid-2-tight">
              <label class="field-box">
                <span class="field-label" id="anCalcALbl">Estremo inferiore a</span>
                <input type="text" id="anCalcA" value="0" class="adv-input mono" />
              </label>
              <label class="field-box">
                <span class="field-label" id="anCalcBLbl">Estremo superiore b</span>
                <input type="text" id="anCalcB" value="pi" class="adv-input mono" />
              </label>
            </div>
          </div>

          <div class="action-row">
            <button type="button" id="anCalcRunBtn" class="key key-eq adv-btn-primary">Calcola</button>
            <button type="button" data-an-cex="integ|sin(x)|0|pi" class="pill-btn pill-outlined mono">∫₀^π sin(x)dx</button>
            <button type="button" data-an-cex="integ|e^(-x^2)|-3|3" class="pill-btn pill-outlined mono">∫ Gaussiana</button>
            <button type="button" data-an-cex="roots|cos(x) - x|0|2" class="pill-btn pill-outlined mono">cos(x) = x</button>
            <button type="button" data-an-cex="sum|1/k^2|1|200" class="pill-btn pill-outlined mono">∑ 1/k² (Basilea)</button>
            <button type="button" data-an-cex="prod|k|1|10" class="pill-btn pill-outlined mono">∏ k (10!)</button>
          </div>
          <div id="anCalcOut" class="result-stack"></div>
        </div>
      </div>

      <!-- SUB-TAB 3: ANALISI 2 (MULTIVARIABLE + ODEs) -->
      <div data-an-pane="a2" class="sub-pane">
        <div class="adv-grid-2">
          <!-- Multivariable f(x, y): Gradient, Hessian, Double Integral -->
          <div class="card-shell">
            <span class="pane-label">Analisi 2 · Funzioni f(x, y): Gradiente, Hessiana &amp; Integrale Doppio</span>
            <label class="field-box">
              <span class="field-label">Funzione f(x, y)</span>
              <input type="text" id="mvExpr" value="x^2 + y^2 - 2*x - 4*y" class="adv-input mono" />
            </label>
            <div class="adv-grid-2-tight">
              <label class="field-box"><span class="field-label">Punto x₀</span><input type="text" id="mvX0" value="1" class="adv-input mono" /></label>
              <label class="field-box"><span class="field-label">Punto y₀</span><input type="text" id="mvY0" value="2" class="adv-input mono" /></label>
            </div>
            <div class="action-row">
              <button type="button" id="mvRunBtn" class="key key-eq adv-btn-primary">Analizza (x₀, y₀)</button>
              <button type="button" data-mv-ex="x^2 + y^2 - 2*x - 4*y|1|2" class="pill-btn pill-outlined mono">Minimo</button>
              <button type="button" data-mv-ex="x^2 - y^2|0|0" class="pill-btn pill-outlined mono">Sella</button>
              <button type="button" data-mv-ex="x*y*e^(-(x^2+y^2))|0.5|0.5" class="pill-btn pill-outlined mono">x·y·e^(−r²)</button>
            </div>
            <div id="mvOut" class="result-stack"></div>

            <div class="pad-divider"></div>
            <span class="pane-label">Integrale Doppio ∬ f(x, y) dx dy su [a, b] × [c, d]</span>
            <div class="coeff-grid">
              <label class="field-box"><span class="field-label">x min (a)</span><input type="text" id="diAx" value="0" class="adv-input adv-input-sm mono" /></label>
              <label class="field-box"><span class="field-label">x max (b)</span><input type="text" id="diBx" value="2" class="adv-input adv-input-sm mono" /></label>
              <label class="field-box"><span class="field-label">y min (c)</span><input type="text" id="diAy" value="0" class="adv-input adv-input-sm mono" /></label>
              <label class="field-box"><span class="field-label">y max (d)</span><input type="text" id="diBy" value="1" class="adv-input adv-input-sm mono" /></label>
            </div>
            <div class="action-row">
              <button type="button" id="diRunBtn" class="key key-op mat-op-btn">Calcola ∬ f(x,y) dx dy</button>
              <span id="diOut" class="mono" style="font-weight:700;font-size:0.95rem"></span>
            </div>
          </div>

          <!-- ODE Solvers (2nd-order analytic + 1st-order RK4) -->
          <div class="card-shell">
            <div class="pane-header flex-wrap-gap">
              <span class="pane-label">Equazioni Differenziali (EDO)</span>
              <div class="angle-group">
                <button type="button" data-ode-m="ode2" class="pill-btn is-active">2° ord. ay″+by′+cy=0</button>
                <button type="button" data-ode-m="ode1" class="pill-btn">1° ord. y′=f(x,y) RK4</button>
              </div>
            </div>

            <div id="ode2Pane" class="stack-gap">
              <div class="coeff-grid">
                <label class="field-box"><span class="field-label">a (y″)</span><input type="text" id="odeA" value="1" class="adv-input adv-input-sm mono" /></label>
                <label class="field-box"><span class="field-label">b (y′)</span><input type="text" id="odeB" value="0.6" class="adv-input adv-input-sm mono" /></label>
                <label class="field-box"><span class="field-label">c (y)</span><input type="text" id="odeC" value="4" class="adv-input adv-input-sm mono" /></label>
                <label class="field-box"><span class="field-label">y(0)</span><input type="text" id="odeY0" value="1" class="adv-input adv-input-sm mono" /></label>
                <label class="field-box"><span class="field-label">y′(0)</span><input type="text" id="odeV0" value="0" class="adv-input adv-input-sm mono" /></label>
                <label class="field-box"><span class="field-label">t max</span><input type="text" id="odeTMax" value="10" class="adv-input adv-input-sm mono" /></label>
              </div>
              <div class="action-row">
                <button type="button" id="ode2Btn" class="key key-eq adv-btn-primary">Risolvi EDO</button>
                <button type="button" data-ode2-ex="1|0.6|4|1|0" class="pill-btn pill-outlined mono">Smorzata</button>
                <button type="button" data-ode2-ex="1|-3|2|1|0" class="pill-btn pill-outlined mono">Reali distinte</button>
                <button type="button" data-ode2-ex="1|2|1|1|1" class="pill-btn pill-outlined mono">Critica Δ=0</button>
              </div>
            </div>

            <div id="ode1Pane" class="stack-gap" style="display:none">
              <label class="field-box">
                <span class="field-label">y′ = f(x, y)</span>
                <input type="text" id="rkExpr" value="-y + sin(x)" class="adv-input mono" />
              </label>
              <div class="coeff-grid">
                <label class="field-box"><span class="field-label">x₀</span><input type="text" id="rkX0" value="0" class="adv-input adv-input-sm mono" /></label>
                <label class="field-box"><span class="field-label">y(x₀)</span><input type="text" id="rkY0" value="1" class="adv-input adv-input-sm mono" /></label>
                <label class="field-box"><span class="field-label">x finale</span><input type="text" id="rkXEnd" value="10" class="adv-input adv-input-sm mono" /></label>
              </div>
              <div class="action-row">
                <button type="button" id="ode1Btn" class="key key-eq adv-btn-primary">Integra (RK4)</button>
                <button type="button" data-rk-ex="-y + sin(x)|0|1|10" class="pill-btn pill-outlined mono">−y+sin(x)</button>
                <button type="button" data-rk-ex="y*(1 - y)|0|0.1|8" class="pill-btn pill-outlined mono">Logistica</button>
              </div>
            </div>

            <div id="odeOut" class="result-stack"></div>
            <div id="odeCanvasWrap" class="canvas-wrap canvas-wrap-graph"><canvas id="odeCanvas"></canvas></div>
          </div>
        </div>
      </div>

      <!-- SUB-TAB 4: ANALISI 3-4 (FOURIER SERIES & LAPLACE TRANSFORM) -->
      <div data-an-pane="a34" class="sub-pane">
        <div class="adv-grid-2">
          <!-- Fourier Series -->
          <div class="card-shell">
            <div class="pane-header flex-wrap-gap">
              <span class="pane-label">Analisi 3 · Serie di Fourier su [−L, L]</span>
              <div class="angle-group">
                <button type="button" data-fspan="1" class="pill-btn">[−L, L]</button>
                <button type="button" data-fspan="2" class="pill-btn is-active">[−2L, 2L]</button>
              </div>
            </div>
            <div class="coeff-grid">
              <label class="field-box" style="grid-column:span 2">
                <span class="field-label">Funzione periodica f(x)</span>
                <input type="text" id="fourExpr" value="x / abs(x)" class="adv-input mono" />
              </label>
              <label class="field-box"><span class="field-label">Semiperiodo L</span><input type="text" id="fourL" value="pi" class="adv-input mono" /></label>
              <label class="field-box">
                <span class="field-label">Armoniche N: <strong id="fourNVal" class="mono">7</strong></span>
                <input type="range" id="fourN" value="7" min="1" max="25" class="adv-range" />
              </label>
            </div>
            <div class="action-row">
              <button type="button" id="fourBtn" class="key key-eq adv-btn-primary">Calcola Fourier</button>
              <button type="button" data-f-ex="x / abs(x)|pi|7" class="pill-btn pill-outlined mono">Onda quadra</button>
              <button type="button" data-f-ex="x|pi|8" class="pill-btn pill-outlined mono">Dente di sega</button>
              <button type="button" data-f-ex="abs(x)|pi|6" class="pill-btn pill-outlined mono">Triangolare</button>
              <button type="button" data-f-ex="x^2|pi|5" class="pill-btn pill-outlined mono">Parabola x²</button>
            </div>
            <div id="fourCanvasWrap" class="canvas-wrap canvas-wrap-graph"><canvas id="fourCanvas"></canvas></div>
            <div id="fourOut" class="result-stack"></div>
          </div>

          <!-- Numerical Laplace Transform -->
          <div class="card-shell">
            <span class="pane-label">Analisi 3–4 · Trasformata di Laplace Numerica  ℒ{f(t)}(s)</span>
            <p class="field-label" style="margin:0;line-height:1.45">Calcola numericamente F(s) = ∫₀^∞ f(t)·e^(−st) dt per qualsiasi funzione causale f(t) convergente nel punto reale s &gt; 0.</p>
            <div class="adv-grid-2-tight">
              <label class="field-box">
                <span class="field-label">Funzione f(t)</span>
                <input type="text" id="lapExpr" value="sin(3*t)" class="adv-input mono" />
              </label>
              <label class="field-box">
                <span class="field-label">Valore s &gt; 0</span>
                <input type="text" id="lapS" value="2" class="adv-input mono" />
              </label>
            </div>
            <div class="action-row">
              <button type="button" id="lapBtn" class="key key-eq adv-btn-primary">Calcola ℒ{f(t)}(s)</button>
              <button type="button" data-lap-ex="sin(3*t)|2|3/(s²+9) = 3/13" class="pill-btn pill-outlined mono">sin(3t)</button>
              <button type="button" data-lap-ex="e^(t)|3|1/(s−1) = 1/2" class="pill-btn pill-outlined mono">eᵗ (s=3)</button>
              <button type="button" data-lap-ex="t^2|2|2!/s³ = 1/4" class="pill-btn pill-outlined mono">t² (s=2)</button>
              <button type="button" data-lap-ex="cos(2*t)|1|s/(s²+4) = 1/5" class="pill-btn pill-outlined mono">cos(2t)</button>
            </div>
            <div id="lapOut" class="result-stack"></div>
          </div>
        </div>
      </div>
    `;

    setupSubTabs(root, 'data-an-sub', 'data-an-pane');

    /* --- Symbolic Differentiator --- */
    const symExpr = document.getElementById('symDiffExpr');
    const symX0 = document.getElementById('symDiffX0');
    const symOut = document.getElementById('symDiffOut');

    function runSymDiff() {
      try {
        const res = An.symbolicDiff(symExpr.value.trim(), 'x');
        let evalHtml = '';
        if (symX0.value.trim()) {
          const x0 = parseNum(symX0.value, 0);
          const f0 = SciMath.evaluate(res.expr, { angleMode: 'RAD', x: x0 });
          const f1 = SciMath.evaluate(res.first, { angleMode: 'RAD', x: x0 });
          let f2Str = '—';
          if (res.second) {
            try { f2Str = fmt(SciMath.evaluate(res.second, { angleMode: 'RAD', x: x0 })); } catch {}
          }
          evalHtml = `
            <div class="metrics-grid">
              <div class="metric-tile"><span class="metric-lbl">f(${esc(fmt(x0))})</span><span class="metric-val mono">${esc(fmt(f0))}</span></div>
              <div class="metric-tile"><span class="metric-lbl">f′(${esc(fmt(x0))})</span><span class="metric-val mono">${esc(fmt(f1))}</span></div>
              <div class="metric-tile"><span class="metric-lbl">f″(${esc(fmt(x0))})</span><span class="metric-val mono">${esc(f2Str)}</span></div>
            </div>
          `;
        }
        symOut.innerHTML = `
          <div class="root-card">
            <span class="root-label">Derivata prima simbolica f′(x)</span>
            <span class="root-val mono">${esc(res.first)}</span>
          </div>
          ${res.second ? `<div class="root-card"><span class="root-label">Derivata seconda simbolica f″(x)</span><span class="root-val mono" style="font-size:0.95rem">${esc(res.second)}</span></div>` : ''}
          ${evalHtml}
          ${res.rules.length ? `<div class="preset-row">${res.rules.map((r) => `<span class="mini-tag">${esc(r)}</span>`).join('')}</div>` : ''}
        `;
      } catch (err) {
        symOut.innerHTML = `<div class="status-banner status-danger">${esc(err.message)}</div>`;
      }
    }
    document.getElementById('symDiffBtn').addEventListener('click', runSymDiff);
    root.querySelectorAll('[data-sdiff-ex]').forEach((b) => b.addEventListener('click', () => { symExpr.value = b.dataset.sdiffEx; runSymDiff(); }));

    /* --- Limits --- */
    const limExpr = document.getElementById('limExpr');
    const limTarget = document.getElementById('limTarget');
    const limOut = document.getElementById('limOut');

    function runLimit() {
      try {
        const r = An.computeLimit(limExpr.value.trim(), limTarget.value.trim(), 'RAD');
        if (r.mode === 'INF') {
          limOut.innerHTML = `<div class="root-card"><span class="root-label">lim (x → ${esc(r.target)})</span><span class="root-val mono">${esc(r.overall.text)}</span></div>`;
        } else {
          limOut.innerHTML = `
            <div class="root-card"><span class="root-label">Limite bilatero (x → ${esc(r.target)})</span><span class="root-val mono">${esc(r.overall.text)}</span></div>
            <div class="metrics-grid">
              <div class="metric-tile"><span class="metric-lbl">Limite sinistro (${esc(r.target)}⁻)</span><span class="metric-val mono">${esc(r.left.text)}</span></div>
              <div class="metric-tile"><span class="metric-lbl">Limite destro (${esc(r.target)}⁺)</span><span class="metric-val mono">${esc(r.right.text)}</span></div>
              <div class="metric-tile"><span class="metric-lbl">Valore f(${esc(r.target)})</span><span class="metric-val mono">${r.directVal === null ? 'Indefinito (0/0 o polo)' : esc(fmt(r.directVal))}</span></div>
            </div>
          `;
        }
      } catch (err) {
        limOut.innerHTML = `<div class="status-banner status-danger">${esc(err.message)}</div>`;
      }
    }
    document.getElementById('limBtn').addEventListener('click', runLimit);
    root.querySelectorAll('[data-lim-ex]').forEach((b) => b.addEventListener('click', () => {
      const [e, t] = b.dataset.limEx.split('|');
      limExpr.value = e; limTarget.value = t; runLimit();
    }));

    /* --- Taylor --- */
    const tayExpr = document.getElementById('tayExpr');
    const tayX0 = document.getElementById('tayX0');
    const tayOrd = document.getElementById('tayOrd');
    const tayOut = document.getElementById('tayOut');

    function runTaylor() {
      try {
        const x0 = parseNum(tayX0.value, 0);
        const ord = parseInt(tayOrd.value, 10) || 4;
        const r = An.taylorSeries(tayExpr.value.trim(), x0, ord, undefined, 'RAD');
        tayOut.innerHTML = `
          <div class="formula-banner mono">T${r.order}(x) = ${esc(r.polyText)}</div>
          <div class="metrics-grid">
            ${r.coeffs.map((c) => `<div class="metric-tile"><span class="metric-lbl">f^(${c.k})(${esc(fmt(x0))}) / ${c.k}!</span><span class="metric-val mono">${esc(fmt(c.coeff))}</span></div>`).join('')}
          </div>
        `;
      } catch (err) {
        tayOut.innerHTML = `<div class="status-banner status-danger">${esc(err.message)}</div>`;
      }
    }
    document.getElementById('tayBtn').addEventListener('click', runTaylor);
    root.querySelectorAll('[data-tay-ex]').forEach((b) => b.addEventListener('click', () => {
      const [e, x0, o] = b.dataset.tayEx.split('|');
      tayExpr.value = e; tayX0.value = x0; tayOrd.value = o; runTaylor();
    }));

    /* --- Integrals / Roots / Series --- */
    let anCalcMode = 'integ', anCalcAng = 'RAD';
    const anCalcFn = document.getElementById('anCalcFn');
    const anCalcA = document.getElementById('anCalcA');
    const anCalcB = document.getElementById('anCalcB');
    const anCalcFnLbl = document.getElementById('anCalcFnLbl');
    const anCalcALbl = document.getElementById('anCalcALbl');
    const anCalcBLbl = document.getElementById('anCalcBLbl');
    const anCalcOut = document.getElementById('anCalcOut');

    function updateAnCalcLabels() {
      const isSer = anCalcMode === 'sum' || anCalcMode === 'prod';
      anCalcFnLbl.textContent = isSer ? 'Termine generale f(k)' : 'Funzione f(x)';
      anCalcALbl.textContent = isSer ? 'Indice iniziale k =' : 'Estremo inferiore a';
      anCalcBLbl.textContent = isSer ? 'Indice finale n =' : 'Estremo superiore b';
    }

    function runAnCalc() {
      try {
        const expr = anCalcFn.value.trim();
        const a = parseNum(anCalcA.value, 0);
        const b = parseNum(anCalcB.value, 1);
        if (anCalcMode === 'integ') {
          const val = Adv.integrate(expr, a, b, anCalcAng);
          const fr = Adv.toFraction(val);
          anCalcOut.innerHTML = `<div class="root-card"><span class="root-label">Integrale definito ∫[${fmt(a)}, ${fmt(b)}] f(x) dx</span><span class="root-val mono">${esc(fmt(val))}</span>${fr ? `<span class="root-frac mono">≈ ${esc(fr)}</span>` : ''}</div>`;
        } else if (anCalcMode === 'roots') {
          const rts = Adv.findRoots(expr, a, b, anCalcAng);
          anCalcOut.innerHTML = rts.length
            ? `<div class="status-banner status-success">Trovati ${rts.length} zeri in [${fmt(a)}, ${fmt(b)}]</div><div class="roots-grid">${rts.map((r, i) => `<div class="root-card"><span class="root-label mono">x${i + 1}</span><span class="root-val mono">${esc(fmt(r))}</span></div>`).join('')}</div>`
            : `<div class="status-banner status-primary">Nessuno zero trovato nell'intervallo</div>`;
        } else {
          const val = Adv.seriesEval(expr, a, b, anCalcMode, anCalcAng);
          anCalcOut.innerHTML = `<div class="root-card"><span class="root-label">${anCalcMode === 'sum' ? '∑' : '∏'} (k = ${Math.round(a)}..${Math.round(b)})</span><span class="root-val mono">${esc(fmt(val))}</span></div>`;
        }
      } catch (err) {
        anCalcOut.innerHTML = `<div class="status-banner status-danger">${esc(err.message)}</div>`;
      }
    }

    root.querySelectorAll('[data-an-cm]').forEach((b) => b.addEventListener('click', () => {
      anCalcMode = b.dataset.anCm;
      root.querySelectorAll('[data-an-cm]').forEach((x) => x.classList.toggle('is-active', x.dataset.anCm === anCalcMode));
      updateAnCalcLabels(); runAnCalc();
    }));
    root.querySelectorAll('[data-an-ca]').forEach((b) => b.addEventListener('click', () => {
      anCalcAng = b.dataset.anCa;
      root.querySelectorAll('[data-an-ca]').forEach((x) => x.classList.toggle('is-active', x.dataset.anCa === anCalcAng));
      runAnCalc();
    }));
    document.getElementById('anCalcRunBtn').addEventListener('click', runAnCalc);
    root.querySelectorAll('[data-an-cex]').forEach((b) => b.addEventListener('click', () => {
      const [m, f, a, bb] = b.dataset.anCex.split('|');
      anCalcMode = m;
      root.querySelectorAll('[data-an-cm]').forEach((x) => x.classList.toggle('is-active', x.dataset.anCm === anCalcMode));
      updateAnCalcLabels();
      anCalcFn.value = f; anCalcA.value = a; anCalcB.value = bb;
      runAnCalc();
    }));

    /* --- Analisi 2: Multivariable & Double Integral --- */
    const mvExpr = document.getElementById('mvExpr');
    const mvX0 = document.getElementById('mvX0');
    const mvY0 = document.getElementById('mvY0');
    const mvOut = document.getElementById('mvOut');
    const diOut = document.getElementById('diOut');

    function runMultiVar() {
      try {
        const r = An.multivariableAnalyze(mvExpr.value.trim(), parseNum(mvX0.value, 0), parseNum(mvY0.value, 0), 'RAD');
        const cls = r.classification.includes('MINIMO') || r.classification.includes('MASSIMO') ? 'status-success' : r.classification.includes('SELLA') ? 'status-danger' : 'status-primary';
        mvOut.innerHTML = `
          <div class="status-banner ${cls}">${esc(r.classification)}</div>
          <div class="metrics-grid">
            <div class="metric-tile"><span class="metric-lbl">f(x₀, y₀)</span><span class="metric-val mono">${esc(fmt(r.f0))}</span></div>
            <div class="metric-tile"><span class="metric-lbl">Gradiente ∇f</span><span class="metric-val mono">(${esc(fmt(r.fx))}, ${esc(fmt(r.fy))})</span></div>
            <div class="metric-tile"><span class="metric-lbl">Norma ‖∇f‖</span><span class="metric-val mono">${esc(fmt(r.gradNorm))}</span></div>
            <div class="metric-tile"><span class="metric-lbl">det(H)</span><span class="metric-val mono">${esc(fmt(r.detH))}</span></div>
            <div class="metric-tile"><span class="metric-lbl">Hessiana [fₓₓ, fₓᵧ; fᵧₓ, fᵧᵧ]</span><span class="metric-val mono">[${esc(fmt(r.fxx))}, ${esc(fmt(r.fxy))}; ${esc(fmt(r.fxy))}, ${esc(fmt(r.fyy))}]</span></div>
            <div class="metric-tile"><span class="metric-lbl">Laplaciano Δf = tr(H)</span><span class="metric-val mono">${esc(fmt(r.traceH))}</span></div>
          </div>
          ${r.symFx && r.symFy ? `<div class="metrics-grid"><div class="metric-tile"><span class="metric-lbl">∂f/∂x simbolica</span><span class="metric-val mono">${esc(r.symFx)}</span></div><div class="metric-tile"><span class="metric-lbl">∂f/∂y simbolica</span><span class="metric-val mono">${esc(r.symFy)}</span></div></div>` : ''}
        `;
      } catch (err) {
        mvOut.innerHTML = `<div class="status-banner status-danger">${esc(err.message)}</div>`;
      }
    }

    function runDoubleInt() {
      try {
        const val = An.doubleIntegral(
          mvExpr.value.trim(),
          parseNum(document.getElementById('diAx').value, 0),
          parseNum(document.getElementById('diBx').value, 1),
          parseNum(document.getElementById('diAy').value, 0),
          parseNum(document.getElementById('diBy').value, 1),
          'RAD'
        );
        const fr = Adv.toFraction(val);
        diOut.textContent = `= ${fmt(val)}` + (fr ? ` (≈ ${fr})` : '');
      } catch (err) {
        diOut.textContent = err.message;
      }
    }

    document.getElementById('mvRunBtn').addEventListener('click', runMultiVar);
    document.getElementById('diRunBtn').addEventListener('click', runDoubleInt);
    root.querySelectorAll('[data-mv-ex]').forEach((b) => b.addEventListener('click', () => {
      const [e, x0, y0] = b.dataset.mvEx.split('|');
      mvExpr.value = e; mvX0.value = x0; mvY0.value = y0;
      runMultiVar(); runDoubleInt();
    }));

    /* --- Analisi 2: ODE Solvers + Precision Plot & Slope Field --- */
    let odeMode = 'ode2';
    let lastOdePoints = [];
    let lastOdeMeta = { xLabel: 't', yLabel: 'y(t)', ic: null, slopeFn: null };
    let odeHoverPx = null;
    const ode2Pane = document.getElementById('ode2Pane');
    const ode1Pane = document.getElementById('ode1Pane');
    const odeOut = document.getElementById('odeOut');
    const odeCanvas = document.getElementById('odeCanvas');
    const odeWrap = document.getElementById('odeCanvasWrap');

    function drawOdeCanvas() {
      const C = window.SciChart;
      const hi = C.setupHiDPI(odeCanvas, odeWrap);
      if (!hi || !lastOdePoints.length) return;
      const { ctx, w, h } = hi;

      const valid = lastOdePoints.filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y));
      if (!valid.length) return;

      let minX = Math.min(...valid.map((p) => p.x));
      let maxX = Math.max(...valid.map((p) => p.x));
      if (maxX - minX < 1e-9) { minX -= 1; maxX += 1; }

      // Guard Y bounds against runaway exponential growth so initial shape remains visible
      const ys = valid.map((p) => p.y);
      let minY = Math.min(0, ...ys);
      let maxY = Math.max(0, ...ys);
      const ySpan = Math.max(maxY - minY, 1.5);
      minY -= ySpan * 0.14;
      maxY += ySpan * 0.14;

      const frame = C.drawCartesianFrame(ctx, w, h, { minX, maxX, minY, maxY }, {
        xLabel: lastOdeMeta.xLabel,
        yLabel: lastOdeMeta.yLabel,
      });
      const pal = frame.pal;

      // Subtle Direction Field (Campo di Direzioni) for 1st-order RK4 y' = f(x, y)
      if (lastOdeMeta.slopeFn) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(frame.padL, frame.padT, frame.plotW, frame.plotH);
        ctx.clip();
        ctx.strokeStyle = pal.muted;
        ctx.globalAlpha = 0.36;
        ctx.lineWidth = 1.15;
        const cols = Math.max(10, Math.floor(frame.plotW / 32));
        const rows = Math.max(6, Math.floor(frame.plotH / 28));
        const pxPerX = frame.plotW / (maxX - minX);
        const pxPerY = frame.plotH / (maxY - minY);
        const segLen = 10;
        for (let i = 0; i < cols; i++) {
          const mx = minX + ((i + 0.5) / cols) * (maxX - minX);
          const px = frame.toX(mx);
          for (let j = 0; j < rows; j++) {
            const my = minY + ((j + 0.5) / rows) * (maxY - minY);
            const py = frame.toY(my);
            let slope;
            try { slope = lastOdeMeta.slopeFn(mx, my); } catch { continue; }
            if (!Number.isFinite(slope)) continue;
            const screenAngle = Math.atan2(-slope * pxPerY, pxPerX);
            const dx = Math.cos(screenAngle) * segLen * 0.5;
            const dy = Math.sin(screenAngle) * segLen * 0.5;
            ctx.beginPath(); ctx.moveTo(px - dx, py - dy); ctx.lineTo(px + dx, py + dy); ctx.stroke();
          }
        }
        ctx.restore();
      }

      C.plotSampledSeries(ctx, frame, valid, { color: pal.primary, width: 2.5, fill: !lastOdeMeta.slopeFn });

      // Initial condition glowing marker
      if (lastOdeMeta.ic) {
        const ix = frame.toX(lastOdeMeta.ic.x), iy = frame.toY(lastOdeMeta.ic.y);
        if (ix >= frame.padL - 4 && ix <= frame.padL + frame.plotW + 4 && iy >= frame.padT - 4 && iy <= frame.padT + frame.plotH + 4) {
          ctx.save();
          ctx.fillStyle = pal.success;
          ctx.strokeStyle = pal.card;
          ctx.lineWidth = 2.2;
          ctx.beginPath(); ctx.arc(ix, iy, 5.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.restore();
          C.drawPill(ctx, `(${fmt(lastOdeMeta.ic.x, 1)}, ${fmt(lastOdeMeta.ic.y, 2)})`, ix + 44, iy - 16, {
            color: pal.success, border: pal.success,
            bounds: { minX: frame.padL + 4, maxX: frame.padL + frame.plotW - 4, minY: frame.padT + 4, maxY: frame.padT + frame.plotH - 4 },
          });
        }
      }

      const leg = [{ label: lastOdeMeta.yLabel, color: pal.primary }];
      if (lastOdeMeta.slopeFn) leg.push({ label: 'Campo direzioni', color: pal.muted });
      leg.push({ label: 'Cond. iniziale', color: pal.success, dot: true });
      C.drawLegend(ctx, leg, w);

      // Hover Crosshair
      if (odeHoverPx !== null && odeHoverPx >= frame.padL && odeHoverPx <= frame.padL + frame.plotW) {
        const hx = frame.toMathX(odeHoverPx);
        // Find nearest point by x
        let best = valid[0], bestD = Infinity;
        for (const p of valid) {
          const d = Math.abs(p.x - hx);
          if (d < bestD) { bestD = d; best = p; }
        }
        const px = frame.toX(best.x), py = frame.toY(best.y);
        C.drawCrosshair(ctx, frame, px, py, pal.primary);
        C.drawPill(ctx, `${lastOdeMeta.xLabel} = ${fmt(best.x, 2)} · ${lastOdeMeta.yLabel} = ${fmt(best.y, 3)}`, frame.padL + 112, 18, { bounds: { minX: 8, maxX: w - 8, minY: 4, maxY: 34 } });
      }
    }

    window.SciChart.observeCanvas(odeWrap, drawOdeCanvas);
    odeCanvas.addEventListener('pointermove', (e) => {
      const rect = odeCanvas.getBoundingClientRect();
      odeHoverPx = e.clientX - rect.left;
      drawOdeCanvas();
    });
    odeCanvas.addEventListener('pointerleave', () => { odeHoverPx = null; drawOdeCanvas(); });

    function runODE2() {
      try {
        const a = parseNum(document.getElementById('odeA').value, 1);
        const b = parseNum(document.getElementById('odeB').value, 0);
        const c = parseNum(document.getElementById('odeC').value, 1);
        const y0 = parseNum(document.getElementById('odeY0').value, 1);
        const v0 = parseNum(document.getElementById('odeV0').value, 0);
        const tMax = Math.max(0.5, Math.min(200, Math.abs(parseNum(document.getElementById('odeTMax').value, 10))));
        const r = An.solveODE2(a, b, c, y0, v0);
        odeOut.innerHTML = `
          <div class="status-banner status-success">${esc(r.caseLabel)} · ${esc(r.rootsText)}</div>
          <div class="root-card"><span class="root-label">Soluzione generale</span><span class="root-val mono" style="font-size:0.9rem">${esc(r.generalText)}</span></div>
          <div class="root-card"><span class="root-label">Soluzione Cauchy (y(0)=${fmt(y0)}, y′(0)=${fmt(v0)})</span><span class="root-val mono" style="font-size:0.9rem">${esc(r.particularText)}</span></div>
        `;
        const pts = [];
        for (let i = 0; i <= 260; i++) {
          const t = (i / 260) * tMax;
          const y = r.evalY(t);
          if (Number.isFinite(y) && Math.abs(y) < 1e6) pts.push({ x: t, y });
        }
        lastOdePoints = pts;
        lastOdeMeta = { xLabel: 't', yLabel: 'y(t)', ic: { x: 0, y: y0 }, slopeFn: null };
        drawOdeCanvas();
      } catch (err) {
        odeOut.innerHTML = `<div class="status-banner status-danger">${esc(err.message)}</div>`;
      }
    }

    function runODE1() {
      try {
        const expr = document.getElementById('rkExpr').value.trim();
        const x0 = parseNum(document.getElementById('rkX0').value, 0);
        const y0 = parseNum(document.getElementById('rkY0').value, 1);
        const xEnd = parseNum(document.getElementById('rkXEnd').value, 10);
        const r = An.solveODE1RK4(expr, x0, y0, xEnd, 220, 'RAD');
        odeOut.innerHTML = `
          <div class="status-banner status-success">Runge-Kutta 4° ordine completato (passo h = ${esc(fmt(r.step))})</div>
          <div class="root-card"><span class="root-label">Valore finale y(${fmt(xEnd)})</span><span class="root-val mono">${esc(fmt(r.finalY))}</span></div>
        `;
        const compiled = SciMath.compile(expr);
        lastOdePoints = r.pts;
        lastOdeMeta = {
          xLabel: 'x',
          yLabel: 'y(x)',
          ic: { x: x0, y: y0 },
          slopeFn: (x, y) => compiled({ angleMode: 'RAD', x, y, t: x }),
        };
        drawOdeCanvas();
      } catch (err) {
        odeOut.innerHTML = `<div class="status-banner status-danger">${esc(err.message)}</div>`;
      }
    }

    root.querySelectorAll('[data-ode-m]').forEach((b) => b.addEventListener('click', () => {
      odeMode = b.dataset.odeM;
      root.querySelectorAll('[data-ode-m]').forEach((x) => x.classList.toggle('is-active', x.dataset.odeM === odeMode));
      ode2Pane.style.display = odeMode === 'ode2' ? 'flex' : 'none';
      ode1Pane.style.display = odeMode === 'ode1' ? 'flex' : 'none';
      if (odeMode === 'ode2') runODE2(); else runODE1();
    }));
    document.getElementById('ode2Btn').addEventListener('click', runODE2);
    document.getElementById('ode1Btn').addEventListener('click', runODE1);
    root.querySelectorAll('[data-ode2-ex]').forEach((b) => b.addEventListener('click', () => {
      const [a, bb, c, y0, v0] = b.dataset.ode2Ex.split('|');
      document.getElementById('odeA').value = a; document.getElementById('odeB').value = bb; document.getElementById('odeC').value = c; document.getElementById('odeY0').value = y0; document.getElementById('odeV0').value = v0;
      runODE2();
    }));
    root.querySelectorAll('[data-rk-ex]').forEach((b) => b.addEventListener('click', () => {
      const [e, x0, y0, xe] = b.dataset.rkEx.split('|');
      document.getElementById('rkExpr').value = e; document.getElementById('rkX0').value = x0; document.getElementById('rkY0').value = y0; document.getElementById('rkXEnd').value = xe;
      runODE1();
    }));

    /* --- Analisi 3-4: Fourier Series + Periodic Canvas & Harmonics Slider --- */
    let lastFourier = null;
    let fourPeriods = 2;
    let fourHoverPx = null;
    const fourCanvas = document.getElementById('fourCanvas');
    const fourWrap = document.getElementById('fourCanvasWrap');
    const fourOut = document.getElementById('fourOut');
    const fourNSlider = document.getElementById('fourN');
    const fourNVal = document.getElementById('fourNVal');

    function wrapPeriodic(x, L) {
      const P = 2 * L;
      let u = ((x + L) % P + P) % P - L;
      if (Math.abs(u) < 1e-9) u = x >= 0 ? 1e-6 : -1e-6;
      return u;
    }

    function drawFourierCanvas() {
      const C = window.SciChart;
      const hi = C.setupHiDPI(fourCanvas, fourWrap);
      if (!hi || !lastFourier) return;
      const { ctx, w, h } = hi;

      const L = lastFourier.L;
      const minX = -L * fourPeriods;
      const maxX = L * fourPeriods;
      const samples = Math.max(320, Math.floor(w * 1.4));

      const origPts = [], approxPts = [];
      let minY = Infinity, maxY = -Infinity;
      for (let i = 0; i <= samples; i++) {
        const x = minX + (i / samples) * (maxX - minX);
        const u = wrapPeriodic(x, L);
        let yO = NaN;
        try { yO = lastFourier.evalOrig(u); } catch {}
        const yA = lastFourier.evalApprox(x);
        origPts.push({ x, y: yO });
        approxPts.push({ x, y: yA });
        if (Number.isFinite(yO)) { minY = Math.min(minY, yO); maxY = Math.max(maxY, yO); }
        if (Number.isFinite(yA)) { minY = Math.min(minY, yA); maxY = Math.max(maxY, yA); }
      }
      if (!Number.isFinite(minY)) { minY = -2; maxY = 2; }
      const yPad = Math.max((maxY - minY) * 0.18, 0.6);
      minY -= yPad; maxY += yPad;

      const isPiMultiple = Math.abs(L / Math.PI - Math.round((L / Math.PI) * 2) / 2) < 1e-3;
      const frame = C.drawCartesianFrame(ctx, w, h, { minX, maxX, minY, maxY }, {
        xLabel: 'x',
        yLabel: 'y',
        band: fourPeriods > 1 ? [-L, L] : null,
        xStep: isPiMultiple ? (fourPeriods > 1 ? Math.PI : Math.PI / 2) : undefined,
        xTickFmt: isPiMultiple ? C.formatPiTick : C.formatTick,
      });
      const pal = frame.pal;

      C.plotSampledSeries(ctx, frame, origPts, { color: pal.muted, width: 1.8, dash: [6, 4] });
      C.plotSampledSeries(ctx, frame, approxPts, { color: pal.primary, width: 2.5 });

      C.drawLegend(ctx, [
        { label: 'f(x) periodica', color: pal.muted, dash: [5, 3] },
        { label: `S_${lastFourier.N}(x) Fourier`, color: pal.primary },
      ], w);

      if (fourHoverPx !== null && fourHoverPx >= frame.padL && fourHoverPx <= frame.padL + frame.plotW) {
        const hx = frame.toMathX(fourHoverPx);
        const yA = lastFourier.evalApprox(hx);
        let yO = NaN;
        try { yO = lastFourier.evalOrig(wrapPeriodic(hx, L)); } catch {}
        C.drawCrosshair(ctx, frame, fourHoverPx, frame.toY(yA), pal.primary);
        const errTxt = Number.isFinite(yO) ? ` · |Δ|=${fmt(Math.abs(yO - yA), 3)}` : '';
        C.drawPill(ctx, `x=${fmt(hx, 2)} · Sₙ=${fmt(yA, 3)}${errTxt}`, frame.padL + 125, 18, { bounds: { minX: 8, maxX: w - 8, minY: 4, maxY: 34 } });
      }
    }

    window.SciChart.observeCanvas(fourWrap, drawFourierCanvas);
    fourCanvas.addEventListener('pointermove', (e) => {
      const rect = fourCanvas.getBoundingClientRect();
      fourHoverPx = e.clientX - rect.left;
      drawFourierCanvas();
    });
    fourCanvas.addEventListener('pointerleave', () => { fourHoverPx = null; drawFourierCanvas(); });

    function runFourier() {
      try {
        const nVal = parseInt(fourNSlider.value, 10) || 7;
        fourNVal.textContent = String(nVal);
        const r = An.fourierSeries(
          document.getElementById('fourExpr').value.trim(),
          parseNum(document.getElementById('fourL').value, Math.PI),
          nVal,
          'RAD'
        );
        lastFourier = r;
        const significant = r.coeffs.filter((c) => Math.abs(c.an) > 1e-4 || Math.abs(c.bn) > 1e-4).slice(0, 8);
        fourOut.innerHTML = `
          <div class="metrics-grid">
            <div class="metric-tile"><span class="metric-lbl">a₀ / 2 (valore medio)</span><span class="metric-val mono">${esc(fmt(r.a0 / 2, 5))}</span></div>
            ${significant.map((c) => `<div class="metric-tile"><span class="metric-lbl">Armonica n=${c.n}</span><span class="metric-val mono">a=${esc(fmt(c.an, 4))} · b=${esc(fmt(c.bn, 4))}</span></div>`).join('')}
          </div>
        `;
        drawFourierCanvas();
      } catch (err) {
        fourOut.innerHTML = `<div class="status-banner status-danger">${esc(err.message)}</div>`;
      }
    }

    fourNSlider.addEventListener('input', runFourier);
    root.querySelectorAll('[data-fspan]').forEach((b) => b.addEventListener('click', () => {
      fourPeriods = Number(b.dataset.fspan);
      root.querySelectorAll('[data-fspan]').forEach((x) => x.classList.toggle('is-active', Number(x.dataset.fspan) === fourPeriods));
      drawFourierCanvas();
    }));
    document.getElementById('fourBtn').addEventListener('click', runFourier);
    root.querySelectorAll('[data-f-ex]').forEach((b) => b.addEventListener('click', () => {
      const [e, l, n] = b.dataset.fEx.split('|');
      document.getElementById('fourExpr').value = e;
      document.getElementById('fourL').value = l;
      fourNSlider.value = n;
      fourNVal.textContent = n;
      runFourier();
    }));

    const lapOut = document.getElementById('lapOut');
    function runLaplace(exactHint) {
      try {
        const expr = document.getElementById('lapExpr').value.trim();
        const s = parseNum(document.getElementById('lapS').value, 2);
        const val = An.laplaceNumeric(expr, s, 'RAD');
        const fr = Adv.toFraction(val);
        lapOut.innerHTML = `
          <div class="root-card">
            <span class="root-label">ℒ{${esc(expr)}}(${esc(fmt(s))})</span>
            <span class="root-val mono">${esc(fmt(val))}</span>
            ${fr ? `<span class="root-frac mono">≈ ${esc(fr)}</span>` : ''}
          </div>
          ${exactHint ? `<div class="status-banner status-primary">Formula esatta di controllo: ${esc(exactHint)}</div>` : ''}
        `;
      } catch (err) {
        lapOut.innerHTML = `<div class="status-banner status-danger">${esc(err.message)}</div>`;
      }
    }
    document.getElementById('lapBtn').addEventListener('click', () => runLaplace(''));
    root.querySelectorAll('[data-lap-ex]').forEach((b) => b.addEventListener('click', () => {
      const [e, s, hint] = b.dataset.lapEx.split('|');
      document.getElementById('lapExpr').value = e;
      document.getElementById('lapS').value = s;
      runLaplace(hint);
    }));

    // Initial calculations
    runSymDiff();
    runLimit();
    runTaylor();
    runAnCalc();
    runMultiVar();
    runDoubleInt();
    runODE2();
    runFourier();
    runLaplace('3 / (s² + 9) = 3/13');
  }

  /* =========================================================================
     STUDIO: FORMULARIO COMPLETO (ANALISI 1, 2, 3, 4) — Searchable Tables
     ========================================================================= */
  function initFormulasStudio() {
    const root = document.getElementById('studioFormulas');
    if (!root) return;

    root.innerHTML = `
      <div class="card-shell">
        <div class="pane-header flex-wrap-gap">
          <span class="pane-label">Formulario Completo · Analisi Matematica 1, 2, 3 e 4</span>
          <span id="formCountTag" class="mini-tag mono"></span>
        </div>

        <div class="formula-toolbar">
          <input type="search" id="formSearchInput" class="adv-input" placeholder="Cerca una formula (es. sin, parti, Taylor, Gauss, Laplace, residui, EDO)..." aria-label="Cerca nel formulario" />
          <div class="preset-row" id="formCatPills">
            <button type="button" data-fcat="all" class="pill-btn pill-outlined is-active">Tutte</button>
            <button type="button" data-fcat="derivate" class="pill-btn pill-outlined">Derivate</button>
            <button type="button" data-fcat="integrali" class="pill-btn pill-outlined">Integrali</button>
            <button type="button" data-fcat="limiti" class="pill-btn pill-outlined">Limiti · Taylor · Serie</button>
            <button type="button" data-fcat="analisi2" class="pill-btn pill-outlined">Analisi 2 (Multivariata &amp; EDO)</button>
            <button type="button" data-fcat="analisi34" class="pill-btn pill-outlined">Analisi 3–4 (Complessa · Fourier · Laplace · EDP)</button>
          </div>
        </div>
      </div>

      <div id="formulasContainer" class="stack-gap"></div>
    `;

    let activeCat = 'all';
    const searchInput = document.getElementById('formSearchInput');
    const container = document.getElementById('formulasContainer');
    const countTag = document.getElementById('formCountTag');

    function renderFormulas() {
      const q = searchInput.value.trim().toLowerCase();
      let totalItems = 0;
      const sectionsHtml = [];

      for (const sec of An.FORMULAS_CATALOG) {
        if (activeCat !== 'all' && sec.cat !== activeCat) continue;
        const matched = sec.items.filter((it) => {
          if (!q) return true;
          return (
            it.expr.toLowerCase().includes(q) ||
            it.res.toLowerCase().includes(q) ||
            it.note.toLowerCase().includes(q) ||
            sec.title.toLowerCase().includes(q) ||
            sec.level.toLowerCase().includes(q)
          );
        });
        if (!matched.length) continue;
        totalItems += matched.length;

        sectionsHtml.push(`
          <div class="card-shell">
            <div class="pane-header flex-wrap-gap">
              <span class="pane-label" style="text-transform:none;font-size:0.9rem;color:var(--fg,var(--foreground))">${esc(sec.title)}</span>
              <span class="mini-tag">${esc(sec.level)} · ${matched.length} formule</span>
            </div>
            <div class="formula-table-wrap">
              <table class="formula-table">
                <thead>
                  <tr>
                    <th>Funzione / Espressione</th>
                    <th>Formula / Risultato</th>
                    <th>Note / Condizioni</th>
                    <th style="width:68px"></th>
                  </tr>
                </thead>
                <tbody>
                  ${matched.map((it) => `
                    <tr>
                      <td class="mono f-col-expr">${esc(it.expr)}</td>
                      <td class="mono f-col-res">${esc(it.res)}</td>
                      <td class="f-col-note">${esc(it.note)}</td>
                      <td style="text-align:right">
                        <button type="button" data-copy-f="${esc(it.expr + '  →  ' + it.res)}" class="pill-btn pill-outlined" title="Copia formula">Copia</button>
                      </td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>
        `);
      }

      countTag.textContent = `${totalItems} formule`;
      container.innerHTML = sectionsHtml.length
        ? sectionsHtml.join('')
        : `<div class="card-shell"><div class="status-banner status-primary">Nessuna formula trovata per "${esc(q)}". Prova con un termine diverso (es. sin, ln, parti, Laplace, Stokes).</div></div>`;
    }

    searchInput.addEventListener('input', renderFormulas);
    root.querySelectorAll('[data-fcat]').forEach((b) => {
      b.addEventListener('click', () => {
        activeCat = b.dataset.fcat;
        root.querySelectorAll('[data-fcat]').forEach((x) => x.classList.toggle('is-active', x.dataset.fcat === activeCat));
        renderFormulas();
      });
    });

    container.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-copy-f]');
      if (!btn) return;
      const text = btn.dataset.copyF;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).catch(() => {});
      }
      btn.textContent = '✓';
      setTimeout(() => { btn.textContent = 'Copia'; }, 1100);
    });

    renderFormulas();
  }

  initAnalisiStudio();
  initFormulasStudio();
})();
