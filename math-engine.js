(function (root) {
  'use strict';

  const PHI = (1 + Math.sqrt(5)) / 2;

  const CONSTANTS = {
    pi: Math.PI,
    'π': Math.PI,
    e: Math.E,
    phi: PHI,
    'φ': PHI,
  };

  const FUNCTIONS = new Set([
    'sin', 'cos', 'tan',
    'asin', 'acos', 'atan',
    'sinh', 'cosh', 'tanh',
    'asinh', 'acosh', 'atanh',
    'ln', 'log', 'log2',
    'sqrt', 'cbrt', 'root',
    'abs', 'exp', 'fact',
    'floor', 'ceil', 'round',
    'ncr', 'npr', 'rand',
  ]);

  const FUNCTION_ALIASES = {
    '√': 'sqrt',
    '∛': 'cbrt',
    'arcsin': 'asin',
    'arccos': 'acos',
    'arctan': 'atan',
    'arcsinh': 'asinh',
    'arccosh': 'acosh',
    'arctanh': 'atanh',
    'log10': 'log',
  };

  class CalcError extends Error {
    constructor(message, code) {
      super(message);
      this.name = 'CalcError';
      this.code = code || 'ERROR';
    }
  }

  // Lanczos approximation for Gamma(z), accurate to ~15 significant digits
  const LANCZOS_G = 7;
  const LANCZOS_P = [
    0.99999999999980993,
    676.5203681218851,
    -1259.1392167224028,
    771.32342877765313,
    -176.61502916214059,
    12.507343278686905,
    -0.13857109526572012,
    9.9843695780195716e-6,
    1.5056327351493116e-7,
  ];

  function gamma(z) {
    if (z <= 0 && Math.abs(z - Math.round(z)) < 1e-12) {
      throw new CalcError('Dominio non valido', 'DOMAIN');
    }
    if (z < 0.5) {
      return Math.PI / (Math.sin(Math.PI * z) * gamma(1 - z));
    }
    const z1 = z - 1;
    let x = LANCZOS_P[0];
    for (let i = 1; i < LANCZOS_P.length; i++) {
      x += LANCZOS_P[i] / (z1 + i);
    }
    const t = z1 + LANCZOS_G + 0.5;
    return Math.sqrt(2 * Math.PI) * Math.pow(t, z1 + 0.5) * Math.exp(-t) * x;
  }

  function factorial(n) {
    if (!Number.isFinite(n)) {
      throw new CalcError('Dominio non valido', 'DOMAIN');
    }
    if (n > 170.624) {
      throw new CalcError('Overflow', 'OVERFLOW');
    }
    const rounded = Math.round(n);
    if (Math.abs(n - rounded) < 1e-12) {
      if (rounded < 0) {
        throw new CalcError('Dominio non valido', 'DOMAIN');
      }
      if (rounded > 170) {
        throw new CalcError('Overflow', 'OVERFLOW');
      }
      let res = 1;
      for (let i = 2; i <= rounded; i++) {
        res *= i;
      }
      return res;
    }
    const val = gamma(n + 1);
    if (!Number.isFinite(val)) {
      throw new CalcError('Overflow', 'OVERFLOW');
    }
    return val;
  }

  function nCr(n, r) {
    const ni = Math.round(n);
    const ri = Math.round(r);
    if (
      Math.abs(n - ni) > 1e-12 ||
      Math.abs(r - ri) > 1e-12 ||
      ni < 0 ||
      ri < 0 ||
      ri > ni
    ) {
      throw new CalcError('Dominio non valido', 'DOMAIN');
    }
    const k = Math.min(ri, ni - ri);
    let res = 1;
    for (let i = 1; i <= k; i++) {
      res = (res * (ni - k + i)) / i;
      if (!Number.isFinite(res)) {
        throw new CalcError('Overflow', 'OVERFLOW');
      }
    }
    return Math.round(res);
  }

  function nPr(n, r) {
    const ni = Math.round(n);
    const ri = Math.round(r);
    if (
      Math.abs(n - ni) > 1e-12 ||
      Math.abs(r - ri) > 1e-12 ||
      ni < 0 ||
      ri < 0 ||
      ri > ni
    ) {
      throw new CalcError('Dominio non valido', 'DOMAIN');
    }
    let res = 1;
    for (let i = 0; i < ri; i++) {
      res *= ni - i;
      if (!Number.isFinite(res)) {
        throw new CalcError('Overflow', 'OVERFLOW');
      }
    }
    return res;
  }

  function toDegrees(val, angleMode) {
    if (angleMode === 'DEG') return val;
    if (angleMode === 'GRAD') return val * 0.9;
    return (val * 180) / Math.PI;
  }

  function toRadians(val, angleMode) {
    if (angleMode === 'RAD') return val;
    if (angleMode === 'DEG') return (val * Math.PI) / 180;
    if (angleMode === 'GRAD') return (val * Math.PI) / 200;
    return val;
  }

  function fromRadians(rad, angleMode) {
    if (angleMode === 'RAD') return rad;
    if (angleMode === 'DEG') return (rad * 180) / Math.PI;
    if (angleMode === 'GRAD') return (rad * 200) / Math.PI;
    return rad;
  }

  function trigSin(val, angleMode) {
    const deg = toDegrees(val, angleMode);
    const k = Math.round(deg / 90);
    if (Math.abs(deg - k * 90) < 1e-10) {
      const m = ((k % 4) + 4) % 4;
      if (m === 0 || m === 2) return 0;
      if (m === 1) return 1;
      return -1;
    }
    return Math.sin(toRadians(val, angleMode));
  }

  function trigCos(val, angleMode) {
    const deg = toDegrees(val, angleMode);
    const k = Math.round(deg / 90);
    if (Math.abs(deg - k * 90) < 1e-10) {
      const m = ((k % 4) + 4) % 4;
      if (m === 1 || m === 3) return 0;
      if (m === 0) return 1;
      return -1;
    }
    return Math.cos(toRadians(val, angleMode));
  }

  function trigTan(val, angleMode) {
    const deg = toDegrees(val, angleMode);
    const k = Math.round(deg / 90);
    if (Math.abs(deg - k * 90) < 1e-10) {
      const m = ((k % 4) + 4) % 4;
      if (m === 1 || m === 3) {
        throw new CalcError('Dominio non valido', 'DOMAIN');
      }
      return 0;
    }
    return Math.tan(toRadians(val, angleMode));
  }

  function nthRoot(n, x) {
    if (n === 0) {
      throw new CalcError('Divisione per zero', 'DIV_ZERO');
    }
    if (x < 0) {
      const ni = Math.round(n);
      if (Math.abs(n - ni) < 1e-12 && Math.abs(ni % 2) === 1) {
        return -Math.pow(-x, 1 / ni);
      }
      throw new CalcError('Dominio non valido', 'DOMAIN');
    }
    if (x === 0) {
      if (n < 0) throw new CalcError('Divisione per zero', 'DIV_ZERO');
      return 0;
    }
    return Math.pow(x, 1 / n);
  }

  function tokenize(rawInput) {
    if (typeof rawInput !== 'string') {
      throw new CalcError('Errore di sintassi', 'SYNTAX');
    }
    // Keep unicode minus (\u2212) distinct during number lookahead so "2e−1" means 2*e - 1
    // Strip thin/non-breaking spaces used as thousands separators between digits
    const input = rawInput
      .replace(/(\d)[\u2009\u00A0](?=\d)/g, '$1')
      .replace(/\u00D7/g, '*')
      .replace(/\u00F7/g, '/')
      .replace(/\u2009|\u00A0/g, ' ')
      .trim();

    const tokens = [];
    let i = 0;

    while (i < input.length) {
      const ch = input[i];

      if (/\s/.test(ch)) {
        i++;
        continue;
      }

      // Infix nth-root glyph: ʸ√
      if (input.slice(i, i + 2) === 'ʸ√') {
        tokens.push({ type: 'OP', value: 'yroot' });
        i += 2;
        continue;
      }

      // Superscript postfix shortcuts: ², ³, ⁻¹
      if (ch === '²') {
        tokens.push({ type: 'POSTFIX', value: '²' });
        i++;
        continue;
      }
      if (ch === '³') {
        tokens.push({ type: 'POSTFIX', value: '³' });
        i++;
        continue;
      }
      if (input.slice(i, i + 2) === '⁻¹') {
        tokens.push({ type: 'POSTFIX', value: '⁻¹' });
        i += 2;
        continue;
      }

      // Number literals (including scientific notation like 1.5e-3, 6.022E23, 1.5E−3)
      if (/[0-9]/.test(ch) || (ch === '.' && /[0-9]/.test(input[i + 1] || ''))) {
        let numStr = '';
        let hasDot = false;
        while (i < input.length && (/[0-9]/.test(input[i]) || (input[i] === '.' && !hasDot))) {
          if (input[i] === '.') hasDot = true;
          numStr += input[i];
          i++;
        }
        if (i < input.length && (input[i] === 'E' || input[i] === 'e')) {
          const isUpper = input[i] === 'E';
          let j = i + 1;
          if (j < input.length) {
            const signCh = input[j];
            if (signCh === '+' || signCh === '-' || (isUpper && signCh === '\u2212')) {
              j++;
            }
          }
          if (j < input.length && /[0-9]/.test(input[j])) {
            numStr += 'e';
            i++;
            if (input[i] === '+' || input[i] === '-' || (isUpper && input[i] === '\u2212')) {
              numStr += input[i] === '\u2212' ? '-' : input[i];
              i++;
            }
            while (i < input.length && /[0-9]/.test(input[i])) {
              numStr += input[i];
              i++;
            }
          }
        }
        const val = Number(numStr);
        if (Number.isNaN(val)) {
          throw new CalcError('Errore di sintassi', 'SYNTAX');
        }
        tokens.push({ type: 'NUMBER', value: val });
        continue;
      }

      // Root glyphs
      if (ch === '√' || ch === '∛') {
        tokens.push({ type: 'FUNC', value: FUNCTION_ALIASES[ch] });
        i++;
        continue;
      }

      // Greek constants π, φ
      if (ch === 'π' || ch === 'φ') {
        tokens.push({ type: 'CONST', value: ch });
        i++;
        continue;
      }

      // Operators and punctuation
      if (ch === '+' || ch === '-' || ch === '\u2212' || ch === '*' || ch === '/' || ch === '^') {
        tokens.push({ type: 'OP', value: ch === '\u2212' ? '-' : ch });
        i++;
        continue;
      }
      if (ch === '!' || ch === '%') {
        tokens.push({ type: 'POSTFIX', value: ch });
        i++;
        continue;
      }
      if (ch === '(') {
        tokens.push({ type: 'LPAREN', value: '(' });
        i++;
        continue;
      }
      if (ch === ')') {
        tokens.push({ type: 'RPAREN', value: ')' });
        i++;
        continue;
      }
      if (ch === ',' || ch === ';') {
        tokens.push({ type: 'COMMA', value: ',' });
        i++;
        continue;
      }

      // Identifiers (functions, constants, mod, nCr/nPr, yroot, Ans, x)
      if (/[a-zA-Z]/.test(ch)) {
        let ident = '';
        while (i < input.length && /[a-zA-Z0-9_]/.test(input[i])) {
          ident += input[i];
          i++;
        }
        const lower = ident.toLowerCase();

        // Support inverse trig written as sin⁻¹, cos⁻¹, tan⁻¹, sinh⁻¹, cosh⁻¹, tanh⁻¹
        if (input.slice(i, i + 2) === '⁻¹') {
          if (
            lower === 'sin' || lower === 'cos' || lower === 'tan' ||
            lower === 'sinh' || lower === 'cosh' || lower === 'tanh'
          ) {
            tokens.push({ type: 'FUNC', value: 'a' + lower });
            i += 2;
            continue;
          }
        }

        if (lower === 'mod') {
          tokens.push({ type: 'OP', value: 'mod' });
          continue;
        }
        if (lower === 'yroot') {
          tokens.push({ type: 'OP', value: 'yroot' });
          continue;
        }
        if (lower === 'ans') {
          tokens.push({ type: 'VAR', value: 'ans' });
          continue;
        }
        if (lower === 'x' || lower === 'y' || lower === 'z' || lower === 't' || lower === 'k') {
          tokens.push({ type: 'VAR', value: lower });
          continue;
        }
        if (lower === 'ncr' || lower === 'npr') {
          let peek = i;
          while (peek < input.length && /\s/.test(input[peek])) peek++;
          if (input[peek] === '(') {
            tokens.push({ type: 'FUNC', value: lower });
          } else {
            tokens.push({ type: 'OP', value: lower });
          }
          continue;
        }
        if (FUNCTION_ALIASES[lower]) {
          tokens.push({ type: 'FUNC', value: FUNCTION_ALIASES[lower] });
          continue;
        }
        if (FUNCTIONS.has(lower)) {
          tokens.push({ type: 'FUNC', value: lower });
          continue;
        }
        if (Object.prototype.hasOwnProperty.call(CONSTANTS, lower)) {
          tokens.push({ type: 'CONST', value: lower });
          continue;
        }

        // Split glued identifiers like "sinx", "pix", "ex"
        if (lower.length > 1) {
          let matched = false;
          const prefixes = [
            'asinh', 'acosh', 'atanh', 'sinh', 'cosh', 'tanh',
            'asin', 'acos', 'atan', 'sqrt', 'cbrt', 'log2',
            'sin', 'cos', 'tan', 'log', 'abs', 'exp', 'ln',
            'pi', 'phi', 'e', 'x', 'y', 'z', 't', 'k',
          ];
          for (const pref of prefixes) {
            if (lower.startsWith(pref) && lower.length > pref.length) {
              i -= ident.length - pref.length;
              if (FUNCTIONS.has(pref)) {
                tokens.push({ type: 'FUNC', value: pref });
              } else if (pref === 'x' || pref === 'y' || pref === 'z' || pref === 't' || pref === 'k') {
                tokens.push({ type: 'VAR', value: pref });
              } else {
                tokens.push({ type: 'CONST', value: pref });
              }
              matched = true;
              break;
            }
          }
          if (matched) continue;
        }

        throw new CalcError('Simbolo sconosciuto: ' + ident, 'SYNTAX');
      }

      throw new CalcError('Carattere non valido: ' + ch, 'SYNTAX');
    }

    // Auto-close unmatched trailing open parentheses
    let openCount = 0;
    for (const t of tokens) {
      if (t.type === 'LPAREN') openCount++;
      else if (t.type === 'RPAREN') openCount--;
    }
    while (openCount > 0) {
      tokens.push({ type: 'RPAREN', value: ')' });
      openCount--;
    }

    return tokens;
  }

  function startsImplicitMul(token) {
    if (!token) return false;
    return (
      token.type === 'LPAREN' ||
      token.type === 'FUNC' ||
      token.type === 'CONST' ||
      token.type === 'VAR' ||
      token.type === 'NUMBER'
    );
  }

  function parse(tokens) {
    let pos = 0;

    function peek() {
      return tokens[pos] || null;
    }

    function consume() {
      return tokens[pos++] || null;
    }

    function parseExpression() {
      return parseAddSub();
    }

    function parseAddSub() {
      let left = parseMulDiv();
      while (peek() && peek().type === 'OP' && (peek().value === '+' || peek().value === '-')) {
        const op = consume().value;
        const right = parseMulDiv();
        left = { type: 'BINARY', op, left, right };
      }
      return left;
    }

    function parseMulDiv() {
      let left = parseCombinatorics();
      while (peek()) {
        const next = peek();
        if (next.type === 'OP' && (next.value === '*' || next.value === '/' || next.value === 'mod')) {
          const op = consume().value;
          const right = parseCombinatorics();
          left = { type: 'BINARY', op, left, right };
        } else if (startsImplicitMul(next)) {
          const right = parseCombinatorics();
          left = { type: 'BINARY', op: '*', left, right };
        } else {
          break;
        }
      }
      return left;
    }

    function parseCombinatorics() {
      let left = parseUnary();
      while (peek() && peek().type === 'OP' && (peek().value === 'ncr' || peek().value === 'npr')) {
        const op = consume().value;
        const right = parseUnary();
        left = { type: 'BINARY', op, left, right };
      }
      return left;
    }

    function parseUnary() {
      if (peek() && peek().type === 'OP' && (peek().value === '+' || peek().value === '-')) {
        const op = consume().value;
        const expr = parseUnary();
        return { type: 'UNARY', op, expr };
      }
      return parsePower();
    }

    function parsePower() {
      let left = parsePostfix();
      if (peek() && peek().type === 'OP' && (peek().value === '^' || peek().value === 'yroot')) {
        const op = consume().value;
        const right = parseUnary();
        return { type: 'BINARY', op, left, right };
      }
      return left;
    }

    function parsePostfix() {
      let node = parsePrimary();
      while (peek() && peek().type === 'POSTFIX') {
        const op = consume().value;
        node = { type: 'POSTFIX', op, expr: node };
      }
      return node;
    }

    function parsePrimary() {
      const tok = peek();
      if (!tok) {
        throw new CalcError('Espressione incompleta', 'SYNTAX');
      }

      if (tok.type === 'NUMBER') {
        consume();
        return { type: 'NUMBER', value: tok.value };
      }

      if (tok.type === 'CONST') {
        consume();
        return { type: 'CONST', value: tok.value };
      }

      if (tok.type === 'VAR') {
        consume();
        return { type: 'VAR', value: tok.value };
      }

      if (tok.type === 'FUNC') {
        const fn = consume().value;
        if (fn === 'rand') {
          if (peek() && peek().type === 'LPAREN') {
            consume();
            if (peek() && peek().type === 'RPAREN') {
              consume();
            } else {
              throw new CalcError('Errore di sintassi', 'SYNTAX');
            }
          }
          return { type: 'CALL', fn, args: [] };
        }

        if (peek() && peek().type === 'LPAREN') {
          consume();
          const args = [];
          if (!peek() || peek().type === 'RPAREN') {
            throw new CalcError('Argomento mancante', 'SYNTAX');
          }
          args.push(parseExpression());
          while (peek() && peek().type === 'COMMA') {
            consume();
            args.push(parseExpression());
          }
          if (!peek() || peek().type !== 'RPAREN') {
            throw new CalcError('Parentesi non bilanciate', 'SYNTAX');
          }
          consume();
          return { type: 'CALL', fn, args };
        } else {
          const arg = parseUnary();
          return { type: 'CALL', fn, args: [arg] };
        }
      }

      if (tok.type === 'LPAREN') {
        consume();
        if (peek() && peek().type === 'RPAREN') {
          throw new CalcError('Parentesi vuote', 'SYNTAX');
        }
        const expr = parseExpression();
        if (!peek() || peek().type !== 'RPAREN') {
          throw new CalcError('Parentesi non bilanciate', 'SYNTAX');
        }
        consume();
        return expr;
      }

      throw new CalcError('Errore di sintassi', 'SYNTAX');
    }

    const ast = parseExpression();
    if (pos < tokens.length) {
      throw new CalcError('Errore di sintassi', 'SYNTAX');
    }
    return ast;
  }

  function evalAST(node, ctx) {
    switch (node.type) {
      case 'NUMBER':
        return node.value;

      case 'CONST':
        return CONSTANTS[node.value];

      case 'VAR':
        if (node.value === 'ans') return ctx.ans;
        if (node.value === 'x' || node.value === 'y' || node.value === 'z' || node.value === 't' || node.value === 'k') {
          let val = ctx[node.value];
          if (val === undefined && (node.value === 'k' || node.value === 't')) val = ctx.x;
          if (val === undefined) {
            throw new CalcError('Variabile ' + node.value + ' usata fuori dal contesto', 'VAR');
          }
          return val;
        }
        throw new CalcError('Variabile sconosciuta', 'VAR');

      case 'UNARY': {
        const v = evalAST(node.expr, ctx);
        return node.op === '-' ? -v : v;
      }

      case 'POSTFIX': {
        const v = evalAST(node.expr, ctx);
        switch (node.op) {
          case '!':
            return factorial(v);
          case '%':
            return v / 100;
          case '²':
            return v * v;
          case '³':
            return v * v * v;
          case '⁻¹':
            if (v === 0) throw new CalcError('Divisione per zero', 'DIV_ZERO');
            return 1 / v;
          default:
            throw new CalcError('Operatore sconosciuto', 'SYNTAX');
        }
      }

      case 'BINARY': {
        if (
          (node.op === '+' || node.op === '-') &&
          node.right.type === 'POSTFIX' &&
          node.right.op === '%' &&
          !(node.left.type === 'POSTFIX' && node.left.op === '%')
        ) {
          const base = evalAST(node.left, ctx);
          const pct = evalAST(node.right.expr, ctx);
          return node.op === '+' ? base + base * (pct / 100) : base - base * (pct / 100);
        }

        const l = evalAST(node.left, ctx);
        const r = evalAST(node.right, ctx);

        switch (node.op) {
          case '+': {
            const sum = l + r;
            const scale = Math.max(Math.abs(l), Math.abs(r));
            if (scale > 0 && Math.abs(sum) < 1e-14 * scale) return 0;
            return sum;
          }
          case '-': {
            const diff = l - r;
            const scale = Math.max(Math.abs(l), Math.abs(r));
            if (scale > 0 && Math.abs(diff) < 1e-14 * scale) return 0;
            return diff;
          }
          case '*':
            return l * r;
          case '/':
            if (r === 0) throw new CalcError('Divisione per zero', 'DIV_ZERO');
            return l / r;
          case 'mod':
            if (r === 0) throw new CalcError('Divisione per zero', 'DIV_ZERO');
            return ((l % r) + r) % r;
          case '^': {
            if (l === 0 && r < 0) {
              throw new CalcError('Divisione per zero', 'DIV_ZERO');
            }
            const res = Math.pow(l, r);
            if (Number.isNaN(res)) {
              throw new CalcError('Dominio non valido', 'DOMAIN');
            }
            return res;
          }
          case 'yroot':
            return nthRoot(l, r);
          case 'ncr':
            return nCr(l, r);
          case 'npr':
            return nPr(l, r);
          default:
            throw new CalcError('Operatore sconosciuto', 'SYNTAX');
        }
      }

      case 'CALL': {
        const fn = node.fn;
        const args = node.args.map((a) => evalAST(a, ctx));
        const a0 = args[0];

        switch (fn) {
          case 'sin':
            return trigSin(a0, ctx.angleMode);
          case 'cos':
            return trigCos(a0, ctx.angleMode);
          case 'tan':
            return trigTan(a0, ctx.angleMode);
          case 'asin':
            if (a0 < -1 || a0 > 1) throw new CalcError('Dominio non valido', 'DOMAIN');
            return fromRadians(Math.asin(a0), ctx.angleMode);
          case 'acos':
            if (a0 < -1 || a0 > 1) throw new CalcError('Dominio non valido', 'DOMAIN');
            return fromRadians(Math.acos(a0), ctx.angleMode);
          case 'atan':
            return fromRadians(Math.atan(a0), ctx.angleMode);
          case 'sinh':
            return Math.sinh(a0);
          case 'cosh':
            return Math.cosh(a0);
          case 'tanh':
            return Math.tanh(a0);
          case 'asinh':
            return Math.asinh(a0);
          case 'acosh':
            if (a0 < 1) throw new CalcError('Dominio non valido', 'DOMAIN');
            return Math.acosh(a0);
          case 'atanh':
            if (a0 <= -1 || a0 >= 1) throw new CalcError('Dominio non valido', 'DOMAIN');
            return Math.atanh(a0);
          case 'ln':
            if (a0 <= 0) throw new CalcError('Dominio non valido', 'DOMAIN');
            return Math.log(a0);
          case 'log':
            if (args.length === 2) {
              const base = args[1];
              if (a0 <= 0 || base <= 0 || base === 1) {
                throw new CalcError('Dominio non valido', 'DOMAIN');
              }
              return Math.log(a0) / Math.log(base);
            }
            if (a0 <= 0) throw new CalcError('Dominio non valido', 'DOMAIN');
            return Math.log10(a0);
          case 'log2':
            if (a0 <= 0) throw new CalcError('Dominio non valido', 'DOMAIN');
            return Math.log2(a0);
          case 'sqrt':
            if (a0 < 0) throw new CalcError('Dominio non valido', 'DOMAIN');
            return Math.sqrt(a0);
          case 'cbrt':
            return Math.cbrt(a0);
          case 'root':
            if (args.length !== 2) throw new CalcError('root richiede 2 argomenti', 'SYNTAX');
            return nthRoot(args[0], args[1]);
          case 'abs':
            return Math.abs(a0);
          case 'exp':
            return Math.exp(a0);
          case 'fact':
            return factorial(a0);
          case 'floor':
            return Math.floor(a0);
          case 'ceil':
            return Math.ceil(a0);
          case 'round':
            return Math.round(a0);
          case 'ncr':
            if (args.length !== 2) throw new CalcError('nCr richiede 2 argomenti', 'SYNTAX');
            return nCr(args[0], args[1]);
          case 'npr':
            if (args.length !== 2) throw new CalcError('nPr richiede 2 argomenti', 'SYNTAX');
            return nPr(args[0], args[1]);
          case 'rand':
            return Math.random();
          default:
            throw new CalcError('Funzione sconosciuta: ' + fn, 'SYNTAX');
        }
      }

      default:
        throw new CalcError('Errore di valutazione', 'SYNTAX');
    }
  }

  function cleanFloat(val) {
    if (!Number.isFinite(val)) return val;
    const cleaned = Number(val.toPrecision(13));
    return Object.is(cleaned, -0) ? 0 : cleaned;
  }

  function compile(expr) {
    const tokens = tokenize(expr);
    if (tokens.length === 0) {
      throw new CalcError('Espressione vuota', 'EMPTY');
    }
    const ast = parse(tokens);
    return function evaluateCompiled(options) {
      const ctx = {
        angleMode: (options && options.angleMode) || 'DEG',
        ans: options && typeof options.ans === 'number' ? options.ans : 0,
        x: options && typeof options.x === 'number' ? options.x : undefined,
        y: options && typeof options.y === 'number' ? options.y : undefined,
        z: options && typeof options.z === 'number' ? options.z : undefined,
        t: options && typeof options.t === 'number' ? options.t : undefined,
        k: options && typeof options.k === 'number' ? options.k : undefined,
      };
      const raw = evalAST(ast, ctx);
      if (Number.isNaN(raw)) {
        throw new CalcError('Dominio non valido', 'DOMAIN');
      }
      if (!Number.isFinite(raw)) {
        throw new CalcError('Overflow', 'OVERFLOW');
      }
      return cleanFloat(raw);
    };
  }

  function evaluate(expr, options) {
    const fn = compile(expr);
    return fn(options || {});
  }

  function groupIntegerPart(intStr) {
    const neg = intStr.startsWith('-');
    const digits = neg ? intStr.slice(1) : intStr;
    if (digits.length <= 4) return intStr;
    const grouped = digits.replace(/\B(?=(\d{3})+(?!\d))/g, '\u2009');
    return neg ? '-' + grouped : grouped;
  }

  function toSuperscript(exp) {
    const map = {
      '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴',
      '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹',
      '-': '⁻', '+': '',
    };
    return String(exp).replace(/[0-9+-]/g, (c) => map[c] ?? c);
  }

  function formatNumber(val, notation) {
    if (!Number.isFinite(val)) return 'Errore';
    const mode = notation || 'NORM';
    const clean = cleanFloat(val);
    if (clean === 0) {
      return mode === 'SCI' || mode === 'ENG' ? '0 × 10⁰' : '0';
    }

    const absVal = Math.abs(clean);

    if (mode === 'SCI') {
      const expStr = clean.toExponential(8);
      const parts = expStr.split('e');
      const mantissa = Number(parts[0]).toString();
      const exp = parseInt(parts[1], 10);
      return `${mantissa} × 10${toSuperscript(exp)}`;
    }

    if (mode === 'ENG') {
      const expRaw = Math.floor(Math.log10(absVal));
      let exp3 = Math.floor(expRaw / 3) * 3;
      let mantissa = cleanFloat(clean / Math.pow(10, exp3));
      if (Math.abs(mantissa) >= 1000) {
        mantissa = cleanFloat(mantissa / 1000);
        exp3 += 3;
      }
      const mStr = Number(mantissa.toPrecision(10)).toString();
      if (exp3 === 0) return mStr;
      return `${mStr} × 10${toSuperscript(exp3)}`;
    }

    // NORM mode
    if (absVal >= 1e12 || (absVal > 0 && absVal < 1e-7)) {
      const expStr = clean.toExponential(8);
      const parts = expStr.split('e');
      const mantissa = Number(parts[0]).toString();
      const exp = parseInt(parts[1], 10);
      return `${mantissa} × 10${toSuperscript(exp)}`;
    }

    let str = clean.toString();
    if (str.includes('e') || str.includes('E')) {
      str = clean.toFixed(12).replace(/\.?0+$/, '');
    }
    const [intPart, decPart] = str.split('.');
    const groupedInt = groupIntegerPart(intPart);
    return decPart !== undefined ? `${groupedInt}.${decPart}` : groupedInt;
  }

  function formatRawNumber(val) {
    const clean = cleanFloat(val);
    return String(clean).replace('e', 'E');
  }

  function parseToAST(expr) {
    const tokens = tokenize(expr);
    if (tokens.length === 0) {
      throw new CalcError('Espressione vuota', 'EMPTY');
    }
    return parse(tokens);
  }

  const SciMath = {
    evaluate,
    compile,
    tokenize,
    parseToAST,
    formatNumber,
    formatRawNumber,
    cleanFloat,
    factorial,
    nCr,
    nPr,
    CalcError,
    CONSTANTS,
    PHI,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = SciMath;
  }
  if (root) {
    root.SciMath = SciMath;
  }
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this);
