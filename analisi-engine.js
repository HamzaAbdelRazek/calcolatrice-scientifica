(function (root) {
  'use strict';

  const EPS = 1e-11;

  function clean(v) {
    if (!Number.isFinite(v)) return v;
    if (Math.abs(v) < 1e-12) return 0;
    const c = Number(v.toPrecision(12));
    return Object.is(c, -0) ? 0 : c;
  }

  function fmt(v, digits) {
    if (!Number.isFinite(v)) return 'Indefinito';
    const c = clean(v);
    if (c === 0) return '0';
    if (digits !== undefined) return Number(c.toFixed(digits)).toString();
    if (Math.abs(c) >= 1e10 || (Math.abs(c) > 0 && Math.abs(c) < 1e-6)) {
      return c.toExponential(6).replace(/\.?0+e/, 'e');
    }
    return Number(c.toPrecision(10)).toString();
  }

  /* =========================================================================
     1. SYMBOLIC DIFFERENTIATION ENGINE (AST -> d/dx -> Simplified AST -> String)
     ========================================================================= */
  const NUM = (value) => ({ type: 'NUMBER', value });
  const BIN = (op, left, right) => ({ type: 'BINARY', op, left, right });
  const UNA = (op, expr) => ({ type: 'UNARY', op, expr });
  const CALL = (fn, args) => ({ type: 'CALL', fn, args });

  function dependsOn(node, v) {
    if (!node) return false;
    if (node.type === 'VAR') return node.value === v;
    if (node.type === 'NUMBER' || node.type === 'CONST') return false;
    if (node.type === 'UNARY' || node.type === 'POSTFIX') return dependsOn(node.expr, v);
    if (node.type === 'BINARY') return dependsOn(node.left, v) || dependsOn(node.right, v);
    if (node.type === 'CALL') return node.args.some((a) => dependsOn(a, v));
    return false;
  }

  function diffNode(node, v, rules) {
    if (!dependsOn(node, v)) return NUM(0);

    switch (node.type) {
      case 'VAR':
        return NUM(node.value === v ? 1 : 0);

      case 'UNARY':
        return node.op === '-' ? UNA('-', diffNode(node.expr, v, rules)) : diffNode(node.expr, v, rules);

      case 'POSTFIX': {
        if (node.op === '²') return diffNode(BIN('^', node.expr, NUM(2)), v, rules);
        if (node.op === '³') return diffNode(BIN('^', node.expr, NUM(3)), v, rules);
        if (node.op === '⁻¹') return diffNode(BIN('^', node.expr, NUM(-1)), v, rules);
        throw new Error('Derivazione simbolica non supportata per operatore ' + node.op);
      }

      case 'BINARY': {
        const u = node.left, w = node.right;
        if (node.op === '+' || node.op === '-') {
          rules.add('Linearità (somma/differenza)');
          return BIN(node.op, diffNode(u, v, rules), diffNode(w, v, rules));
        }
        if (node.op === '*') {
          if (!dependsOn(u, v)) return BIN('*', u, diffNode(w, v, rules));
          if (!dependsOn(w, v)) return BIN('*', diffNode(u, v, rules), w);
          rules.add('Regola del prodotto (f·g)′ = f′g + fg′');
          return BIN('+', BIN('*', diffNode(u, v, rules), w), BIN('*', u, diffNode(w, v, rules)));
        }
        if (node.op === '/') {
          if (!dependsOn(w, v)) return BIN('/', diffNode(u, v, rules), w);
          rules.add('Regola del quoziente (f/g)′ = (f′g − fg′)/g²');
          return BIN(
            '/',
            BIN('-', BIN('*', diffNode(u, v, rules), w), BIN('*', u, diffNode(w, v, rules))),
            BIN('^', w, NUM(2))
          );
        }
        if (node.op === '^') {
          const uDep = dependsOn(u, v);
          const wDep = dependsOn(w, v);
          if (uDep && !wDep) {
            rules.add('Regola della potenza (u^n)′ = n·u^(n−1)·u′');
            const du = diffNode(u, v, rules);
            return BIN('*', BIN('*', w, BIN('^', u, BIN('-', w, NUM(1)))), du);
          }
          if (!uDep && wDep) {
            const dw = diffNode(w, v, rules);
            if (u.type === 'CONST' && u.value === 'e') {
              rules.add('Esponenziale naturale (e^u)′ = e^u·u′');
              return BIN('*', BIN('^', u, w), dw);
            }
            rules.add('Esponenziale generica (a^u)′ = a^u·ln(a)·u′');
            return BIN('*', BIN('*', BIN('^', u, w), CALL('ln', [u])), dw);
          }
          // Both base and exponent depend on v (e.g. x^x)
          rules.add('Derivata logaritmica (f^g)′ = f^g·(g′ln(f) + g·f′/f)');
          const du = diffNode(u, v, rules);
          const dw = diffNode(w, v, rules);
          return BIN(
            '*',
            BIN('^', u, w),
            BIN('+', BIN('*', dw, CALL('ln', [u])), BIN('/', BIN('*', w, du), u))
          );
        }
        throw new Error('Operatore non supportato simbolicamente: ' + node.op);
      }

      case 'CALL': {
        const u = node.args[0];
        const du = diffNode(u, v, rules);
        if (u.type !== 'VAR') rules.add('Regola della catena f(g(x))′ = f′(g(x))·g′(x)');

        switch (node.fn) {
          case 'sin':
            rules.add('d/dx sin(u) = cos(u)·u′');
            return BIN('*', CALL('cos', [u]), du);
          case 'cos':
            rules.add('d/dx cos(u) = −sin(u)·u′');
            return BIN('*', UNA('-', CALL('sin', [u])), du);
          case 'tan':
            rules.add('d/dx tan(u) = u′ / cos²(u)');
            return BIN('/', du, BIN('^', CALL('cos', [u]), NUM(2)));
          case 'asin':
            rules.add('d/dx arcsin(u) = u′ / √(1 − u²)');
            return BIN('/', du, CALL('sqrt', [BIN('-', NUM(1), BIN('^', u, NUM(2)))]));
          case 'acos':
            rules.add('d/dx arccos(u) = −u′ / √(1 − u²)');
            return BIN('/', UNA('-', du), CALL('sqrt', [BIN('-', NUM(1), BIN('^', u, NUM(2)))]));
          case 'atan':
            rules.add('d/dx arctan(u) = u′ / (1 + u²)');
            return BIN('/', du, BIN('+', NUM(1), BIN('^', u, NUM(2))));
          case 'sinh':
            rules.add('d/dx sinh(u) = cosh(u)·u′');
            return BIN('*', CALL('cosh', [u]), du);
          case 'cosh':
            rules.add('d/dx cosh(u) = sinh(u)·u′');
            return BIN('*', CALL('sinh', [u]), du);
          case 'tanh':
            rules.add('d/dx tanh(u) = u′ / cosh²(u)');
            return BIN('/', du, BIN('^', CALL('cosh', [u]), NUM(2)));
          case 'asinh':
            return BIN('/', du, CALL('sqrt', [BIN('+', BIN('^', u, NUM(2)), NUM(1))]));
          case 'acosh':
            return BIN('/', du, CALL('sqrt', [BIN('-', BIN('^', u, NUM(2)), NUM(1))]));
          case 'atanh':
            return BIN('/', du, BIN('-', NUM(1), BIN('^', u, NUM(2))));
          case 'ln':
            rules.add('d/dx ln(u) = u′ / u');
            return BIN('/', du, u);
          case 'log':
            rules.add('d/dx log₁₀(u) = u′ / (u·ln(10))');
            return BIN('/', du, BIN('*', u, CALL('ln', [NUM(10)])));
          case 'log2':
            rules.add('d/dx log₂(u) = u′ / (u·ln(2))');
            return BIN('/', du, BIN('*', u, CALL('ln', [NUM(2)])));
          case 'exp':
            rules.add('d/dx exp(u) = exp(u)·u′');
            return BIN('*', CALL('exp', [u]), du);
          case 'sqrt':
            rules.add('d/dx √u = u′ / (2√u)');
            return BIN('/', du, BIN('*', NUM(2), CALL('sqrt', [u])));
          case 'cbrt':
            rules.add('d/dx ∛u = u′ / (3·(∛u)²)');
            return BIN('/', du, BIN('*', NUM(3), BIN('^', CALL('cbrt', [u]), NUM(2))));
          case 'abs':
            rules.add('d/dx |u| = (u / |u|)·u′');
            return BIN('*', BIN('/', u, CALL('abs', [u])), du);
          default:
            throw new Error('Funzione non derivabile simbolicamente: ' + node.fn);
        }
      }

      default:
        throw new Error('Espressione non derivabile simbolicamente');
    }
  }

  function isNum(n, val) {
    return n && n.type === 'NUMBER' && (val === undefined || Math.abs(n.value - val) < 1e-12);
  }

  function simplify(node) {
    if (!node) return node;
    if (node.type === 'NUMBER') return NUM(clean(node.value));
    if (node.type === 'CONST' || node.type === 'VAR') return node;

    if (node.type === 'UNARY') {
      const e = simplify(node.expr);
      if (node.op === '+') return e;
      if (isNum(e)) return NUM(clean(-e.value));
      if (e.type === 'UNARY' && e.op === '-') return e.expr;
      if (e.type === 'BINARY' && e.op === '*' && isNum(e.left)) {
        return simplify(BIN('*', NUM(-e.left.value), e.right));
      }
      return UNA('-', e);
    }

    if (node.type === 'POSTFIX') {
      const e = simplify(node.expr);
      if (node.op === '²') return simplify(BIN('^', e, NUM(2)));
      if (node.op === '³') return simplify(BIN('^', e, NUM(3)));
      return { type: 'POSTFIX', op: node.op, expr: e };
    }

    if (node.type === 'CALL') {
      const args = node.args.map(simplify);
      if (node.fn === 'ln' && args[0].type === 'CONST' && args[0].value === 'e') return NUM(1);
      if (node.fn === 'ln' && isNum(args[0], 1)) return NUM(0);
      return CALL(node.fn, args);
    }

    if (node.type === 'BINARY') {
      let l = simplify(node.left);
      let r = simplify(node.right);
      const op = node.op;

      if (op === '+') {
        if (isNum(l, 0)) return r;
        if (isNum(r, 0)) return l;
        if (isNum(l) && isNum(r)) return NUM(clean(l.value + r.value));
        if (r.type === 'UNARY' && r.op === '-') return simplify(BIN('-', l, r.expr));
        if (isNum(r) && r.value < 0) return simplify(BIN('-', l, NUM(-r.value)));
        return BIN('+', l, r);
      }

      if (op === '-') {
        if (isNum(r, 0)) return l;
        if (isNum(l, 0)) return simplify(UNA('-', r));
        if (isNum(l) && isNum(r)) return NUM(clean(l.value - r.value));
        if (r.type === 'UNARY' && r.op === '-') return simplify(BIN('+', l, r.expr));
        if (isNum(r) && r.value < 0) return simplify(BIN('+', l, NUM(-r.value)));
        if (nodeKey(l) === nodeKey(r)) return NUM(0);
        return BIN('-', l, r);
      }

      if (op === '*') {
        if (isNum(l, 0) || isNum(r, 0)) return NUM(0);
        if (isNum(l, 1)) return r;
        if (isNum(r, 1)) return l;
        if (isNum(l, -1)) return simplify(UNA('-', r));
        if (isNum(r, -1)) return simplify(UNA('-', l));
        if (isNum(l) && isNum(r)) return NUM(clean(l.value * r.value));

        // Pull constant factor to left
        if (!isNum(l) && isNum(r)) { const t = l; l = r; r = t; }

        // Combine nested numeric factors: c1 * (c2 * expr) -> (c1*c2) * expr
        if (isNum(l) && r.type === 'BINARY' && r.op === '*' && isNum(r.left)) {
          return simplify(BIN('*', NUM(clean(l.value * r.left.value)), r.right));
        }
        // Pull unary minus out of products
        if (l.type === 'UNARY' && l.op === '-') return simplify(UNA('-', BIN('*', l.expr, r)));
        if (r.type === 'UNARY' && r.op === '-') return simplify(UNA('-', BIN('*', l, r.expr)));
        // (a / b) * b -> a
        if (l.type === 'BINARY' && l.op === '/' && nodeKey(l.right) === nodeKey(r)) return l.left;
        if (r.type === 'BINARY' && r.op === '/' && nodeKey(r.right) === nodeKey(l)) return r.left;
        // c * (a / b) -> (c*a)/b if cleaner
        return BIN('*', l, r);
      }

      if (op === '/') {
        if (isNum(l, 0)) return NUM(0);
        if (isNum(r, 1)) return l;
        if (isNum(r, -1)) return simplify(UNA('-', l));
        if (isNum(l) && isNum(r) && Math.abs(r.value) > EPS) {
          const q = l.value / r.value;
          if (Math.abs(q - Math.round(q)) < 1e-10) return NUM(Math.round(q));
        }
        if (nodeKey(l) === nodeKey(r)) return NUM(1);
        return BIN('/', l, r);
      }

      if (op === '^') {
        if (isNum(r, 0)) return NUM(1);
        if (isNum(r, 1)) return l;
        if (isNum(l, 0) && isNum(r) && r.value > 0) return NUM(0);
        if (isNum(l, 1)) return NUM(1);
        if (isNum(l) && isNum(r) && Number.isInteger(r.value) && Math.abs(r.value) <= 8) {
          return NUM(clean(Math.pow(l.value, r.value)));
        }
        return BIN('^', l, r);
      }
    }
    return node;
  }

  function nodeKey(n) {
    if (!n) return '';
    if (n.type === 'NUMBER') return 'N:' + n.value;
    if (n.type === 'CONST') return 'C:' + n.value;
    if (n.type === 'VAR') return 'V:' + n.value;
    if (n.type === 'UNARY') return 'U:' + n.op + '(' + nodeKey(n.expr) + ')';
    if (n.type === 'BINARY') return 'B:' + n.op + '(' + nodeKey(n.left) + ',' + nodeKey(n.right) + ')';
    if (n.type === 'CALL') return 'F:' + n.fn + '(' + n.args.map(nodeKey).join(',') + ')';
    return '';
  }

  function prec(node) {
    if (!node) return 10;
    if (node.type === 'BINARY') {
      if (node.op === '+' || node.op === '-') return 1;
      if (node.op === '*' || node.op === '/') return 2;
      if (node.op === '^') return 4;
    }
    if (node.type === 'UNARY') return 3;
    return 5;
  }

  function astToString(node, parentPrec, isRight) {
    const p = prec(node);
    const wrap = (s) => (parentPrec !== undefined && (p < parentPrec || (isRight && p === parentPrec && node.type === 'BINARY' && (node.op === '-' || node.op === '/' || node.op === '^')))) ? `(${s})` : s;

    if (node.type === 'NUMBER') return node.value < 0 && parentPrec > 1 ? `(${fmt(node.value)})` : fmt(node.value);
    if (node.type === 'CONST') return node.value === 'pi' ? 'π' : node.value === 'phi' ? 'φ' : node.value;
    if (node.type === 'VAR') return node.value;
    if (node.type === 'UNARY') {
      const inner = astToString(node.expr, 3, false);
      return wrap(node.op === '-' ? `-${inner}` : inner);
    }
    if (node.type === 'CALL') {
      if (node.fn === 'sqrt') return `√(${astToString(node.args[0], 0, false)})`;
      if (node.fn === 'cbrt') return `∛(${astToString(node.args[0], 0, false)})`;
      return `${node.fn}(${node.args.map((a) => astToString(a, 0, false)).join(', ')})`;
    }
    if (node.type === 'BINARY') {
      if (node.op === '+' || node.op === '-') {
        const l = astToString(node.left, 1, false);
        const r = astToString(node.right, 1, true);
        return wrap(`${l} ${node.op === '-' ? '−' : '+'} ${r}`);
      }
      if (node.op === '*') {
        const l = astToString(node.left, 2, false);
        const r = astToString(node.right, 2, true);
        // Clean implicit multiplication for c * x or c * sin(x)
        if (node.left.type === 'NUMBER' && (node.right.type === 'VAR' || node.right.type === 'CONST' || node.right.type === 'CALL' || (node.right.type === 'BINARY' && node.right.op === '^' && node.right.left.type === 'VAR'))) {
          return wrap(`${l}${r}`);
        }
        return wrap(`${l} × ${r}`);
      }
      if (node.op === '/') {
        const l = astToString(node.left, 2, false);
        const r = astToString(node.right, 3, true);
        return wrap(`${l} / ${r}`);
      }
      if (node.op === '^') {
        const l = astToString(node.left, 4, true);
        const r = astToString(node.right, 4, false);
        return wrap(`${l}^${r}`);
      }
    }
    return '';
  }

  function symbolicDiff(expr, variable) {
    const v = variable || 'x';
    const ast = root.SciMath.parseToAST(expr);
    const rules = new Set();
    const d1Ast = simplify(diffNode(ast, v, rules));
    const d1Str = astToString(d1Ast, 0, false);

    let d2Str = '';
    try {
      const r2 = new Set();
      const d2Ast = simplify(diffNode(d1Ast, v, r2));
      d2Str = astToString(d2Ast, 0, false);
    } catch {
      d2Str = '';
    }

    return {
      expr,
      variable: v,
      first: d1Str,
      second: d2Str,
      firstAst: d1Ast,
      rules: Array.from(rules),
    };
  }

  /* =========================================================================
     2. NUMERICAL LIMITS (x -> x0-, x0+, +inf, -inf)
     ========================================================================= */
  function computeLimit(expr, targetRaw, angleMode) {
    const fn = root.SciMath.compile(expr);
    const ev = (x) => fn({ angleMode: angleMode || 'RAD', x });
    const tStr = String(targetRaw || '0').trim().toLowerCase();

    function analyzeSeq(xs) {
      const vals = [];
      for (const x of xs) {
        try {
          const y = ev(x);
          if (Number.isFinite(y)) vals.push(y);
        } catch {}
      }
      if (vals.length < 3) return { type: 'UNDEF', text: 'Non definito' };
      const last = vals[vals.length - 1];
      const prev = vals[vals.length - 2];
      const prev2 = vals[vals.length - 3];

      // Divergence to +inf or -inf
      if (Math.abs(last) > 1e6 && Math.abs(last) > Math.abs(prev) * 2.2) {
        return { type: 'INF', sign: last > 0 ? 1 : -1, text: last > 0 ? '+∞' : '−∞' };
      }
      // Check monotone / Cauchy convergence
      const d1 = Math.abs(last - prev);
      const d2 = Math.abs(prev - prev2);
      const tol = 1e-4 * Math.max(1, Math.abs(last));
      if (d1 < tol || (d2 > 0 && d1 < d2 * 0.6 && d1 < 1e-2 * Math.max(1, Math.abs(last)))) {
        const val = clean(last);
        return { type: 'FINITE', value: val, text: fmt(val) };
      }
      return { type: 'OSC', text: 'Oscillante / Non esiste' };
    }

    if (tStr === 'inf' || tStr === '+inf' || tStr === '∞' || tStr === '+∞') {
      const res = analyzeSeq([10, 50, 200, 1000, 5000, 20000, 100000, 500000]);
      return { mode: 'INF', target: '+∞', overall: res };
    }
    if (tStr === '-inf' || tStr === '−inf' || tStr === '-∞' || tStr === '−∞') {
      const res = analyzeSeq([-10, -50, -200, -1000, -5000, -20000, -100000, -500000]);
      return { mode: 'INF', target: '−∞', overall: res };
    }

    const x0 = root.SciMath.evaluate(targetRaw, { angleMode: 'RAD' });
    const hs = [1e-1, 1e-2, 1e-3, 1e-4, 1e-5, 1e-6, 1e-7];
    const left = analyzeSeq(hs.map((h) => x0 - h));
    const right = analyzeSeq(hs.map((h) => x0 + h));

    let overall;
    if (left.type === 'FINITE' && right.type === 'FINITE') {
      if (Math.abs(left.value - right.value) < 1e-3 * Math.max(1, Math.abs(left.value))) {
        const avg = clean((left.value + right.value) / 2);
        overall = { type: 'FINITE', value: avg, text: fmt(avg) };
      } else {
        overall = { type: 'NONE', text: 'Non esiste (limite destro ≠ sinistro)' };
      }
    } else if (left.type === 'INF' && right.type === 'INF' && left.sign === right.sign) {
      overall = left;
    } else if (left.type === 'UNDEF' && right.type !== 'UNDEF') {
      overall = { type: right.type, value: right.value, text: `${right.text} (solo da destra)` };
    } else if (right.type === 'UNDEF' && left.type !== 'UNDEF') {
      overall = { type: left.type, value: left.value, text: `${left.text} (solo da sinistra)` };
    } else {
      overall = { type: 'NONE', text: 'Non esiste' };
    }

    let directVal = null;
    try { directVal = ev(x0); } catch {}
    return { mode: 'POINT', target: fmt(x0), x0, left, right, overall, directVal };
  }

  /* =========================================================================
     3. TAYLOR / MCLAURIN POLYNOMIAL GENERATOR (Analisi 1)
     ========================================================================= */
  function taylorSeries(expr, x0, order, evalAt, angleMode) {
    const n = Math.min(Math.max(Math.round(order), 1), 6);
    const mode = angleMode || 'RAD';
    const coeffs = []; // c_k = f^(k)(x0) / k!

    // Prefer exact symbolic repeated differentiation when possible!
    let ast = null;
    try { ast = root.SciMath.parseToAST(expr); } catch {}

    let curAst = ast;
    let fact = 1;
    let symOk = !!ast;

    for (let k = 0; k <= n; k++) {
      if (k > 1) fact *= k;
      if (symOk) {
        try {
          const str = astToString(curAst, 0, false);
          const val = root.SciMath.evaluate(str, { angleMode: mode, x: x0 });
          coeffs.push({ k, deriv: clean(val), coeff: clean(val / fact) });
          if (k < n) curAst = simplify(diffNode(curAst, 'x', new Set()));
          continue;
        } catch {
          symOk = false;
        }
      }
      // Fallback: central finite difference for order k
      const fn = root.SciMath.compile(expr);
      const h = Math.pow(1e-2, 1 / Math.max(1, k * 0.45));
      let sum = 0;
      for (let j = 0; j <= k; j++) {
        // Binomial coeff C(k, j)
        let bin = 1;
        for (let m = 1; m <= j; m++) bin = (bin * (k - m + 1)) / m;
        const sign = j % 2 === 0 ? 1 : -1;
        sum += sign * bin * fn({ angleMode: mode, x: x0 + (k / 2 - j) * h });
      }
      const deriv = clean(sum / Math.pow(h, k));
      coeffs.push({ k, deriv, coeff: clean(deriv / fact) });
    }

    // Build readable polynomial T_n(x)
    const sup = (k) => (k === 1 ? '' : String(k).replace(/[0-9]/g, (c) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[c]));
    const shiftStr = Math.abs(x0) < EPS ? 'x' : `(x ${x0 > 0 ? '−' : '+'} ${fmt(Math.abs(x0))})`;
    const terms = [];
    for (const { k, coeff } of coeffs) {
      if (Math.abs(coeff) < 1e-10) continue;
      const absC = Math.abs(coeff);
      const frac = root.SciAdvanced ? root.SciAdvanced.toFraction(absC, 1000) : null;
      const cText = frac || fmt(absC, 6);
      const varPart = k === 0 ? '' : `${shiftStr}${sup(k)}`;
      const body = varPart && Math.abs(absC - 1) < 1e-10 ? varPart : varPart ? `${cText}·${varPart}` : cText;
      terms.push(terms.length === 0 ? `${coeff < 0 ? '−' : ''}${body}` : `${coeff < 0 ? ' − ' : ' + '}${body}`);
    }
    const polyText = (terms.length ? terms.join('') : '0') + ` + o(${shiftStr}${sup(n)})`;

    let approx = null, exact = null, err = null;
    if (Number.isFinite(evalAt)) {
      const dx = evalAt - x0;
      approx = clean(coeffs.reduce((acc, c) => acc + c.coeff * Math.pow(dx, c.k), 0));
      try {
        exact = root.SciMath.evaluate(expr, { angleMode: mode, x: evalAt });
        err = clean(Math.abs(exact - approx));
      } catch {}
    }

    return { order: n, x0: clean(x0), coeffs, polyText, approx, exact, err };
  }

  /* =========================================================================
     4. ANALISI 2: MULTIVARIABLE CALCULUS (Gradient, Hessian, Double Integral)
     ========================================================================= */
  function multivariableAnalyze(expr, x0, y0, angleMode) {
    const fn = root.SciMath.compile(expr);
    const ev = (x, y) => fn({ angleMode: angleMode || 'RAD', x, y });
    const h = 1e-4 * Math.max(1, Math.abs(x0), Math.abs(y0));
    const h2 = 1e-3 * Math.max(1, Math.abs(x0), Math.abs(y0));

    const f0 = clean(ev(x0, y0));
    const fx = clean((ev(x0 + h, y0) - ev(x0 - h, y0)) / (2 * h));
    const fy = clean((ev(x0, y0 + h) - ev(x0, y0 - h)) / (2 * h));
    const gradNorm = clean(Math.hypot(fx, fy));

    const fxx = clean((ev(x0 + h2, y0) - 2 * f0 + ev(x0 - h2, y0)) / (h2 * h2));
    const fyy = clean((ev(x0, y0 + h2) - 2 * f0 + ev(x0, y0 - h2)) / (h2 * h2));
    const fxy = clean((ev(x0 + h2, y0 + h2) - ev(x0 + h2, y0 - h2) - ev(x0 - h2, y0 + h2) + ev(x0 - h2, y0 - h2)) / (4 * h2 * h2));

    const detH = clean(fxx * fyy - fxy * fxy);
    const traceH = clean(fxx + fyy);

    let classification = 'Punto non stazionario (∇f ≠ 0)';
    if (gradNorm < 1e-5) {
      if (detH > 1e-6 && fxx > 0) classification = 'Punto di MINIMO locale (det H > 0, fₓₓ > 0)';
      else if (detH > 1e-6 && fxx < 0) classification = 'Punto di MASSIMO locale (det H > 0, fₓₓ < 0)';
      else if (detH < -1e-6) classification = 'Punto di SELLA (det H < 0)';
      else classification = 'Caso dubbio / degenere (det H ≈ 0)';
    }

    // Try symbolic partial derivatives too!
    let symFx = '', symFy = '';
    try { symFx = symbolicDiff(expr, 'x').first; } catch {}
    try { symFy = symbolicDiff(expr, 'y').first; } catch {}

    return { f0, fx, fy, gradNorm, fxx, fyy, fxy, detH, traceH, classification, symFx, symFy };
  }

  function doubleIntegral(expr, ax, bx, ay, by, angleMode) {
    const fn = root.SciMath.compile(expr);
    const ev = (x, y) => fn({ angleMode: angleMode || 'RAD', x, y });
    const nx = 40, ny = 40; // even for 2D composite Simpson
    const hx = (bx - ax) / nx;
    const hy = (by - ay) / ny;
    let total = 0;
    for (let i = 0; i <= nx; i++) {
      const wx = i === 0 || i === nx ? 1 : i % 2 === 1 ? 4 : 2;
      const x = ax + i * hx;
      for (let j = 0; j <= ny; j++) {
        const wy = j === 0 || j === ny ? 1 : j % 2 === 1 ? 4 : 2;
        const y = ay + j * hy;
        const v = ev(x, y);
        if (!Number.isFinite(v)) throw new Error('Discontinuità nel dominio di integrazione');
        total += wx * wy * v;
      }
    }
    return clean((hx * hy / 9) * total);
  }

  /* =========================================================================
     5. ANALISI 2–3: ODE SOLVERS (2nd-order linear analytic + 1st-order RK4)
     ========================================================================= */
  function solveODE2(a, b, c, y0, v0) {
    if (Math.abs(a) < EPS) throw new Error('Il coefficiente a di y″ deve essere diverso da 0');
    const delta = clean(b * b - 4 * a * c);
    let generalText, particularText, evalY, caseLabel, rootsText;

    if (delta > EPS) {
      const sd = Math.sqrt(delta);
      const r1 = clean((-b + sd) / (2 * a));
      const r2 = clean((-b - sd) / (2 * a));
      caseLabel = 'Δ > 0 · Due radici reali distinte';
      rootsText = `r₁ = ${fmt(r1)},  r₂ = ${fmt(r2)}`;
      generalText = `y(t) = C₁·e^(${fmt(r1)}t) + C₂·e^(${fmt(r2)}t)`;
      // Solve C1 + C2 = y0, r1*C1 + r2*C2 = v0
      const C1 = clean((v0 - r2 * y0) / (r1 - r2));
      const C2 = clean(y0 - C1);
      particularText = `y(t) = ${fmt(C1)}·e^(${fmt(r1)}t) ${C2 < 0 ? '−' : '+'} ${fmt(Math.abs(C2))}·e^(${fmt(r2)}t)`;
      evalY = (t) => C1 * Math.exp(r1 * t) + C2 * Math.exp(r2 * t);
    } else if (Math.abs(delta) <= EPS) {
      const r = clean(-b / (2 * a));
      caseLabel = 'Δ = 0 · Radice reale doppia';
      rootsText = `r₁ = r₂ = ${fmt(r)}`;
      generalText = `y(t) = (C₁ + C₂·t)·e^(${fmt(r)}t)`;
      const C1 = clean(y0);
      const C2 = clean(v0 - r * y0);
      particularText = `y(t) = (${fmt(C1)} ${C2 < 0 ? '−' : '+'} ${fmt(Math.abs(C2))}t)·e^(${fmt(r)}t)`;
      evalY = (t) => (C1 + C2 * t) * Math.exp(r * t);
    } else {
      const alpha = clean(-b / (2 * a));
      const beta = clean(Math.sqrt(-delta) / (2 * Math.abs(a)));
      caseLabel = 'Δ < 0 · Radici complesse coniugate (oscillazione)';
      rootsText = `r = ${fmt(alpha)} ± ${fmt(beta)}i`;
      const env = Math.abs(alpha) < EPS ? '' : `e^(${fmt(alpha)}t)·`;
      generalText = `y(t) = ${env}(C₁·cos(${fmt(beta)}t) + C₂·sin(${fmt(beta)}t))`;
      const C1 = clean(y0);
      const C2 = clean((v0 - alpha * y0) / beta);
      particularText = `y(t) = ${env}(${fmt(C1)}·cos(${fmt(beta)}t) ${C2 < 0 ? '−' : '+'} ${fmt(Math.abs(C2))}·sin(${fmt(beta)}t))`;
      evalY = (t) => Math.exp(alpha * t) * (C1 * Math.cos(beta * t) + C2 * Math.sin(beta * t));
    }

    return { delta, caseLabel, rootsText, generalText, particularText, evalY };
  }

  function solveODE1RK4(expr, x0, y0, xEnd, steps, angleMode) {
    const fn = root.SciMath.compile(expr);
    const f = (x, y) => fn({ angleMode: angleMode || 'RAD', x, y, t: x });
    const N = Math.min(Math.max(Math.round(steps || 120), 10), 2000);
    const h = (xEnd - x0) / N;
    const pts = [{ x: clean(x0), y: clean(y0) }];
    let x = x0, y = y0;
    for (let i = 0; i < N; i++) {
      const k1 = f(x, y);
      const k2 = f(x + h / 2, y + (h / 2) * k1);
      const k3 = f(x + h / 2, y + (h / 2) * k2);
      const k4 = f(x + h, y + h * k3);
      y = y + (h / 6) * (k1 + 2 * k2 + 2 * k3 + k4);
      x = x0 + (i + 1) * h;
      if (!Number.isFinite(y) || Math.abs(y) > 1e12) {
        throw new Error(`Soluzione divergente vicino a x ≈ ${fmt(x, 3)}`);
      }
      pts.push({ x: clean(x), y: clean(y) });
    }
    return { pts, finalY: clean(y), step: clean(h) };
  }

  /* =========================================================================
     6. ANALISI 3–4: FOURIER SERIES & NUMERICAL LAPLACE TRANSFORM
     ========================================================================= */
  function fourierSeries(expr, L, harmonics, angleMode) {
    if (L <= 0) throw new Error('Il semiperiodo L deve essere positivo');
    const N = Math.min(Math.max(Math.round(harmonics), 1), 25);
    const fn = root.SciMath.compile(expr);
    const ev = (x) => fn({ angleMode: angleMode || 'RAD', x, t: x });

    const M = 240; // even panels for Simpson on [-L, L]
    const h = (2 * L) / M;
    const xs = [], ys = [];
    for (let i = 0; i <= M; i++) {
      const x = -L + i * h;
      xs.push(x);
      let v = 0;
      try { v = ev(x); if (!Number.isFinite(v)) v = 0; } catch { v = 0; }
      ys.push(v);
    }

    function simpsonInt(gArr) {
      let sum = gArr[0] + gArr[M];
      for (let i = 1; i < M; i++) sum += (i % 2 === 1 ? 4 : 2) * gArr[i];
      return (h / 3) * sum;
    }

    const a0 = clean(simpsonInt(ys) / L);
    const coeffs = [];
    for (let n = 1; n <= N; n++) {
      const w = (n * Math.PI) / L;
      const an = clean(simpsonInt(ys.map((y, i) => y * Math.cos(w * xs[i]))) / L);
      const bn = clean(simpsonInt(ys.map((y, i) => y * Math.sin(w * xs[i]))) / L);
      coeffs.push({ n, an, bn });
    }

    function evalApprox(x) {
      let s = a0 / 2;
      for (const { n, an, bn } of coeffs) {
        const w = (n * Math.PI) / L;
        s += an * Math.cos(w * x) + bn * Math.sin(w * x);
      }
      return s;
    }

    return { a0, L, N, coeffs, evalOrig: ev, evalApprox };
  }

  function laplaceNumeric(expr, s, angleMode) {
    if (!Number.isFinite(s) || s <= 0) throw new Error('Inserisci un parametro reale s > 0 per la convergenza numerica');
    const fn = root.SciMath.compile(expr);
    const ev = (t) => fn({ angleMode: angleMode || 'RAD', t, x: t });
    // Substitution u = e^(-s*t) => t = -ln(u)/s, dt = -du/(s*u), integral_0^inf f(t)e^(-st)dt = (1/s) * integral_0^1 f(-ln(u)/s) du
    const M = 400;
    const epsU = 1e-9;
    const h = (1 - epsU) / M;
    let sum = 0;
    for (let i = 0; i <= M; i++) {
      const u = epsU + i * h;
      const t = -Math.log(u) / s;
      const w = i === 0 || i === M ? 1 : i % 2 === 1 ? 4 : 2;
      const val = ev(t);
      if (!Number.isFinite(val)) throw new Error('La trasformata non converge per questo valore di s');
      sum += w * val;
    }
    const res = clean((h / (3 * s)) * sum);
    if (!Number.isFinite(res)) throw new Error('Integrale di Laplace divergente per questo s');
    return res;
  }

  /* =========================================================================
     7. COMPLETE FORMULAS CATALOG (ANALISI MATEMATICA 1, 2, 3, 4)
     ========================================================================= */
  const FORMULAS_CATALOG = [
    {
      id: 'derivate-regole',
      cat: 'derivate',
      level: 'Analisi 1',
      title: 'Regole di Derivazione',
      items: [
        { expr: 'd/dx [c]', res: '0', note: 'Derivata di una costante' },
        { expr: 'd/dx [a·f + b·g]', res: 'a·f′ + b·g′', note: 'Linearità' },
        { expr: 'd/dx [f · g]', res: 'f′·g + f·g′', note: 'Regola del prodotto' },
        { expr: 'd/dx [f / g]', res: '(f′·g − f·g′) / g²', note: 'Regola del quoziente (g ≠ 0)' },
        { expr: 'd/dx [f(g(x))]', res: 'f′(g(x)) · g′(x)', note: 'Regola della catena (composta)' },
        { expr: 'd/dy [f⁻¹(y)]', res: '1 / f′(x)', note: 'Derivata funzione inversa (y = f(x))' },
        { expr: 'd/dx [f(x)^g(x)]', res: 'f^g · (g′·ln(f) + g·f′/f)', note: 'Derivazione logaritmica (f > 0)' },
        { expr: '(f · g)^(n)', res: '∑ C(n,k) · f^(n−k) · g^(k)', note: 'Formula di Leibniz (derivata n-esima)' },
      ],
    },
    {
      id: 'derivate-tabella',
      cat: 'derivate',
      level: 'Analisi 1',
      title: 'Tabella delle Derivate Fondamentali',
      items: [
        { expr: 'x^α', res: 'α · x^(α−1)', note: 'Potenza (α ∈ ℝ)' },
        { expr: '√x', res: '1 / (2√x)', note: 'Radice quadrata (x > 0)' },
        { expr: '1 / x', res: '−1 / x²', note: 'Reciproco (x ≠ 0)' },
        { expr: '|x|', res: 'x / |x| = sgn(x)', note: 'Valore assoluto (x ≠ 0)' },
        { expr: 'e^x', res: 'e^x', note: 'Esponenziale naturale' },
        { expr: 'a^x', res: 'a^x · ln(a)', note: 'Esponenziale base a > 0' },
        { expr: 'ln|x|', res: '1 / x', note: 'Logaritmo naturale (x ≠ 0)' },
        { expr: 'log_a|x|', res: '1 / (x · ln(a))', note: 'Logaritmo base a > 0, a ≠ 1' },
        { expr: 'sin(x)', res: 'cos(x)', note: 'Seno' },
        { expr: 'cos(x)', res: '−sin(x)', note: 'Coseno' },
        { expr: 'tan(x)', res: '1 / cos²(x) = 1 + tan²(x)', note: 'Tangente' },
        { expr: 'cot(x)', res: '−1 / sin²(x) = −(1 + cot²(x))', note: 'Cotangente' },
        { expr: 'arcsin(x)', res: '1 / √(1 − x²)', note: '|x| < 1' },
        { expr: 'arccos(x)', res: '−1 / √(1 − x²)', note: '|x| < 1' },
        { expr: 'arctan(x)', res: '1 / (1 + x²)', note: '∀ x ∈ ℝ' },
        { expr: 'arccot(x)', res: '−1 / (1 + x²)', note: '∀ x ∈ ℝ' },
        { expr: 'sinh(x)', res: 'cosh(x)', note: 'Seno iperbolico' },
        { expr: 'cosh(x)', res: 'sinh(x)', note: 'Coseno iperbolico' },
        { expr: 'tanh(x)', res: '1 / cosh²(x) = 1 − tanh²(x)', note: 'Tangente iperbolica' },
        { expr: 'coth(x)', res: '−1 / sinh²(x)', note: 'Cotangente iperbolica (x ≠ 0)' },
        { expr: 'arsinh(x)', res: '1 / √(x² + 1)', note: 'Settore seno iperbolico' },
        { expr: 'arcosh(x)', res: '1 / √(x² − 1)', note: 'x > 1' },
        { expr: 'artanh(x)', res: '1 / (1 − x²)', note: '|x| < 1' },
      ],
    },
    {
      id: 'integrali-tecniche',
      cat: 'integrali',
      level: 'Analisi 1',
      title: 'Regole e Tecniche di Integrazione',
      items: [
        { expr: '∫ (a·f + b·g) dx', res: 'a∫f dx + b∫g dx', note: 'Linearità dell\'integrale' },
        { expr: '∫ f(x)·g′(x) dx', res: 'f(x)g(x) − ∫ f′(x)g(x) dx', note: 'Per parti (scelta f: regola LIATE)' },
        { expr: '∫ f(g(x))·g′(x) dx', res: 'F(g(x)) + C', note: 'Sostituzione t = g(x), dt = g′(x)dx' },
        { expr: '∫ f′(x) / f(x) dx', res: 'ln|f(x)| + C', note: 'Logaritmo del denominatore' },
        { expr: '∫ₐᵇ f(x) dx', res: 'F(b) − F(a)', note: 'Teorema Fondamentale (Torricelli-Barrow)' },
        { expr: 'd/dx ∫_{a(x)}^{b(x)} f(t) dt', res: 'f(b(x))b′(x) − f(a(x))a′(x)', note: 'Derivata di funzione integrale' },
        { expr: '√(a² − x²)', res: 'x = a·sin(t)', note: 'Sostituzione trigonometrica (1)' },
        { expr: '√(a² + x²)', res: 'x = a·tan(t) oppure a·sinh(t)', note: 'Sostituzione trigonometrica (2)' },
        { expr: '√(x² − a²)', res: 'x = a/cos(t) oppure a·cosh(t)', note: 'Sostituzione trigonometrica (3)' },
        { expr: 'Razionali in sin(x), cos(x)', res: 't = tan(x/2) → dx = 2dt/(1+t²)', note: 'Formule parametriche: sin=2t/(1+t²), cos=(1−t²)/(1+t²)' },
      ],
    },
    {
      id: 'integrali-tabella',
      cat: 'integrali',
      level: 'Analisi 1',
      title: 'Tabella Completa degli Integrali Notevoli',
      items: [
        { expr: '∫ x^α dx', res: 'x^(α+1)/(α+1) + C', note: 'α ≠ −1' },
        { expr: '∫ (1/x) dx', res: 'ln|x| + C', note: 'x ≠ 0' },
        { expr: '∫ e^x dx', res: 'e^x + C', note: 'Esponenziale naturale' },
        { expr: '∫ a^x dx', res: 'a^x / ln(a) + C', note: 'a > 0, a ≠ 1' },
        { expr: '∫ ln(x) dx', res: 'x·ln(x) − x + C', note: 'Per parti (x > 0)' },
        { expr: '∫ sin(x) dx', res: '−cos(x) + C', note: 'Seno' },
        { expr: '∫ cos(x) dx', res: 'sin(x) + C', note: 'Coseno' },
        { expr: '∫ tan(x) dx', res: '−ln|cos(x)| + C', note: 'Tangente' },
        { expr: '∫ cot(x) dx', res: 'ln|sin(x)| + C', note: 'Cotangente' },
        { expr: '∫ 1/cos²(x) dx', res: 'tan(x) + C', note: 'Secante quadrata' },
        { expr: '∫ 1/sin²(x) dx', res: '−cot(x) + C', note: 'Cosecante quadrata' },
        { expr: '∫ 1/sin(x) dx', res: 'ln|tan(x/2)| + C', note: 'Cosecante' },
        { expr: '∫ 1/cos(x) dx', res: 'ln|1/cos(x) + tan(x)| + C', note: 'Secante' },
        { expr: '∫ sin²(x) dx', res: 'x/2 − sin(2x)/4 + C', note: 'Formula di bisezione' },
        { expr: '∫ cos²(x) dx', res: 'x/2 + sin(2x)/4 + C', note: 'Formula di bisezione' },
        { expr: '∫ 1/(x² + a²) dx', res: '(1/a)·arctan(x/a) + C', note: 'a ≠ 0' },
        { expr: '∫ 1/(x² − a²) dx', res: '(1/(2a))·ln|(x−a)/(x+a)| + C', note: 'Fratti semplici' },
        { expr: '∫ 1/√(a² − x²) dx', res: 'arcsin(x/a) + C', note: '|x| < a' },
        { expr: '∫ 1/√(x² ± a²) dx', res: 'ln|x + √(x² ± a²)| + C', note: 'Logaritmo iperbolico' },
        { expr: '∫ √(a² − x²) dx', res: '(x/2)√(a²−x²) + (a²/2)arcsin(x/a) + C', note: 'Area del cerchio' },
        { expr: '∫ sinh(x) dx', res: 'cosh(x) + C', note: 'Seno iperbolico' },
        { expr: '∫ cosh(x) dx', res: 'sinh(x) + C', note: 'Coseno iperbolico' },
        { expr: '∫ tanh(x) dx', res: 'ln(cosh(x)) + C', note: 'Tangente iperbolica' },
        { expr: '∫ e^(ax)·sin(bx) dx', res: 'e^(ax)·(a·sin(bx) − b·cos(bx)) / (a²+b²) + C', note: 'Doppia integrazione per parti' },
        { expr: '∫ e^(ax)·cos(bx) dx', res: 'e^(ax)·(a·cos(bx) + b·sin(bx)) / (a²+b²) + C', note: 'Doppia integrazione per parti' },
        { expr: '∫_{-∞}^{+∞} e^(−ax²) dx', res: '√(π / a)', note: 'Integrale Gaussiano (a > 0)' },
      ],
    },
    {
      id: 'limiti-taylor',
      cat: 'limiti',
      level: 'Analisi 1',
      title: 'Limiti Notevoli, Serie & Sviluppi di Taylor-McLaurin',
      items: [
        { expr: 'lim_{x→0} sin(x)/x', res: '1', note: 'Anche tan(x)/x, arcsin(x)/x, arctan(x)/x → 1' },
        { expr: 'lim_{x→0} (1 − cos(x))/x²', res: '1/2', note: '1 − cos(x) ~ x²/2' },
        { expr: 'lim_{x→±∞} (1 + k/x)^x', res: 'e^k', note: 'Definizione di Nepero' },
        { expr: 'lim_{x→0} (e^x − 1)/x', res: '1', note: '(a^x − 1)/x → ln(a)' },
        { expr: 'lim_{x→0} ln(1 + x)/x', res: '1', note: 'ln(1 + x) ~ x' },
        { expr: 'lim_{x→0} ((1+x)^α − 1)/x', res: 'α', note: 'Binomiale asintotico' },
        { expr: 'Gerarchia infiniti (x→+∞)', res: 'ln^β(x) ≪ x^α ≪ a^x ≪ x! ≪ x^x', note: 'Per α, β > 0, a > 1' },
        { expr: 'e^x (McLaurin)', res: '1 + x + x²/2! + x³/3! + … + x^n/n! + o(x^n)', note: '∀ x ∈ ℝ' },
        { expr: 'sin(x) (McLaurin)', res: 'x − x³/3! + x⁵/5! − x⁷/7! + …', note: 'Solo potenze dispari' },
        { expr: 'cos(x) (McLaurin)', res: '1 − x²/2! + x⁴/4! − x⁶/6! + …', note: 'Solo potenze pari' },
        { expr: 'tan(x) (McLaurin)', res: 'x + x³/3 + 2x⁵/15 + o(x⁵)', note: '|x| < π/2' },
        { expr: 'ln(1 + x) (McLaurin)', res: 'x − x²/2 + x³/3 − x⁴/4 + …', note: '−1 < x ≤ 1' },
        { expr: '1 / (1 − x) (Geometrica)', res: '1 + x + x² + x³ + … = ∑ x^n', note: '|x| < 1' },
        { expr: '(1 + x)^α (Binomiale)', res: '1 + αx + α(α−1)x²/2! + α(α−1)(α−2)x³/3! + …', note: '|x| < 1' },
        { expr: 'arctan(x) (McLaurin)', res: 'x − x³/3 + x⁵/5 − x⁷/7 + …', note: '|x| ≤ 1' },
        { expr: 'Serie armonica ∑ 1/n^p', res: 'Converge ⟺ p > 1', note: 'Diverge per p ≤ 1' },
        { expr: 'Criteri serie positive', res: 'Rapporto a_{n+1}/a_n < 1 · Radice ⁿ√a_n < 1', note: 'Se L > 1 diverge; L = 1 dubbio' },
      ],
    },
    {
      id: 'analisi-2',
      cat: 'analisi2',
      level: 'Analisi 2',
      title: 'Calcolo Multivariato, Campi Vettoriali & EDO',
      items: [
        { expr: 'Gradiente ∇f', res: '(∂f/∂x, ∂f/∂y, ∂f/∂z)', note: 'Direzione di massima crescita' },
        { expr: 'Derivata direzionale D_v f', res: '∇f(x₀) · v', note: 'Per f differenziabile, ‖v‖ = 1' },
        { expr: 'Divergenza ∇·F', res: '∂F₁/∂x + ∂F₂/∂y + ∂F₃/∂z', note: 'Flusso uscente per unità di volume' },
        { expr: 'Rotore ∇×F', res: '(∂F₃/∂y−∂F₂/∂z, ∂F₁/∂z−∂F₃/∂x, ∂F₂/∂x−∂F₁/∂y)', note: 'Irrotazionale se ∇×F = 0' },
        { expr: 'Laplaciano Δf = ∇²f', res: '∂²f/∂x² + ∂²f/∂y² + ∂²f/∂z²', note: 'Armonica se Δf = 0' },
        { expr: 'Test Hessiana H(x₀,y₀)', res: 'det(H)>0, fₓₓ>0 min · fₓₓ<0 max · det(H)<0 sella', note: 'Nei punti stazionari ∇f = 0' },
        { expr: 'Coordinate Polari (ℝ²)', res: 'x = r·cosθ, y = r·sinθ  →  dx dy = r dr dθ', note: 'Jacobiano |det J| = r' },
        { expr: 'Coordinate Cilindriche (ℝ³)', res: 'x = r·cosθ, y = r·sinθ, z = z  →  dV = r dr dθ dz', note: 'Jacobiano |det J| = r' },
        { expr: 'Coordinate Sferiche (ℝ³)', res: 'x=ρ sinφ cosθ, y=ρ sinφ sinθ, z=ρ cosφ → dV = ρ² sinφ dρ dφ dθ', note: 'φ ∈ [0,π], θ ∈ [0,2π]' },
        { expr: 'Teorema di Green (ℝ²)', res: '∮_{∂D} (P dx + Q dy) = ∬_D (∂Q/∂x − ∂P/∂y) dx dy', note: 'Lavoro sul bordo = integrale doppio' },
        { expr: 'Teorema di Stokes (ℝ³)', res: '∮_{∂S} F · dr = ∬_S (∇ × F) · n dS', note: 'Circuitazione = flusso del rotore' },
        { expr: 'Teorema di Gauss (Divergenza)', res: '∬_{∂V} F · n dS = ∭_V (∇ · F) dV', note: 'Flusso chiuso = integrale divergenza' },
        { expr: 'EDO lineare 1° ordine', res: 'y′ + p(x)y = q(x) → y = e^{−P}(∫ q·e^P dx + C)', note: 'Con P(x) = ∫ p(x) dx' },
        { expr: 'EDO Bernoulli', res: 'y′ + p(x)y = q(x)y^α → poni z = y^(1−α)', note: 'Si riduce a lineare in z' },
        { expr: 'EDO 2° ord. coeff. cost.', res: 'ay″ + by′ + cy = 0 → ar² + br + c = 0', note: 'Δ>0: C₁e^{r₁t}+C₂e^{r₂t} · Δ=0: (C₁+C₂t)e^{rt} · Δ<0: e^{αt}(C₁cosβt+C₂sinβt)' },
      ],
    },
    {
      id: 'analisi-3-complessa-fourier',
      cat: 'analisi34',
      level: 'Analisi 3',
      title: 'Analisi Complessa, Residui & Serie/Trasformata di Fourier',
      items: [
        { expr: 'Formula di Eulero', res: 'e^(iθ) = cos(θ) + i·sin(θ)', note: 'cosθ = (e^{iθ}+e^{−iθ})/2, sinθ = (e^{iθ}−e^{−iθ})/(2i)' },
        { expr: 'Condizioni di Cauchy-Riemann', res: '∂u/∂x = ∂v/∂y   e   ∂u/∂y = −∂v/∂x', note: 'Condizione di olomorfia per f = u + iv' },
        { expr: 'Formula integrale di Cauchy', res: 'f^(n)(z₀) = (n! / 2πi) ∮ f(z)/(z − z₀)^(n+1) dz', note: 'f olomorfa dentro e su γ' },
        { expr: 'Teorema dei Residui', res: '∮_γ f(z) dz = 2πi · ∑ Res(f, z_k)', note: 'Somma sui poli z_k interni a γ' },
        { expr: 'Residuo polo di ordine m', res: 'Res(f, z₀) = 1/(m−1)! · lim_{z→z₀} d^(m−1)/dz^(m−1) [(z−z₀)^m f(z)]', note: 'Per polo semplice (m=1): lim (z−z₀)f(z)' },
        { expr: 'Serie di Fourier su [−L, L]', res: 'f(x) ~ a₀/2 + ∑ [a_n cos(nπx/L) + b_n sin(nπx/L)]', note: 'a_n = (1/L)∫f cos, b_n = (1/L)∫f sin' },
        { expr: 'Identità di Parseval', res: '(1/L)∫_{-L}^L |f(x)|² dx = a₀²/2 + ∑ (a_n² + b_n²)', note: 'Conservazione dell\'energia' },
        { expr: 'Trasformata di Fourier', res: 'F(ω) = ∫_{-∞}^{+∞} f(t)·e^(−iωt) dt', note: 'Antitrasformata: f(t) = (1/2π)∫ F(ω)e^{iωt} dω' },
        { expr: 'Fourier: Convoluzione', res: 'ℱ{f * g}(ω) = F(ω) · G(ω)', note: 'Derivata: ℱ{f′}(ω) = iω·F(ω)' },
        { expr: 'Fourier: Gaussiana', res: 'ℱ{e^(−at²)} = √(π/a) · e^(−ω²/(4a))', note: 'a > 0' },
      ],
    },
    {
      id: 'analisi-3-laplace',
      cat: 'analisi34',
      level: 'Analisi 3',
      title: 'Tabella delle Trasformate di Laplace  ℒ{f(t)}(s) = ∫₀^∞ f(t)e^(−st) dt',
      items: [
        { expr: '1  (gradino u(t))', res: '1 / s', note: 'Re(s) > 0' },
        { expr: 't^n  (n ∈ ℕ)', res: 'n! / s^(n+1)', note: 'Generale: t^α → Γ(α+1)/s^(α+1)' },
        { expr: 'e^(at)', res: '1 / (s − a)', note: 'Re(s) > Re(a)' },
        { expr: 't^n · e^(at)', res: 'n! / (s − a)^(n+1)', note: 'Traslazione in frequenza' },
        { expr: 'sin(ωt)', res: 'ω / (s² + ω²)', note: 'Re(s) > 0' },
        { expr: 'cos(ωt)', res: 's / (s² + ω²)', note: 'Re(s) > 0' },
        { expr: 'sinh(at)', res: 'a / (s² − a²)', note: 'Re(s) > |a|' },
        { expr: 'cosh(at)', res: 's / (s² − a²)', note: 'Re(s) > |a|' },
        { expr: 'e^(at)·sin(ωt)', res: 'ω / ((s − a)² + ω²)', note: 'Oscillazione smorzata' },
        { expr: 'e^(at)·cos(ωt)', res: '(s − a) / ((s − a)² + ω²)', note: 'Oscillazione smorzata' },
        { expr: 'δ(t − c)  (Dirac)', res: 'e^(−cs)', note: 'c ≥ 0 · per c=0 vale 1' },
        { expr: 'u(t − c)·f(t − c)', res: 'e^(−cs) · F(s)', note: 'Ritardo temporale (c ≥ 0)' },
        { expr: 'Derivata prima f′(t)', res: 's·F(s) − f(0⁺)', note: 'Trasforma EDO in equazioni algebriche' },
        { expr: 'Derivata seconda f″(t)', res: 's²·F(s) − s·f(0⁺) − f′(0⁺)', note: 'Con condizioni iniziali' },
        { expr: 'Convoluzione (f * g)(t)', res: 'F(s) · G(s)', note: '∫₀ᵗ f(τ)g(t−τ) dτ' },
      ],
    },
    {
      id: 'analisi-4-edp-funzionale',
      cat: 'analisi34',
      level: 'Analisi 4',
      title: 'EDP Canoniche, Spazi di Hilbert/Banach, Distribuzioni & Funzioni Speciali',
      items: [
        { expr: 'Equazione del Calore', res: '∂u/∂t = α · Δu', note: 'Parabolica · nucleo Gaussiano (4παt)^(−n/2) e^(−|x|²/4αt)' },
        { expr: 'Equazione delle Onde', res: '∂²u/∂t² = c² · Δu', note: 'Iperbolica · 1D D\'Alembert: u = ½[f(x+ct)+f(x−ct)] + (1/2c)∫g' },
        { expr: 'Laplace / Poisson', res: 'Δu = 0   /   Δu = f', note: 'Ellittica · soluzioni armoniche (principio del massimo)' },
        { expr: 'Norma L^p(Ω)', res: '‖f‖_p = (∫_Ω |f(x)|^p dx)^(1/p)', note: 'Spazio di Banach completo per 1 ≤ p ≤ ∞' },
        { expr: 'Cauchy-Schwarz (Hilbert)', res: '|⟨u, v⟩| ≤ ‖u‖ · ‖v‖', note: 'Uguaglianza ⟺ u, v linearmente dipendenti' },
        { expr: 'Disuguaglianza di Hölder', res: '‖f·g‖₁ ≤ ‖f‖_p · ‖g‖_q', note: 'Esponenti coniugati: 1/p + 1/q = 1' },
        { expr: 'Disuguaglianza di Minkowski', res: '‖f + g‖_p ≤ ‖f‖_p + ‖g‖_p', note: 'Disuguaglianza triangolare in L^p' },
        { expr: 'Delta di Dirac δ(x − x₀)', res: '⟨δ_{x₀}, φ⟩ = ∫ φ(x)δ(x−x₀)dx = φ(x₀)', note: 'Derivata distribuzionale del gradino H′ = δ' },
        { expr: 'Derivata distribuzionale T′', res: '⟨T′, φ⟩ = −⟨T, φ′⟩', note: 'Per ogni funzione test φ ∈ C_c^∞' },
        { expr: 'Funzione Gamma Γ(z)', res: 'Γ(z) = ∫₀^∞ t^(z−1) e^(−t) dt', note: 'Γ(z+1) = z·Γ(z), Γ(n+1) = n!, Γ(1/2) = √π' },
        { expr: 'Funzione Beta B(x, y)', res: 'B(x, y) = ∫₀¹ t^(x−1)(1−t)^(y−1) dt = Γ(x)Γ(y)/Γ(x+y)', note: 'Re(x) > 0, Re(y) > 0' },
      ],
    },
  ];

  const SciAnalisi = {
    symbolicDiff,
    computeLimit,
    taylorSeries,
    multivariableAnalyze,
    doubleIntegral,
    solveODE2,
    solveODE1RK4,
    fourierSeries,
    laplaceNumeric,
    FORMULAS_CATALOG,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = SciAnalisi;
  }
  if (root) {
    root.SciAnalisi = SciAnalisi;
  }
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this);
