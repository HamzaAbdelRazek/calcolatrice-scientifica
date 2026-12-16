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
    if (digits !== undefined) {
      return Number(c.toFixed(digits)).toString();
    }
    if (Math.abs(c) >= 1e10 || (Math.abs(c) > 0 && Math.abs(c) < 1e-6)) {
      return c.toExponential(6).replace(/\.?0+e/, 'e');
    }
    return Number(c.toPrecision(10)).toString();
  }

  // Approximate a real number as a simple fraction p/q (|q| <= maxDen) if very close
  function toFraction(val, maxDen) {
    if (!Number.isFinite(val)) return null;
    const limit = maxDen || 500;
    const c = clean(val);
    if (Math.abs(c - Math.round(c)) < 1e-10) return null; // already integer
    let sign = c < 0 ? -1 : 1;
    let x = Math.abs(c);
    let h1 = 1, h2 = 0, k1 = 0, k2 = 1;
    let b = x;
    for (let i = 0; i < 16; i++) {
      const a = Math.floor(b);
      const h = a * h1 + h2;
      const k = a * k1 + k2;
      if (k > limit) break;
      h2 = h1; h1 = h;
      k2 = k1; k1 = k;
      if (Math.abs(x - h1 / k1) < 1e-9) {
        if (k1 > 1) return `${sign < 0 ? '−' : ''}${h1}/${k1}`;
        return null;
      }
      const rem = b - a;
      if (rem < 1e-12) break;
      b = 1 / rem;
    }
    return null;
  }

  function fmtComplex(re, im) {
    const r = clean(re);
    const i = clean(im);
    if (Math.abs(i) < 1e-10) return fmt(r);
    if (Math.abs(r) < 1e-10) {
      if (Math.abs(i - 1) < 1e-10) return 'i';
      if (Math.abs(i + 1) < 1e-10) return '−i';
      return `${fmt(i)}i`;
    }
    const sign = i < 0 ? ' − ' : ' + ';
    const absI = Math.abs(i);
    const iStr = Math.abs(absI - 1) < 1e-10 ? 'i' : `${fmt(absI)}i`;
    return `${fmt(r)}${sign}${iStr}`;
  }

  /* =========================================================================
     1. EQUATIONS: 1st, 2nd, and 3rd Degree Polynomial Solvers
     ========================================================================= */
  function solveLinear(a, b) {
    if (Math.abs(a) < EPS) {
      if (Math.abs(b) < EPS) {
        return {
          degree: 1,
          status: 'IDENTITY',
          summary: 'Identità (0 = 0): infinite soluzioni (∀ x ∈ ℝ)',
          roots: [],
          details: [],
        };
      }
      return {
        degree: 1,
        status: 'NONE',
        summary: 'Equazione impossibile: nessuna soluzione',
        roots: [],
        details: [],
      };
    }
    const x = clean(-b / a);
    const frac = toFraction(x);
    return {
      degree: 1,
      status: 'OK',
      summary: '1 soluzione reale unica',
      roots: [{ label: 'x', re: x, im: 0, text: fmt(x), frac }],
      details: [
        { label: 'Formula', value: 'x = −b / a' },
        { label: 'Intercetta y', value: fmt(b) },
      ],
      evalPoly: (t) => a * t + b,
    };
  }

  function solveQuadratic(a, b, c) {
    if (Math.abs(a) < EPS) {
      const lin = solveLinear(b, c);
      lin.note = 'Coefficiente a = 0: ridotta a equazione di 1° grado';
      return lin;
    }
    const delta = clean(b * b - 4 * a * c);
    const vx = clean(-b / (2 * a));
    const vy = clean(a * vx * vx + b * vx + c);
    const details = [
      { label: 'Discriminante Δ', value: fmt(delta) },
      { label: 'Vertice parabola V', value: `(${fmt(vx)}, ${fmt(vy)})` },
      { label: 'Somma radici (x₁+x₂)', value: fmt(-b / a) },
      { label: 'Prodotto radici (x₁·x₂)', value: fmt(c / a) },
    ];

    if (delta > EPS) {
      const sd = Math.sqrt(delta);
      const x1 = clean((-b + sd) / (2 * a));
      const x2 = clean((-b - sd) / (2 * a));
      return {
        degree: 2,
        status: 'OK',
        summary: '2 soluzioni reali distinte (Δ > 0)',
        roots: [
          { label: 'x₁', re: x1, im: 0, text: fmt(x1), frac: toFraction(x1) },
          { label: 'x₂', re: x2, im: 0, text: fmt(x2), frac: toFraction(x2) },
        ],
        details,
        evalPoly: (t) => a * t * t + b * t + c,
      };
    }
    if (Math.abs(delta) <= EPS) {
      const x0 = clean(-b / (2 * a));
      return {
        degree: 2,
        status: 'OK',
        summary: '1 soluzione reale doppia (Δ = 0)',
        roots: [
          { label: 'x₁ = x₂', re: x0, im: 0, text: fmt(x0), frac: toFraction(x0) },
        ],
        details,
        evalPoly: (t) => a * t * t + b * t + c,
      };
    }
    const re = clean(-b / (2 * a));
    const im = clean(Math.sqrt(-delta) / (2 * Math.abs(a)));
    return {
      degree: 2,
      status: 'COMPLEX',
      summary: '2 soluzioni complesse coniugate (Δ < 0)',
      roots: [
        { label: 'x₁', re, im, text: fmtComplex(re, im), frac: null },
        { label: 'x₂', re, im: -im, text: fmtComplex(re, -im), frac: null },
      ],
      details,
      evalPoly: (t) => a * t * t + b * t + c,
    };
  }

  function solveCubic(a, b, c, d) {
    if (Math.abs(a) < EPS) {
      const quad = solveQuadratic(b, c, d);
      quad.note = quad.note || 'Coefficiente a = 0: ridotta a grado inferiore';
      return quad;
    }

    const p2 = b / a;
    const p1 = c / a;
    const p0 = d / a;

    // Depressed cubic: t³ + p·t + q = 0, with x = t - p2/3
    const shift = -p2 / 3;
    const p = p1 - (p2 * p2) / 3;
    const q = (2 * p2 * p2 * p2) / 27 - (p2 * p1) / 3 + p0;
    const D = (q * q) / 4 + (p * p * p) / 27;
    const deltaPoly = clean(
      18 * a * b * c * d -
      4 * b * b * b * d +
      b * b * c * c -
      4 * a * c * c * c -
      27 * a * a * d * d
    );

    const inflX = clean(shift);
    const inflY = clean(a * inflX * inflX * inflX + b * inflX * inflX + c * inflX + d);

    const details = [
      { label: 'Discriminante Δ', value: fmt(deltaPoly) },
      { label: 'Forma depressa', value: `t³ + (${fmt(p)})t + (${fmt(q)}) = 0` },
      { label: 'Punto di flesso', value: `(${fmt(inflX)}, ${fmt(inflY)})` },
      { label: 'Somma radici', value: fmt(-b / a) },
    ];

    const evalPoly = (t) => ((a * t + b) * t + c) * t + d;

    if (D > 1e-12) {
      const sqrtD = Math.sqrt(D);
      const u = Math.cbrt(-q / 2 + sqrtD);
      const v = Math.cbrt(-q / 2 - sqrtD);
      const x1 = clean(u + v + shift);
      const re = clean(-(u + v) / 2 + shift);
      const im = clean((Math.sqrt(3) / 2) * Math.abs(u - v));
      return {
        degree: 3,
        status: 'COMPLEX',
        summary: '1 radice reale e 2 radici complesse coniugate (Δ < 0)',
        roots: [
          { label: 'x₁', re: x1, im: 0, text: fmt(x1), frac: toFraction(x1) },
          { label: 'x₂', re, im, text: fmtComplex(re, im), frac: null },
          { label: 'x₃', re, im: -im, text: fmtComplex(re, -im), frac: null },
        ],
        details,
        evalPoly,
      };
    }

    if (Math.abs(D) <= 1e-12) {
      if (Math.abs(p) < 1e-12 && Math.abs(q) < 1e-12) {
        const x0 = clean(shift);
        return {
          degree: 3,
          status: 'OK',
          summary: '1 radice reale tripla (Δ = 0)',
          roots: [
            { label: 'x₁ = x₂ = x₃', re: x0, im: 0, text: fmt(x0), frac: toFraction(x0) },
          ],
          details,
          evalPoly,
        };
      }
      const u = Math.cbrt(-q / 2);
      const x1 = clean(2 * u + shift);
      const x2 = clean(-u + shift);
      return {
        degree: 3,
        status: 'OK',
        summary: 'Radici reali con una radice doppia (Δ = 0)',
        roots: [
          { label: 'x₁', re: x1, im: 0, text: fmt(x1), frac: toFraction(x1) },
          { label: 'x₂ = x₃', re: x2, im: 0, text: fmt(x2), frac: toFraction(x2) },
        ],
        details,
        evalPoly,
      };
    }

    // Casus irreducibilis (D < 0): 3 distinct real roots via Viète's trig formula
    const r = 2 * Math.sqrt(-p / 3);
    const cosArg = Math.max(-1, Math.min(1, (3 * q) / (p * r)));
    const phi = Math.acos(cosArg);
    const rootsVals = [0, 1, 2]
      .map((k) => clean(r * Math.cos((phi + 2 * Math.PI * k) / 3) + shift))
      .sort((u, v) => u - v);

    return {
      degree: 3,
      status: 'OK',
      summary: '3 soluzioni reali distinte (Δ > 0)',
      roots: rootsVals.map((val, idx) => ({
        label: `x${['₁', '₂', '₃'][idx]}`,
        re: val,
        im: 0,
        text: fmt(val),
        frac: toFraction(val),
      })),
      details,
      evalPoly,
    };
  }

  /* =========================================================================
     2. LINEAR SYSTEMS (2 to 5 unknowns) + MATRIX LINEAR ALGEBRA
     ========================================================================= */
  function cloneMat(M) {
    return M.map((row) => row.slice());
  }

  function matrixDet(A) {
    const n = A.length;
    if (n === 0 || A.some((r) => r.length !== n)) {
      throw new Error('Il determinante richiede una matrice quadrata');
    }
    const M = cloneMat(A);
    let det = 1;
    let swaps = 0;

    for (let col = 0; col < n; col++) {
      let pivot = col;
      let maxAbs = Math.abs(M[col][col]);
      for (let row = col + 1; row < n; row++) {
        const a = Math.abs(M[row][col]);
        if (a > maxAbs) { maxAbs = a; pivot = row; }
      }
      if (maxAbs < EPS) return 0;
      if (pivot !== col) {
        const tmp = M[col]; M[col] = M[pivot]; M[pivot] = tmp;
        swaps++;
      }
      const pv = M[col][col];
      det *= pv;
      for (let row = col + 1; row < n; row++) {
        const factor = M[row][col] / pv;
        for (let k = col; k < n; k++) {
          M[row][k] -= factor * M[col][k];
        }
      }
    }
    return clean(swaps % 2 === 0 ? det : -det);
  }

  function matrixRREF(A) {
    const rows = A.length;
    const cols = A[0].length;
    const M = cloneMat(A);
    const pivotCols = [];
    let r = 0;

    // Scale-aware tolerance
    let maxEntry = 1;
    for (let i = 0; i < rows; i++) {
      for (let j = 0; j < cols; j++) {
        if (Math.abs(M[i][j]) > maxEntry) maxEntry = Math.abs(M[i][j]);
      }
    }
    const tol = 1e-10 * maxEntry;

    for (let c = 0; c < cols && r < rows; c++) {
      let pivot = r;
      let maxAbs = Math.abs(M[r][c]);
      for (let i = r + 1; i < rows; i++) {
        if (Math.abs(M[i][c]) > maxAbs) { maxAbs = Math.abs(M[i][c]); pivot = i; }
      }
      if (maxAbs <= tol) continue;

      if (pivot !== r) {
        const tmp = M[r]; M[r] = M[pivot]; M[pivot] = tmp;
      }

      const pv = M[r][c];
      for (let j = c; j < cols; j++) M[r][j] /= pv;

      for (let i = 0; i < rows; i++) {
        if (i === r) continue;
        const factor = M[i][c];
        if (Math.abs(factor) > tol) {
          for (let j = c; j < cols; j++) M[i][j] -= factor * M[r][j];
        }
      }
      pivotCols.push(c);
      r++;
    }

    for (let i = 0; i < rows; i++) {
      for (let j = 0; j < cols; j++) {
        M[i][j] = Math.abs(M[i][j]) <= tol ? 0 : clean(M[i][j]);
      }
    }
    return { rref: M, pivotCols, rank: pivotCols.length };
  }

  function solveLinearSystem(A, b, varNames) {
    const n = A.length;
    const names = varNames || ['x', 'y', 'z', 'w', 't'].slice(0, n);
    const detA = matrixDet(A);

    // Build augmented matrix [A | b]
    const aug = A.map((row, i) => row.concat([b[i]]));
    const { rref, pivotCols } = matrixRREF(aug);

    const hasInconsistentRow = pivotCols.includes(n);
    const rankA = pivotCols.filter((c) => c < n).length;

    if (hasInconsistentRow) {
      return {
        status: 'INCONSISTENT',
        det: detA,
        rankA,
        summary: 'Sistema impossibile: nessuna soluzione',
        values: [],
        parametric: [],
      };
    }

    if (rankA < n) {
      const freeCols = [];
      for (let c = 0; c < n; c++) {
        if (!pivotCols.includes(c)) freeCols.push(c);
      }
      const paramNames = ['s', 't', 'u', 'v', 'p'];
      const freeMap = {};
      freeCols.forEach((c, idx) => { freeMap[c] = paramNames[idx] || `t${idx + 1}`; });

      const parametric = [];
      for (let c = 0; c < n; c++) {
        if (freeCols.includes(c)) {
          parametric.push({ name: names[c], expr: `${freeMap[c]} (parametro libero)` });
        } else {
          const rowIdx = pivotCols.indexOf(c);
          const rhs = rref[rowIdx][n];
          const terms = [];
          if (Math.abs(rhs) > EPS) terms.push(fmt(rhs));
          for (const fc of freeCols) {
            const coeff = clean(-rref[rowIdx][fc]);
            if (Math.abs(coeff) > EPS) {
              const absC = Math.abs(coeff);
              const cStr = Math.abs(absC - 1) < EPS ? '' : fmt(absC) + '·';
              if (terms.length === 0) {
                terms.push(`${coeff < 0 ? '−' : ''}${cStr}${freeMap[fc]}`);
              } else {
                terms.push(`${coeff < 0 ? ' − ' : ' + '}${cStr}${freeMap[fc]}`);
              }
            }
          }
          parametric.push({ name: names[c], expr: terms.length ? terms.join('') : '0' });
        }
      }

      return {
        status: 'INFINITE',
        det: detA,
        rankA,
        dof: n - rankA,
        summary: `Sistema indeterminato: ∞^${n - rankA} soluzioni (rango = ${rankA})`,
        values: [],
        parametric,
      };
    }

    const sol = [];
    for (let i = 0; i < n; i++) {
      sol.push(clean(rref[i][n]));
    }
    // Residual verification ||Ax - b||_inf
    let maxRes = 0;
    for (let i = 0; i < n; i++) {
      let sum = 0;
      for (let j = 0; j < n; j++) sum += A[i][j] * sol[j];
      const err = Math.abs(sum - b[i]);
      if (err > maxRes) maxRes = err;
    }

    return {
      status: 'UNIQUE',
      det: detA,
      rankA,
      residual: clean(maxRes),
      summary: `Soluzione unica trovata (det(A) = ${fmt(detA)})`,
      values: sol.map((val, i) => ({
        name: names[i],
        value: val,
        text: fmt(val),
        frac: toFraction(val),
      })),
      parametric: [],
    };
  }

  const matrix = {
    add(A, B) {
      if (A.length !== B.length || A[0].length !== B[0].length) {
        throw new Error('Per A + B le matrici devono avere le stesse dimensioni');
      }
      return A.map((row, i) => row.map((v, j) => clean(v + B[i][j])));
    },
    sub(A, B) {
      if (A.length !== B.length || A[0].length !== B[0].length) {
        throw new Error('Per A − B le matrici devono avere le stesse dimensioni');
      }
      return A.map((row, i) => row.map((v, j) => clean(v - B[i][j])));
    },
    mul(A, B) {
      const m = A.length, kA = A[0].length, kB = B.length, n = B[0].length;
      if (kA !== kB) {
        throw new Error(`Dimensioni incompatibili: A è ${m}×${kA}, B è ${kB}×${n}`);
      }
      const C = Array.from({ length: m }, () => new Array(n).fill(0));
      for (let i = 0; i < m; i++) {
        for (let j = 0; j < n; j++) {
          let sum = 0;
          for (let k = 0; k < kA; k++) sum += A[i][k] * B[k][j];
          C[i][j] = clean(sum);
        }
      }
      return C;
    },
    scale(A, scalar) {
      return A.map((row) => row.map((v) => clean(v * scalar)));
    },
    transpose(A) {
      const m = A.length, n = A[0].length;
      return Array.from({ length: n }, (_, j) => Array.from({ length: m }, (_, i) => clean(A[i][j])));
    },
    trace(A) {
      if (A.length !== A[0].length) throw new Error('La traccia richiede una matrice quadrata');
      let sum = 0;
      for (let i = 0; i < A.length; i++) sum += A[i][i];
      return clean(sum);
    },
    det: matrixDet,
    rref(A) {
      return matrixRREF(A).rref;
    },
    rank(A) {
      return matrixRREF(A).rank;
    },
    inverse(A) {
      const n = A.length;
      if (n !== A[0].length) throw new Error('L\'inversa richiede una matrice quadrata');
      const d = matrixDet(A);
      if (Math.abs(d) < EPS) throw new Error('Matrice singolare (det = 0): inversa non esistente');
      const aug = A.map((row, i) => {
        const idRow = new Array(n).fill(0);
        idRow[i] = 1;
        return row.concat(idRow);
      });
      const { rref } = matrixRREF(aug);
      return rref.map((row) => row.slice(n).map(clean));
    },
    power(A, exp) {
      const n = A.length;
      if (n !== A[0].length) throw new Error('La potenza Aⁿ richiede una matrice quadrata');
      if (!Number.isInteger(exp) || exp < -10 || exp > 20) {
        throw new Error('Inserisci un esponente intero tra −10 e 20');
      }
      let base = exp < 0 ? matrix.inverse(A) : cloneMat(A);
      let e = Math.abs(exp);
      let res = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)));
      while (e > 0) {
        if (e & 1) res = matrix.mul(res, base);
        base = matrix.mul(base, base);
        e >>= 1;
      }
      return res;
    },
    eigenvalues2x2(A) {
      if (A.length !== 2 || A[0].length !== 2) {
        throw new Error('Gli autovalori diretti sono disponibili per matrici 2×2');
      }
      const tr = A[0][0] + A[1][1];
      const d = A[0][0] * A[1][1] - A[0][1] * A[1][0];
      return solveQuadratic(1, -tr, d);
    },
  };

  /* =========================================================================
     3. BASE CONVERTER (DEC / BIN / HEX / OCT) + BITWISE
     ========================================================================= */
  const DIGITS = '0123456789ABCDEF';

  function groupBinary(binStr) {
    const cleanStr = binStr.replace(/^0+(?=\d)/, '') || '0';
    const padLen = Math.ceil(cleanStr.length / 4) * 4;
    const padded = cleanStr.padStart(padLen, '0');
    return padded.replace(/(.{4})(?=.)/g, '$1 ');
  }

  function groupHex(hexStr) {
    const s = hexStr.toUpperCase();
    return s.replace(/\B(?=(\w{4})+(?!\w))/g, ' ');
  }

  function parseBaseString(raw, base) {
    const trimmed = String(raw || '').trim().replace(/[\s_]/g, '').toUpperCase();
    if (!trimmed) return null;
    const neg = trimmed.startsWith('-') || trimmed.startsWith('−');
    let body = neg ? trimmed.slice(1) : trimmed;
    if (base === 16 && body.startsWith('0X')) body = body.slice(2);
    if (base === 2 && body.startsWith('0B')) body = body.slice(2);
    if (base === 8 && body.startsWith('0O')) body = body.slice(2);
    if (!body) return null;

    const parts = body.split(/[.,]/);
    if (parts.length > 2) throw new Error('Separatore decimale multiplo non valido');

    const intPartStr = parts[0] || '0';
    const fracPartStr = parts[1] || '';

    const allowed = DIGITS.slice(0, base);
    for (const ch of intPartStr + fracPartStr) {
      if (!allowed.includes(ch)) {
        throw new Error(`Cifra "${ch}" non valida in base ${base}`);
      }
    }

    let intVal = 0n;
    const bBig = BigInt(base);
    for (const ch of intPartStr) {
      intVal = intVal * bBig + BigInt(DIGITS.indexOf(ch));
    }

    let fracVal = 0;
    let denom = base;
    for (const ch of fracPartStr) {
      fracVal += DIGITS.indexOf(ch) / denom;
      denom *= base;
    }

    return { neg, intVal, fracVal, hasFrac: fracPartStr.length > 0 };
  }

  function formatFracInBase(fracVal, base, maxDigits) {
    if (fracVal <= 1e-12) return '';
    let f = fracVal;
    let out = '';
    for (let i = 0; i < (maxDigits || 12) && f > 1e-12; i++) {
      f *= base;
      const d = Math.floor(f + 1e-12);
      out += DIGITS[d] || '0';
      f -= d;
      if (f < 0) f = 0;
    }
    return out.replace(/0+$/, '');
  }

  function convertBases(raw, fromBase, bitWidth) {
    const parsed = parseBaseString(raw, fromBase);
    if (!parsed) return null;

    const { neg, intVal, fracVal, hasFrac } = parsed;
    const signPrefix = neg && (intVal > 0n || fracVal > 0) ? '-' : '';

    function fmtBase(b, maxF) {
      const iStr = intVal.toString(b).toUpperCase();
      const fStr = hasFrac ? formatFracInBase(fracVal, b, maxF) : '';
      return signPrefix + (fStr ? `${iStr}.${fStr}` : iStr);
    }

    const binPlain = fmtBase(2, 16);
    const binGrouped = signPrefix + groupBinary(intVal.toString(2)) + (hasFrac && formatFracInBase(fracVal, 2, 16) ? '.' + formatFracInBase(fracVal, 2, 16) : '');
    const hexPlain = fmtBase(16, 8);
    const hexGrouped = signPrefix + groupHex(intVal.toString(16)) + (hasFrac && formatFracInBase(fracVal, 16, 8) ? '.' + formatFracInBase(fracVal, 16, 8) : '');

    // Two's complement for integers
    const width = bitWidth || 32;
    let twosCompBin = null;
    let twosCompHex = null;
    if (!hasFrac) {
      const signed = neg ? -intVal : intVal;
      const minS = -(1n << BigInt(width - 1));
      const maxS = (1n << BigInt(width - 1)) - 1n;
      const maxU = (1n << BigInt(width)) - 1n;
      if (signed >= minS && signed <= maxU) {
        const mask = (1n << BigInt(width)) - 1n;
        const wrapped = signed & mask;
        twosCompBin = wrapped.toString(2).padStart(width, '0').replace(/(.{4})(?=.)/g, '$1 ');
        twosCompHex = wrapped.toString(16).toUpperCase().padStart(width / 4, '0').replace(/(.{4})(?=.)/g, '$1 ');
      }
      return {
        dec: fmtBase(10, 10),
        bin: binPlain,
        binGrouped,
        hex: hexPlain,
        hexGrouped,
        oct: fmtBase(8, 10),
        twosCompBin,
        twosCompHex,
        fitsSigned: signed >= minS && signed <= maxS,
        bitCount: intVal === 0n ? 1 : intVal.toString(2).length,
      };
    }

    return {
      dec: fmtBase(10, 10),
      bin: binPlain,
      binGrouped,
      hex: hexPlain,
      hexGrouped,
      oct: fmtBase(8, 10),
      twosCompBin: null,
      twosCompHex: null,
      fitsSigned: false,
      bitCount: intVal === 0n ? 1 : intVal.toString(2).length,
    };
  }

  function bitwiseCalc(rawA, rawB, op, base, bitWidth) {
    const pA = parseBaseString(rawA, base);
    if (!pA || pA.hasFrac) throw new Error('Inserisci un intero valido per A');
    const a = pA.neg ? -pA.intVal : pA.intVal;
    const width = BigInt(bitWidth || 32);
    const mask = (1n << width) - 1n;
    const aU = a & mask;

    let res;
    if (op === 'NOT') {
      res = (~aU) & mask;
    } else {
      const pB = parseBaseString(rawB, base);
      if (!pB || pB.hasFrac) throw new Error('Inserisci un intero valido per B');
      const b = pB.neg ? -pB.intVal : pB.intVal;
      const bU = b & mask;
      if (op === 'AND') res = aU & bU;
      else if (op === 'OR') res = aU | bU;
      else if (op === 'XOR') res = aU ^ bU;
      else if (op === 'SHL') res = (aU << (bU > 64n ? 64n : bU)) & mask;
      else if (op === 'SHR') res = aU >> (bU > 64n ? 64n : bU);
      else throw new Error('Operazione bitwise non valida');
    }

    return {
      dec: res.toString(10),
      hex: '0x' + res.toString(16).toUpperCase(),
      bin: groupBinary(res.toString(2)),
      oct: '0o' + res.toString(8),
    };
  }

  /* =========================================================================
     4. ANGLE CONVERTER (DEG / RAD / GRAD / TURNS / DMS + EXACT PI)
     ========================================================================= */
  function formatExactPi(rad) {
    const ratio = rad / Math.PI;
    if (Math.abs(ratio) < 1e-10) return '0';
    if (Math.abs(ratio - Math.round(ratio)) < 1e-9) {
      const n = Math.round(ratio);
      if (n === 1) return 'π';
      if (n === -1) return '−π';
      return `${n}π`;
    }
    for (let den = 2; den <= 36; den++) {
      const num = Math.round(ratio * den);
      if (Math.abs(ratio - num / den) < 1e-8) {
        const g = gcdInt(Math.abs(num), den);
        const rn = num / g;
        const rd = den / g;
        if (rd === 1) return rn === 1 ? 'π' : rn === -1 ? '−π' : `${rn}π`;
        const sign = rn < 0 ? '−' : '';
        const absN = Math.abs(rn);
        return `${sign}${absN === 1 ? '' : absN}π/${rd}`;
      }
    }
    return null;
  }

  function degToDMS(deg) {
    const sign = deg < 0 ? -1 : 1;
    const abs = Math.abs(deg);
    let d = Math.floor(abs + 1e-12);
    const remMin = (abs - d) * 60;
    let m = Math.floor(remMin + 1e-10);
    let s = clean((remMin - m) * 60);
    if (s >= 60 - 1e-9) { s = 0; m += 1; }
    if (m >= 60) { m = 0; d += 1; }
    return {
      sign,
      d,
      m,
      s: Number(s.toFixed(4)),
      text: `${sign < 0 ? '−' : ''}${d}° ${m}′ ${Number(s.toFixed(3))}″`,
    };
  }

  function convertAngle(value, fromUnit) {
    let deg;
    if (fromUnit === 'DEG') deg = value;
    else if (fromUnit === 'RAD') deg = (value * 180) / Math.PI;
    else if (fromUnit === 'GRAD') deg = value * 0.9;
    else if (fromUnit === 'TURN') deg = value * 360;
    else throw new Error('Unità angolare sconosciuta');

    const rad = (deg * Math.PI) / 180;
    const grad = deg / 0.9;
    const turns = deg / 360;
    const normDeg = clean(((deg % 360) + 360) % 360);
    const dms = degToDMS(deg);

    // Exact trig values
    const k90 = Math.round(deg / 90);
    let sinVal, cosVal, tanVal;
    if (Math.abs(deg - k90 * 90) < 1e-9) {
      const m4 = ((k90 % 4) + 4) % 4;
      sinVal = m4 === 0 || m4 === 2 ? 0 : m4 === 1 ? 1 : -1;
      cosVal = m4 === 1 || m4 === 3 ? 0 : m4 === 0 ? 1 : -1;
      tanVal = m4 === 1 || m4 === 3 ? null : 0;
    } else {
      sinVal = clean(Math.sin(rad));
      cosVal = clean(Math.cos(rad));
      tanVal = clean(Math.tan(rad));
    }

    let quadrant = 'Asse';
    if (normDeg > 0 && normDeg < 90) quadrant = 'I quadrante';
    else if (normDeg > 90 && normDeg < 180) quadrant = 'II quadrante';
    else if (normDeg > 180 && normDeg < 270) quadrant = 'III quadrante';
    else if (normDeg > 270 && normDeg < 360) quadrant = 'IV quadrante';

    return {
      deg: clean(deg),
      rad: clean(rad),
      grad: clean(grad),
      turns: clean(turns),
      normDeg,
      dms,
      exactPi: formatExactPi(rad),
      quadrant,
      sin: sinVal,
      cos: cosVal,
      tan: tanVal,
    };
  }

  /* =========================================================================
     5. PHYSICAL UNIT CONVERTER
     ========================================================================= */
  const UNIT_CATEGORIES = {
    length: {
      name: 'Lunghezza',
      units: {
        m: { label: 'Metri (m)', factor: 1 },
        km: { label: 'Chilometri (km)', factor: 1000 },
        cm: { label: 'Centimetri (cm)', factor: 0.01 },
        mm: { label: 'Millimetri (mm)', factor: 0.001 },
        mi: { label: 'Miglia (mi)', factor: 1609.344 },
        ft: { label: 'Piedi (ft)', factor: 0.3048 },
        in: { label: 'Pollici (in)', factor: 0.0254 },
        nm: { label: 'Miglia nautiche (nmi)', factor: 1852 },
      },
    },
    mass: {
      name: 'Massa',
      units: {
        kg: { label: 'Chilogrammi (kg)', factor: 1 },
        g: { label: 'Grammi (g)', factor: 0.001 },
        mg: { label: 'Milligrammi (mg)', factor: 1e-6 },
        t: { label: 'Tonnellate (t)', factor: 1000 },
        lb: { label: 'Libbre (lb)', factor: 0.45359237 },
        oz: { label: 'Once (oz)', factor: 0.028349523125 },
      },
    },
    temp: {
      name: 'Temperatura',
      special: true,
      units: {
        C: { label: 'Celsius (°C)' },
        F: { label: 'Fahrenheit (°F)' },
        K: { label: 'Kelvin (K)' },
      },
    },
    speed: {
      name: 'Velocità',
      units: {
        ms: { label: 'Metri/secondo (m/s)', factor: 1 },
        kmh: { label: 'Chilometri/ora (km/h)', factor: 1 / 3.6 },
        mph: { label: 'Miglia/ora (mph)', factor: 0.44704 },
        kn: { label: 'Nodi (kn)', factor: 1852 / 3600 },
        mach: { label: 'Mach (aria 20°C)', factor: 343 },
      },
    },
    energy: {
      name: 'Energia',
      units: {
        J: { label: 'Joule (J)', factor: 1 },
        kJ: { label: 'Chilojoule (kJ)', factor: 1000 },
        cal: { label: 'Calorie (cal)', factor: 4.184 },
        kcal: { label: 'Chilocalorie (kcal)', factor: 4184 },
        Wh: { label: 'Wattora (Wh)', factor: 3600 },
        kWh: { label: 'Chilowattora (kWh)', factor: 3.6e6 },
        eV: { label: 'Elettronvolt (eV)', factor: 1.602176634e-19 },
      },
    },
    pressure: {
      name: 'Pressione',
      units: {
        Pa: { label: 'Pascal (Pa)', factor: 1 },
        kPa: { label: 'Chilopascal (kPa)', factor: 1000 },
        bar: { label: 'Bar (bar)', factor: 1e5 },
        atm: { label: 'Atmosfere (atm)', factor: 101325 },
        psi: { label: 'PSI (psi)', factor: 6894.757293168 },
        mmHg: { label: 'mmHg (torr)', factor: 133.322368421 },
      },
    },
    data: {
      name: 'Dati digitali',
      units: {
        B: { label: 'Byte (B)', factor: 1 },
        KB: { label: 'Chilobyte (KiB · 1024)', factor: 1024 },
        MB: { label: 'Megabyte (MiB)', factor: 1024 ** 2 },
        GB: { label: 'Gigabyte (GiB)', factor: 1024 ** 3 },
        TB: { label: 'Terabyte (TiB)', factor: 1024 ** 4 },
        bit: { label: 'Bit (b)', factor: 0.125 },
      },
    },
  };

  function convertUnit(val, catKey, fromKey, toKey) {
    const cat = UNIT_CATEGORIES[catKey];
    if (!cat) throw new Error('Categoria non valida');
    if (catKey === 'temp') {
      let c;
      if (fromKey === 'C') c = val;
      else if (fromKey === 'F') c = ((val - 32) * 5) / 9;
      else c = val - 273.15;
      if (toKey === 'C') return clean(c);
      if (toKey === 'F') return clean((c * 9) / 5 + 32);
      return clean(c + 273.15);
    }
    const base = val * cat.units[fromKey].factor;
    return clean(base / cat.units[toKey].factor);
  }

  /* =========================================================================
     6. COMPLEX NUMBERS (a + bi <-> Polar r∠θ)
     ========================================================================= */
  const complex = {
    add: (a, b) => ({ re: clean(a.re + b.re), im: clean(a.im + b.im) }),
    sub: (a, b) => ({ re: clean(a.re - b.re), im: clean(a.im - b.im) }),
    mul: (a, b) => ({
      re: clean(a.re * b.re - a.im * b.im),
      im: clean(a.re * b.im + a.im * b.re),
    }),
    div: (a, b) => {
      const denom = b.re * b.re + b.im * b.im;
      if (denom < EPS) throw new Error('Divisione per 0 + 0i non consentita');
      return {
        re: clean((a.re * b.re + a.im * b.im) / denom),
        im: clean((a.im * b.re - a.re * b.im) / denom),
      };
    },
    conj: (a) => ({ re: clean(a.re), im: clean(-a.im) }),
    abs: (a) => clean(Math.hypot(a.re, a.im)),
    argRad: (a) => clean(Math.atan2(a.im, a.re)),
    argDeg: (a) => clean((Math.atan2(a.im, a.re) * 180) / Math.PI),
    sqrt: (a) => {
      const r = Math.hypot(a.re, a.im);
      const re = Math.sqrt((r + a.re) / 2);
      const im = (a.im < 0 ? -1 : 1) * Math.sqrt(Math.max(0, (r - a.re) / 2));
      return { re: clean(re), im: clean(im) };
    },
    pow: (a, n) => {
      const r = Math.hypot(a.re, a.im);
      const theta = Math.atan2(a.im, a.re);
      const rn = Math.pow(r, n);
      return { re: clean(rn * Math.cos(n * theta)), im: clean(rn * Math.sin(n * theta)) };
    },
    format: (z) => fmtComplex(z.re, z.im),
    formatPolar: (z) => {
      const r = complex.abs(z);
      const deg = complex.argDeg(z);
      const rad = complex.argRad(z);
      return { r, deg, rad, text: `${fmt(r)} ∠ ${fmt(deg)}°`, expText: `${fmt(r)} · e^(${fmt(rad)}i)` };
    },
  };

  /* =========================================================================
     7. NUMERICAL CALCULUS (Derivative, Integral, Root Finder, Series)
     ========================================================================= */
  function makeEvaluator(expr, angleMode) {
    const compiled = root.SciMath.compile(expr);
    return (xVal, kVal) => compiled({ angleMode: angleMode || 'RAD', x: xVal, k: kVal !== undefined ? kVal : xVal });
  }

  function derivative(expr, x0, angleMode) {
    const f = makeEvaluator(expr, angleMode);
    const h = 1e-4 * Math.max(1, Math.abs(x0));
    const d1 = (f(x0 + h) - f(x0 - h)) / (2 * h);
    const d2 = (f(x0 + h / 2) - f(x0 - h / 2)) / h;
    const fp = clean((4 * d2 - d1) / 3);

    const h2 = 1e-3 * Math.max(1, Math.abs(x0));
    const s1 = (f(x0 + h2) - 2 * f(x0) + f(x0 - h2)) / (h2 * h2);
    const s2 = (f(x0 + h2 / 2) - 2 * f(x0) + f(x0 - h2 / 2)) / ((h2 / 2) * (h2 / 2));
    const fpp = clean((4 * s2 - s1) / 3);
    const fx0 = clean(f(x0));

    return { fx0, first: fp, second: fpp };
  }

  function integrate(expr, a, b, angleMode) {
    if (a === b) return 0;
    const sign = a > b ? -1 : 1;
    const lo = Math.min(a, b);
    const hi = Math.max(a, b);
    const f = makeEvaluator(expr, angleMode);

    function simpson(l, r, fl, fm, fr) {
      return ((r - l) / 6) * (fl + 4 * fm + fr);
    }

    function adaptive(l, r, fl, fm, fr, whole, tol, depth) {
      const m = (l + r) / 2;
      const lm = (l + m) / 2;
      const rm = (m + r) / 2;
      const flm = f(lm);
      const frm = f(rm);
      const left = simpson(l, m, fl, flm, fm);
      const right = simpson(m, r, fm, frm, fr);
      const delta = left + right - whole;
      if (depth <= 0 || Math.abs(delta) <= 15 * tol) {
        return left + right + delta / 15;
      }
      return (
        adaptive(l, m, fl, flm, fm, left, tol / 2, depth - 1) +
        adaptive(m, r, fm, frm, fr, right, tol / 2, depth - 1)
      );
    }

    // Split into 16 initial panels to avoid aliasing on periodic functions
    const panels = 16;
    const step = (hi - lo) / panels;
    let total = 0;
    for (let i = 0; i < panels; i++) {
      const l = lo + i * step;
      const r = l + step;
      const m = (l + r) / 2;
      const fl = f(l), fm = f(m), fr = f(r);
      const whole = simpson(l, r, fl, fm, fr);
      total += adaptive(l, r, fl, fm, fr, whole, 1e-10 / panels, 12);
    }
    if (!Number.isFinite(total)) throw new Error('Integrale divergente o discontinuità nell\'intervallo');
    return clean(sign * total);
  }

  function findRoots(expr, a, b, angleMode) {
    const lo = Math.min(a, b);
    const hi = Math.max(a, b);
    if (hi - lo < EPS) throw new Error('Intervallo [a, b] non valido');
    const f = makeEvaluator(expr, angleMode);

    const N = 400;
    const dx = (hi - lo) / N;
    const found = [];

    function bisect(x1, x2, f1, f2) {
      let l = x1, r = x2, fl = f1;
      for (let i = 0; i < 60; i++) {
        const m = (l + r) / 2;
        let fm;
        try { fm = f(m); } catch { return null; }
        if (!Number.isFinite(fm)) return null;
        if (Math.abs(fm) < 1e-12 || Math.abs(r - l) < 1e-12) return m;
        if ((fl > 0 && fm < 0) || (fl < 0 && fm > 0)) {
          r = m;
        } else {
          l = m; fl = fm;
        }
      }
      const mid = (l + r) / 2;
      try { return Math.abs(f(mid)) < 1e-5 ? mid : null; } catch { return null; }
    }

    let prevX = lo;
    let prevY = null;
    try { prevY = f(prevX); } catch {}

    for (let i = 1; i <= N; i++) {
      const curX = lo + i * dx;
      let curY = null;
      try { curY = f(curX); } catch {}

      if (prevY !== null && Number.isFinite(prevY) && Math.abs(prevY) < 1e-10) {
        found.push(clean(prevX));
      } else if (
        prevY !== null && curY !== null &&
        Number.isFinite(prevY) && Number.isFinite(curY) &&
        ((prevY > 0 && curY < 0) || (prevY < 0 && curY > 0))
      ) {
        // Guard against vertical asymptote sign flips (e.g. 1/x or tan(x))
        if (Math.abs(curY - prevY) < 1e5) {
          const r = bisect(prevX, curX, prevY, curY);
          if (r !== null) found.push(clean(r));
        }
      }
      prevX = curX;
      prevY = curY;
    }
    if (prevY !== null && Number.isFinite(prevY) && Math.abs(prevY) < 1e-10) {
      found.push(clean(hi));
    }

    // Deduplicate roots within 1e-6
    found.sort((u, v) => u - v);
    const unique = [];
    for (const r of found) {
      if (!unique.length || Math.abs(r - unique[unique.length - 1]) > 1e-6) {
        unique.push(r);
      }
    }
    return unique;
  }

  function seriesEval(expr, start, end, mode, angleMode) {
    const s = Math.round(start);
    const e = Math.round(end);
    if (e < s) throw new Error('L\'indice finale deve essere ≥ dell\'indice iniziale');
    if (e - s > 100000) throw new Error('Massimo 100 000 termini consentiti');
    const f = makeEvaluator(expr, angleMode);
    let acc = mode === 'prod' ? 1 : 0;
    for (let k = s; k <= e; k++) {
      const val = f(k, k);
      if (!Number.isFinite(val)) throw new Error(`Valore indefinito per k = ${k}`);
      acc = mode === 'prod' ? acc * val : acc + val;
      if (!Number.isFinite(acc)) throw new Error('Overflow nel calcolo della serie');
    }
    return clean(acc);
  }

  /* =========================================================================
     8. STATISTICS & LINEAR REGRESSION
     ========================================================================= */
  function describeStats(values) {
    if (!values.length) throw new Error('Inserisci almeno un valore numerico');
    const n = values.length;
    const sorted = values.slice().sort((a, b) => a - b);
    const sum = values.reduce((a, b) => a + b, 0);
    const sumSq = values.reduce((a, b) => a + b * b, 0);
    const mean = sum / n;

    function percentile(arr, p) {
      const idx = (arr.length - 1) * p;
      const lo = Math.floor(idx);
      const hi = Math.ceil(idx);
      return arr[lo] + (arr[hi] - arr[lo]) * (idx - lo);
    }

    const median = percentile(sorted, 0.5);
    const q1 = percentile(sorted, 0.25);
    const q3 = percentile(sorted, 0.75);

    const varPop = values.reduce((acc, v) => acc + (v - mean) ** 2, 0) / n;
    const varSample = n > 1 ? values.reduce((acc, v) => acc + (v - mean) ** 2, 0) / (n - 1) : 0;

    // Mode(s)
    const freq = new Map();
    let maxF = 0;
    for (const v of sorted) {
      const key = clean(v);
      const f = (freq.get(key) || 0) + 1;
      freq.set(key, f);
      if (f > maxF) maxF = f;
    }
    const modes = maxF > 1
      ? Array.from(freq.entries()).filter(([, f]) => f === maxF).map(([v]) => v)
      : [];

    return {
      n,
      sum: clean(sum),
      sumSq: clean(sumSq),
      mean: clean(mean),
      median: clean(median),
      modes,
      min: clean(sorted[0]),
      max: clean(sorted[n - 1]),
      range: clean(sorted[n - 1] - sorted[0]),
      q1: clean(q1),
      q3: clean(q3),
      iqr: clean(q3 - q1),
      varPop: clean(varPop),
      stdPop: clean(Math.sqrt(varPop)),
      varSample: clean(varSample),
      stdSample: clean(Math.sqrt(varSample)),
    };
  }

  function linearRegression(pairs) {
    if (pairs.length < 2) throw new Error('Servono almeno 2 coppie (x, y)');
    const n = pairs.length;
    let sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0;
    for (const [x, y] of pairs) {
      sx += x; sy += y; sxx += x * x; syy += y * y; sxy += x * y;
    }
    const denom = n * sxx - sx * sx;
    if (Math.abs(denom) < EPS) throw new Error('Tutti i valori di x sono uguali: retta verticale');
    const m = (n * sxy - sx * sy) / denom;
    const q = (sy - m * sx) / n;
    const rDenom = Math.sqrt(Math.max(0, denom * (n * syy - sy * sy)));
    const r = rDenom < EPS ? 0 : (n * sxy - sx * sy) / rDenom;
    return { m: clean(m), q: clean(q), r: clean(r), r2: clean(r * r) };
  }

  /* =========================================================================
     9. NUMBER THEORY (Primes, Factorization, Divisors, GCD, LCM)
     ========================================================================= */
  function gcdInt(a, b) {
    let x = Math.abs(Math.trunc(a));
    let y = Math.abs(Math.trunc(b));
    while (y !== 0) {
      const t = x % y;
      x = y;
      y = t;
    }
    return x;
  }

  function lcmInt(a, b) {
    if (a === 0 || b === 0) return 0;
    return Math.abs(Math.trunc(a) / gcdInt(a, b) * Math.trunc(b));
  }

  function toSup(n) {
    const map = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' };
    return String(n).replace(/[0-9]/g, (c) => map[c]);
  }

  function analyzeInteger(num) {
    const n = Math.trunc(num);
    if (!Number.isSafeInteger(n) || n < 2 || n > 1e12) {
      throw new Error('Inserisci un intero tra 2 e 1 000 000 000 000');
    }
    let rem = n;
    const factors = [];
    for (let d = 2; d * d <= rem; d += d === 2 ? 1 : 2) {
      if (rem % d === 0) {
        let count = 0;
        while (rem % d === 0) { rem /= d; count++; }
        factors.push({ prime: d, exp: count });
      }
    }
    if (rem > 1) factors.push({ prime: rem, exp: 1 });

    const isPrime = factors.length === 1 && factors[0].exp === 1;
    const formula = factors
      .map((f) => (f.exp === 1 ? String(f.prime) : `${f.prime}${toSup(f.exp)}`))
      .join(' × ');

    const divisorCount = factors.reduce((acc, f) => acc * (f.exp + 1), 1);

    // List divisors if count <= 64
    let divisors = [];
    if (divisorCount <= 64) {
      divisors = [1];
      for (const { prime, exp } of factors) {
        const next = [];
        let pPow = 1;
        for (let e = 0; e <= exp; e++) {
          for (const d of divisors) next.push(d * pPow);
          pPow *= prime;
        }
        divisors = next;
      }
      divisors.sort((a, b) => a - b);
    }

    return { n, isPrime, factors, formula, divisorCount, divisors };
  }

  function gcdLcmList(nums) {
    const ints = nums.map((v) => Math.abs(Math.trunc(v))).filter((v) => v > 0);
    if (ints.length < 2) throw new Error('Inserisci almeno 2 interi positivi separati da virgola');
    const gcd = ints.reduce((a, b) => gcdInt(a, b));
    const lcm = ints.reduce((a, b) => lcmInt(a, b));
    return { gcd, lcm, count: ints.length };
  }

  const SciAdvanced = {
    fmt,
    fmtComplex,
    toFraction,
    solveLinear,
    solveQuadratic,
    solveCubic,
    solveLinearSystem,
    matrix,
    convertBases,
    bitwiseCalc,
    convertAngle,
    UNIT_CATEGORIES,
    convertUnit,
    complex,
    derivative,
    integrate,
    findRoots,
    seriesEval,
    describeStats,
    linearRegression,
    analyzeInteger,
    gcdLcmList,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = SciAdvanced;
  }
  if (root) {
    root.SciAdvanced = SciAdvanced;
  }
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this);
