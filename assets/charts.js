/* 呼宅資產管理 — SVG 圖表（純字串產生，無外部套件）
   原則：灰階為底、單一焦點色（電光藍）標出要看的那一條；每張圖都有可讀的數字標籤 */
(function () {
  const INK = '#051C2C', ACC = '#1F40E6', ACC2 = '#00A9F4', GRAY = '#A9B2B9', LINE = '#DCE1E5', POS = '#0B7A5E', NEG = '#B23A2A';
  const SEQ = ['#051C2C', '#1F40E6', '#00A9F4', '#5C6F7E', '#8FA0AD', '#B9C2C9', '#D5DBE0', '#E9ECEF'];
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (n, d = 0) => (n == null || isNaN(n) ? '—' : Number(n).toLocaleString('zh-TW', { maximumFractionDigits: d, minimumFractionDigits: d }));
  const short = (n) => { const a = Math.abs(n); if (a >= 1e8) return fmt(n / 1e8, 1) + '億'; if (a >= 1e4) return fmt(n / 1e4, a >= 1e5 ? 0 : 1) + '萬'; return fmt(n); };
  const pct = (x, d = 0) => (x == null || !isFinite(x) ? '—' : (x * 100).toFixed(d) + '%');
  function niceMax(v) { if (v <= 0) return 1; const p = Math.pow(10, Math.floor(Math.log10(v))); const m = v / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p; }
  const tip = (s) => ` data-tip="${esc(s)}"`;

  // 折線（日趨勢）
  function line({ labels, series, w = 960, h = 240, yfmt = short }) {
    const L = 56, R = 12, T = 14, B = 28, iw = w - L - R, ih = h - T - B;
    const max = niceMax(Math.max(1, ...series.flatMap((s) => s.values)));
    const x = (i) => L + (labels.length <= 1 ? iw / 2 : (i * iw) / (labels.length - 1));
    const y = (v) => T + ih - (v / max) * ih;
    let g = '';
    for (let k = 0; k <= 4; k++) { const v = (max * k) / 4; g += `<line class="axis" x1="${L}" x2="${w - R}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${yfmt(v)}</text>`; }
    const step = Math.ceil(labels.length / 16);
    labels.forEach((l, i) => { if (i % step === 0 || i === labels.length - 1) g += `<text x="${x(i)}" y="${h - 8}" text-anchor="middle">${esc(l)}</text>`; });
    for (const s of series) {
      const pts = s.values.map((v, i) => `${x(i)},${y(v)}`).join(' ');
      g += `<polyline points="${pts}" fill="none" stroke="${s.color}" stroke-width="${s.width || 2}" stroke-linejoin="round"/>`;
      s.values.forEach((v, i) => { if (v) g += `<circle cx="${x(i)}" cy="${y(v)}" r="3.2" fill="#fff" stroke="${s.color}" stroke-width="1.6"${tip(`${labels[i]} ${s.name}：${fmt(v)}`)}/>`; });
    }
    return `<svg class="chart" viewBox="0 0 ${w} ${h}" role="img">${g}</svg>`;
  }

  // 甜甜圈
  function donut(items, { size = 260, center = '', sub = '' } = {}) {
    const tot = items.reduce((a, b) => a + b.value, 0) || 1, r = size / 2 - 6, r0 = r * 0.62, c = size / 2;
    let a0 = -Math.PI / 2, g = '';
    items.forEach((it, i) => {
      const a1 = a0 + (it.value / tot) * Math.PI * 2, big = a1 - a0 > Math.PI ? 1 : 0;
      const p = (a, rr) => `${c + rr * Math.cos(a)},${c + rr * Math.sin(a)}`;
      const d = it.value / tot >= 0.9999 ? `M${c - r},${c}a${r},${r} 0 1,0 ${2 * r},0a${r},${r} 0 1,0 ${-2 * r},0M${c - r0},${c}a${r0},${r0} 0 1,1 ${2 * r0},0a${r0},${r0} 0 1,1 ${-2 * r0},0`
        : `M${p(a0, r)}A${r},${r} 0 ${big} 1 ${p(a1, r)}L${p(a1, r0)}A${r0},${r0} 0 ${big} 0 ${p(a0, r0)}Z`;
      g += `<path d="${d}" fill="${it.color || SEQ[i % SEQ.length]}" fill-rule="evenodd" stroke="#fff" stroke-width="1.5"${tip(`${it.label}：${fmt(it.value)}（${pct(it.value / tot, 1)}）`)}/>`;
      a0 = a1;
    });
    g += `<text x="${c}" y="${c - 2}" text-anchor="middle" class="lbl" style="font-size:20px;font-weight:700">${esc(center)}</text><text x="${c}" y="${c + 18}" text-anchor="middle">${esc(sub)}</text>`;
    return `<svg class="chart" viewBox="0 0 ${size} ${size}" style="max-width:${size}px;margin:auto">${g}</svg>`;
  }

  // 水平長條（比例圖右半）
  function hbars(items, { w = 640, row = 30, labelW = 170, valFmt = fmt, focus = 0 } = {}) {
    const max = Math.max(1, ...items.map((d) => d.value)), h = items.length * row + 6, bw = w - labelW - 130;
    let g = '';
    items.forEach((d, i) => {
      const y = i * row + 4, len = Math.max(1, (d.value / max) * bw), col = d.color || (i < focus ? ACC : GRAY);
      g += `<text x="${labelW - 10}" y="${y + row / 2 + 1}" text-anchor="end" class="lbl" dominant-baseline="middle">${esc(trunc(d.label, 14))}</text>`;
      g += `<rect x="${labelW}" y="${y + 6}" width="${len}" height="${row - 12}" fill="${col}"${tip(`${d.label}：${valFmt(d.value)}${d.pct != null ? '（' + pct(d.pct, 1) + '）' : ''}`)}/>`;
      g += `<text x="${labelW + len + 8}" y="${y + row / 2 + 1}" class="val" dominant-baseline="middle">${valFmt(d.value)}${d.pct != null ? `　${pct(d.pct, 1)}` : ''}</text>`;
    });
    return `<svg class="chart" viewBox="0 0 ${w} ${h}">${g}</svg>`;
  }
  const trunc = (s, n) => { s = String(s || '（未填）'); return s.length > n ? s.slice(0, n - 1) + '…' : s; };

  // 月度收支直條＋儲蓄率折線
  function combo({ labels, income, expense, rate, w = 960, h = 300 }) {
    const L = 56, R = 46, T = 16, B = 30, iw = w - L - R, ih = h - T - B;
    const max = niceMax(Math.max(1, ...income, ...expense));
    const n = labels.length, gw = iw / n, bw = Math.min(16, gw * 0.34);
    const y = (v) => T + ih - (v / max) * ih;
    const rMin = Math.min(-0.2, ...rate.filter(isFinite)), rMax = Math.max(0.6, ...rate.filter(isFinite));
    const yr = (v) => T + ih - ((v - rMin) / (rMax - rMin)) * ih;
    let g = '';
    for (let k = 0; k <= 4; k++) { const v = (max * k) / 4; g += `<line class="axis" x1="${L}" x2="${w - R}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${short(v)}</text>`; }
    g += `<line x1="${L}" x2="${w - R}" y1="${yr(0)}" y2="${yr(0)}" stroke="${ACC2}" stroke-dasharray="3 3" opacity=".6"/><text x="${w - R + 6}" y="${yr(0) + 4}" fill="${ACC2}">0%</text>`;
    labels.forEach((l, i) => {
      const cx = L + gw * i + gw / 2;
      g += `<rect x="${cx - bw - 1}" y="${y(income[i])}" width="${bw}" height="${T + ih - y(income[i])}" fill="${INK}"${tip(`${l} 收入：${fmt(income[i])}`)}/>`;
      g += `<rect x="${cx + 1}" y="${y(expense[i])}" width="${bw}" height="${T + ih - y(expense[i])}" fill="${GRAY}"${tip(`${l} 支出：${fmt(expense[i])}`)}/>`;
      if (n <= 14 || i % Math.ceil(n / 14) === 0) g += `<text x="${cx}" y="${h - 9}" text-anchor="middle">${esc(l)}</text>`;
    });
    const pts = rate.map((v, i) => (isFinite(v) ? `${L + gw * i + gw / 2},${yr(v)}` : null)).filter(Boolean).join(' ');
    g += `<polyline points="${pts}" fill="none" stroke="${ACC}" stroke-width="2.2"/>`;
    rate.forEach((v, i) => { if (isFinite(v)) g += `<circle cx="${L + gw * i + gw / 2}" cy="${yr(v)}" r="3.4" fill="${ACC}"${tip(`${labels[i]} 儲蓄率：${pct(v, 1)}`)}/>`; });
    return `<svg class="chart" viewBox="0 0 ${w} ${h}">${g}</svg>`;
  }

  // 前後期比較（左右對照＋差額），焦點色標出增幅最大者
  function delta(items, { w = 960, row = 32 } = {}) {
    const max = Math.max(1, ...items.flatMap((d) => [d.prev, d.cur])), labelW = 170, half = (w - labelW - 170) / 2, h = items.length * row + 26;
    const top = items.reduce((m, d, i) => (d.cur - d.prev > (items[m] ? items[m].cur - items[m].prev : -Infinity) ? i : m), 0);
    let g = `<text x="${labelW}" y="12">前期</text><text x="${labelW + half + 10}" y="12">本期</text><text x="${w - 150}" y="12">差額</text>`;
    items.forEach((d, i) => {
      const y = 20 + i * row, lp = (d.prev / max) * half, lc = (d.cur / max) * half, dd = d.cur - d.prev, f = i === top && dd > 0;
      g += `<text x="${labelW - 10}" y="${y + row / 2}" text-anchor="end" class="lbl" dominant-baseline="middle">${esc(trunc(d.label, 14))}</text>`;
      g += `<rect x="${labelW + half - lp}" y="${y + 7}" width="${lp}" height="${row - 14}" fill="${LINE}"${tip(`${d.label} 前期：${fmt(d.prev)}`)}/>`;
      g += `<rect x="${labelW + half + 10}" y="${y + 7}" width="${lc}" height="${row - 14}" fill="${f ? ACC : GRAY}"${tip(`${d.label} 本期：${fmt(d.cur)}`)}/>`;
      g += `<text x="${w - 150}" y="${y + row / 2}" dominant-baseline="middle" class="val" style="fill:${dd > 0 ? NEG : POS};font-weight:${f ? 700 : 400}">${dd > 0 ? '+' : ''}${short(dd)}${d.prev ? `（${dd > 0 ? '+' : ''}${pct(dd / d.prev)}）` : ''}</text>`;
    });
    return `<svg class="chart" viewBox="0 0 ${w} ${h}">${g}</svg>`;
  }

  // 帕雷托：長條＋累積百分比，80% 線
  function pareto(items, { w = 960, h = 280 } = {}) {
    const L = 56, R = 46, T = 14, B = 64, iw = w - L - R, ih = h - T - B, tot = items.reduce((a, b) => a + b.value, 0) || 1;
    const max = niceMax(Math.max(1, ...items.map((d) => d.value))), n = items.length, gw = iw / n, bw = gw * 0.62;
    const y = (v) => T + ih - (v / max) * ih, yc = (p) => T + ih - p * ih;
    let g = '', cum = 0, cut = -1;
    g += `<line x1="${L}" x2="${w - R}" y1="${yc(0.8)}" y2="${yc(0.8)}" stroke="${NEG}" stroke-dasharray="4 3"/><text x="${w - R + 6}" y="${yc(0.8) + 4}" fill="${NEG}">80%</text>`;
    const pts = [];
    items.forEach((d, i) => {
      cum += d.value; const p = cum / tot; if (cut < 0 && p >= 0.8) cut = i;
      const x = L + gw * i + (gw - bw) / 2;
      g += `<rect x="${x}" y="${y(d.value)}" width="${bw}" height="${T + ih - y(d.value)}" fill="${cut < 0 || cut === i ? ACC : GRAY}"${tip(`${d.label}：${fmt(d.value)}，累積 ${pct(p, 1)}`)}/>`;
      g += `<text transform="translate(${x + bw / 2},${T + ih + 10}) rotate(-40)" text-anchor="end">${esc(trunc(d.label, 7))}</text>`;
      pts.push(`${L + gw * i + gw / 2},${yc(p)}`);
    });
    g += `<polyline points="${pts.join(' ')}" fill="none" stroke="${INK}" stroke-width="1.8"/>`;
    for (let k = 0; k <= 4; k++) g += `<text x="${L - 8}" y="${y((max * k) / 4) + 4}" text-anchor="end">${short((max * k) / 4)}</text>`;
    return { svg: `<svg class="chart" viewBox="0 0 ${w} ${h}">${g}</svg>`, cut: cut + 1 };
  }

  // 議題樹（MECE）：root → 第二層 → 第三層；hl=true 的節點用焦點色
  function tree(root, { w = 960 } = {}) {
    const lv1 = root.children || [], leaves = lv1.flatMap((c) => (c.children && c.children.length ? c.children : [null]));
    const rowH = 46, h = Math.max(160, leaves.length * rowH + 10), X0 = 10, X1 = 300, X2 = 610, BW0 = 250, BW1 = 250, BW2 = w - X2 - 10;
    let g = '', yi = 0;
    const box = (x, y, bw, n, lvl) => {
      const fill = n.hl ? ACC : lvl === 0 ? INK : '#fff', tc = n.hl || lvl === 0 ? '#fff' : INK, st = n.hl || lvl === 0 ? 'none' : LINE;
      return `<g${tip(n.tip || n.label)}><rect x="${x}" y="${y - 18}" width="${bw}" height="36" fill="${fill}" stroke="${st}"/><text x="${x + 12}" y="${y - 1}" style="fill:${tc};font-size:12.5px;font-weight:700">${esc(trunc(n.label, 18))}</text><text x="${x + 12}" y="${y + 12}" style="fill:${n.hl || lvl === 0 ? '#C9D3DB' : '#5E6A73'};font-size:11px">${esc(n.value || '')}</text></g>`;
    };
    const lv1Y = [];
    lv1.forEach((c) => {
      const kids = c.children && c.children.length ? c.children : [];
      const ys = (kids.length ? kids : [null]).map(() => 5 + (yi++ + 0.5) * rowH);
      const cy = (ys[0] + ys[ys.length - 1]) / 2; lv1Y.push(cy);
      kids.forEach((k, j) => { g += `<path d="M${X1 + BW1} ${cy}H${X1 + BW1 + 30}V${ys[j]}H${X2}" fill="none" stroke="${GRAY}"/>` + box(X2, ys[j], BW2, k, 2); });
      g += box(X1, cy, BW1, c, 1);
    });
    const ry = (lv1Y[0] + lv1Y[lv1Y.length - 1]) / 2;
    lv1Y.forEach((y) => (g = `<path d="M${X0 + BW0} ${ry}H${X0 + BW0 + 22}V${y}H${X1}" fill="none" stroke="${GRAY}"/>` + g));
    g += box(X0, ry, BW0, root, 0);
    return `<svg class="chart" viewBox="0 0 ${w} ${h}">${g}</svg>`;
  }

  // 金字塔原理（結論在上、論點在下）裝飾圖
  function pyramid(w = 260) {
    return `<svg viewBox="0 0 260 200" width="${w}"><path d="M130 10L250 190H10Z" fill="none" stroke="#fff" stroke-width="2"/><path d="M90 70H170M50 130H210" stroke="#fff" stroke-width="2"/></svg>`;
  }

  // 全域提示框
  let tipEl;
  document.addEventListener('mouseover', (e) => {
    const t = e.target.closest && e.target.closest('[data-tip]');
    if (!t) { if (tipEl) tipEl.hidden = true; return; }
    if (!tipEl) { tipEl = document.createElement('div'); tipEl.className = 'tip'; document.body.appendChild(tipEl); }
    tipEl.textContent = t.getAttribute('data-tip'); tipEl.hidden = false;
  });
  document.addEventListener('mousemove', (e) => { if (tipEl && !tipEl.hidden) { tipEl.style.left = e.clientX + 14 + 'px'; tipEl.style.top = e.clientY + 14 + 'px'; } });

  window.CH = { line, donut, hbars, combo, delta, pareto, tree, pyramid, esc, fmt, short, pct, SEQ, INK, ACC, ACC2, GRAY, POS, NEG };
})();
