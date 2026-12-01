/* 呼宅資產管理 — 門禁與路由
   第一道門：Google 登入（Supabase Auth, PKCE），或 owner 建立的「帳號＋金鑰」（帳號型成員，如家人）
   第二道門：個人金鑰（am_unlock 綁定本次登入 session；60 天到期強制更換）
   資料表 RLS 只認 am_access_ok()，前端只是顯示層 */
const SB_URL = 'https://cowljafosekwvxithwjd.supabase.co';
const SB_KEY = 'sb_publishable_YP57cbbDJSP7-PvBgtKivA_25uDcp5n';
const WARN = 7;
const DOMAIN = '@huzhai.example';
const sb = supabase.createClient(SB_URL, SB_KEY, { auth: { flowType: 'pkce', persistSession: true, detectSessionInUrl: true, storageKey: 'huzhai-assets-auth' } });  // 同網域（davidyeh51.github.io）有其他站共用此 Supabase 專案，登入狀態必須分開存
const $ = (id) => document.getElementById(id);
const esc = window.CH.esc;
const S = { me: null, dev: !!window.AM_DEV_DATA, key: null };  // key：帳號登入時暫存，用於首次換金鑰，換完即清除

// ───────── 門禁畫面 ─────────
function gate(html, msg = '', ok = false) {
  $('app').hidden = true; $('gate').hidden = false;
  $('gateBody').innerHTML = html; $('gateMsg').textContent = msg; $('gateMsg').className = 'msg' + (ok ? ' ok' : '');
}
const G_ICON = '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>';

function gateLogin(msg) {
  gate(`<button class="btn block" id="gBtn">${G_ICON}使用 Google 帳號登入</button>
    <div class="or"><span>或使用帳號登入</span></div>
    <form id="pf" autocomplete="on"><label>帳號<input id="pu" name="username" autocomplete="username" required></label>
    <label>金鑰<input id="pk" name="password" type="password" autocomplete="current-password" required></label>
    <button class="btn primary block" type="submit" id="pBtn">登入</button></form>`, msg);
  $('pf').onsubmit = async (e) => {
    e.preventDefault();
    const u = $('pu').value.trim().toLowerCase(), key = $('pk').value;
    $('pBtn').disabled = true; $('gateMsg').textContent = '登入中…';
    const { error } = await sb.auth.signInWithPassword({ email: u.includes('@') ? u : u + DOMAIN, password: key });
    if (error) { $('pBtn').disabled = false; $('gateMsg').textContent = '帳號或金鑰不正確。'; return; }
    const { data } = await sb.rpc('am_unlock', { p_key: key });
    S.key = key;
    if (data === 'expired') { const { data: d } = await sb.rpc('am_me'); return gateRotate(d && d[0], key); }
    boot();
  };
  $('gBtn').onclick = async () => {
    $('gBtn').disabled = true;
    const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname, queryParams: { prompt: 'select_account' } } });
    if (error) { $('gBtn').disabled = false; $('gateMsg').textContent = 'Google 登入尚未啟用或設定有誤：' + error.message; }
  };
}
const signOutBtn = '<button class="btn block" id="soBtn">登出，改用其他帳號</button>';
function bindSignOut() { const b = $('soBtn'); if (b) b.onclick = logout; }

function gateSetKey(me) {
  gate(`<h2>設定你的個人金鑰</h2><p class="muted" style="font-size:14px;margin:0">${esc(me.email)} 第一次進入，請設定只有你知道的金鑰（至少 10 字元）。之後每次登入都要輸入，每 60 天更換一次。</p>
    <form id="sk"><label>新金鑰<input id="k1" type="password" autocomplete="new-password" minlength="10" required></label>
    <label>再輸入一次<input id="k2" type="password" autocomplete="new-password" minlength="10" required></label>
    <button class="btn primary block" type="submit">設定並進入</button></form>${signOutBtn}`);
  bindSignOut();
  $('sk').onsubmit = async (e) => {
    e.preventDefault();
    if ($('k1').value !== $('k2').value) return ($('gateMsg').textContent = '兩次輸入不一致。');
    const { data, error } = await sb.rpc('am_set_key', { p_old: null, p_new: $('k1').value });
    if (error || data !== 'ok') return ($('gateMsg').textContent = error ? error.message : data === 'too_short' ? '金鑰至少 10 個字元。' : data);
    boot();
  };
}

function gateUnlock(me, msg = '') {
  gate(`<h2>輸入金鑰</h2><p class="muted" style="font-size:14px;margin:0">${esc(me.email)}</p>
    <form id="uk"><input type="email" value="${esc(me.email)}" autocomplete="username" hidden>
    <label>個人金鑰<input id="k0" type="password" autocomplete="current-password" required autofocus></label>
    <button class="btn primary block" type="submit">解鎖</button></form>${signOutBtn}`, msg);
  bindSignOut();
  $('uk').onsubmit = async (e) => {
    e.preventDefault();
    const key = $('k0').value;
    const { data, error } = await sb.rpc('am_unlock', { p_key: key });
    if (error) return ($('gateMsg').textContent = error.message);
    if (data === 'ok') return boot();
    if (data === 'expired') return gateRotate(me, key);
    $('gateMsg').textContent = { bad_key: '金鑰不正確。連錯 5 次會鎖定 15 分鐘。', locked: '錯誤次數過多，已鎖定 15 分鐘。', no_session: '登入狀態異常，請重新登入。', not_member: '這個帳號沒有權限。' }[data] || data;
  };
}

