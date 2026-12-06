/**
 * Canvas Charts: Net Worth 4-Line Chart, Price/Fair-Value Chart, Sparklines, Social Graph.
 */

import { getBond } from '../../engine/social/relations.js';
import { areAllied } from '../../engine/social/alliances.js';

export function drawNetWorthChart(canvas, state) {
  if (!canvas) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = canvas.clientWidth || 320;
  const h = canvas.clientHeight || 160;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, w, h);

  const series = [
    { key: 'p', color: '#22c55e' },
    { key: 'w', color: '#3b82f6' },
    { key: 'r', color: '#ef4444' },
    { key: 'v', color: '#a855f7' }
  ];

  const allVals = series.flatMap((s) => state.history[s.key] || []);
  if (allVals.length < 2) return;

  const min = Math.min(...allVals) * 0.95;
  const max = Math.max(...allVals) * 1.05 || 1;
  const pad = 12;

  // Grid lines
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
  ctx.lineWidth = 1;
  for (let i = 1; i <= 3; i++) {
    const y = pad + ((h - pad * 2) * i) / 4;
    ctx.beginPath();
    ctx.moveTo(pad, y);
    ctx.lineTo(w - pad, y);
    ctx.stroke();
  }

  for (const s of series) {
    const arr = state.history[s.key] || [];
    if (arr.length < 2) continue;
    ctx.strokeStyle = s.color;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    arr.forEach((val, idx) => {
      const x = pad + (idx / Math.max(1, arr.length - 1)) * (w - pad * 2);
      const y = h - pad - ((val - min) / Math.max(1, max - min)) * (h - pad * 2);
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
  }
}

export function drawPriceChart(canvas, history, fairValue = null) {
  if (!canvas || !history || history.length < 2) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = canvas.clientWidth || 300;
  const h = canvas.clientHeight || 140;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, w, h);

  const vals = fairValue ? [...history, fairValue] : history;
  const min = Math.min(...vals) * 0.97;
  const max = Math.max(...vals) * 1.03 || 1;
  const pad = 10;
  const up = history[history.length - 1] >= history[0];
  const stroke = up ? '#22c55e' : '#ef4444';

  if (fairValue) {
    const fy = h - pad - ((fairValue - min) / Math.max(1, max - min)) * (h - pad * 2);
    ctx.save();
    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(pad, fy);
    ctx.lineTo(w - pad, fy);
    ctx.stroke();
    ctx.restore();
  }

  ctx.strokeStyle = stroke;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  history.forEach((v, i) => {
    const x = pad + (i / Math.max(1, history.length - 1)) * (w - pad * 2);
    const y = h - pad - ((v - min) / Math.max(1, max - min)) * (h - pad * 2);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();
}

export function drawSparkline(canvas, history) {
  if (!canvas || !history || history.length < 2) return;
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, w, h);

  const min = Math.min(...history);
  const max = Math.max(...history) || 1;
  const up = history[history.length - 1] >= history[0];
  ctx.strokeStyle = up ? '#22c55e' : '#ef4444';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  history.forEach((v, i) => {
    const x = (i / Math.max(1, history.length - 1)) * (w - 4) + 2;
    const y = h - 3 - ((v - min) / Math.max(1e-6, max - min)) * (h - 6);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();
}

export function drawRelationshipGraph(canvas, state) {
  if (!canvas) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = canvas.clientWidth || 320;
  const h = canvas.clientHeight || 200;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, w, h);

  const nodes = {
    p: { x: w * 0.24, y: h * 0.28, color: '#22c55e', label: state.actors.p.name.split(' ')[0] },
    w: { x: w * 0.76, y: h * 0.28, color: '#3b82f6', label: state.actors.w.name.split(' ')[0] },
    r: { x: w * 0.24, y: h * 0.75, color: '#ef4444', label: state.actors.r.name.split(' ')[0] },
    v: { x: w * 0.76, y: h * 0.75, color: '#a855f7', label: state.actors.v.name.split(' ')[0] }
  };

  const pairs = [['p', 'w'], ['p', 'r'], ['p', 'v'], ['w', 'r'], ['w', 'v'], ['r', 'v']];
  for (const [a, b] of pairs) {
    const bond = getBond(state, a, b);
    const allied = areAllied(state, a, b);
    ctx.strokeStyle = allied ? '#f59e0b' : bond >= 60 ? '#22c55e' : bond <= 30 ? '#ef4444' : '#64748b';
    ctx.lineWidth = allied ? 3.5 : Math.max(1, bond / 30);
    ctx.beginPath();
    ctx.moveTo(nodes[a].x, nodes[a].y);
    ctx.lineTo(nodes[b].x, nodes[b].y);
    ctx.stroke();

    const mx = (nodes[a].x + nodes[b].x) / 2;
    const my = (nodes[a].y + nodes[b].y) / 2;
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${Math.round(bond)}${allied ? '★' : ''}`, mx, my - 4);
  }

  for (const n of Object.values(nodes)) {
    ctx.fillStyle = n.color;
    ctx.beginPath();
    ctx.arc(n.x, n.y, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(n.label, n.x, n.y + 4);
  }
}
