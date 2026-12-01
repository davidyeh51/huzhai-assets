/* 呼宅資產管理 — 資料層：從 Supabase 讀明細、換算台幣、彙總
   每筆 r：{id, kind, cat_group, category, currency, amount, date, account, account_to, project, merchant, twd} */
(function () {
  const D = { records: [], fx: {}, insights: {}, months: [], loaded: false };

  async function loadAll(sb) {
    const all = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await sb.from('am_records')
        .select('id,kind,cat_group,category,currency,amount,date,account,account_to,project,merchant,note')
        .order('date', { ascending: false }).order('id', { ascending: false }).range(from, from + 999);
      if (error) throw error;
      all.push(...data);
      if (data.length < 1000) break;
    }
    const [fx, ins] = await Promise.all([sb.from('am_fx').select('*'), sb.from('am_insights').select('*')]);
    if (fx.error) throw fx.error;
    D.fx = Object.fromEntries((fx.data || []).map((f) => [f.currency, +f.rate_to_twd]));
    D.insights = Object.fromEntries((ins.data || []).map((x) => [x.id, x.payload]));
    setRecords(all);
  }

  function setRecords(all) {
    D.unknownFx = new Set();
    for (const r of all) {
      r.amount = +r.amount;
      // AndroMoney 的「調整項／調整項目」是校正帳戶餘額用的紀錄，不是真實收支 → 獨立成 adjust，不計入收支
      if (r.kind !== 'transfer' && /調整/.test(r.category || '')) r.kind = 'adjust';
      const rate = D.fx[r.currency || 'TWD'];
      if (rate == null) D.unknownFx.add(r.currency);
      r.twd = r.amount * (rate == null ? 1 : rate);
      r.ym = r.date.slice(0, 7);
    }
    D.records = all;
    const ms = [...new Set(all.map((r) => r.ym))].sort();
    D.months = ms.length ? monthRange(ms[0], ms[ms.length - 1]) : [];
    D.loaded = true;
  }

  function monthRange(a, b) {
    const out = []; let [y, m] = a.split('-').map(Number); const [y2, m2] = b.split('-').map(Number);
    while (y < y2 || (y === y2 && m <= m2)) { out.push(`${y}-${String(m).padStart(2, '0')}`); m++; if (m > 12) { m = 1; y++; } }
    return out;
  }
  const addMonths = (ym, k) => { let [y, m] = ym.split('-').map(Number); m += k; while (m > 12) { m -= 12; y++; } while (m < 1) { m += 12; y--; } return `${y}-${String(m).padStart(2, '0')}`; };
  const daysIn = (ym) => { const [y, m] = ym.split('-').map(Number); return new Date(y, m, 0).getDate(); };

  // 篩選
  function pick({ from, to, kind, account, project, q } = {}) {
    const qs = (q || '').toLowerCase().split(/\s+/).filter(Boolean);
    return D.records.filter((r) => (!from || r.ym >= from) && (!to || r.ym <= to) && (!kind || r.kind === kind)
      && (!account || r.account === account || r.account_to === account) && (!project || r.project === project)
      && (!qs.length || qs.every((t) => [r.cat_group, r.category, r.account, r.account_to, r.project, r.merchant, r.note || '', String(r.amount)].join(' ').toLowerCase().includes(t))));
  }
  const sum = (rs) => rs.reduce((a, r) => a + r.twd, 0);
  function groupBy(rs, key) {
    const m = new Map();
    for (const r of rs) { const k = typeof key === 'function' ? key(r) : r[key] || '（未填）'; m.set(k, (m.get(k) || 0) + r.twd); }
    return [...m.entries()].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
  }
  function monthly(months, filt = {}) {
    return months.map((ym) => {
      const rs = pick({ ...filt, from: ym, to: ym });
      const inc = sum(rs.filter((r) => r.kind === 'income')), exp = sum(rs.filter((r) => r.kind === 'expense'));
      return { ym, inc, exp, net: inc - exp, rate: inc > 0 ? (inc - exp) / inc : NaN, n: rs.length };
    });
  }
  const accounts = () => [...new Set(D.records.flatMap((r) => [r.account, r.account_to]).filter(Boolean))].sort();
  const projects = () => [...new Set(D.records.map((r) => r.project).filter(Boolean))].sort();

  // CSV（AndroMoney 擷取格式）→ am_records 列
  function parseCSV(text) {
    const rows = []; let row = [], cell = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
      else if (c === '"') q = true; else if (c === ',') { row.push(cell); cell = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
      else cell += c;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    const head = rows.shift().map((h) => h.replace(/^﻿/, '').trim());
    return rows.filter((r) => r.length > 1).map((r) => Object.fromEntries(head.map((h, i) => [h, (r[i] ?? '').trim()])));
  }
  function toRecord(o) {
    const kind = o.kind || { a: 'income', b: 'transfer', c: 'expense' }[o.type] || '';
    let cg = o.cat_group, cat = o.category;
    if (cg == null) { const m = (o.category || '').match(/^\[(.*?)\](.*)$/); cg = m ? m[1] : ''; cat = m ? m[2] : o.category; }
    let acc = o.account || '', to = o.account_to || '';
    if (!to && acc.includes('»')) [acc, to] = acc.split('»').map((s) => s.trim());
    const date = (o.date || '').replace(/\//g, '-');
    return { id: +o.id, hash: o.hash || null, kind, cat_group: cg || '', category: cat || '', currency: o.currency || 'TWD', amount: +o.amount,
      date, account: acc, account_to: to, project: o.project || '', merchant: o.merchant || '', note: o.note || '', updated_at: o.updated || o.updated_at || null };
  }

  window.AMD = { D, loadAll, setRecords, pick, sum, groupBy, monthly, monthRange, addMonths, daysIn, accounts, projects, parseCSV, toRecord };
})();
