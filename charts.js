/**
 * CPBA Pure HTML5 Canvas Charting Module
 * Renders Horizontal Bar, Pie, and Line charts offline with zero external CDNs.
 */
(function (global) {
  'use strict';

  const PALETTE = [
    '#1F3A5F',
    '#2A7F8E',
    '#B7860B',
    '#2E7D4F',
    '#7A4E9B',
    '#B03030',
    '#6B7785'
  ];

  const activeConfigs = new Map();

  function setupCanvas(canvas) {
    const parent = canvas.parentElement;
    const width = Math.max(240, parent ? parent.clientWidth : 400);
    const height = Math.max(220, parent ? parent.clientHeight : 280);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = width + 'px';
    canvas.style.height = height + 'px';

    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    return { ctx, width, height };
  }

  function drawEmpty(ctx, width, height, text) {
    ctx.fillStyle = '#6B7785';
    ctx.font = '14px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text || 'No data available', width / 2, height / 2);
  }

  function niceMax(val) {
    if (val <= 0) return 10;
    const exp = Math.pow(10, Math.floor(Math.log10(val)));
    const frac = val / exp;
    let nice;
    if (frac <= 1) nice = 1;
    else if (frac <= 2) nice = 2;
    else if (frac <= 5) nice = 5;
    else nice = 10;
    return nice * exp;
  }

  function truncateLabel(str, maxLen) {
    const s = String(str || '');
    return s.length > maxLen ? s.slice(0, maxLen - 1) + '…' : s;
  }

  function drawHorizontalBar(canvas, labels, values, labelTitle) {
    const { ctx, width, height } = setupCanvas(canvas);
    if (!labels.length) {
      drawEmpty(ctx, width, height, 'No purchases in this period');
      return [];
    }

    const pad = { top: 14, right: 42, bottom: 28, left: Math.min(130, Math.max(85, width * 0.3)) };
    const plotW = Math.max(60, width - pad.left - pad.right);
    const plotH = Math.max(60, height - pad.top - pad.bottom);
    const maxVal = niceMax(Math.max(...values, 1));
    const stepCount = 4;

    // Grid lines & X ticks
    ctx.font = '12px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (let i = 0; i <= stepCount; i += 1) {
      const ratio = i / stepCount;
      const x = pad.left + ratio * plotW;
      ctx.strokeStyle = '#E5EAF0';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, pad.top);
      ctx.lineTo(x, pad.top + plotH);
      ctx.stroke();

      ctx.fillStyle = '#5B6778';
      ctx.fillText(String(Math.round(maxVal * ratio)), x, pad.top + plotH + 6);
    }

    const rowH = plotH / labels.length;
    const barH = Math.min(26, Math.max(10, rowH * 0.62));
    const hits = [];

    labels.forEach((lbl, idx) => {
      const val = Number(values[idx]) || 0;
      const y = pad.top + idx * rowH + (rowH - barH) / 2;
      const barW = Math.max(2, (val / maxVal) * plotW);

      // Label
      ctx.fillStyle = '#1E293B';
      ctx.font = '12px sans-serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(truncateLabel(lbl, 16), pad.left - 8, y + barH / 2);

      // Bar
      ctx.fillStyle = PALETTE[1];
      ctx.fillRect(pad.left, y, barW, barH);

      // Value label
      ctx.fillStyle = '#1F3A5F';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(String(val), pad.left + barW + 5, y + barH / 2);

      hits.push({
        type: 'rect',
        x: pad.left,
        y,
        w: barW,
        h: barH,
        title: lbl,
        detail: labelTitle + ': ' + val
      });
    });

    return hits;
  }

  function drawPie(canvas, labels, values, labelTitle) {
    const { ctx, width, height } = setupCanvas(canvas);
    const total = values.reduce((a, b) => a + (Number(b) || 0), 0);
    if (!labels.length || total <= 0) {
      drawEmpty(ctx, width, height, 'No purchases in this period');
      return [];
    }

    const legendSpace = Math.min(130, height * 0.42);
    const pieAreaH = height - legendSpace;
    const cx = width / 2;
    const cy = Math.max(60, pieAreaH / 2 + 4);
    const radius = Math.max(36, Math.min(width / 2 - 20, pieAreaH / 2 - 12));

    let startAngle = -Math.PI / 2;
    const hits = [];

    labels.forEach((lbl, idx) => {
      const val = Number(values[idx]) || 0;
      const sliceAngle = (val / total) * Math.PI * 2;
      const endAngle = startAngle + sliceAngle;
      const color = PALETTE[idx % PALETTE.length];

      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, radius, startAngle, endAngle);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.stroke();

      const pct = Math.round((val * 1000) / total) / 10;
      hits.push({
        type: 'slice',
        cx,
        cy,
        r: radius,
        startAngle,
        endAngle,
        title: lbl,
        detail: labelTitle + ': Rs. ' + val.toLocaleString('en-US', { minimumFractionDigits: 2 }) + ' (' + pct + '%)'
      });

      startAngle = endAngle;
    });

    // Legend below pie
    ctx.font = '12px sans-serif';
    ctx.textBaseline = 'middle';
    const cols = width > 320 ? 2 : 1;
    const colW = (width - 16) / cols;
    const startY = pieAreaH + 8;

    labels.forEach((lbl, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const x = 8 + col * colW;
      const y = startY + row * 20;
      if (y + 10 > height) return;

      ctx.fillStyle = PALETTE[idx % PALETTE.length];
      ctx.fillRect(x, y - 5, 10, 10);

      ctx.fillStyle = '#1E293B';
      ctx.textAlign = 'left';
      const pct = Math.round(((Number(values[idx]) || 0) * 1000) / total) / 10;
      ctx.fillText(truncateLabel(lbl, 14) + ' (' + pct + '%)', x + 15, y);
    });

    return hits;
  }

  function drawLine(canvas, labels, values, labelTitle) {
    const { ctx, width, height } = setupCanvas(canvas);
    if (!labels.length) {
      drawEmpty(ctx, width, height, 'No purchases in this period');
      return [];
    }

    const pad = { top: 18, right: 18, bottom: 34, left: 44 };
    const plotW = Math.max(60, width - pad.left - pad.right);
    const plotH = Math.max(60, height - pad.top - pad.bottom);
    const maxVal = niceMax(Math.max(...values, 1));
    const ySteps = 4;

    ctx.font = '12px sans-serif';
    for (let i = 0; i <= ySteps; i += 1) {
      const ratio = i / ySteps;
      const y = pad.top + plotH - ratio * plotH;
      ctx.strokeStyle = '#E5EAF0';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(pad.left + plotW, y);
      ctx.stroke();

      ctx.fillStyle = '#5B6778';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(Math.round(maxVal * ratio)), pad.left - 8, y);
    }

    const points = labels.map((lbl, idx) => {
      const val = Number(values[idx]) || 0;
      const x = labels.length === 1
        ? pad.left + plotW / 2
        : pad.left + (idx / (labels.length - 1)) * plotW;
      const y = pad.top + plotH - (val / maxVal) * plotH;
      return { x, y, lbl, val };
    });

    // Subtle area fill
    if (points.length > 1) {
      ctx.beginPath();
      ctx.moveTo(points[0].x, pad.top + plotH);
      points.forEach((pt) => ctx.lineTo(pt.x, pt.y));
      ctx.lineTo(points[points.length - 1].x, pad.top + plotH);
      ctx.closePath();
      ctx.fillStyle = 'rgba(46, 125, 79, 0.10)';
      ctx.fill();
    }

    // Line stroke
    ctx.beginPath();
    points.forEach((pt, idx) => {
      if (idx === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    });
    ctx.strokeStyle = PALETTE[3];
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Points & X labels
    const hits = [];
    const maxLabels = width < 380 ? 4 : 8;
    const labelStep = Math.max(1, Math.ceil(points.length / maxLabels));

    points.forEach((pt, idx) => {
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 4, 0, Math.PI * 2);
      ctx.fillStyle = PALETTE[3];
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      if (idx % labelStep === 0 || idx === points.length - 1) {
        ctx.fillStyle = '#5B6778';
        ctx.font = '11px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText(pt.lbl, pt.x, pad.top + plotH + 8);
      }

      hits.push({
        type: 'point',
        x: pt.x,
        y: pt.y,
        r: 10,
        title: pt.lbl,
        detail: labelTitle + ': ' + pt.val
      });
    });

    return hits;
  }

  function attachTooltip(canvas, hits) {
    let tip = canvas.parentElement ? canvas.parentElement.querySelector('.cpba-chart-tip') : null;
    if (!tip && canvas.parentElement) {
      tip = document.createElement('div');
      tip.className = 'cpba-chart-tip';
      tip.style.cssText =
        'position:absolute;pointer-events:none;background:#1F3A5F;color:#fff;padding:5px 9px;' +
        'border-radius:4px;font-size:12px;line-height:1.3;box-shadow:0 2px 6px rgba(0,0,0,0.2);' +
        'display:none;z-index:10;white-space:nowrap;';
      canvas.parentElement.appendChild(tip);
    }

    canvas.onmousemove = function (ev) {
      if (!tip || !hits.length) return;
      const rect = canvas.getBoundingClientRect();
      const mx = ev.clientX - rect.left;
      const my = ev.clientY - rect.top;

      let match = null;
      for (const h of hits) {
        if (h.type === 'rect') {
          if (mx >= h.x && mx <= h.x + h.w && my >= h.y && my <= h.y + h.h) {
            match = h;
            break;
          }
        } else if (h.type === 'point') {
          const dist = Math.hypot(mx - h.x, my - h.y);
          if (dist <= h.r) {
            match = h;
            break;
          }
        } else if (h.type === 'slice') {
          const dx = mx - h.cx;
          const dy = my - h.cy;
          const dist = Math.hypot(dx, dy);
          if (dist <= h.r) {
            let ang = Math.atan2(dy, dx);
            if (ang < -Math.PI / 2) ang += Math.PI * 2;
            if (ang >= h.startAngle && ang <= h.endAngle) {
              match = h;
              break;
            }
          }
        }
      }

      if (match) {
        tip.innerHTML = '<strong>' + global.CPBAValidation.e(match.title) + '</strong><br>' +
          global.CPBAValidation.e(match.detail);
        tip.style.display = 'block';
        const left = Math.min(rect.width - tip.offsetWidth - 8, Math.max(6, mx + 12));
        const top = Math.max(6, my - tip.offsetHeight - 8);
        tip.style.left = left + 'px';
        tip.style.top = top + 'px';
      } else {
        tip.style.display = 'none';
      }
    };

    canvas.onmouseleave = function () {
      if (tip) tip.style.display = 'none';
    };
  }

  function renderChart(canvasId, type, labels, values, labelTitle) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    activeConfigs.set(canvasId, { type, labels, values, labelTitle });

    let hits = [];
    if (type === 'bar') hits = drawHorizontalBar(canvas, labels, values, labelTitle);
    else if (type === 'pie') hits = drawPie(canvas, labels, values, labelTitle);
    else if (type === 'line') hits = drawLine(canvas, labels, values, labelTitle);

    attachTooltip(canvas, hits);
  }

  function clearCharts() {
    activeConfigs.clear();
  }

  let resizeTimer = null;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      activeConfigs.forEach((cfg, id) => {
        if (document.getElementById(id)) {
          renderChart(id, cfg.type, cfg.labels, cfg.values, cfg.labelTitle);
        } else {
          activeConfigs.delete(id);
        }
      });
    }, 100);
  });

  global.CPBACharts = {
    renderChart,
    clearCharts
  };
})(window);
