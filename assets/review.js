/* 呼宅資產管理 — 檢核（顧問報告式）
   架構：金字塔原理（結論先行）→ SCR 執行摘要 → MECE 議題樹 → 圖表佐證（每張圖標題即結論）→ 檢核清單 → 有日期的下一步
   數字全部由資料即時計算；am_insights 若有同期間的文字，覆寫自動產生的敘述 */
(function () {
  const { esc, fmt, short, pct, INK, ACC, GRAY, NEG } = window.CH;
  const A = window.AMD;
  const $ = (id) => document.getElementById(id);
  const R = { end: null };
  const PASSIVE = /投資|股利|股息|利息|租金|配息|分紅|收益/;
  const today = () => new Date().toISOString().slice(0, 10);
  const addDays = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getMonth() + 1}/${d.getDate()}`; };

  function analyze(end) {
    const months = A.D.months, cur = A.monthRange(A.addMonths(end, -11), end), prev = A.monthRange(A.addMonths(end, -23), A.addMonths(end, -12));
    const span = (ms) => A.pick({ from: ms[0], to: ms[ms.length - 1] });
    const rc = span(cur), rp = span(prev);
    const exp = (rs) => rs.filter((r) => r.kind === 'expense'), inc = (rs) => rs.filter((r) => r.kind === 'income');
    const E = A.sum(exp(rc)), I = A.sum(inc(rc)), Ep = A.sum(exp(rp)), Ip = A.sum(inc(rp));
    const passive = A.sum(inc(rc).filter((r) => PASSIVE.test(r.cat_group + r.category)));
    const m24 = A.monthly(A.monthRange(A.addMonths(end, -23), end));
    const mCur = m24.slice(12);
    // 支出結構：前後期依大類
    const gC = A.groupBy(exp(rc), 'cat_group'), gP = Object.fromEntries(A.groupBy(exp(rp), 'cat_group').map((d) => [d.label, d.value]));
    const deltas = gC.slice(0, 10).map((d) => ({ label: d.label, cur: d.value, prev: gP[d.label] || 0 }));
    const inc1 = [...deltas].sort((a, b) => b.cur - b.prev - (a.cur - a.prev))[0];
    // 帕雷托：子類別
    const cats = A.groupBy(exp(rc), (r) => r.category || '（未分類）').slice(0, 20);
    // 收入來源
    const incG = A.groupBy(inc(rc), (r) => r.category || r.cat_group);
    const topInc = incG[0];
    // 檢核
    const counts = mCur.map((m) => m.n).filter((n) => n > 0).sort((a, b) => a - b), med = counts.length ? counts[Math.floor(counts.length / 2)] : 0;
    const thin = mCur.filter((m) => m.n < med * 0.3);
    const byCat = {}; exp(rc).forEach((r) => (byCat[r.category] = byCat[r.category] || []).push(r.twd));
    const medOf = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)] || 0; };
    const big = exp(rc).filter((r) => r.twd >= 20000 && byCat[r.category].length >= 3 && r.twd > medOf(byCat[r.category]) * 5).sort((a, b) => b.twd - a.twd);
    const seen = new Map(), dup = [];
    for (const r of rc) { if (r.kind === 'transfer' || r.kind === 'adjust') continue; const k = [r.date, r.kind, r.amount, r.category, r.account].join('|'); if (seen.has(k)) dup.push([seen.get(k), r]); else seen.set(k, r); }
    const adj = rc.filter((r) => r.kind === 'adjust');
    const uncat = rc.filter((r) => r.kind !== 'transfer' && r.kind !== 'adjust' && (!r.cat_group || /電子發票|未分類/.test(r.cat_group)));
    const future = A.D.records.filter((r) => r.date > today());
    const fxMiss = [...(A.D.unknownFx || [])];
    const checks = [
      { lv: thin.length ? 'red' : 'green', t: '記帳完整度', d: thin.length ? `${thin.length} 個月份筆數低於中位數（${med} 筆）的 30%：${thin.map((m) => m.ym).join('、')}。這些月份的支出很可能漏記，所有比率都會被高估或低估。` : `每月筆數都在中位數（${med} 筆）的 30% 以上，沒有明顯漏記月份。` },
      { lv: big.length ? 'amber' : 'green', t: '大額單筆', d: big.length ? `${big.length} 筆超過同類別中位數 5 倍且 ≥ 2 萬：${big.slice(0, 5).map((r) => `${r.date} ${r.category} ${fmt(r.twd)}`).join('；')}${big.length > 5 ? '…' : ''}。確認是否為一次性支出，是否該拆到資產（如家電、保險）。` : '沒有異常大額的單筆支出。' },
      { lv: dup.length ? 'amber' : 'green', t: '疑似重複', d: dup.length ? `${dup.length} 組同日、同金額、同類別、同帳戶的紀錄：${dup.slice(0, 4).map(([a]) => `${a.date} ${a.category} ${fmt(a.amount)}`).join('；')}${dup.length > 4 ? '…' : ''}。可能是重複記帳，也可能真的買兩次。` : '沒有疑似重複紀錄。' },
      { lv: uncat.length ? 'amber' : 'green', t: '未歸類', d: uncat.length ? `${uncat.length} 筆沒有歸到大衛人生座標（多為電子發票匯入），金額 ${fmt(A.sum(uncat))}。歸類後議題樹才完整。` : '所有收支都有大類。' },
      { lv: future.length ? 'amber' : 'green', t: '未來日期', d: future.length ? `${future.length} 筆日期晚於今天（${future.slice(0, 3).map((r) => r.date + ' ' + r.category).join('；')}）。若是預排的固定支出可保留，否則是輸入錯誤。` : '沒有未來日期的紀錄。' },
      { lv: adj.length ? 'amber' : 'green', t: '餘額調整', d: adj.length ? `${adj.length} 筆「調整項」合計 ${fmt(A.sum(adj))}（${adj.slice(0, 3).map((r) => `${r.date} ${r.account} ${fmt(r.twd)}`).join('；')}）。這是帳戶餘額對不上時的校正，已排除在收支外；金額大代表那段期間有漏記或帳戶未對帳。` : '期間內沒有餘額調整，帳戶餘額與紀錄一致。' },
      { lv: fxMiss.length ? 'amber' : 'green', t: '外幣換算', d: fxMiss.length ? `缺匯率：${fxMiss.join('、')}，暫以 1:1 計入。` : '外幣都有估計匯率（固定值，非當日匯率）。' },
      { lv: topInc && I && topInc.value / I > 0.8 ? 'amber' : 'green', t: '收入集中度', d: topInc ? `最大收入來源「${topInc.label}」占 ${pct(topInc.value / (I || 1))}。被動收入 ${fmt(passive)}，只覆蓋支出的 ${pct(E ? passive / E : 0, 1)}（目標 80%）。` : '期間內沒有收入紀錄。' },
    ];
    return { cur, prev, E, I, Ep, Ip, net: I - E, rate: I ? (I - E) / I : NaN, rateP: Ip ? (Ip - Ep) / Ip : NaN, passive, cover: E ? passive / E : 0,
      m24, deltas, inc1, cats, incG, checks, thin, big, dup, uncat, nCur: rc.length, hasPrev: rp.length > 0 };
  }

  function scrText(a, end) {
    const ov = A.D.insights[end] || A.D.insights.latest;
    if (ov && ov.scr) return ov.scr;
    const dE = a.Ep ? (a.E - a.Ep) / a.Ep : NaN;
    const reds = a.checks.filter((c) => c.lv === 'red'), ambers = a.checks.filter((c) => c.lv === 'amber');
    return {
      s: `${a.cur[0]}～${end} 共 ${a.nCur} 筆紀錄：收入 ${short(a.I)}、支出 ${short(a.E)}，結餘 ${short(a.net)}，儲蓄率 ${pct(a.rate)}${isFinite(a.rateP) ? `（前期 ${pct(a.rateP)}）` : ''}。`,
      c: `${isFinite(dE) ? `支出較前期 ${dE >= 0 ? '增加' : '減少'} ${pct(Math.abs(dE))}` : '缺前期資料可比'}${a.inc1 && a.inc1.cur > a.inc1.prev ? `，增幅最大的是「${a.inc1.label}」（+${short(a.inc1.cur - a.inc1.prev)}）` : ''}；被動收入只覆蓋支出 ${pct(a.cover, 1)}，離 80% 目標還遠。${reds.length ? `另有 ${reds.length} 項紅燈（${reds.map((c) => c.t).join('、')}），數字可信度受影響。` : ''}`,
      r: [reds.length ? `先補齊漏記月份，再看比率` : `維持每日記帳，數字可信`, a.inc1 && a.inc1.cur > a.inc1.prev ? `檢視「${a.inc1.label}」是一次性還是結構性增加` : `鎖定最大支出大類設上限`, `被動收入列為獨立追蹤指標（每月看覆蓋率）`, ambers.length ? `清理 ${ambers.length} 項黃燈檢核` : '每季重跑一次檢核'],
    };
  }

  function issueTree(a) {
    const incTop = a.incG.slice(0, 3), incRest = a.incG.slice(3).reduce((s, d) => s + d.value, 0);
    const expTop = a.deltas.slice(0, 4), expRest = a.E - expTop.reduce((s, d) => s + d.cur, 0);
    const passiveNode = { label: '其中被動收入', value: `${short(a.passive)} · 覆蓋支出 ${pct(a.cover, 1)}`, hl: true, tip: '被動收入＝投資、股利、利息、租金等；目標覆蓋支出 80%' };
    return {
      label: `淨現金流 ${short(a.net)}`, value: `儲蓄率 ${pct(a.rate)}`,
      children: [
        { label: `收入 ${short(a.I)}`, value: '開源：有多少錢進來？', children: [...incTop.map((d) => ({ label: d.label, value: `${short(d.value)} · ${pct(d.value / (a.I || 1))}` })), ...(incRest > 0 ? [{ label: '其他收入', value: short(incRest) }] : []), passiveNode] },
        { label: `支出 ${short(a.E)}`, value: '節流：錢流去哪裡？', children: [...expTop.map((d) => ({ label: d.label, value: `${short(d.cur)} · ${pct(d.cur / (a.E || 1))}${d.prev ? ` · 前期 ${d.cur >= d.prev ? '+' : ''}${pct((d.cur - d.prev) / d.prev)}` : ''}`, hl: a.inc1 && d.label === a.inc1.label && d.cur > d.prev })), ...(expRest > 0 ? [{ label: '其他大類', value: short(expRest) }] : [])] },
        { label: '數字可信度', value: '前提：資料記得完整嗎？', children: [{ label: '漏記月份', value: `${a.thin.length} 個月`, hl: a.thin.length > 0 }, { label: '未歸類／疑似重複', value: `${a.uncat.length} 筆／${a.dup.length} 組` }] },
      ],
    };
  }

  function render() {
    if (!A.D.records.length) return window.AMV.view('<div class="empty">目前沒有任何明細可供檢核。</div>');
    const ms = A.D.months;
    if (!R.end || !ms.includes(R.end)) { const last = ms[ms.length - 1]; const thisM = today().slice(0, 7); R.end = last === thisM && ms.length > 1 ? ms[ms.length - 2] : last; }
    const end = R.end, a = analyze(end), scr = scrText(a, end);
    const head = `近 12 個月儲蓄率 ${pct(a.rate)}${isFinite(a.rateP) ? `（前期 ${pct(a.rateP)}）` : ''}，${a.inc1 && a.inc1.cur > a.inc1.prev ? `支出增幅集中在「${a.inc1.label}」` : '支出結構大致持平'}；被動收入覆蓋率 ${pct(a.cover, 1)}，是離財務自由最遠的一環`;
    const ov = A.D.insights[end] || A.D.insights.latest || {};
    const labels = a.m24.map((m) => m.ym.slice(2).replace('-', '/'));
    const par = window.CH.pareto(a.cats.map((d) => ({ label: d.label, value: d.value })));
    const parShare = a.cats.slice(0, par.cut).reduce((s, d) => s + d.value, 0) / (a.E || 1);
    const flagN = (lv) => a.checks.filter((c) => c.lv === lv).length;
    const acts = ov.actions || a.checks.filter((c) => c.lv !== 'green').slice(0, 4).map((c, i) => ({ due: addDays([7, 14, 21, 30][i]), what: { 記帳完整度: '補記漏記月份的主要支出（信用卡帳單對照）', 大額單筆: '逐筆確認大額支出，是資產的移到資產表', 疑似重複: '在 AndroMoney 刪除確認重複的紀錄', 未歸類: '把電子發票等未歸類紀錄補上大類', 餘額調整: '對帳：查出調整項背後漏記的交易，補記後刪除調整項', 未來日期: '修正日期錯誤的紀錄', 外幣換算: '在 am_fx 補上缺的匯率', 收入集中度: '訂出被動收入第一個里程碑（例：覆蓋 20%）' }[c.t] || c.t, why: c.t }));
    if (!acts.length) acts.push({ due: addDays(90), what: '下季重跑檢核，比較儲蓄率與被動收入覆蓋率', why: '例行' });

    window.AMV.view(`
      <section class="rv-cover"><div class="kick">檢核報告 · ${a.cur[0]} ～ ${end}</div><h1>${esc(ov.headline || head)}</h1>
        <p>結論先行：先看執行摘要，再看議題樹找出問題落在哪個分支，最後以圖表佐證、以檢核清單確認數字可信。</p>${window.CH.pyramid()}</section>
      <div class="ctrl" style="margin:-10px 0 16px"><span class="muted" style="font-size:13px">檢核期間結束月</span><select id="rvEnd">${[...ms].reverse().map((m) => `<option ${m === end ? 'selected' : ''}>${m}</option>`).join('')}</select><button class="btn small" onclick="window.print()">列印／存 PDF</button></div>
      <nav class="rv-nav"><a href="#s1">01 執行摘要</a><a href="#s2">02 議題樹</a><a href="#s3">03 收支趨勢</a><a href="#s4">04 支出結構</a><a href="#s5">05 二八法則</a><a href="#s6">06 資料檢核</a><a href="#s7">07 下一步</a></nav>

      <div class="kpis">
        <div class="kpi"><span>12 個月收入</span><b>${short(a.I)}</b><small>${a.Ip ? `前期 ${short(a.Ip)}` : '無前期'}</small></div>
        <div class="kpi"><span>12 個月支出</span><b>${short(a.E)}</b><small>${a.Ep ? `前期 ${short(a.Ep)}（${a.E >= a.Ep ? '+' : ''}${pct((a.E - a.Ep) / a.Ep)}）` : '無前期'}</small></div>
        <div class="kpi"><span>儲蓄率</span><b>${pct(a.rate)}</b><small>${isFinite(a.rateP) ? `前期 ${pct(a.rateP)}` : '—'}</small></div>
        <div class="kpi"><span>被動收入覆蓋率</span><b style="color:${ACC}">${pct(a.cover, 1)}</b><small>目標 80%</small></div>
      </div>

      <section class="sec" id="s1"><div class="no">01 執行摘要</div><h2>${esc(scr.headline || '一句話：數字告訴我們什麼、問題在哪、該做什麼')}</h2>
        <div class="scr"><div><h4>情境 SITUATION</h4><p>${esc(scr.s)}</p></div><div><h4>衝突 COMPLICATION</h4><p>${esc(scr.c)}</p></div><div><h4>建議 RESOLUTION</h4><ul>${(scr.r || []).map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div></div></section>

      <section class="sec" id="s2"><div class="no">02 議題樹</div><h2>淨現金流拆成「開源、節流、可信度」三支，彼此不重疊、合起來完整</h2>
        <p class="lead">藍色節點是這期最值得追的分支。點任一節點可看說明。</p>
        <div class="exhibit"><div class="ex-h"><b>圖表 1</b>淨現金流議題樹（MECE）· 近 12 個月 · 新台幣</div>${window.CH.tree(issueTree(a))}<div class="src">資料來源：AndroMoney 明細，外幣以固定估計匯率換算；轉帳不計。</div></div></section>

      <section class="sec" id="s3"><div class="no">03 收支趨勢</div><h2>${a.m24.slice(12).filter((m) => m.net < 0).length ? `近 12 個月有 ${a.m24.slice(12).filter((m) => m.net < 0).length} 個月入不敷出` : '近 12 個月每月都有結餘'}；儲蓄率波動來自收入入帳時點與大額支出</h2>
        <div class="exhibit"><div class="ex-h"><b>圖表 2</b>每月收入、支出與儲蓄率 · 24 個月　<span class="legend" style="display:inline-flex"><span><i style="background:${INK}"></i>收入</span><span><i style="background:${GRAY}"></i>支出</span><span><i style="background:${ACC}"></i>儲蓄率</span></span></div>
        ${window.CH.combo({ labels, income: a.m24.map((m) => m.inc), expense: a.m24.map((m) => m.exp), rate: a.m24.map((m) => m.rate) })}<div class="src">資料來源：AndroMoney 明細。儲蓄率＝（收入−支出）÷ 收入；收入為 0 的月份不畫點。</div></div></section>

      <section class="sec" id="s4"><div class="no">04 支出結構</div><h2>${a.inc1 && a.inc1.cur > a.inc1.prev ? `「${esc(a.inc1.label)}」是支出增加的主因，比前期多 ${short(a.inc1.cur - a.inc1.prev)}` : '各大類支出與前期相比沒有明顯擴張'}</h2>
        <div class="exhibit"><div class="ex-h"><b>圖表 3</b>支出大類：前 12 個月 vs 近 12 個月 · 新台幣</div>${a.hasPrev ? window.CH.delta(a.deltas) : '<div class="empty">缺前期資料，無法比較。</div>'}<div class="src">大類依 AndroMoney 類別前綴（大衛人生座標 A／B／C）。</div></div></section>

      <section class="sec" id="s5"><div class="no">05 二八法則</div><h2>前 ${par.cut} 個子類別就占了 ${pct(parShare)} 的支出——要省錢，只看這幾項就夠</h2>
        <div class="exhibit"><div class="ex-h"><b>圖表 4</b>支出子類別帕雷托圖 · 前 20 名 · 近 12 個月</div>${par.svg}<div class="src">藍色＝累積達 80% 以前的項目；紅色虛線＝80%。</div></div></section>

      <section class="sec" id="s6"><div class="no">06 資料檢核</div><h2>${flagN('red') ? `${flagN('red')} 項紅燈、${flagN('amber')} 項黃燈：先修資料，再相信比率` : flagN('amber') ? `沒有紅燈，${flagN('amber')} 項黃燈待清理` : '八項檢核全部綠燈，數字可直接引用'}</h2>
        <table class="t checks"><thead><tr><th></th><th>檢核項目</th><th>結果</th></tr></thead><tbody>
        ${a.checks.map((c) => `<tr><td><span class="flag ${c.lv}" title="${c.lv}"></span></td><td style="white-space:nowrap"><b>${c.t}</b></td><td>${esc(c.d)}</td></tr>`).join('')}</tbody></table></section>

      <section class="sec" id="s7"><div class="no">07 下一步</div><h2>每一項都有日期：做完下次檢核就會轉綠</h2>
        <ul class="actions">${acts.map((x) => `<li><b>${esc(x.due)} 前</b>${esc(x.what)}<span class="muted">　· 對應：${esc(x.why)}</span></li>`).join('')}</ul>
        <p class="note">方法：金字塔原理（結論先行）、SCR 敘事、MECE 議題樹、二八法則。所有數字由明細即時計算；敘述文字若有人工撰寫版本（am_insights）會優先顯示。</p></section>`);
    $('rvEnd').onchange = (e) => { R.end = e.target.value; render(); };
    document.querySelectorAll('.rv-nav a').forEach((l) => (l.onclick = (e) => { e.preventDefault(); document.querySelector(l.getAttribute('href')).scrollIntoView({ behavior: 'smooth' }); }));
  }

  window.AMR = { render, analyze };
})();
