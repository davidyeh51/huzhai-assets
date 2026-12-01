/* 呼宅資產管理 — 報表／明細／匯入／成員／金鑰 頁面 */
(function () {
  const { esc, fmt, short, pct, SEQ, INK, ACC, GRAY, POS, NEG } = window.CH;
  const A = window.AMD;
  const $ = (id) => document.getElementById(id);
  const UI = { month: null, filt: { account: '', project: '' }, dim: 'cat_group', kind: 'expense', recQ: '', recKind: '', recPage: 1 };
  const view = (h) => { $('view').innerHTML = h; };

  function monthCtrl(cur, months) {
    const opts = [...months].reverse().map((m) => `<option ${m === cur ? 'selected' : ''}>${m}</option>`).join('');
    return `<button class="btn small" data-mv="-1" aria-label="上個月">‹</button><select id="mSel">${opts}</select><button class="btn small" data-mv="1" aria-label="下個月">›</button>`;
  }
  function filtCtrl() {
    const a = A.accounts().map((x) => `<option ${x === UI.filt.account ? 'selected' : ''}>${esc(x)}</option>`).join('');
    const p = A.projects().map((x) => `<option ${x === UI.filt.project ? 'selected' : ''}>${esc(x)}</option>`).join('');
    return `<select id="fAcc"><option value="">所有帳戶</option>${a}</select><select id="fProj"><option value="">所有專案</option>${p}</select>`;
  }
  function bindMonth(rerender) {
    const ms = A.D.months;
    document.querySelectorAll('[data-mv]').forEach((b) => (b.onclick = () => { const i = ms.indexOf(UI.month) + +b.dataset.mv; if (i >= 0 && i < ms.length) { UI.month = ms[i]; rerender(); } }));
    const s = $('mSel'); if (s) s.onchange = () => { UI.month = s.value; rerender(); };
    const fa = $('fAcc'); if (fa) fa.onchange = () => { UI.filt.account = fa.value; rerender(); };
    const fp = $('fProj'); if (fp) fp.onchange = () => { UI.filt.project = fp.value; rerender(); };
  }
  const ensureMonth = () => { if (!UI.month || !A.D.months.includes(UI.month)) UI.month = A.D.months[A.D.months.length - 1]; };
  const noData = () => view('<div class="empty">目前沒有任何明細。請 owner 到「匯入」上傳 AndroMoney CSV。</div>');

  // ───────── 報表 ─────────
  function report() {
    if (!A.D.records.length) return noData();
    ensureMonth();
    const ym = UI.month, rs = A.pick({ ...UI.filt, from: ym, to: ym });
    const exp = rs.filter((r) => r.kind === 'expense'), inc = rs.filter((r) => r.kind === 'income');
    const E = A.sum(exp), I = A.sum(inc), net = I - E;
    const prev = A.pick({ ...UI.filt, from: A.addMonths(ym, -1), to: A.addMonths(ym, -1) }).filter((r) => r.kind === 'expense');
    const Ep = A.sum(prev);
    const nd = A.daysIn(ym), labels = Array.from({ length: nd }, (_, i) => String(i + 1));
    const daily = (arr) => { const v = Array(nd).fill(0); arr.forEach((r) => (v[+r.date.slice(8, 10) - 1] += r.twd)); return v; };
    const base = UI.kind === 'expense' ? exp : inc, tot = A.sum(base);
    let items = A.groupBy(base, UI.dim);
    if (items.length > 8) { const rest = items.slice(7).reduce((a, b) => a + b.value, 0); items = [...items.slice(0, 7), { label: `其他（${items.length - 7} 項）`, value: rest }]; }
    items.forEach((d, i) => { d.pct = tot ? d.value / tot : 0; d.color = SEQ[i % SEQ.length]; });
    const dims = [['cat_group', '類別'], ['category', '子類別'], ['account', '帳戶'], ['project', '專案'], ['merchant', '商家']];
    view(`<div class="page-h"><div><h1>報表</h1><div class="sub">${ym} · ${rs.length} 筆${UI.filt.account ? ' · ' + esc(UI.filt.account) : ''}${UI.filt.project ? ' · ' + esc(UI.filt.project) : ''}</div></div>
      <div class="ctrl">${monthCtrl(ym, A.D.months)}${filtCtrl()}</div></div>
      <div class="kpis">
        <div class="kpi"><span>支出</span><b class="neg">${fmt(E)}</b><small>${Ep ? `較上月 ${E >= Ep ? '+' : ''}${pct((E - Ep) / Ep)}` : '上月無資料'}</small></div>
        <div class="kpi"><span>收入</span><b class="pos">${fmt(I)}</b><small>${inc.length} 筆</small></div>
        <div class="kpi"><span>結餘</span><b class="${net < 0 ? 'neg' : ''}">${fmt(net)}</b><small>收入 − 支出</small></div>
        <div class="kpi"><span>儲蓄率</span><b>${I > 0 ? pct(net / I) : '—'}</b><small>結餘 ÷ 收入</small></div>
      </div>
      <section class="panel"><div class="panel-h"><h3>月趨勢圖 · 每日收支（TWD）</h3><div class="legend"><span><i style="background:${NEG}"></i>支出</span><span><i style="background:${POS}"></i>收入</span></div></div>
        <div class="panel-b">${window.CH.line({ labels, series: [{ name: '支出', values: daily(exp), color: NEG }, { name: '收入', values: daily(inc), color: POS, width: 1.5 }] })}</div></section>
      <section class="panel"><div class="panel-h"><h3>分析比例圖</h3><div class="ctrl">
        <div class="seg" id="kindSeg"><button data-k="expense" aria-pressed="${UI.kind === 'expense'}">支出</button><button data-k="income" aria-pressed="${UI.kind === 'income'}">收入</button></div>
        <div class="seg" id="dimSeg">${dims.map(([k, l]) => `<button data-d="${k}" aria-pressed="${UI.dim === k}">${l}</button>`).join('')}</div></div></div>
        <div class="panel-b">${items.length ? `<div class="split">${window.CH.donut(items, { center: short(tot), sub: UI.kind === 'expense' ? '本月支出' : '本月收入' })}${window.CH.hbars(items)}</div>` : '<div class="empty">本月沒有這類資料。</div>'}</div></section>
      ${A.D.unknownFx && A.D.unknownFx.size ? `<p class="note">以下幣別沒有匯率，暫以 1:1 計：${esc([...A.D.unknownFx].join('、'))}（owner 可在資料庫 am_fx 補上）。</p>` : ''}
      <p class="note">外幣以 am_fx 的固定估計匯率換算成台幣；轉帳不計入收支。</p>`);
    bindMonth(report);
    document.querySelectorAll('#kindSeg button').forEach((b) => (b.onclick = () => { UI.kind = b.dataset.k; report(); }));
    document.querySelectorAll('#dimSeg button').forEach((b) => (b.onclick = () => { UI.dim = b.dataset.d; report(); }));
  }

  // ───────── 明細 ─────────
  function records() {
    if (!A.D.records.length) return noData();
    ensureMonth();
    const ym = UI.month, all = UI.month === '*' ? null : ym;
    const rs = A.pick({ ...UI.filt, from: all, to: all, kind: UI.recKind, q: UI.recQ });
    const per = 100, pages = Math.max(1, Math.ceil(rs.length / per)); UI.recPage = Math.min(UI.recPage, pages);
    const slice = rs.slice((UI.recPage - 1) * per, UI.recPage * per);
    const E = A.sum(rs.filter((r) => r.kind === 'expense')), I = A.sum(rs.filter((r) => r.kind === 'income'));
    const rows = slice.map((r) => `<tr><td><span class="kind ${r.kind}"></span>${esc(r.category || '（未分類）')}<span class="grp">${esc(r.cat_group)}</span></td>
      <td class="r num">${r.currency !== 'TWD' ? `<span class="muted">${esc(r.currency)}</span> ` : ''}${fmt(r.amount, r.amount % 1 ? 2 : 0)}</td><td class="num">${r.date}</td>
      <td>${esc(r.account)}${r.account_to ? ` » ${esc(r.account_to)}` : ''}</td><td class="hide-sm">${esc(r.project)}</td><td class="hide-sm">${esc(r.merchant)}${r.note ? `<span class="grp" title="${esc(r.note)}">${esc(r.note.length > 60 ? r.note.slice(0, 59) + '…' : r.note)}</span>` : ''}</td></tr>`).join('');
    view(`<div class="page-h"><div><h1>明細</h1><div class="sub">${all || '全部期間'} · ${rs.length} 筆 · 支出 ${fmt(E)} · 收入 ${fmt(I)}</div></div>
      <div class="ctrl">${monthCtrl(ym, A.D.months)}<label class="muted" style="font-size:13px"><input type="checkbox" id="allM" ${all ? '' : 'checked'} style="width:auto;margin:0 4px 0 0">全部期間</label>
      <select id="rKind"><option value="">全部類型</option><option value="expense" ${UI.recKind === 'expense' ? 'selected' : ''}>支出</option><option value="income" ${UI.recKind === 'income' ? 'selected' : ''}>收入</option><option value="transfer" ${UI.recKind === 'transfer' ? 'selected' : ''}>轉帳</option></select>
      ${filtCtrl()}<input id="rQ" type="search" placeholder="搜尋類別、商家、備註、金額…" value="${esc(UI.recQ)}" style="min-width:200px"></div></div>
      ${rs.length ? `<table class="t"><thead><tr><th>類別</th><th class="r">金額</th><th>日期</th><th>帳戶</th><th class="hide-sm">專案</th><th class="hide-sm">商家</th></tr></thead><tbody>${rows}</tbody></table>
      <div class="pager"><span>第 ${UI.recPage} / ${pages} 頁</span><span><button class="btn small" id="pPrev" ${UI.recPage <= 1 ? 'disabled' : ''}>上一頁</button> <button class="btn small" id="pNext" ${UI.recPage >= pages ? 'disabled' : ''}>下一頁</button></span></div>` : '<div class="empty">沒有符合條件的明細。</div>'}`);
    if (!all) { const s = $('mSel'); if (s) s.value = UI.lastMonth || A.D.months[A.D.months.length - 1]; }
    bindMonth(() => { UI.recPage = 1; records(); });
    $('allM').onchange = (e) => { if (e.target.checked) { UI.lastMonth = UI.month; UI.month = '*'; } else UI.month = UI.lastMonth || A.D.months[A.D.months.length - 1]; UI.recPage = 1; records(); };
    $('rKind').onchange = (e) => { UI.recKind = e.target.value; UI.recPage = 1; records(); };
    let t; $('rQ').oninput = (e) => { clearTimeout(t); t = setTimeout(() => { UI.recQ = e.target.value; UI.recPage = 1; records(); const q = $('rQ'); q.focus(); q.setSelectionRange(q.value.length, q.value.length); }, 300); };
    const pp = $('pPrev'), pn = $('pNext');
    if (pp) pp.onclick = () => { UI.recPage--; records(); window.scrollTo(0, 0); };
    if (pn) pn.onclick = () => { UI.recPage++; records(); window.scrollTo(0, 0); };
  }
  // 明細頁的「全部期間」沿用 '*' 標記；其他頁回到最後一個月
  const ensureReal = () => { if (UI.month === '*') UI.month = UI.lastMonth || null; };

  // ───────── 匯入（owner）─────────
  function importPage(sb, reload) {
    view(`<div class="page-h"><div><h1>匯入</h1><div class="sub">上傳 AndroMoney 明細 CSV，以記錄 id 為鍵覆蓋（重複匯入不會產生重複資料）</div></div></div>
      <div class="form-card"><div class="drop" id="drop">把 CSV 拖到這裡，或 <button class="link" id="pick">選擇檔案</button><input type="file" id="file" accept=".csv,text/csv" hidden></div>
      <div id="impInfo" class="muted" style="font-size:14px"></div><progress id="prog" value="0" max="1" hidden></progress>
      <button class="btn primary block" id="go" disabled>開始匯入</button><p id="impMsg" class="msg"></p>
      <p class="fine">欄位：id, hash, type(a 收入／b 轉帳／c 支出), category, currency, amount, date, account, project, merchant, updated, note。</p></div>`);
    let recs = [];
    const take = async (f) => {
      try {
        recs = A.parseCSV(await f.text()).map(A.toRecord).filter((r) => r.id && r.kind && r.date);
        const ds = recs.map((r) => r.date).sort();
        $('impInfo').textContent = `${f.name}：可匯入 ${recs.length} 筆，期間 ${ds[0] || '—'} ～ ${ds[ds.length - 1] || '—'}`;
        $('go').disabled = !recs.length;
      } catch (e) { $('impMsg').textContent = '讀檔失敗：' + e.message; }
    };
    $('pick').onclick = () => $('file').click();
    $('file').onchange = (e) => e.target.files[0] && take(e.target.files[0]);
    const dz = $('drop');
    dz.ondragover = (e) => { e.preventDefault(); dz.classList.add('over'); };
    dz.ondragleave = () => dz.classList.remove('over');
    dz.ondrop = (e) => { e.preventDefault(); dz.classList.remove('over'); e.dataTransfer.files[0] && take(e.dataTransfer.files[0]); };
    $('go').onclick = async () => {
      $('go').disabled = true; const pg = $('prog'); pg.hidden = false; pg.max = recs.length; $('impMsg').className = 'msg';
      for (let i = 0; i < recs.length; i += 500) {
        const { error } = await sb.from('am_records').upsert(recs.slice(i, i + 500), { onConflict: 'id' });
        if (error) { $('impMsg').textContent = `第 ${i + 1} 筆起失敗：${error.message}`; $('go').disabled = false; return; }
        pg.value = Math.min(recs.length, i + 500);
      }
      $('impMsg').className = 'msg ok'; $('impMsg').textContent = `完成：${recs.length} 筆已寫入。正在重新載入資料…`;
      await reload(); $('impMsg').textContent = `完成：${recs.length} 筆已寫入，資料庫目前共 ${A.D.records.length} 筆。`;
    };
  }

  // ───────── 我的金鑰 ─────────
  function accountPage(sb, me, after) {
    const first = !me.has_key;
    view(`<div class="page-h"><div><h1>我的金鑰</h1><div class="sub">${esc(me.email)} · ${first ? '尚未設定' : me.days_left > 0 ? `剩 ${me.days_left} 天到期` : '已到期，請立即更換'}</div></div></div>
      <form class="form-card" id="kf">${first ? '' : '<label>目前金鑰<input id="k0" type="password" autocomplete="current-password" required></label>'}
      <label>新金鑰（至少 10 字元，不可與舊金鑰相同）<input id="k1" type="password" autocomplete="new-password" minlength="10" required></label>
      <label>再輸入一次<input id="k2" type="password" autocomplete="new-password" minlength="10" required></label>
      <button class="btn primary block" type="submit">${first ? '設定金鑰' : '更換金鑰'}</button><p id="kMsg" class="msg"></p>
      <p class="fine">金鑰只以雜湊存放，管理者也看不到。每 60 天須更換；忘記時請 owner 在「成員管理」重設。</p></form>`);
    $('kf').onsubmit = async (e) => {
      e.preventDefault();
      const k1 = $('k1').value, k2 = $('k2').value;
      if (k1 !== k2) { $('kMsg').textContent = '兩次輸入的新金鑰不一致。'; return; }
      const { data, error } = await sb.rpc('am_set_key', { p_old: first ? null : $('k0').value, p_new: k1 });
      const M = { too_short: '新金鑰至少 10 個字元。', bad_key: '目前金鑰不正確。', same_key: '新金鑰不能和舊金鑰相同。', locked: '錯誤次數過多，請 15 分鐘後再試。', not_member: '這個帳號沒有權限。' };
      if (error || data !== 'ok') { $('kMsg').textContent = error ? error.message : M[data] || data; return; }
      $('kMsg').className = 'msg ok'; $('kMsg').textContent = '金鑰已更新，60 天後須再更換。';
      setTimeout(after, 700);
    };
  }

  // ───────── 成員管理（owner）─────────
  async function membersPage(sb) {
    const { data, error } = await sb.rpc('am_list_members');
    if (error) return view(`<div class="empty">讀取失敗：${esc(error.message)}</div>`);
    const rows = data.map((m) => `<tr><td>${esc(m.display_name)}<span class="grp">${esc(m.email)}</span></td><td>${m.role === 'owner' ? '擁有者' : '成員'}</td>
      <td>${m.active ? '啟用' : '<span class="neg">停用</span>'}</td><td>${m.bound ? '已登入過' : '<span class="muted">尚未登入</span>'}</td>
      <td>${!m.has_key ? '<span class="muted">未設定</span>' : m.days_left > 0 ? `剩 ${m.days_left} 天` : '<span class="neg">已到期</span>'}</td>
      <td class="r">${m.role === 'owner' ? '' : `<button class="btn small" data-tog="${esc(m.email)}" data-name="${esc(m.display_name)}" data-on="${m.active}">${m.active ? '停用' : '啟用'}</button> `}<button class="btn small" data-reset="${esc(m.email)}">重設金鑰</button></td></tr>`).join('');
    view(`<div class="page-h"><div><h1>成員管理</h1><div class="sub">白名單制：只有列在這裡的 Google 帳號能進入，且每人要有自己的金鑰</div></div></div>
      <table class="t"><thead><tr><th>成員</th><th>角色</th><th>狀態</th><th>登入</th><th>金鑰</th><th class="r">操作</th></tr></thead><tbody>${rows}</tbody></table>
      <form class="form-card" id="mf" style="margin-top:24px"><h3 style="margin:0">加入成員</h3>
      <label>Google 帳號 email<input id="mE" type="email" required placeholder="name@gmail.com"></label>
      <label>顯示名稱<input id="mN" required placeholder="例：太太"></label>
      <button class="btn primary block" type="submit">加入白名單</button><p id="mMsg" class="msg"></p>
      <p class="fine">對方用這個 Google 帳號登入後，第一次會被要求自行設定金鑰。</p></form>`);
    $('mf').onsubmit = async (e) => {
      e.preventDefault();
      const { error: er } = await sb.rpc('am_upsert_member', { p_email: $('mE').value, p_name: $('mN').value, p_active: true });
      if (er) { $('mMsg').textContent = er.message; return; }
      membersPage(sb);
    };
    document.querySelectorAll('[data-tog]').forEach((b) => (b.onclick = async () => { await sb.rpc('am_upsert_member', { p_email: b.dataset.tog, p_name: b.dataset.name, p_active: b.dataset.on !== 'true' }); membersPage(sb); }));
    document.querySelectorAll('[data-reset]').forEach((b) => (b.onclick = async () => {
      if (!confirm(`重設 ${b.dataset.reset} 的金鑰？對方下次登入要重新設定。`)) return;
      const { error: er } = await sb.rpc('am_reset_key', { p_email: b.dataset.reset }); if (er) alert(er.message); membersPage(sb);
    }));
  }

  window.AMV = { UI, report: () => { ensureReal(); report(); }, records, importPage, accountPage, membersPage, view };
})();
