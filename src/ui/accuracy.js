// Post-Game & Live Move Accuracy Analyzer + Interactive SVG Evaluation Graph

import { WHITE } from '../engine/constants.js';

export function cpToWinPercent(whiteCp) {
  const clamped = Math.max(-1200, Math.min(1200, whiteCp || 0));
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * clamped)) - 1);
}

export function winLossToAccuracy(winBefore, winAfter) {
  const loss = Math.max(0, winBefore - winAfter);
  const raw = 103.1668 * Math.exp(-0.04354 * loss) - 3.1669;
  return Math.max(0, Math.min(100, raw));
}

export function computeMatchAccuracy(evalByPly, history, humanColor) {
  // evalByPly[0] = initial whiteCp, evalByPly[k] = whiteCp after history[k-1]
  const humanAccs = [];
  const aiAccs = [];
  const counts = {
    best: 0,
    good: 0,
    inaccuracy: 0,
    mistake: 0,
    blunder: 0,
  };

  for (let i = 0; i < history.length; i++) {
    const move = history[i];
    const prevWhite = evalByPly[i] ?? 0;
    const nextWhite = evalByPly[i + 1] ?? prevWhite;

    const wWinBefore = cpToWinPercent(prevWhite);
    const wWinAfter = cpToWinPercent(nextWhite);

    const moverWinBefore = move.color === WHITE ? wWinBefore : 100 - wWinBefore;
    const moverWinAfter = move.color === WHITE ? wWinAfter : 100 - wWinAfter;
    const acc = winLossToAccuracy(moverWinBefore, moverWinAfter);

    if (move.color === humanColor) {
      humanAccs.push(acc);
      const winDrop = Math.max(0, moverWinBefore - moverWinAfter);
      if (winDrop <= 3.5) counts.best++;
      else if (winDrop <= 8.5) counts.good++;
      else if (winDrop <= 16) counts.inaccuracy++;
      else if (winDrop <= 28) counts.mistake++;
      else counts.blunder++;
    } else {
      aiAccs.push(acc);
    }
  }

  const avg = (arr) => (arr.length ? arr.reduce((s, v) => s + v, 0) / arr.length : null);
  const hAvg = avg(humanAccs);
  const aAvg = avg(aiAccs);

  return {
    humanAccuracy: hAvg !== null ? Number(hAvg.toFixed(1)) : null,
    aiAccuracy: aAvg !== null ? Number(aAvg.toFixed(1)) : null,
    counts,
  };
}

export function renderEvalGraphSvg(evalByPly, activePly = 0, width = 280, height = 66) {
  const series = evalByPly && evalByPly.length > 0 ? evalByPly : [0];
  const midY = height / 2;
  const maxPly = Math.max(1, series.length - 1);

  const mapY = (cp) => {
    const winPct = cpToWinPercent(cp); // 0..100 (50 = equal)
    // White advantage goes UP (smaller y), Black advantage goes DOWN (larger y)
    const pad = 5;
    return height - pad - ((winPct / 100) * (height - pad * 2));
  };

  const points = series.map((cp, idx) => {
    const x = series.length === 1 ? 0 : (idx / maxPly) * width;
    const y = mapY(cp);
    return [x, y];
  });

  if (series.length === 1) {
    points.push([width, mapY(series[0])]);
  }

  const linePath = points
    .map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`)
    .join(' ');

  const areaPath = `${linePath} L${width},${midY} L0,${midY} Z`;

  const clampedActive = Math.max(0, Math.min(series.length - 1, activePly));
  const cursorX = series.length <= 1 ? 0 : (clampedActive / maxPly) * width;
  const cursorY = mapY(series[clampedActive] ?? 0);

  return `
    <svg class="eval-graph-svg" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" aria-label="Evaluation history graph">
      <defs>
        <linearGradient id="evalGradPos" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="rgba(242, 244, 248, 0.48)" />
          <stop offset="50%" stop-color="rgba(216, 173, 91, 0.14)" />
          <stop offset="100%" stop-color="rgba(94, 114, 152, 0.34)" />
        </linearGradient>
      </defs>
      <rect width="${width}" height="${height}" fill="#12151d" rx="5" />
      <line x1="0" y1="${midY}" x2="${width}" y2="${midY}" stroke="rgba(255,255,255,0.14)" stroke-dasharray="3 3" stroke-width="1" />
      <path d="${areaPath}" fill="url(#evalGradPos)" />
      <path d="${linePath}" fill="none" stroke="#d8ad5b" stroke-width="1.8" stroke-linejoin="round" />
      ${series.length > 1 ? `
        <line x1="${cursorX.toFixed(1)}" y1="0" x2="${cursorX.toFixed(1)}" y2="${height}" stroke="rgba(255,255,255,0.38)" stroke-width="1" />
        <circle cx="${cursorX.toFixed(1)}" cy="${cursorY.toFixed(1)}" r="3.2" fill="#f5d07a" stroke="#12151d" stroke-width="1.2" />
      ` : ''}
    </svg>
  `;
}