function gateRotate(me, oldKey) {
  const first = me && me.must_change;
  gate(`<h2>${first ? '首次登入：請換掉初始金鑰' : '金鑰已滿 60 天，請更換'}</h2><p class="muted" style="font-size:14px;margin:0">${first ? '初始金鑰是管理者給你的，請改成只有你知道的金鑰（至少 10 字元）。' : '換完才能繼續使用。'}新金鑰不可與舊的相同。</p>
    <form id="rk">${oldKey ? '' : '<label>目前金鑰<input id="k0" type="password" autocomplete="current-password" required></label>'}<label>新金鑰<input id="k1" type="password" autocomplete="new-password" minlength="10" required></label>
    <label>再輸入一次<input id="k2" type="password" autocomplete="new-password" minlength="10" required></label>
    <button class="btn primary block" type="submit">更換並進入</button></form>${signOutBtn}`);
  bindSignOut();
  $('rk').onsubmit = async (e) => {
    e.preventDefault();
    if ($('k1').value !== $('k2').value) return ($('gateMsg').textContent = '兩次輸入不一致。');
    const res = await changeKey(me, oldKey || $('k0').value, $('k1').value);
    if (res !== 'ok') return ($('gateMsg').textContent = res);
    boot();
  };
}

// 更換金鑰：先驗證舊金鑰並寫入雜湊；帳號型成員同時更新登入密碼（兩者永遠一致）
async function changeKey(me, oldKey, newKey) {
  const { data, error } = await sb.rpc('am_set_key', { p_old: oldKey, p_new: newKey });
  if (error) return error.message;
  if (data !== 'ok') return { too_short: '金鑰至少 10 個字元。', same_key: '新金鑰不能和舊金鑰相同。', bad_key: '目前金鑰不正確。', locked: '錯誤次數過多，請 15 分鐘後再試。', not_member: '這個帳號沒有權限。' }[data] || data;
  if (me && me.auth_type === 'password') {
    const { error: e2 } = await sb.auth.updateUser({ password: newKey });
    if (e2) return '金鑰已更新，但登入密碼同步失敗：' + e2.message + '。請改用舊金鑰登入後再換一次。';
  }
  S.key = null;
  return 'ok';
}
window.AM_changeKey = changeKey;

// ───────── 啟動 ─────────
async function boot() {
  if (S.dev) return enter({ email: 'dev@local', display_name: '本機預覽', role: 'owner', days_left: 60, has_key: true, unlocked: true });
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return gateLogin();
  const { data, error } = await sb.rpc('am_me');
  if (error) return gate(signOutBtn, '連線失敗：' + error.message), bindSignOut();
  const me = data && data[0];
  if (!me) { gate(signOutBtn, `${session.user.email} 不在受邀名單內。請改用受邀的帳號，或請擁有者把你加入成員。`); return bindSignOut(); }
  if (!me.active) { gate(signOutBtn, '這個帳號已被停用，請洽 owner。'); return bindSignOut(); }
  if (!me.has_key) return gateSetKey(me);
  if (me.must_change) return gateRotate(me, S.key);
  if (!me.unlocked) return gateUnlock(me, me.locked_until && new Date(me.locked_until) > new Date() ? '錯誤次數過多，暫時鎖定中。' : '');
  enter(me);
}

async function enter(me) {
  S.me = me;
  $('gate').hidden = true; $('app').hidden = false;
  $('who').textContent = me.display_name || me.email;
  document.querySelectorAll('.owner-only').forEach((el) => (el.hidden = me.role !== 'owner'));
  const b = $('banner');
  if (me.days_left <= WARN) { b.innerHTML = `金鑰將在 <b>${me.days_left}</b> 天後到期，請到 <a href="#/account">我的金鑰</a> 更換。`; b.hidden = false; } else b.hidden = true;
  window.AMV.view('<div class="empty">讀取資料中…</div>');
  try { await loadData(); } catch (e) { return window.AMV.view(`<div class="empty">讀取失敗：${esc(e.message)}</div>`); }
  route();
}
async function loadData() {
  if (S.dev) { window.AMD.D.fx = window.AM_DEV_DATA.fx; window.AMD.D.insights = window.AM_DEV_DATA.insights || {}; window.AMD.setRecords(window.AM_DEV_DATA.records.map((r) => ({ ...r }))); return; }
  await window.AMD.loadAll(sb);
}
async function logout() {
  try { await sb.rpc('am_lock'); } catch (e) { /* 無論如何都登出 */ }
  await sb.auth.signOut(); S.me = null; location.hash = ''; gateLogin('已登出。');
}
$('logout').onclick = logout;

// ───────── 路由 ─────────
window.addEventListener('hashchange', route);
function route() {
  if (!S.me) return;
  const p = location.hash.replace(/^#\/?/, '').split('/')[0] || 'report';
  document.querySelectorAll('#tabs a').forEach((a) => (a.dataset.t === p ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  window.scrollTo(0, 0);
  const owner = S.me.role === 'owner';
  if (p === 'records') return window.AMV.records();
  if (p === 'review') return window.AMR.render();
  if (p === 'import' && owner) return window.AMV.importPage(sb, loadData);
  if (p === 'members' && owner) return window.AMV.membersPage(sb);
  if (p === 'account') return window.AMV.accountPage(sb, S.me, () => { location.hash = '#/report'; boot(); });
  return window.AMV.report();
}

boot();
