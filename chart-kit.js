(function (root) {
  'use strict';

  function cssVar(names, fallback) {
    const list = Array.isArray(names) ? names : [names];
    const styles = getComputedStyle(document.documentElement);
    for (const n of list) {
      const v = styles.getPropertyValue(n).trim();
      if (v) return v;
    }
    return fallback;
  }

  function getPalette() {
    return {
      bg: cssVar(['--well', '--background'], '#0d1119'),
      card: cssVar(['--surface', '--card'], '#131823'),
      border: cssVar(['--border-strong', '--border'], '#475569'),
      grid: cssVar(['--border'], '#334155'),
      fg: cssVar(['--fg', '--foreground'], '#eef2f8'),
      muted: cssVar(['--fg-muted', '--muted-foreground'], '#94a3b8'),
      primary: cssVar(['--curve-color', '--chart-1', '--primary'], '#6366f1'),
      secondary: cssVar(['--chart-2'], '#38bdf8'),
      success: cssVar(['--success'], '#10b981'),
      warning: cssVar(['--warning'], '#f59e0b'),
      danger: cssVar(['--danger', '--error'], '#ef4444'),
    };
  }

  function niceStep(span, targetTicks) {
    if (!Number.isFinite(span) || span <= 0) return 1;
    const raw = span / Math.max(2, targetTicks || 6);
    const pow10 = Math.pow(10, Math.floor(Math.log10(raw)));
    const frac = raw / pow10;
    if (frac <= 1.5) return pow10;
    if (frac <= 3.2) return 2 * pow10;
    if (frac <= 7.2) return 5 * pow10;
    return 10 * pow10;
  }

  function formatTick(v) {
    if (!Number.isFinite(v)) return '';
    if (Math.abs(v) < 1e-11) return '0';
    const abs = Math.abs(v);
    if (abs >= 1e5 || (abs > 0 && abs < 1e-3)) {
      return v.toExponential(1).replace(/\.0e/, 'e');
    }
    return String(Number(v.toPrecision(4)));
  }

  function formatPiTick(v) {
    const r = v / Math.PI;
    if (Math.abs(r) < 1e-6) return '0';
    const half = Math.round(r * 2);
    if (Math.abs(r - half / 2) < 1e-3) {
      if (half === 2) return 'π';
      if (half === -2) return '−π';
      if (half % 2 === 0) return `${half / 2}π`;
      if (half === 1) return 'π/2';
      if (half === -1) return '−π/2';
      return `${half}π/2`;
    }
    return formatTick(v);
  }

  function setupHiDPI(canvas, wrap) {
    if (!canvas || !wrap) return null;
    const rect = wrap.getBoundingClientRect();
    if (rect.width < 20 || rect.height < 20) return null;
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const w = Math.floor(rect.width);
    const h = Math.floor(rect.height);
    const bw = Math.floor(w * dpr);
    const bh = Math.floor(h * dpr);
    if (canvas.width !== bw || canvas.height !== bh) {
      canvas.width = bw;
      canvas.height = bh;
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    return { ctx, w, h };
  }

  function observeCanvas(wrap, drawFn) {
    if (typeof ResizeObserver !== 'undefined' && wrap) {
      new ResizeObserver(() => drawFn()).observe(wrap);
    }
    if (root.SciRegisterCanvasRedraw) {
      root.SciRegisterCanvasRedraw(drawFn);
    }
  }

  function drawRoundedRect(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  function drawPill(ctx, text, cx, cy, opts) {
    const pal = getPalette();
    const o = opts || {};
    ctx.save();
    ctx.font = o.font || '600 12px ui-monospace, SFMono-Regular, Menlo, monospace';
    const m = ctx.measureText(text);
    const padX = 7;
    const bw = m.width + padX * 2;
    const bh = 21;
    const minX = (o.bounds && o.bounds.minX) || 6;
    const maxX = (o.bounds && o.bounds.maxX) || 9999;
    const minY = (o.bounds && o.bounds.minY) || 6;
    const maxY = (o.bounds && o.bounds.maxY) || 9999;
    const bx = Math.min(Math.max(cx - bw / 2, minX), maxX - bw);
    const by = Math.min(Math.max(cy - bh / 2, minY), maxY - bh);

    drawRoundedRect(ctx, bx, by, bw, bh, 6);
    ctx.fillStyle = o.bg || pal.card;
    ctx.globalAlpha = o.alpha !== undefined ? o.alpha : 0.92;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = o.border || pal.border;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = o.color || pal.fg;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, bx + bw / 2, by + bh / 2 + 0.5);
    ctx.restore();
  }

  function drawLegend(ctx, items, w) {
    if (!items || !items.length) return;
    const pal = getPalette();
    ctx.save();
    ctx.font = '600 12px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    let totalW = 12;
    const widths = items.map((it) => {
      const tw = ctx.measureText(it.label).width;
      const itemW = 20 + tw + 12;
      totalW += itemW;
      return itemW;
    });
    const x0 = Math.max(8, w - totalW - 8);
    const y0 = 7;
    const bh = 23;
    drawRoundedRect(ctx, x0, y0, Math.min(totalW, w - 16), bh, 7);
    ctx.fillStyle = pal.card;
    ctx.globalAlpha = 0.88;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = pal.border;
    ctx.lineWidth = 1;
    ctx.stroke();

    let curX = x0 + 10;
    items.forEach((it, idx) => {
      const cy = y0 + bh / 2;
      ctx.save();
      ctx.strokeStyle = it.color;
      ctx.fillStyle = it.color;
      ctx.lineWidth = 2.4;
      if (it.dot) {
        ctx.beginPath();
        ctx.arc(curX + 6, cy, 4, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.setLineDash(it.dash || []);
        ctx.beginPath();
        ctx.moveTo(curX, cy);
        ctx.lineTo(curX + 14, cy);
        ctx.stroke();
      }
      ctx.restore();
      ctx.fillStyle = pal.fg;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(it.label, curX + 19, cy + 0.5);
      curX += widths[idx];
    });
    ctx.restore();
  }

  function drawArrow(ctx, x1, y1, x2, y2, color, width, headLen) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len < 1) return;
    const hl = Math.min(headLen || 10, len * 0.45);
    const angle = Math.atan2(dy, dx);
    const stopX = x2 - Math.cos(angle) * (hl * 0.65);
    const stopY = y2 - Math.sin(angle) * (hl * 0.65);

    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = width || 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(stopX, stopY);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - hl * Math.cos(angle - Math.PI / 6.5), y2 - hl * Math.sin(angle - Math.PI / 6.5));
    ctx.lineTo(x2 - hl * Math.cos(angle + Math.PI / 6.5), y2 - hl * Math.sin(angle + Math.PI / 6.5));
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawCartesianFrame(ctx, w, h, bounds, opts) {
    const pal = getPalette();
    const o = opts || {};
    const padL = o.padL !== undefined ? o.padL : 52;
    const padR = o.padR !== undefined ? o.padR : 18;
    const padT = o.padT !== undefined ? o.padT : 36;
    const padB = o.padB !== undefined ? o.padB : 32;

    const plotW = Math.max(40, w - padL - padR);
    const plotH = Math.max(40, h - padT - padB);
    const { minX, maxX, minY, maxY } = bounds;

    const toX = (x) => padL + ((x - minX) / (maxX - minX)) * plotW;
    const toY = (y) => padT + plotH - ((y - minY) / (maxY - minY)) * plotH;
    const toMathX = (px) => minX + ((px - padL) / plotW) * (maxX - minX);
    const toMathY = (py) => minY + ((padT + plotH - py) / plotH) * (maxY - minY);

    const xStep = o.xStep || niceStep(maxX - minX, Math.max(4, Math.floor(plotW / 76)));
    const yStep = o.yStep || niceStep(maxY - minY, Math.max(4, Math.floor(plotH / 52)));
    const xFmt = o.xTickFmt || formatTick;
    const yFmt = o.yTickFmt || formatTick;

    // Optional highlighted band (e.g. fundamental period [-L, L] for Fourier)
    if (o.band) {
      const bx1 = Math.max(padL, toX(o.band[0]));
      const bx2 = Math.min(padL + plotW, toX(o.band[1]));
      if (bx2 > bx1) {
        ctx.save();
        ctx.fillStyle = pal.primary;
        ctx.globalAlpha = 0.065;
        ctx.fillRect(bx1, padT, bx2 - bx1, plotH);
        ctx.restore();
      }
    }

    // Subtle Gridlines
    ctx.save();
    ctx.strokeStyle = pal.grid;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 1;

    const startX = Math.ceil(minX / xStep - 1e-9) * xStep;
    for (let gx = startX; gx <= maxX + xStep * 1e-4; gx += xStep) {
      const px = Math.round(toX(gx)) + 0.5;
      if (px < padL - 1 || px > padL + plotW + 1) continue;
      ctx.beginPath(); ctx.moveTo(px, padT); ctx.lineTo(px, padT + plotH); ctx.stroke();
    }

    const startY = Math.ceil(minY / yStep - 1e-9) * yStep;
    for (let gy = startY; gy <= maxY + yStep * 1e-4; gy += yStep) {
      const py = Math.round(toY(gy)) + 0.5;
      if (py < padT - 1 || py > padT + plotH + 1) continue;
      ctx.beginPath(); ctx.moveTo(padL, py); ctx.lineTo(padL + plotW, py); ctx.stroke();
    }
    ctx.restore();

    // Plot area border
    ctx.save();
    ctx.strokeStyle = pal.border;
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 1;
    ctx.strokeRect(padL + 0.5, padT + 0.5, plotW, plotH);
    ctx.restore();

    // Zero Axes (stronger)
    const axisY = toX(0);
    const axisX = toY(0);
    ctx.save();
    ctx.strokeStyle = pal.muted;
    ctx.globalAlpha = 0.85;
    ctx.lineWidth = 1.4;
    if (axisX >= padT && axisX <= padT + plotH) {
      ctx.beginPath(); ctx.moveTo(padL, axisX); ctx.lineTo(padL + plotW, axisX); ctx.stroke();
    }
    if (axisY >= padL && axisY <= padL + plotW) {
      ctx.beginPath(); ctx.moveTo(axisY, padT); ctx.lineTo(axisY, padT + plotH); ctx.stroke();
    }
    ctx.restore();

    // Tick Labels (>= 12px)
    ctx.save();
    ctx.font = '12px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = pal.muted;

    // X ticks along bottom edge
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    let lastLabelRight = -999;
    for (let gx = startX; gx <= maxX + xStep * 1e-4; gx += xStep) {
      const px = toX(gx);
      if (px < padL + 6 || px > padL + plotW - 6) continue;
      const txt = xFmt(gx);
      const tw = ctx.measureText(txt).width;
      if (px - tw / 2 < lastLabelRight + 8) continue;
      ctx.fillText(txt, px, padT + plotH + 6);
      lastLabelRight = px + tw / 2;
    }

    // Y ticks along left edge
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    let lastLabelTop = 9999;
    for (let gy = startY; gy <= maxY + yStep * 1e-4; gy += yStep) {
      const py = toY(gy);
      if (py < padT + 6 || py > padT + plotH - 6) continue;
      if (Math.abs(py - lastLabelTop) < 18) continue;
      ctx.fillText(yFmt(gy), padL - 7, py);
      lastLabelTop = py;
    }

    // Axis title labels
    ctx.font = '600 12px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    if (o.xLabel) {
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      ctx.fillText(o.xLabel, padL + plotW - 4, padT + plotH - 4);
    }
    if (o.yLabel) {
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(o.yLabel, padL + 6, padT + 4);
    }
    ctx.restore();

    return { padL, padR, padT, padB, plotW, plotH, toX, toY, toMathX, toMathY, pal };
  }

  function plotSampledSeries(ctx, frame, pts, opts) {
    const o = opts || {};
    ctx.save();
    ctx.beginPath();
    ctx.rect(frame.padL, frame.padT, frame.plotW, frame.plotH);
    ctx.clip();

    // Optional soft fill toward y = 0
    if (o.fill && pts.length > 1) {
      const yZero = Math.min(Math.max(frame.toY(0), frame.padT), frame.padT + frame.plotH);
      ctx.beginPath();
      let started = false;
      let firstPx = 0, lastPx = 0;
      for (const p of pts) {
        if (!Number.isFinite(p.y)) continue;
        const px = frame.toX(p.x);
        const py = Math.min(Math.max(frame.toY(p.y), frame.padT - 80), frame.padT + frame.plotH + 80);
        if (!started) { ctx.moveTo(px, yZero); ctx.lineTo(px, py); firstPx = px; started = true; }
        else ctx.lineTo(px, py);
        lastPx = px;
      }
      if (started) {
        ctx.lineTo(lastPx, yZero);
        ctx.closePath();
        ctx.fillStyle = o.color;
        ctx.globalAlpha = 0.08;
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }

    ctx.strokeStyle = o.color;
    ctx.lineWidth = o.width || 2.4;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.setLineDash(o.dash || []);
    ctx.beginPath();
    let pen = false;
    let prevPy = null;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      if (!Number.isFinite(p.y)) { pen = false; prevPy = null; continue; }
      const px = frame.toX(p.x);
      const py = frame.toY(p.y);
      if (py < frame.padT - frame.plotH * 3 || py > frame.padT + frame.plotH * 4) {
        pen = false; prevPy = null; continue;
      }
      if (pen && prevPy !== null && Math.abs(py - prevPy) > frame.plotH * 0.72) {
        pen = false;
      }
      if (!pen) { ctx.moveTo(px, py); pen = true; }
      else ctx.lineTo(px, py);
      prevPy = py;
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawCrosshair(ctx, frame, px, py, color) {
    const pal = frame.pal;
    ctx.save();
    ctx.beginPath();
    ctx.rect(frame.padL, frame.padT, frame.plotW, frame.plotH);
    ctx.clip();

    ctx.strokeStyle = pal.muted;
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.moveTo(px, frame.padT); ctx.lineTo(px, frame.padT + frame.plotH); ctx.stroke();
    if (py !== null && Number.isFinite(py) && py >= frame.padT && py <= frame.padT + frame.plotH) {
      ctx.beginPath(); ctx.moveTo(frame.padL, py); ctx.lineTo(frame.padL + frame.plotW, py); ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
      ctx.fillStyle = color || pal.primary;
      ctx.strokeStyle = pal.card;
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(px, py, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }

  root.SciChart = {
    getPalette,
    niceStep,
    formatTick,
    formatPiTick,
    setupHiDPI,
    observeCanvas,
    drawRoundedRect,
    drawPill,
    drawLegend,
    drawArrow,
    drawCartesianFrame,
    plotSampledSeries,
    drawCrosshair,
  };
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this);
