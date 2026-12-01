/* 自動測試：在 dev 模式下巡過所有頁面與篩選，收集例外與異常字樣，結果寫入 #result */
(function () {
  const errs = [], out = { errors: errs, checks: [], kpi: {} };
  window.addEventListener('error', (e) => errs.push('onerror: ' + e.message + ' @' + (e.filename || '').split('/').pop() + ':' + e.lineno));
  const bad = () => { const t = document.getElementById('view').innerText; const m = t.match(/NaN|undefined|Infinity|\[object Object\]/g); return m ? [...new Set(m)] : null; };
  const go = (h) => { location.hash = h; window.dispatchEvent(new HashChangeEvent('hashchange')); };
  const step = (name, fn) => { try { fn(); const b = bad(); out.checks.push(name + (b ? ' BAD:' + b.join(',') : ' ok')); } catch (e) { errs.push(name + ': ' + e.message + ' ' + (e.stack || '').split('\n')[1]); } };
  function run() {
    const A = window.AMD, V = window.AMV, ms = A.D.months;
    out.records = A.D.records.length; out.months = [ms[0], ms[ms.length - 1], ms.length];
    // 報表：每個月 KPI 及各維度
    for (const m of ms) {
      V.UI.month = m; V.UI.filt = { account: '', project: '' };
      step('report ' + m, () => { go('#/report'); V.report(); });
      const k = [...document.querySelectorAll('.kpi b')].map((b) => b.textContent);
      out.kpi[m] = k;
    }
    V.UI.month = '2025-06';
    for (const kind of ['expense', 'income']) for (const dim of ['cat_group', 'category', 'account', 'project', 'merchant']) { V.UI.kind = kind; V.UI.dim = dim; step(`report dim ${kind}/${dim}`, () => V.report()); }
    V.UI.filt.account = A.accounts()[0]; step('report filt account', () => V.report()); V.UI.filt = { account: '', project: A.projects()[0] || '' }; step('report filt project', () => V.report()); V.UI.filt = { account: '', project: '' };
    // 明細
    for (const k of ['', 'expense', 'income', 'transfer', 'adjust']) { V.UI.recKind = k; step('records kind ' + (k || 'all'), () => V.records()); }
    V.UI.recKind = ''; V.UI.month = '*'; V.UI.lastMonth = '2025-06'; step('records all period', () => V.records());
    V.UI.recQ = '全聯'; step('records search', () => V.records()); out.searchCount = document.querySelector('.page-h .sub').textContent;
    V.UI.recQ = ''; V.UI.recPage = 3; step('records page3', () => V.records()); V.UI.month = '2025-06';
    // 檢核：所有結束月
    for (const m of ms) { step('review ' + m, () => { window.AMR.render.call(null); document.getElementById('rvEnd').value = m; document.getElementById('rvEnd').dispatchEvent(new Event('change')); }); }
    out.reviewHead = (document.querySelector('.rv-cover h1') || {}).textContent;
    // 對照：2025 年度支出／收入（不含轉帳、調整）
    const y = A.pick({ from: '2025-01', to: '2025-12' });
    out.y2025 = { exp: Math.round(A.sum(y.filter((r) => r.kind === 'expense'))), inc: Math.round(A.sum(y.filter((r) => r.kind === 'income'))), adj: y.filter((r) => r.kind === 'adjust').length };
    out.adjAll = A.D.records.filter((r) => r.kind === 'adjust').length;
    out.checks = out.checks.filter((c) => !c.endsWith(' ok')).concat([`ok=${out.checks.filter((c) => c.endsWith(' ok')).length}`]);
    document.getElementById('result').textContent = JSON.stringify(out);
  }
  window.addEventListener('load', () => setTimeout(run, 800));
})();
