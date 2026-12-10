/* 交换机配置备份中心 · 前端（真实后端） */
const S = {
  route: 'dash', dev: [], hosts: [], quick: [], vendors: {}, vbase: {}, vcmds: {}, vsave: {}, vsavecmd: {}, vault: { setup: false, unlocked: false, autolock: 15, left: 0 },
  pwds: { dev: [], host: [], dev2: [] }, stats: {}, recent: [], last: {}, root: '',
  q: '', group: '', lv1f: '', lv2f: '', sess: null, pollTimer: null, off: 0, record: false, devSel: '', cmax: false,
  day: '', archive: null, logs: [], busy: false,
  arLv1: '', arLv2: '', arGrp: '', arDev: '', zip: null, zq: '', zpath: [],
  token: localStorage.getItem('cbc_token') || '', user: '', readonly: false,
  recDl: localStorage.getItem('recDl') === '1',
  tabs: [], tabSid: '', verDev: '', verLv1: '', verLv2: '', verGrp: '', verDays: '', versions: [], direct: null, termBuf: '',
  side: { open: true, tab: 'tree', q: '', closed: {} }, ai: { msgs: [] },
  rfold: localStorage.getItem('rfold') !== '0',   // 右侧 IP 直连 / 快捷命令：默认缩小
  lvName: { root: '全部目录', lv1: '一级目录', lv2: '二级目录' },
  tr: { src: '', out: '', note: '', dir: 'auto', pairs: [] }, batchSeed: '', schedule: {}, schedDraft: null, picked: [],
  devSort: (() => { try { return JSON.parse(localStorage.getItem('cbc_devsort') || 'null') || { k: 'name', d: 1 }; } catch (e) { return { k: 'name', d: 1 }; } })(),
  ddId: '', dd: null,
  retry: { n: 2, gap: 60, again: 1, again_gap: 300 }, speed: { concur: 8, fast: true, groups: {}, auto: true },
  retain: { keep: 30, monthly: true, auto: true, archive: '', zipdays: 0 },   // 版本保留与外置归档
  accounts: [],   // 账号与角色（用户权限页）
  uspQ: '', uspRole: '',
  role: 'admin', viewers: [],
  webidle: { min: 30 },   // 网页闲置多少分钟后自动关页（0=不关）
  aiCfg: { provider: 'doubao', base: 'https://ark.cn-beijing.volces.com/api/v3',
           model: 'doubao-seed-1-6-250615', online: true, hasKey: false, ctx: 30 },
  alerts: [], alertN: 0,
  diffMode: localStorage.getItem('diffmode') === 'split' ? 'split' : 'merge',   // 配置对比：合并 / 分开
  diffLn: localStorage.getItem('diffln') !== '0',                              // 配置对比：显示行号
};

/* ------------------------------------------------ 基础 */
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
/* 断点判断：与 app.css 的 640 / 1024 一致。手机走卡片化渲染，桌面/平板仍走表格 */
const MOB_MQ = window.matchMedia('(max-width:640px)');
const isMob = () => MOB_MQ.matches;
const ESC_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const ESC_RE = /[&<>"']/;
const ESC_RE_G = /[&<>"']/g;
/* 转义：绝大多数文本没有任何特殊字符，走一次轻量 test 直接返回原串，不再每条都跑 replace */
const esc = (s) => {
  const t = String(s == null ? '' : s);
  return ESC_RE.test(t) ? t.replace(ESC_RE_G, (c) => ESC_MAP[c]) : t;
};
/* 输入防抖：搜索框每敲一下不再整页重绘，停手后再画一次 */
const debounce = (fn, ms) => {
  let t = 0;
  return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
};
/* 打开服务器上的目录：手机点了也只会在那台电脑上弹窗，直接提示，不惊动服务端 */
const openLocal = (sub) => (isMob()
  ? toast('手机上打不开服务器目录，请到那台电脑上点「打开目录」')
  : api('/api/open/folder', sub ? { sub } : {}));
/* 告警的目录路径：新告警已带 lv，老记录按设备名回查目录 */
const lvOf = (a) => {
  if (a && a.lv) return a.lv;
  const d = (S.dev || []).find((x) => x.name === (a && a.dev));
  return d ? [d.lv1, d.lv2, d.group].filter(Boolean).join(' / ') : '';
};
/* 管理地址：IPv4 逐段校验，或普通主机名（不含路径符与引号） */
const isAddr = (s) => (/^(\d{1,3}\.){3}\d{1,3}$/.test(s) ? s.split('.').every((x) => +x <= 255)
  : /^[A-Za-z0-9][A-Za-z0-9._-]{0,62}$/.test(s));
const vendorName = (v) => S.vendors[v] || v || '-';
const fmtSize = (n) => (n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : n > 1024 ? (n / 1024).toFixed(1) + ' KB' : (n || 0) + ' B');

/* 提示条：默认留 6 秒（报错 9 秒），字多的自动多留；鼠标移上去暂停倒计时，点一下立即关 */
const TOAST_MS = 6000;
const TOAST_BAD_MS = 9000;

let _toastLast = { t: '', at: 0 };
function toast(msg, bad) {
  const root = $('#toastRoot');
  if (!root) return;
  // 同一句话 2.5 秒内只弹一次：手机上连敲几个键、会话掉了会疯狂弹同一条提示，把屏幕糊满
  const _now = Date.now();
  const _txt = String(msg == null ? '' : msg);
  if (_txt === _toastLast.t && _now - _toastLast.at < 2500) return;
  _toastLast = { t: _txt, at: _now };
  const d = document.createElement('div');
  d.className = 'toast' + (bad ? ' bad' : '');
  d.textContent = msg;
  d.title = '点击关闭';
  root.appendChild(d);
  while (root.children.length > 3) root.firstChild.remove();   // 最多同时留 3 条，多的把最早的挤掉

  const text = String(msg == null ? '' : msg);
  let left = (bad ? TOAST_BAD_MS : TOAST_MS) + Math.min(6000, Math.max(0, text.length - 24) * 120);
  let startedAt = Date.now();
  let timer = null;
  const clear = () => { if (timer) { clearTimeout(timer); timer = null; } };
  const hide = () => {
    clear();
    if (!d.isConnected) return;
    d.style.transition = '.32s';
    d.style.opacity = '0';
    d.style.transform = 'translateX(12px)';
    setTimeout(() => d.remove(), 340);
  };
  const start = () => {
    clear();
    startedAt = Date.now();
    timer = setTimeout(hide, left);
  };
  d.onmouseenter = () => { clear(); left = Math.max(2000, left - (Date.now() - startedAt)); };
  d.onmouseleave = () => start();
  d.onclick = hide;
  start();
}

async function api(path, body) {
  // 只读账号：写操作在本地就挡掉，不用等后端 403 回来才提示
  if (S.readonly && body !== undefined && path !== '/api/auth/pwd') {
    toast('只读账号只能查看，不能备份或修改（要用管理员账号）', 1);
    return { ok: false, err: '只读账号' };
  }
  const opt = body === undefined ? { headers: {} } : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };
  opt.headers['X-Token'] = S.token;
  const r = await fetch(path, opt);
  const ct = r.headers.get('Content-Type') || '';
  const data = ct.includes('json') ? await r.json() : { ok: r.ok, text: await r.text() };
  if (r.status === 401 && data.needLogin) lockScreen();
  if (r.status === 429) { data.ok = false; data.rate = true; }
  return data;
}

/* 下载也走请求头拿令牌：以前把 token 拼在 href 上，会留在浏览器历史和 Referer 里 */
async function dlFile(url) {
  try {
    const r = await fetch(url, { headers: { 'X-Token': S.token || '' } });
    if (r.status === 401) { lockScreen(); return; }
    if (!r.ok) { toast('下载失败（HTTP ' + r.status + '）', 1); return; }
    const cd = r.headers.get('Content-Disposition') || '';
    let name = '';
    const m1 = /filename\*=UTF-8''([^;]+)/i.exec(cd);
    const m2 = /filename="?([^";]+)"?/i.exec(cd);
    if (m1) { try { name = decodeURIComponent(m1[1]); } catch (e) { name = m1[1]; } }
    else if (m2) { name = m2[1]; }
    if (!name) name = (url.split('?')[0].split('/').pop() || 'download');
    const blob = await r.blob();
    const a = document.createElement('a');
    const href = URL.createObjectURL(blob);
    a.href = href; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(href), 60000);
  } catch (e) {
    toast('下载失败：' + (e && e.message ? e.message : '取不到文件'), 1);
  }
}

document.addEventListener('click', (ev) => {
  const a = ev.target && ev.target.closest ? ev.target.closest('[data-dl]') : null;
  if (!a) return;
  ev.preventDefault();
  dlFile(a.getAttribute('data-dl'));
});

function apiPostSync(path, body) {
  try {
    const x = new XMLHttpRequest();
    x.open('POST', path, false);
    x.setRequestHeader('Content-Type', 'application/json');
    x.setRequestHeader('X-Token', S.token || '');
    x.send(JSON.stringify(body || {}));
    return JSON.parse(x.responseText || '{}');
  } catch (e) {
    return { ok: false, err: '连不上本机服务，请确认程序还在运行' };
  }
}

function apiSync(path) {
  try {
    const x = new XMLHttpRequest();
    x.open('GET', path, false);
    x.setRequestHeader('X-Token', S.token || '');
    x.send(null);
    const d = JSON.parse(x.responseText || '{}');
    if (x.status === 401 && d.needLogin) lockScreen();
    return d;
  } catch (e) {
    return { ok: false, err: '取数失败' };
  }
}

function lockScreen() {
  S.token = ''; S.user = ''; S.readonly = false; S.sess = null; S.tabs = []; S.direct = null; S.directCfg = null; S.termBuf = ''; S.curLine = ''; S.curCol = 0; S.lastBlank = false; S.paging = false;
  const rb = $('#roBar'); if (rb) rb.remove();
  localStorage.removeItem('cbc_token');
  if (S.pollTimer) { clearInterval(S.pollTimer); S.pollTimer = null; }
  renderLogin();
}

/* ------------------------------------------------ 弹窗 */
function modal(html, opt) {
  opt = opt || {};
  const mask = document.createElement('div');
  mask.className = 'mask';
  mask.innerHTML = '<div class="dlg ' + (opt.wide ? 'wide' : '') + '"><div class="dlg-hd"><h3>' + esc(opt.title || '') +
    '</h3><button class="x" data-x>✕</button></div><div class="dlg-bd">' + html + '</div>' +
    (opt.foot === false ? '' : '<div class="dlg-ft">' + (opt.foot || '<button class="btn" data-x>关闭</button>') + '</div>') + '</div>';
  $('#modalRoot').appendChild(mask);
  mask.addEventListener('click', (e) => {
    if (e.target === mask || e.target.hasAttribute('data-x')) close();
  });
  function close() { mask.remove(); opt.onClose && opt.onClose(); }
  mask.close = close;
  if (opt.onOpen) opt.onOpen(mask);
  return mask;
}

function askPassword(title, hint) {
  return new Promise((resolve) => {
    let done = false;
    const finish = (v) => { if (!done) { done = true; resolve(v); } };
    modal(
      '<div class="field" style="margin-top:0"><label>主密码</label>' +
      '<input id="mpw" type="password" autocomplete="off" placeholder="请输入主密码" autofocus></div>' +
      '<p class="help" style="margin-top:10px;font-size:12px;color:var(--muted)">' + esc(hint || '主密码仅用于本机校验，不落盘。') + '</p>',
      {
        title: title, foot: '<button class="btn" data-x>取消</button><button class="btn primary" id="mok">确定</button>',
        onOpen(mask) {
          const inp = $('#mpw', mask);
          setTimeout(() => inp.focus(), 30);
          const ok = () => { const v = inp.value; finish(v); mask.close(); };
          $('#mok', mask).onclick = ok;
          inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') ok(); });
          mask.querySelector('[data-x]').onclick = () => { finish(null); mask.close(); };
        },
        onClose() { finish(null); },
      });
  });
}

/* ------------------------------------------------ 启动 / 登录 */
async function boot() {
  const st = await api('/api/status');
  if (!st || !st.ok) { document.body.innerHTML = '<div style="padding:40px;font-family:sans-serif">后端未就绪，请重新启动程序。</div>'; return; }
  S.appInfo = st;
  if (st.needSetup) return renderLogin('setup');
  if (!st.logined) { S.token = ''; localStorage.removeItem('cbc_token'); return renderLogin('login'); }
  S.user = '';
  return loadApp();
}

/* 只读账号的顶部提示条：进页面就能看见「这号只能看」 */
function roBar() {
  let el = $('#roBar');
  if (!S.readonly) { if (el) el.remove(); return; }
  if (!el) {
    el = document.createElement('div');
    el.id = 'roBar';
    el.className = 'robar';
    document.body.appendChild(el);
  }
  el.innerHTML = '<b>只读账号</b><span>' + esc(S.user || '') +
    ' · 只能查看备份记录与配置，备份 / 修改类按钮不可用（要改请用管理员账号登录）</span>';
}

async function loadApp() {
  const r = await api('/api/bootstrap');
  if (!r.ok) { if (r.needLogin) return renderLogin('login'); toast('读取配置失败：' + (r.err || ''), 1); return; }
  Object.assign(S, {
    dev: r.devices || [], hosts: r.hosts || [], quick: r.quick || [], vendors: r.vendors || {}, vbase: r.vbase || {}, vcmds: r.vcmds || {},
    vsave: r.vsave || {}, vsavecmd: r.vsavecmd || {},
    vault: r.vault || {}, pwds: r.pwds || { dev: [], host: [], dev2: [] }, stats: r.stats || {},
    recent: r.recent || [], last: r.last || {}, root: r.root || '',
    schedule: r.schedule || {}, alerts: (r.alerts && r.alerts.items) || [], alertN: (r.alerts && r.alerts.unread) || 0,
    ver: r.ver || S.ver || '', retry: r.retry || S.retry, speed: r.speed || S.speed, aiCfg: r.ai || S.aiCfg, trCfg: r.tr || S.trCfg,
    retain: r.retain || S.retain, role: r.role || 'admin', viewers: r.viewers || [], accounts: r.accounts || S.accounts || [], user: r.user || S.user,
    readonly: (r.role || 'admin') !== 'admin',
    webidle: r.webidle || S.webidle, net: r.net || S.net,
  });
  if (r.lvname) S.lvName = Object.assign({ root: '全部目录', lv1: '一级目录', lv2: '二级目录' }, r.lvname);
  idleSync();
  S.quick = S.quick.map((q) => ({ name: q.name, vendor: q.vendor || 'hw', cmds: Array.isArray(q.cmds) ? q.cmds : String(q.cmds || '').split('\n') }));
  document.body.classList.remove('lockmode');
  document.body.classList.toggle('ro', !!S.readonly);   // 只读账号：顶部提示 + 写操作按钮变灰
  roBar();
  if (location.hash === '#/login') location.hash = '#/dash';
  const _st = new URLSearchParams(location.search).get('tab');
  if (_st && ['tree', 'ai', 'tr'].includes(_st)) S.side.tab = _st;
  renderNav();
  route(location.hash.replace('#/', '') || 'dash');
  $('#footRoot').innerHTML = '<span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis" title="' + esc(S.root) + '">备份目录：' + esc(S.root.split('\\').slice(-2).join('\\')) + '</span>';
  $('#btnLock').onclick = doLock;
  const bu = $('#btnUser');
  if (bu) bu.onclick = userMenu;
  watchJob();   // 进页面就开始盯备份任务，刷新后也能看到正在跑的进度
}

function renderLogin(mode) {
  document.body.classList.add('lockmode');
  const st = S.appInfo || {};
  const setup = mode === 'setup';
  $('#loginRoot').hidden = false;
  $('#loginRoot').innerHTML =
    '<div class="login">' +
    '<div class="login-brand"><div class="brand-top"><div class="dot"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"><rect x="3" y="4" width="18" height="6" rx="1.5"/><rect x="3" y="14" width="18" height="6" rx="1.5"/><path d="M7 7h.01M7 17h.01"/></svg></div><b>交换机配置备份中心</b></div>' +
    '<div><div class="login-title">交换机配置备份<br>与远程运维</div>' +
    '<div class="login-sub">华为 / 华三 / 思科 / 锐捷 · SSH 与 Telnet 实连<br>配置按 分组\\年月日-时分-设备名.txt 归档，当天打包 ZIP</div>' +
    '</div>' +
    '<div class="login-foot">v' + esc((st.ver || '2.1.0')) + '</div></div>' +
    '<div class="login-form-wrap"><div class="login-form">' +
    '<h2>' + (setup ? '初始化管理员账号' : '登录运维控制台') + '</h2>' +
    '<p class="hint">' + (setup ? '首次使用，请创建本机管理员账号（仅保存在本机）' : '本机账号登录，连续 5 次密码错误锁定 10 分钟') + '</p>' +
    '<div class="field"><label>用户名</label><input id="lu" autocomplete="username" value="' + (setup ? 'admin' : '') + '" placeholder="admin"></div>' +
    '<div class="field"><label>登录密码</label><input id="lp" type="password" autocomplete="current-password" placeholder="' + (setup ? '至少 8 位' : '请输入密码') + '"></div>' +
    (setup ? '<div class="field"><label>确认密码</label><input id="lp2" type="password" placeholder="再次输入"></div>' : '') +
    '<button class="login-btn" id="lgo">' + (setup ? '创建并登录' : '登 录') + '</button>' +
    '<div class="login-note" id="lerr"></div>' +
    ((setup || st.locked) ? '<div class="login-note">' + (setup ? '该账号用于进入本机界面，与设备口令保险柜的主密码相互独立。' : '界面已锁屏，重新登录后继续。') + '</div>' : '') +
    '</div></div></div>';

  const submit = () => {
    const u = $('#lu').value.trim() || 'admin';
    const p = $('#lp').value;
    const err = $('#lerr');
    err.classList.remove('err');
    err.textContent = '';
    if (setup) {
      if (p.length < 8 || /^\d+$/.test(p)) { err.textContent = '登录密码至少 8 位，且不能是纯数字'; return; }
      if (p !== $('#lp2').value) { err.textContent = '两次输入不一致'; return; }
      const r = apiPostSync('/api/setup', { user: u, pw: p });
      if (!r.ok) { err.textContent = r.err || '创建失败'; err.classList.add('err'); return; }
      S.token = r.token; S.user = u;
    } else {
      const r = apiPostSync('/api/login', { user: u, pw: p });
      if (!r.ok) { err.textContent = r.err || '登录失败'; err.classList.add('err'); return; }
      S.token = r.token; S.user = r.user || u;
    }
    localStorage.setItem('cbc_token', S.token);
    $('#loginRoot').hidden = true;
    $('#loginRoot').innerHTML = '';
    document.body.classList.remove('lockmode');
    stopGuestJob();
    loadApp();
  };
  $('#lgo').onclick = submit;
  ['lu', 'lp', 'lp2'].forEach((k) => { const el = $('#' + k); if (el) el.onkeydown = (e) => { if (e.key === 'Enter') submit(); }; });
  setTimeout(() => { const el = $(setup ? '#lu' : '#lu'); if (el) el.focus({ preventScroll: true }); }, 50);
  watchGuestJob();
}

/* 没登录（锁屏 / 登录页）时也能看到后台备份进度：只读 /api/status 里的数字，不碰业务数据 */
function watchGuestJob() {
  if (S.guestTimer) return;
  const tick = async () => {
    if (S.token) { stopGuestJob(); return; }
    let st = null;
    try { st = await api('/api/status'); } catch (e) { return; }
    const j = st && st.job;
    if (!j) { jobBallHide(); return; }
    const mini = { id: j.id, state: j.state, done: j.done || 0, total: j.total || 0,
                   stopped: !!j.stopped, source: j.source || '', items: [] };
    jobBallPaint(mini);
  };
  S.guestTimer = setInterval(tick, 2000);
  tick();
}
function stopGuestJob() {
  if (S.guestTimer) { clearInterval(S.guestTimer); S.guestTimer = null; }
}

function userMenu() {
  modal('<p style="font-size:13px;line-height:1.9">当前账号：<b>' + esc(S.user || 'admin') + '</b><br>' +
    '<span style="color:var(--muted);font-size:12.5px">本机单用户模式，账号与密码保存在 data\\users.json（PBKDF2 哈希）。</span></p>',
    {
      title: '账号',
      foot: '<button class="btn" id="uPwd">修改登录密码</button><button class="btn" id="uLock">锁屏</button><button class="btn" id="uOut">退出登录</button><button class="btn" data-x>关闭</button>',
      onOpen(mask) {
        $('#uOut', mask).onclick = async () => { await api('/api/logout', {}); lockScreen(); toast('已退出'); };
        $('#uLock', mask).onclick = () => { mask.close(); lockScreen(); toast('已锁屏，重新登录后继续'); };
        $('#uPwd', mask).onclick = () => {
          modal('<div class="field" style="margin-top:0"><label>当前密码</label><input id="a0" type="password"></div>' +
            '<div class="field"><label>新密码（≥8 位）</label><input id="a1" type="password"></div>' +
            '<div class="field"><label>确认新密码</label><input id="a2" type="password"></div>',
            {
              title: '修改登录密码',
              foot: '<button class="btn" data-x>取消</button><button class="btn primary" id="aOk">保存</button>',
              onOpen(m2) {
                $('#aOk', m2).onclick = async () => {
                  if ($('#a1', m2).value !== $('#a2', m2).value) return toast('两次输入不一致', 1);
                  const r = await api('/api/auth/pwd', { old: $('#a0', m2).value, new: $('#a1', m2).value });
                  if (!r.ok) return toast(r.msg || '修改失败', 1);
                  m2.close(); toast('登录密码已更新');
                };
              },
            });
        };
      },
    });
}

async function refresh() {
  const r = await api('/api/bootstrap');
  if (!r.ok) {
    if (r.needLogin) lockScreen();
    return;
  }
  S.dev = r.devices; S.hosts = r.hosts; S.quick = (r.quick || []).map((q) => ({ name: q.name, vendor: q.vendor || 'hw', cmds: Array.isArray(q.cmds) ? q.cmds : [] }));
  S.vault = r.vault; S.pwds = r.pwds; S.stats = r.stats; S.recent = r.recent; S.root = r.root;
  S.last = r.last || {};
  S.vendors = r.vendors || S.vendors;
  S.vbase = r.vbase || S.vbase;
  S.vcmds = r.vcmds || S.vcmds;
  S.ver = r.ver || S.ver;
  S.schedule = r.schedule || S.schedule;
  S.retry = r.retry || S.retry; S.aiCfg = r.ai || S.aiCfg; S.trCfg = r.tr || S.trCfg;
  S.alerts = (r.alerts && r.alerts.items) || []; S.alertN = (r.alerts && r.alerts.unread) || 0;
  $('#footRoot').innerHTML = '<span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis" title="' + esc(S.root) + '">备份目录：' + esc(S.root.split('\\').slice(-2).join('\\')) + '</span>';
  renderNav();
  route(S.route);
  watchJob();
}

/* ------------------------------------------------ 导航 */
const NAV_GROUPS = [
  ['仪表盘', [['dash', '仪表盘']]],
  ['配置', [['devices', '设备管理'], ['diff', '配置对比']]],
  ['远程', [['console', '远程控制台'], ['hosts', '远程主机']]],
  ['运维', [['schedule', '计划任务'], ['versions', '备份记录'],
    ['archive', '备份归档'], ['alerts', '告警中心'],
    ['logs', '会话日志'], ['audit', '审计日志']]],
  ['系统', [['users', '用户权限'], ['settings', '系统设置']]],
];
const NAV = NAV_GROUPS.reduce((acc, g) => acc.concat(g[1]), []);
const ICON = {
  dash: '<path d="M4 13h6V4H4zM14 20h6V10h-6zM4 20h6v-4H4zM14 6h6V4h-6z"/>',
  devices: '<rect x="3" y="4" width="18" height="6" rx="1.5"/><rect x="3" y="14" width="18" height="6" rx="1.5"/>',
  console: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9l3 3-3 3M13 15h4"/>',
  hostss: '<rect x="3" y="4" width="18" height="12" rx="2"/>',
  hosts: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
  alerts: '<path d="M12 3a6 6 0 0 0-6 6v4l-2 4h16l-2-4V9a6 6 0 0 0-6-6z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  versions: '<path d="M4 5h16v14H4z"/><path d="M8 9h8M8 13h8M8 17h5"/>',
  archive: '<path d="M4 7h16v13H4z"/><path d="M2 4h20v3H2zM10 11h4"/>',
  logs: '<path d="M6 3h9l4 4v14H6z"/><path d="M9 12h7M9 16h5"/>',
  audit: '<circle cx="12" cy="8" r="3.2"/><path d="M5 20c0-3.6 3.1-6 7-6s7 2.4 7 6"/><path d="M18 5l2 2"/>',
  users: '<circle cx="9" cy="8" r="2.6"/><path d="M4 19c0-2.8 2.2-4.6 5-4.6s5 1.8 5 4.6"/><circle cx="16.6" cy="9" r="2.2"/><path d="M15 14.8c2.4-.4 5 1.2 5 3.8"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',
  schedule: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  diff: '<rect x="3.5" y="4" width="7" height="16" rx="1.5"/><rect x="13.5" y="4" width="7" height="16" rx="1.5"/>',
  sliders: '<path d="M4 7h8M16 7h4M4 12h4M12 12h8M4 17h10M18 17h2"/><circle cx="14" cy="7" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="16" cy="17" r="2"/>',
  spark: '<path d="M11 3l1.8 4.9L18 9.7l-5.2 1.8L11 16.4 9.2 11.5 4 9.7l5.2-1.8z"/><path d="M18 15.5l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z"/>',
  vault: '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><circle cx="12" cy="12" r="4"/><path d="M12 8.6v1.4M12 14v1.4"/>',
  net: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3.2 3.6 3.2 14.4 0 18M12 3c-3.2 3.6-3.2 14.4 0 18"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11.2v5.2M12 7.8v.9"/>',
};
/* 侧栏抽屉：≤1024 时侧栏变成可滑出的浮层，桌面上按钮隐藏、这些函数是空操作 */
function navClose() {
  const sb = $('.sidebar'), mk = $('#navMask');
  if (sb) sb.classList.remove('open');
  if (mk) mk.classList.remove('on');
}
function navToggle() {
  const sb = $('.sidebar'), mk = $('#navMask');
  if (!sb) return;
  const on = sb.classList.toggle('open');
  if (mk) mk.classList.toggle('on', on);
}
function navBind() {
  const btn = $('#btnNav'), mk = $('#navMask');
  if (btn) btn.onclick = navToggle;
  if (mk) mk.onclick = navClose;
}
function renderNav() {
  const navOn = S.route === 'devdetail' ? 'devices' : S.route;
  const item = (k, t) =>
    '<div class="nav-item' + (navOn === k ? ' active' : '') + '" data-nav="' + k + '">' +
    '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + ICON[k] + '</svg>' + t +
    (k === 'devices' && S.dev.length ? '<span class="badge">' + S.dev.length + '</span>' : '') +
    (k === 'alerts' && S.alertN ? '<span class="badge bad">' + S.alertN + '</span>' : '') + '</div>';
  $('#nav').innerHTML = NAV_GROUPS.map(([g, items]) =>
    '<span class="nav-label">' + g + '</span>' + items.map(([k, t]) => item(k, t)).join('')).join('');
  $$('[data-nav]').forEach((n) => n.onclick = () => {
    const k = n.dataset.nav;
    navClose();            // 手机上点完导航就把抽屉收起来
    // 从详情页跳去控制台等别处再点回「设备管理」：还回到那台设备的详情，不退回列表
    if (k === 'devices' && S.route !== 'devdetail' && S.ddId && S.dev.some((x) => x.id === S.ddId)) return route('devdetail');
    route(k);
  });
  navBind();
}

function route(k) {
  navClose();
  if (k !== 'console' && k !== 'devdetail') {
    document.body.classList.remove('cmax');
    document.body.classList.remove('cside');
  }
  S.route = k;
  location.hash = '#/' + k;
  if (k === 'zip') {          // 压缩包详情：刷新后没有上下文就退回备份归档
    if (!S.zip) return route('archive');
    renderNav();
    $('#crumb').textContent = '备份归档 / 压缩包';
    return drawZip();
  }
  if (k.indexOf('web/') === 0) {   // 老链接兜底：Web 管理页一律交给系统浏览器
    const id = k.slice(4);
    S.route = 'hosts';
    location.hash = '#/hosts';
    api('/api/hosts/open', { id }).then((r) => toast(r.ok ? '已交给系统浏览器打开' : r.err, !r.ok));
    return renderNav() || route('hosts');
  }
  renderNav();
  const t = (NAV.find((n) => n[0] === k) || ['', { diff: '配置对比', schedule: '计划任务' }[k] || '概览'])[1];
  $('#crumb').textContent = t;
  if (k === 'devdetail') {          // 设备详情：从设备列表点进来，刷新后没有上下文就退回列表
    if (!S.dev.some((x) => x.id === S.ddId)) return route('devices');
    $('#crumb').textContent = '设备管理 / 设备详情';
    return viewDevDetail();
  }
  $('#topMeta').innerHTML = '设备 <b>' + S.dev.length + '</b> · 今日备份 <b>' + (S.stats.today || 0) + '</b> · 告警 <b>' + (S.alertN || 0) + '</b> · 保险柜 <b>' + (S.vault.unlocked ? '已解锁' : S.vault.setup ? '已锁定' : '未设置') + '</b>';
  syncLockBtn();
  ({ dash: viewDash, devices: viewDevices, console: viewConsole, versions: viewVersions, hosts: viewHosts, alerts: viewAlerts, archive: viewArchive, logs: viewLogs, audit: viewAudit, settings: viewSettings, diff: viewDiff, schedule: viewSchedule, users: viewUsers }[k] || viewDash)();
}

/* ------------------------------------------------ 概览 */
function viewDash() {
  const lm = S.last || {};
  let mx = 0;
  Object.keys(lm).forEach((id) => { const it = lm[id]; if (it && (it.at || 0) > mx) mx = it.at; });
  const lastTxt = mx ? new Date(mx * 1000).toLocaleString('zh-CN', { hour12: false }) : '还没有全量备份';
  $('#app').innerHTML =
    '<div class="page-head"><div><h1>仪表盘</h1><p>全网备份状态一览 · 最近一次备份 ' + esc(lastTxt) + '</p></div>' +
    '<div class="actions"><button class="btn" data-act="zip">立即打包今天</button>' +
    '<button class="btn primary" data-act="backupAll">立即备份全部设备</button></div></div>' +
    '<div id="dashBody"><div class="card"><div class="card-bd" style="padding:44px;text-align:center;color:var(--muted);font-size:13px">正在汇总最近 7 天的备份与变更…</div></div></div>';
  bindDash();
  const d = apiSync('/api/dash');
  const box = $('#dashBody');
  if (!box) return;
  if (!d || !d.ok) { box.innerHTML = '<p class="help">汇总失败：' + esc((d && d.err) || '') + '</p>'; return; }
  box.innerHTML = dashHtml(d);
  bindDash();
  const app = $('#app');
  app.querySelectorAll('[data-retry]').forEach((b) => b.onclick = () => startBackup([b.dataset.retry]));
  app.querySelectorAll('[data-chg]').forEach((b) => b.onclick = () => {
    const r = (S.dashChg || [])[b.dataset.chg | 0];
    if (!r || !r.rel || !r.relOld) return toast('这一份没有更早的版本可对比', 1);
    ddCompareDev({ rel: r.rel, v: r.v, mtime: r.mt }, { rel: r.relOld, v: r.vOld, mtime: r.mtOld });
  });
}

const DASH_COLORS = ['#1f7ac0', '#12a06a', '#e0a53a', '#98a7b6', '#8b6bd8', '#c96b6b', '#4aa3a3'];

function dashKpi(cls, icon, lab, val, unit, foot, bad) {
  return '<div class="dash-kpi ' + cls + '"><i class="dash-kpi-ac"></i>' +
    '<div class="dash-kpi-lab">' + icon + '<span>' + lab + '</span></div>' +
    '<div class="dash-kpi-val"><b>' + val + '</b><em>' + unit + '</em></div>' +
    '<div class="dash-kpi-foot' + (bad ? ' bad' : '') + '">' + foot + '</div></div>';
}

function dashLineSvg(pts) {
  const W = 760, H = 190, padL = 44, padR = 32, padT = 18, padB = 30;
  const rows = [];
  pts.forEach((p, i) => { if (p && p.v !== null && p.v !== undefined) rows.push({ i: i, d: p.d, v: p.v }); });
  if (!rows.length) return '<div class="dash-empty">近 3 个月还没有备份记录。跑起来几天，这里就能看出成功率走势</div>';
  const vs = rows.map((x) => x.v);
  let hi = 100;
  let lo = Math.floor(Math.min.apply(null, vs) - 2);
  lo = Math.max(0, lo);
  if (hi - lo < 6) lo = hi - 6;
  const span = hi - lo;
  const X = (i) => padL + i * ((W - padL - padR) / Math.max(1, pts.length - 1));
  const Y = (v) => padT + (1 - (v - lo) / span) * (H - padT - padB);
  const gridV = [100, 95, 90, 85, 80, 75, 70].filter((v) => v >= lo && v <= hi);
  const grid = gridV.map((v) =>
    '<div class="dash-grid-l" style="top:' + (Y(v) / H * 100).toFixed(2) + '%">' + v + '%</div>').join('');

  let d = '';
  let prev = -9;
  rows.forEach((x) => {
    const cmd = (x.i - prev === 1 && prev >= 0) ? 'L' : 'M';
    d += cmd + X(x.i).toFixed(1) + ' ' + Y(x.v).toFixed(1) + ' ';
    prev = x.i;
  });
  d = d.trim();
  const last = rows[rows.length - 1];
  const first = rows[0];
  const area = rows.length > 1
    ? d + ' L' + X(last.i).toFixed(1) + ' ' + (H - padB) + ' L' + X(first.i).toFixed(1) + ' ' + (H - padB) + ' Z'
    : '';

  const dots = rows.map((x) => {
    const big = x.i === last.i;
    return (big
      ? '<circle cx="' + X(x.i).toFixed(1) + '" cy="' + Y(x.v).toFixed(1) +
        '" r="4.6" fill="#12996a" stroke="#12996a" stroke-width="2"/>'
      : '') +
      '<circle class="hit" data-t="' + x.d + '　' + x.v + '%" cx="' + X(x.i).toFixed(1) + '" cy="' +
      Y(x.v).toFixed(1) + '" r="6.5" fill="transparent"/>';
  }).join('');

  const step = Math.max(1, Math.ceil(pts.length / 9));
  const labs = pts.map((p, i) => (i % step === 0 || i === pts.length - 1)
    ? '<text x="' + X(i).toFixed(1) + '" y="' + (H - 6) + '" text-anchor="middle" font-size="11.5" fill="#8a97a8">' + p.d + '</text>' : '').join('');

  return '<div class="dash-line-wrap" id="dashLineWrap">' + grid +
    '<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" class="dash-line">' +
    '<defs><linearGradient id="dashFill" x1="0" y1="0" x2="0" y2="1">' +
    '<stop offset="0%" stop-color="#19a97b" stop-opacity=".20"/><stop offset="100%" stop-color="#19a97b" stop-opacity="0"/></linearGradient></defs>' +
    (area ? '<path d="' + area + '" fill="url(#dashFill)"/>' : '') +
    '<path d="' + d + '" fill="none" stroke="#12996a" stroke-width="2" stroke-linejoin="round"/>' +
    dots + labs + '</svg><div class="dash-tip"></div></div>';
}

function dashHtml(d) {
  S.dashChg = d.recentChg || [];
  const k = d.kpi || {};
  const rate = d.rate3m || [];
  const rv = rate.filter((x) => x && x.v !== null && x.v !== undefined);
  const avg = rv.length ? (rv.reduce((a, b) => a + b.v, 0) / rv.length) : 0;
  const vd = (d.vendor || []).filter((v) => v.n > 0);
  const total = vd.reduce((a, b) => a + b.n, 0);
  let acc = 0;
  const stops = vd.map((v, i) => {
    const a = acc / Math.max(1, total) * 100;
    acc += v.n;
    const b = acc / Math.max(1, total) * 100;
    return DASH_COLORS[i % DASH_COLORS.length] + ' ' + a.toFixed(2) + '% ' + b.toFixed(2) + '%';
  }).join(',');
  const chg3m = d.chg3m || [];
  const cmax = Math.max(1, Math.max.apply(null, chg3m.map((x) => x.v)));
  const fails = d.fails || [];
  const recent = d.recentChg || [];

  return '' +
    '<div class="dash-kpis">' +
    dashKpi('c1', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="3" y="4" width="18" height="6" rx="1.6"/><rect x="3" y="14" width="18" height="6" rx="1.6"/></svg>',
      '纳管设备', k.dev || 0, '台', (k.groups || 0) + ' 个分组') +
    dashKpi('c2', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.6 2.6L16 9.6"/></svg>',
      '最近一次备份成功', k.lastOk || 0, '/ ' + (k.total || 0), '成功率 ' + (k.rate || 0) + '%') +
    dashKpi('c3' + (k.fail ? ' alarm' : ''), '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.4v.6"/></svg>',
      '最近一次备份失败', k.fail || 0, '台待处理', (k.fail ? '需人工介入' : '全部成功'), !!k.fail) +
    dashKpi('c4', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M4 7l8-4 8 4v10l-8 4-8-4z"/><path d="M4 7l8 4 8-4M12 11v10"/></svg>',
      '最近一次备份变更', k.chg || 0, '台', '最近一次备份里有配置变化') +
    '</div>' +

    '<div class="dash-mid">' +
    '<div class="card dash-c"><div class="card-hd"><h3>近 3 个月备份成功率</h3>' +
    '<div class="r"><span class="dash-pill">平均 ' + avg.toFixed(1) + '%</span></div></div>' +
    '<div class="card-bd dash-line-bd">' + dashLineSvg(rate) + '</div></div>' +

    '<div class="card dash-c"><div class="card-hd"><h3>厂商分布</h3><span class="sub">共 ' + total + ' 台</span></div>' +
    '<div class="card-bd dash-ring-bd">' +
    '<div class="dash-ring" style="background:conic-gradient(' + stops + ')"><div class="dash-ring-in"><b>' + total + '</b><i>台设备</i></div></div>' +
    '<div class="dash-legend">' + vd.map((v, i) =>
      '<div class="dash-lg"><i style="background:' + DASH_COLORS[i % DASH_COLORS.length] + '"></i><span>' + esc(v.name) + '</span><b>' + v.n + '</b></div>').join('') +
    '</div></div></div></div>' +

    '<div class="dash-mid dash-mid2">' +
    '<div class="card dash-c"><div class="card-hd"><h3>备份失败设备</h3>' +
    '<div class="r"><span class="dash-bad-n">' + (fails.length ? '● ' + fails.length + ' 台需处理' : '暂无失败') + '</span></div></div>' +
    '<div class="card-bd flush">' + (fails.length ? fails.map((f) =>
      '<div class="dash-fail"><i class="dash-fail-dot"><svg viewBox="0 0 24 24" fill="none" stroke="#c9463c" stroke-width="2.2" stroke-linecap="round"><path d="M12 8.5v5M12 16.6v.5"/></svg></i>' +
      '<div class="dash-fail-t"><b>' + esc(f.name) + '</b><span class="mono">' + esc(f.ip) + '</span>' +
      '<em>' + esc(f.err) + '</em></div>' +
      '<span class="dash-warn">连续 ' + f.n + ' 次</span>' +
      '<button class="btn sm" data-retry="' + esc(f.id) + '">重试</button></div>').join('')
      : '<div class="dash-empty">最近 7 天没有失败的设备，全部备份正常</div>') + '</div></div>' +

    '<div class="card dash-c"><div class="card-hd"><h3>近 3 个月变更次数</h3><span class="sub">近 3 个月 ' + (d.chgTotal3m || 0) + ' 次</span></div>' +
    '<div class="card-bd dash-bar-bd"><div class="dash-bars">' + chg3m.map((x, i) =>
      '<div class="dash-bar"><span>' + (x.v || '') + '</span><i style="height:' + Math.max(2.5, Math.round(x.v / cmax * 100)) + '%;' +
      (i === chg3m.length - 1 ? 'background:#1478b8' : '') + '"></i><b>' + x.d + '</b></div>').join('') +
    '</div></div></div></div>' +

    '<div class="card dash-c" style="margin-top:14px"><div class="card-hd"><h3>最近配置变更</h3>' +
    '<div class="r"><button class="btn sm" data-act="versions">查看对比</button></div></div>' +
    '<div class="card-bd flush">' + (recent.length ?
      '<table class="tbl dash-tbl"><thead><tr><th style="width:22%">设备</th><th>变更内容</th><th style="width:11%">行数</th><th style="width:13%">时间</th><th style="width:60px"></th></tr></thead><tbody>' +
      recent.map((r, i) => '<tr><td class="dash-dev"><b>' + esc(r.name) + '</b><span class="mono">' + esc(r.ip) + '</span></td>' +
        '<td class="dash-chg-tx">' + (r.peek ? '「' + esc(r.peek) + '」' : '配置有修改') + '</td>' +
        '<td><span class="dash-add">+' + (r.add || 0) + '</span> <span class="dash-del">-' + (r.del || 0) + '</span></td>' +
        '<td class="muted">' + esc(r.when || '') + '</td>' +
        '<td><button class="btn sm" data-chg="' + i + '">对比</button></td></tr>').join('') +
      '</tbody></table>'
      : '<div class="dash-empty">还没有捕获到配置变更。开「变更版本永久保留」后，改过配置的那一版会出现在这里</div>') +
    '</div></div>';
}

function bindDash() {
  const app = $('#app');
  bindDashHover();
  app.querySelectorAll('[data-act]').forEach((b) => b.onclick = () => act(b.dataset.act));
  app.querySelectorAll('[data-view]').forEach((b) => b.onclick = () => viewFile(b.dataset.view));
}

function bindDashHover() {
  const wrap = document.getElementById('dashLineWrap');
  if (!wrap) return;
  const tip = wrap.querySelector('.dash-tip');
  if (!tip) return;
  const mark = () => {
    let ln = wrap.querySelector('.dash-vline');
    if (!ln) { ln = document.createElement('i'); ln.className = 'dash-vline'; wrap.appendChild(ln); }
    return ln;
  };
  wrap.querySelectorAll('.hit').forEach((c) => {
    c.onmouseenter = () => {
      const r = c.getBoundingClientRect();
      const w = wrap.getBoundingClientRect();
      tip.textContent = c.dataset.t;
      tip.style.left = (r.left - w.left + r.width / 2) + 'px';
      tip.style.top = (r.top - w.top - 6) + 'px';
      tip.classList.add('on');
      const ln = mark();
      ln.style.left = (r.left - w.left + r.width / 2) + 'px';
      ln.style.top = (r.top - w.top + 9) + 'px';
      ln.style.height = Math.max(0, w.height - (r.top - w.top) - 34) + 'px';
      ln.classList.add('on');
    };
    c.onmouseleave = () => {
      tip.classList.remove('on');
      const ln = wrap.querySelector('.dash-vline');
      if (ln) ln.classList.remove('on');
    };
  });
}

/* ------------------------------------------------ 动作 */
async function act(name) {
  if (name === 'backupAll') return startBackup(S.dev.map((d) => d.id));
  if (name === 'zip') return makeZip();
  if (name === 'openRoot') return openLocal();
  if (name === 'openZip') return openLocal('归档ZIP');
  if (name === 'alerts') return route('alerts');
  if (name === 'versions') return route('versions');
}

async function makeZip() {
  toast('正在打包…');
  const r = await api('/api/backup/zip', {});
  if (r.ok) toast('已生成 ' + r.name + '（' + r.count + ' 个文件）');
  else toast(r.err || '打包失败', 1);
  if (S.route === 'archive') viewArchive();
}

async function startBackup(ids) {
  if (!ids.length) return toast('没有设备', 1);
  const r = await api('/api/backup/run', { ids });
  if (!r.ok) return toast(r.err, 1);
  watchJob();
  if (r.merged) {
    // 已经有任务在跑：这几台并进同一个任务，悬浮球的 N 会跟着变大，而不是另起一个把它顶掉
    toast(r.added ? ('已加入当前备份，本次共 ' + r.job.total + ' 台') : (r.msg || '这几台已经在本次备份里了'));
  } else {
    toast('已开始备份 ' + ids.length + ' 台设备，右下角悬浮球看进度');
  }
}

/* ---- 备份进度悬浮球：右下角常驻，球内显示 已完成/总数，点击展开详情 ---- */
function jobBallEl() {
  let el = $('#jobBall');
  if (!el) {
    el = document.createElement('button');
    el.id = 'jobBall';
    el.type = 'button';
    el.className = 'jobball hide';
    el.title = '备份进度，点击查看详情';
    el.innerHTML = '<span class="jb-in"><b id="jbNum">0/0</b><i id="jbLab">备份</i></span>';
    el.onclick = () => {
      if (!S.token) return toast('后台备份进行中，登录后可查看每台的进度', 1);
      jobPanelToggle();
    };
    document.body.appendChild(el);
  }
  return el;
}

function jobBallHide() {
  const el = $('#jobBall');
  if (el) el.classList.add('hide');
  jobPanelHide();
}

function jobBallPaint(job) {
  const el = jobBallEl();
  if (!job) return jobBallHide();
  S.jobObj = job;
  const stopped = !!job.stopped;
  const running = job.state === 'running' && !stopped;
  const items = job.items || [];
  const badN = items.filter((x) => (x.state || 'done') === 'done' && !x.ok).length;
  const pct = Math.round(job.done / Math.max(1, job.total) * 100);
  el.style.setProperty('--p', running ? Math.max(4, pct) : 100);
  el.classList.remove('hide');
  el.classList.toggle('stop', stopped);
  el.classList.toggle('done', !running && !stopped && !badN);
  el.classList.toggle('bad', !running && !stopped && !!badN);
  $('#jbNum', el).textContent = job.done + '/' + job.total;
  $('#jbLab', el).textContent = running ? (job.paused ? '已暂停' : '备份中') : stopped ? '已结束' : (badN ? '有失败' : '完成');
  if (running) {
    clearTimeout(S.jobHideT); S.jobHideT = null;
  } else if (!S.jobHideT) {
    S.jobHideT = setTimeout(() => {
      S.jobHideT = null;
      // 详情面板还开着就先不收起，别让正在看的窗口跟着球一起消失
      if (S.jobPanelOpen) { jobBallPaint(S.jobObj); return; }
      jobBallHide();
    }, 15000);
  }
  if (S.jobPanelOpen) jobPanelPaint(job);
}

function jobPanelEl() {
  let el = $('#jobPanel');
  if (!el) {
    el = document.createElement('div');
    el.id = 'jobPanel';
    el.className = 'jobpanel hide';
    document.body.appendChild(el);
  }
  return el;
}

function jobPanelHide() {
  const el = $('#jobPanel');
  if (el) el.classList.add('hide');
  S.jobPanelOpen = false;
}

function jobPanelToggle() {
  if (S.jobPanelOpen) return jobPanelHide();
  S.jobPanelOpen = true;
  const el = jobPanelEl();
  el.innerHTML = '<div class="jp-head">备份详情</div><div class="jp-cur">读取中…</div>';
  el.classList.remove('hide');
  // 以「最近一次任务」为准，避免刚刷页面还没轮询到就点开时拿不到任务号
  api('/api/backup/latest').then((r) => {
    const job = r.ok ? r.job : null;
    if (!job) {
      el.innerHTML = '<div class="jp-head">备份详情</div><div class="jp-cur">还没有备份任务</div>' +
        '<div class="jp-foot"><button class="btn sm primary" id="jpClose">关闭</button></div>';
      const c = $('#jpClose', el); if (c) c.onclick = jobPanelHide;
      return;
    }
    S.jobLast = job.id; S.jobObj = job;
    jobPanelPaint(job);
  });
}

function jobPanelPaint(job) {
  const el = jobPanelEl();
  if (!el || !job) return;
  const stopped = !!job.stopped;
  const running = job.state === 'running' && !stopped;
  const items = job.items || [];
  const okN = items.filter((x) => (x.state || 'done') === 'done' && x.ok).length;
  const badN = items.filter((x) => (x.state || 'done') === 'done' && !x.ok && !x.deleted).length;
  const skipN = items.filter((x) => (x.state || '') === 'skip').length;
  const delN = items.filter((x) => x.deleted).length;
  const secs = Math.max(0, Math.round((job.end || Date.now() / 1000) - (job.start || Date.now() / 1000)));
  const paused = running && !!job.paused;
  const head = paused
    ? '已暂停 <b>' + job.done + '/' + job.total + '</b> <span class="muted" style="font-weight:500">· 正在采的这台采完就停</span>'
    : running
      ? '备份中 <b>' + job.done + '/' + job.total + '</b>' +
        (job.concur > 1 ? ' <span class="muted" style="font-weight:500">· ' + job.concur + ' 台同时</span>' : '')
      : stopped
        ? '已结束 · 完成 <b>' + (okN + badN + delN) + '</b> / ' + job.total
        : (badN ? '备份结束 · 成功 <b>' + okN + '</b> · 失败 <b class="jp-bad">' + badN + '</b>'
          : '备份完成 · <b>' + okN + ' 台全部成功</b>') + ' · 用时 ' + secs + ' 秒';
  // 吞吐与预计剩余：按已经采完的台数和用时算，跑得慢也能知道自己还要等多久
  const rateTxt = job.rate ? ('约 ' + job.rate + ' 台/分钟') : '';
  const etaTxt = job.eta ? ('还剩' + fmtDur(job.eta)) : '';
  const metaTxt = (rateTxt || etaTxt) ? [rateTxt, etaTxt].filter(Boolean).join(' · ') : '';
  const metaLine = metaTxt ? '<br><span class="jp-meta">' + metaTxt + '</span>' : '';
  const cur = paused
    ? '已暂停：点「继续备份」接着往下采' + metaLine
    : running
      ? (job.current ? '正在处理 ' + esc(job.current) : '准备中…') + metaLine +
        (job.source === 'schedule' ? '<span class="jp-meta"> · 定时任务触发</span>' : '')
      : stopped
        ? '已手动结束' + (skipN ? '，剩余 ' + skipN + ' 台未备份' : '') + (delN ? ' · 本次 ' + delN + ' 份配置已删除' : '')
        : (job.repair ? esc(job.repair) : (badN ? '失败的设备可直接重试（见设备列表）' : '全部设备配置已入库')) +
          (job.source === 'schedule' ? ' · 定时任务触发' : '');
  const list = items.length
    ? items.map((it) => {
      const st = it.deleted ? '<span class="muted">已删除</span>'
        : (it.state || '') === 'skip' ? '<span class="muted">已结束</span>'
          : it.state === 'running' ? '<span class="jp-run">进行中…</span>'
            : it.state === 'pending' ? '<span class="muted">等待中</span>'
              : it.ok ? '<span class="jp-ok">成功</span>' : '<span class="jp-bad">失败</span>';
      return '<div class="jp-item"><div class="jp-n"><b>' + esc(it.name || '') + '</b><span>' + esc(it.ip || '') +
        (it.group ? ' · ' + esc(String(it.dir || it.group).split('\\').join(' › ')) : '') +
        (it.saved ? '<em class="jp-saved">已保存配置</em>' : '') +
    (it.skipw ? '<em class="jp-nosave">只读未存盘</em>' : '') + '</span>' +
        (!it.ok && it.err ? '<div class="jp-bad" style="font-size:11px;margin-top:2px">' + esc(it.err) + '</div>' : '') +
        '</div><div class="jp-r">' + st + (it.cost ? '<div class="muted">' + it.cost + 's</div>' : '') + '</div></div>';
    }).join('')
    : '<div class="jp-item"><div class="jp-n">还没有开始</div></div>';
  el.innerHTML = '<div class="jp-head">' + head +
    '<button class="jp-x" id="jpX" title="关闭">×</button></div>' +
    '<div class="jp-cur">' + cur + '</div>' +
    '<div class="jp-list">' + list + '</div>' +
    '<div class="jp-foot">' +
    (running
      ? '<button class="btn sm" id="jpPause">' + (paused ? '继续备份' : '暂停') + '</button>' +
        '<button class="btn sm danger" id="jpStop">结束备份</button>' +
        '<button class="btn sm" id="jpBg">后台运行</button>'
      : '<button class="btn sm" id="jpGo">查看备份记录</button>') +
    '<button class="btn sm primary" id="jpClose">关闭</button></div>';
  $('#jpX', el).onclick = jobPanelHide;
  $('#jpClose', el).onclick = jobPanelHide;
  const bg = $('#jpBg', el); if (bg) bg.onclick = jobPanelHide;
  const pz = $('#jpPause', el); if (pz) pz.onclick = () => pauseJob(job, !paused);
  const sp = $('#jpStop', el); if (sp) sp.onclick = () => stopJobAsk(job);
  const go = $('#jpGo', el); if (go) go.onclick = () => {
    jobPanelHide();
    // 直接落到「备份记录」，并把这次刚备份过的设备选好，省得再按目录找一遍
    const its = (job.items || []).filter((x) => (x.ok || x.saved) && x.id);
    const pick = its[its.length - 1] || (job.items || []).find((x) => x.id);
    if (pick && S.dev.some((d) => d.id === pick.id)) {
      S.verDev = pick.id; S.verLv1 = ''; S.verLv2 = ''; S.verGrp = ''; S.verDays = '';
    }
    location.hash = '#/versions';
  };
}

/* 结束备份：先问一句「已备份的文件要不要一起删」，再真正叫停 */
function stopJobAsk(job) {
  const items = job.items || [];
  const okN = items.filter((x) => x.ok).length;
  const left = items.filter((x) => (x.state || 'pending') !== 'done').length;
  const m = modal(
    '<p class="help" style="margin:0 0 12px;font-size:13px;line-height:1.75;color:var(--ink2)">' +
    '本次已成功备份 <b>' + okN + '</b> 台，还有 <b>' + left + '</b> 台没跑。<br>' +
    '结束后，没跑的设备不会再备份，正在采集的那台会立即断开。' +
    (okN ? '<br>已落盘的 <b>' + okN + '</b> 份配置要不要一起删，由你决定。' : '') +
    '</p>' +
    (okN ? '<label class="stopdel"><input type="checkbox" id="stDel"> 同时删除本次已备份的 ' + okN + ' 份配置文件</label>' : ''),
    {
      title: '结束本次备份',
      foot: '<button class="btn" data-x>取消</button><button class="btn danger" id="stGo">结束备份</button>',
    });
  const go = $('#stGo', m);
  go.onclick = async () => {
    const del = $('#stDel', m);
    const clean = !!(del && del.checked);
    go.disabled = true;
    go.textContent = '正在结束…';
    const r = await api('/api/backup/stop', { id: job.id, clean });
    m.close();
    if (!r.ok) return toast(r.err || '结束失败', 1);
    toast(clean ? ('已结束，删除本次 ' + r.removed + ' 份配置') : ('已结束，剩余 ' + r.left + ' 台未备份'), clean && !r.removed);
    watchJob();
    setTimeout(() => refresh(), 700);
  };
}

/* 暂停 / 继续：不掐断已经连上的那台，只是不再开新的 */
async function pauseJob(job, paused) {
  const r = await api('/api/backup/pause', { id: job.id, paused: !!paused });
  if (!r.ok) return toast(r.err || '操作失败', 1);
  toast(paused ? '已暂停，正在采的这台采完就停' : '已继续，接着往下采');
  const rr = await api('/api/backup/latest');
  if (rr.ok && rr.job) { S.jobObj = rr.job; jobPanelPaint(rr.job); jobBallPaint(rr.job); }
}

/* 秒 → 「1 分 05 秒」 */
function fmtDur(s) {
  s = Math.round(s || 0);
  if (s < 60) return ' ' + s + ' 秒';
  const m = Math.floor(s / 60), r = s % 60;
  return ' ' + m + ' 分' + (r ? (r < 10 ? ' 0' + r : ' ' + r) + ' 秒' : '');
}

function watchJob() {
  if (S.jobTimer) return;
  S.jobTimer = setInterval(async () => {
    const r = await api('/api/backup/latest');
    if (!r.ok) return;
    const job = r.job;
    if (!job) return jobBallHide();
    // 历史任务（已完成且提示过）不再弹出悬浮球，避免每次刷页面又冒出来
    if (job.state === 'done' && S.jobSeen === job.id) return;
    S.jobLast = job.id;
    jobBallPaint(job);
    if (job.state === 'done' && S.jobSeen !== job.id) {
      S.jobSeen = job.id;
      if (job.stopped) {
        const ok = (job.items || []).filter((it) => it.ok || it.deleted).length;
        toast('备份已结束：完成 ' + ok + ' 台' + (job.removed ? '，已删除本次 ' + job.removed + ' 份配置' : ''));
      } else {
        const bad = (job.items || []).filter((it) => !it.ok).length;
        toast('备份完成：成功 ' + (job.total - bad) + ' 台' + (bad ? '，失败 ' + bad + ' 台' : ''), !!bad);
        // 备份落盘时顺手查过有没有开口令加密，这里再提一次，别让告警只躺在告警中心里
        const plain = (job.items || []).filter((it) => (it.pwdplain || 0) > 0);
        if (plain.length) {
          setTimeout(() => toast('有 ' + plain.length + ' 台设备未开启口令加密（service password-encryption），已记进告警中心', 1), 1600);
        }
      }
      setTimeout(() => { refresh(); }, 800);
    }
  }, 1200);
}

function viewFile(p) {
  api('/api/file?path=' + encodeURIComponent(p)).then((r) => {
    if (!r.ok) return toast(r.err || '读取失败', 1);
    modal('<pre class="logbox">' + esc(r.text) + '</pre>', { title: p, wide: true });
  });
}

/* ------------------------------------------------ 设备管理 */
// 目录/分组/日期统一按“人眼顺序”排：8号楼 在 9号楼 前、9号楼 在 10号楼 前，不按字符逐位比
function natCmp(a, b) { return String(a).localeCompare(String(b), 'zh-Hans-CN', { numeric: true, sensitivity: 'base' }); }
function uniqSort(arr) { return Array.from(new Set(arr.filter(Boolean))).sort(natCmp); }
function groups() { return uniqSort(S.dev.map((d) => d.group)); }
function lv1s() { return uniqSort(S.dev.map((d) => d.lv1)); }
function lv2s() { return uniqSort(S.dev.map((d) => d.lv2)); }
// 二级目录跟着选中的一级目录走；分组跟着选中的一级/二级走（没选就列全部）
function lv2sOf(lv1) { return uniqSort(S.dev.filter((d) => !lv1 || d.lv1 === lv1).map((d) => d.lv2)); }
function groupsOf(lv1, lv2) {
  return uniqSort(S.dev.filter((d) => (!lv1 || d.lv1 === lv1) && (!lv2 || d.lv2 === lv2)).map((d) => d.group));
}
function devList() {
  return S.dev.filter((d) => {
    const q = S.q.toLowerCase();
    const hit = !q || [d.name, d.ip, d.group, d.lv1, d.lv2].some((v) => String(v || '').toLowerCase().includes(q));
    return hit && (!S.group || d.group === S.group) && (!S.lv1f || d.lv1 === S.lv1f) && (!S.lv2f || d.lv2 === S.lv2f);
  });
}

/* ---- 设备列表排序：点表头切换升/降序，记住上次选择 ---- */
const DEV_SORT_DEF = { k: 'name', d: 1 };
function devSortGet() {
  const s = S.devSort || DEV_SORT_DEF;
  // 老版本可能存过按「管理 IP」排（该列已并入设备名），回落成设备名
  const k = s.k === 'ip' ? 'name' : (s.k || 'name');
  return { k, d: s.d === -1 ? -1 : 1 };
}
function devSortSet(k) {
  const cur = devSortGet();
  // 第一次点某列：时间列（最近备份）默认新的在前，文本列默认 A→Z
  S.devSort = { k, d: cur.k === k ? -cur.d : (k === 'last' ? -1 : 1) };
  try { localStorage.setItem('cbc_devsort', JSON.stringify(S.devSort)); } catch (e) {}
}
function ipKey(ip) {
  return String(ip || '').split('.').map((x) => String(parseInt(x, 10) || 0).padStart(3, '0')).join('.');
}
function devSorted(list) {
  const { k, d } = devSortGet();
  const val = (x) => {
    if (k === 'ip') return ipKey(x.ip);
    if (k === 'conn') return String((x.proto || 'ssh') + ':' + String(x.port || '').padStart(5, '0'));
    if (k === 'auth') return String(x.auth === 'pass' ? 1 : 0) + (x.user || '');
    if (k === 'pwd') {
      const a = S.pwds.dev.includes(x.id) ? 1 : 0;
      const b = (S.pwds.dev2 || []).includes(x.id) ? 1 : 0;
      return String(a) + String(b);
    }
    if (k === 'last') return String(((S.last || {})[x.id] || {}).at || 0).padStart(12, '0');
    if (k === 'lastok') {                      // 失败 → 成功 → 未备份，升序时先把有问题的顶上来
      const r = (S.last || {})[x.id] || {};
      return r.at ? (r.ok ? '1' : '0') : '2';
    }
    if (k === 'dir') return String((x.lv1 || '') + ' ' + (x.lv2 || ''));
    return String(x[k] || '');
  };
  return list.slice().sort((a, b) => {
    const va = val(a), vb = val(b);
    if (va === vb) return String(a.name || '').localeCompare(String(b.name || ''), 'zh-Hans-CN');
    return (va > vb ? 1 : -1) * d;
  });
}
function devTh(key, label, extra) {
  const cur = devSortGet();
  const on = cur.k === key;
  const cls = on ? (cur.d === 1 ? 'asc' : 'desc') : '';
  return '<th class="sortable ' + cls + '" data-sort="' + key + '"' + (extra || '') + '>' + label +
    '<svg class="sarw" width="9" height="12" viewBox="0 0 8 11" aria-hidden="true">' +
    '<path class="u" d="M4 0l3.4 4H.6z"/><path class="d" d="M4 11L.6 7h6.8z"/></svg></th>';
}
function devPicked() { return (S.picked || []).filter((id) => S.dev.some((d) => d.id === id)); }
function devRows() {
  const list = devSorted(devList());
  if (!list.length) return '<tr><td colspan="11" style="padding:32px;text-align:center;color:var(--muted)">' +
    (S.dev.length ? '没有匹配的设备' : '还没有设备，点右上角「添加设备」') + '</td></tr>';
  const picked = devPicked();
  return list.map((d) => {
    const has = S.pwds.dev.includes(d.id);
    const has2 = (S.pwds.dev2 || []).includes(d.id);
    const pwTip = '登录口令：' + (has ? '已设置' : '未设置') + ' · 二层密码：' + (has2 ? '已设置' : '未设置');
    return '<tr' + (picked.includes(d.id) ? ' class="picked"' : '') + '>' +
      '<td class="pickcell"><input type="checkbox" data-pickdev="' + d.id + '"' + (picked.includes(d.id) ? ' checked' : '') + '></td>' +
      '<td style="white-space:nowrap"><div class="devname"><span class="dn">' + esc(d.name) + '</span>' +
        '<span class="dip">' + esc(d.ip) + '</span></div></td>' +
      '<td style="white-space:nowrap">' + esc(vendorName(d.vendor)) + '</td>' +
      '<td class="muted" style="white-space:nowrap">' + esc(d.lv1 || '-') +
        (d.lv2 ? '<span style="color:#c3cedb"> › </span>' + esc(d.lv2) : '') + '</td>' +
      '<td>' + (d.group ? '<span class="tag plain">' + esc(d.group) + '</span>' : '-') + '</td>' +
      '<td style="white-space:nowrap">' + devLastCell(d) + '</td>' +
      '<td style="white-space:nowrap">' + devResCell(d) + '</td>' +
      '<td class="muted" style="white-space:nowrap">' + ((d.proto || 'ssh') + (d.port ? ':' + d.port : '')).toUpperCase() + '</td>' +
      '<td class="muted" style="white-space:nowrap">' + esc((d.auth === 'pass' ? '仅口令' : '用户名+口令')) + '<div class="muted" style="font-size:11.5px">' + esc(d.user || '-') + '</div></td>' +
      '<td style="white-space:nowrap">' + ((has || has2)
        ? '<span class="link" data-revealall="' + d.id + '" title="' + esc(pwTip) + '">查看</span>'
        : '<span class="link muted" data-revealall="' + d.id + '" title="还没有设置口令，点开填写后保存">设置</span>') + '</td>' +
      '<td><div class="devops"><span class="link" data-detail="' + d.id + '">详情</span>' +
      '<span class="link" data-bak="' + d.id + '">备份</span>' +
      '<span class="link" data-test="' + d.id + '">测试</span>' +
      '<span class="link danger" data-del="' + d.id + '">删除</span></div></td></tr>';
  }).join('');
}

function fmtLastAt(ts) {
  if (!ts) return '';
  const d = new Date(ts * 1000);
  const p = (n) => String(n).padStart(2, '0');
  const hm = p(d.getHours()) + ':' + p(d.getMinutes());
  const now = new Date();
  const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  const y = new Date(now.getTime() - 86400000);
  if (sameDay(d, now)) return '今天 ' + hm;
  if (sameDay(d, y)) return '昨天 ' + hm;
  return (d.getFullYear() === now.getFullYear() ? '' : d.getFullYear() + '-') + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + hm;
}

/* 设备列表「最近备份」单元：只放时间，结果单独一列（两列各自可排序） */
function devLastCell(d) {
  const r = (S.last || {})[d.id];
  if (!r || !r.at) return '<span class="muted">—</span>';
  return '<div class="lastat">' + esc(fmtLastAt(r.at)) + '</div>';
}

/* 「结果」单元：成功 / 失败胶囊，成功带耗时，失败带短原因（悬停看完整报错） */
function devResCell(d) {
  const r = (S.last || {})[d.id];
  if (!r || !r.at) return '<span class="muted">—</span>';
  if (r.ok) {
    return '<div class="lastrow"><span class="tag ok"><i></i>成功</span>' +
      (r.cost ? '<span class="lastc">' + esc(r.cost) + 's</span>' : '') + '</div>';
  }
  const err = String(r.err || '备份失败');
  return '<div class="lastrow"><span class="tag bad" title="' + esc(err) + '"><i></i>失败</span>' +
    '<span class="lastc" title="' + esc(err) + '">' + esc(err.slice(0, 6)) + (err.length > 6 ? '…' : '') + '</span></div>';
}

/* 手机设备卡：每台一张，结果胶囊/时间/操作全部复用桌面那套判定函数 */
function devCards() {
  const list = devSorted(devList());
  if (!list.length) return '<div class="mobempty">' + (S.dev.length
    ? '没有匹配的设备' : '还没有设备，点右上角「添加设备」') + '</div>';
  const picked = devPicked();
  return '<div class="devcards">' + list.map((d) => {
    const r = (S.last || {})[d.id] || {};
    const dir = [d.lv1, d.lv2, d.group].filter(Boolean).join(' · ') || '未分目录';
    return '<div class="devcard' + (picked.includes(d.id) ? ' picked' : '') + '">' +
      '<div class="dc-top"><span class="dc-name">' + esc(d.name) + '</span>' + devResCell(d) + '</div>' +
      '<div class="dc-sub">' + esc(d.ip) + ' · ' + esc(vendorName(d.vendor)) + ' · ' + esc(dir) +
        ' · ' + esc(((d.proto || 'ssh') + (d.port ? ':' + d.port : '')).toUpperCase()) + '</div>' +
      '<div class="dc-ft"><span class="dc-when">' + (r.at ? esc(fmtLastAt(r.at)) : '还没备份过') + '</span>' +
        '<div class="dc-ops"><button class="btn sm" data-detail="' + d.id + '">详情</button>' +
        '<button class="btn sm" data-bak="' + d.id + '">备份</button>' +
        '<button class="btn sm" data-test="' + d.id + '">测试</button></div></div></div>';
  }).join('') + '</div>';
}

function pickSync() {
  const n = devPicked().length;
  const btn = $('#bkSel');
  if (btn) {
    btn.textContent = n ? '备份选中设备（' + n + '）' : '备份选中设备';
    btn.disabled = !n;
    btn.classList.toggle('primary', !!n);
  }
  const tip = $('#pickTip');
  if (tip) tip.textContent = n ? '已选 ' + n + ' 台' : '';
  const all = $('#pickAll');
  const list = devList();
  if (all) {
    all.checked = list.length > 0 && list.every((d) => devPicked().includes(d.id));
    all.indeterminate = !all.checked && list.some((d) => devPicked().includes(d.id));
  }
}

function viewDevices() {
  $('#app').innerHTML =
    '<div class="page-head"><div><h1>设备管理</h1><p>SSH / Telnet 实连采集，配置按 一级目录\\二级目录\\分组\\年月日-时分-设备名.txt 归档</p></div>' +
    '<div class="actions"><button class="btn" id="impDev">导入设备</button>' +
    '<button class="btn" data-act="expDev">导出设备</button>' +
    '<button class="btn" data-act="expAll">导出全部（含主机）</button>' +
    '<button class="btn" id="addDev">添加设备</button>' +
    '<button class="btn primary" data-act="backupAll">立即备份全部</button></div></div>' +
    '<div class="card"><div class="toolbar">' +
    '<div class="srch"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>' +
    '<input id="q" placeholder="搜索设备名 / IP / 分组" value="' + esc(S.q) + '"></div>' +
    (lv1s().length ? '<select class="sel" id="flv1"><option value="">全部' + esc(S.lvName.lv1) + '</option>' +
      lv1s().map((g) => '<option' + (S.lv1f === g ? ' selected' : '') + '>' + esc(g) + '</option>').join('') + '</select>' : '') +
    (lv2sOf(S.lv1f).length ? '<select class="sel" id="flv2"><option value="">全部' + esc(S.lvName.lv2) + '</option>' +
      lv2sOf(S.lv1f).map((g) => '<option' + (S.lv2f === g ? ' selected' : '') + '>' + esc(g) + '</option>').join('') + '</select>' : '') +
    '<select class="sel" id="fgroup"><option value="">全部分组</option>' +
    groupsOf(S.lv1f, S.lv2f).map((g) => '<option' + (S.group === g ? ' selected' : '') + '>' + esc(g) + '</option>').join('') + '</select>' +
    '<div class="r"><span class="muted" id="pickTip" style="font-size:12.5px"></span>' +
    '<button class="btn sm" id="lvNameBtn" title="给目录层级改名，例如 校区 / 楼栋 / 机房">目录名称</button>' +
    '<button class="btn sm" id="pickClear">清空选择</button>' +
    '<button class="btn sm" id="bkSel" disabled>备份选中设备</button></div></div>' +
    (isMob()
      ? '<div class="card-bd flush">' + devCards() + '</div></div>'
      : '<div class="tbl-wrap"><table class="tbl devtbl"><thead><tr>' +
        '<th style="width:34px"><input type="checkbox" id="pickAll" title="全选当前列表"></th>' +
        devTh('name', '设备名 / IP') + devTh('vendor', '厂商') +
        devTh('dir', '目录', ' title="' + esc(S.lvName.lv1) + ' › ' + esc(S.lvName.lv2) + '"') +
        devTh('group', '分组') + devTh('last', '最近备份') + devTh('lastok', '结果') + devTh('conn', '连接') + devTh('auth', '登录方式') +
        devTh('pwd', '口令') +
        '<th>操作</th></tr></thead><tbody>' + devRows() + '</tbody></table></div></div>');

  const lvn = $('#lvNameBtn');
  if (lvn) lvn.onclick = () => lvNameDialog();
  $('#addDev').onclick = () => editDevice(null);
  const impBtn = $('#impDev');
  if (impBtn) impBtn.onclick = () => importDevices();
  const redrawRows = () => {
    if (isMob()) {
      const box = $('.devcards');
      if (box) { box.outerHTML = devCards(); bindDev(); }
    } else { $('tbody').innerHTML = devRows(); bindDev(); pickSync(); }
  };
  $('#q').oninput = (e) => { S.q = e.target.value; redrawRows(); };
  $('#fgroup').onchange = (e) => { S.group = e.target.value; viewDevices(); };
  const fl = $('#flv1');
  if (fl) fl.onchange = (e) => {
    S.lv1f = e.target.value;
    if (S.lv2f && !lv2sOf(S.lv1f).includes(S.lv2f)) S.lv2f = '';      // 上一级变了，下级失效就清空
    if (S.group && !groupsOf(S.lv1f, S.lv2f).includes(S.group)) S.group = '';
    viewDevices();
  };
  const f2 = $('#flv2');
  if (f2) f2.onchange = (e) => {
    S.lv2f = e.target.value;
    if (S.group && !groupsOf(S.lv1f, S.lv2f).includes(S.group)) S.group = '';
    viewDevices();
  };
  const pickAllBox = $('#pickAll');
  if (pickAllBox) pickAllBox.onclick = (e) => {
    const ids = devList().map((d) => d.id);
    S.picked = e.target.checked
      ? Array.from(new Set(devPicked().concat(ids)))
      : devPicked().filter((id) => !ids.includes(id));
    redrawRows();
  };
  $('#pickClear').onclick = () => { S.picked = []; redrawRows(); };
  $('#bkSel').onclick = () => {
    const ids = devPicked();
    if (!ids.length) return toast('先勾选要备份的设备', 1);
    startBackup(ids);
  };
  $('#app').querySelectorAll('[data-act]').forEach((b) => b.onclick = () => {
    if (b.dataset.act === 'expDev') location.href = '/api/export?kind=devices';
    else if (b.dataset.act === 'expAll') location.href = '/api/export?kind=all';
    else act(b.dataset.act);
  });
  bindDev();
  $('#app').querySelectorAll('th[data-sort]').forEach((th) => {
    th.onclick = () => {
      const sy = window.scrollY || document.documentElement.scrollTop || 0;
      devSortSet(th.dataset.sort);
      viewDevices();
      window.scrollTo(0, sy);   // 重排后保持原来的滚动位置，设备多时不跳回顶部
    };
  });
  pickSync();
}

function lvNameDialog() {
  const cur = S.lvName || {};
  const m = modal(
    '<p style="font-size:12.5px;color:var(--ink2);line-height:1.9;margin:0 0 12px">目录树按<b>「' +
    esc(cur.root || '全部目录') + '」→ 第一层 → 第二层 → 分组 → 设备</b> 排列。这三层的叫法可以按你们的习惯改，' +
    '例如把第一层叫「校区」、第二层叫「楼栋」。只改显示名称，设备里已有的目录不动。</p>' +
    '<div class="form-grid">' +
    fld('根节点名称', '<input id="lnRoot" maxlength="10" value="' + esc(cur.root || '全部目录') + '">') +
    fld('第一层名称', '<input id="lnLv1" maxlength="10" value="' + esc(cur.lv1 || '一级目录') + '">') +
    fld('第二层名称', '<input id="lnLv2" maxlength="10" value="' + esc(cur.lv2 || '二级目录') + '">') +
    '</div>',
    {
      title: '目录名称', wide: false,
      foot: '<button class="btn" data-x>取消</button><button class="btn primary" id="lnSave">保存</button>',
      onOpen(mask) {
        $('#lnSave', mask).onclick = async () => {
          const pick = (sel, def) => (($(sel, mask) || {}).value || '').trim() || def;
          const body = {
            root: pick('#lnRoot', '全部目录'),
            lv1: pick('#lnLv1', '一级目录'),
            lv2: pick('#lnLv2', '二级目录'),
          };
          const r = await api('/api/lvname', body);
          if (!r.ok) return toast('保存失败：' + (r.err || ''), 1);
          S.lvName = r.lvname || body;
          mask.remove();
          toast('目录名称已改为：' + S.lvName.root + ' → ' + S.lvName.lv1 + ' → ' + S.lvName.lv2 + ' → 分组 → 设备');
          viewDevices();
        };
      },
    });
  return m;
}

function importDevices() {
  const m = modal(
    '<p style="font-size:13px;line-height:1.9;color:var(--ink2)">支持 <b>Excel（.xlsx）</b>、<b>CSV</b>、<b>TXT</b>：按表头识别「设备名 / 管理IP / 厂商 / 分组 / 连接方式 / 端口 / 登录方式 / 登录用户 / 登录口令 / 二层密码 / 备注」，认不出表头时按「设备名 IP 厂商 分组 用户 口令」的顺序读。同名或同 IP 的设备按覆盖处理。</p>' +
    '<div style="display:flex;gap:9px;flex-wrap:wrap;margin:10px 0 12px">' +
    '<a class="btn sm" href="#" data-dl="/api/devices/template?fmt=xlsx">下载 Excel 模板</a>' +
    '<a class="btn sm" href="#" data-dl="/api/devices/template?fmt=csv">下载 CSV 模板</a></div>' +
    '<div class="drop" id="impDrop"><input type="file" id="impFile" accept=".xlsx,.xlsm,.csv,.txt" style="display:none">' +
    '<b>点这里选择文件</b><span>或把文件拖进来（xlsx / csv / txt，UTF-8 或 GBK）</span></div>' +
    '<div id="impPrev" style="margin-top:12px"></div>',
    {
      title: '批量导入设备', wide: true,
      foot: '<button class="btn" data-x>取消</button><button class="btn primary" id="impGo" disabled>开始导入</button>',
      onOpen(mask) {
        let plan = null;
        const drop = $('#impDrop', mask), file = $('#impFile', mask), prev = $('#impPrev', mask), go = $('#impGo', mask);
        drop.onclick = () => file.click();
        drop.ondragover = (e) => { e.preventDefault(); drop.classList.add('over'); };
        drop.ondragleave = () => drop.classList.remove('over');
        drop.ondrop = (e) => {
          e.preventDefault(); drop.classList.remove('over');
          if (e.dataTransfer.files && e.dataTransfer.files[0]) readFile(e.dataTransfer.files[0]);
        };
        file.onchange = () => { if (file.files[0]) readFile(file.files[0]); };

        const readFile = (f) => {
          const rd = new FileReader();
          prev.innerHTML = '<div class="muted" style="font-size:12.5px">正在读取 ' + esc(f.name) + '…</div>';
          rd.onload = async () => {
            const b64 = String(rd.result || '').split(',')[1] || '';
            const r = await api('/api/devices/import', { dry: true, filename: f.name, data: b64 });
            if (!r.ok) { prev.innerHTML = '<div class="tag bad" style="display:inline-flex">' + esc(r.err || '解析失败') + '</div>'; return; }
            plan = r.rows || [];
            const rows = plan.slice(0, 60).map((d) => '<tr><td class="strong">' + esc(d.name) + '</td><td class="mono">' + esc(d.ip) +
              '</td><td>' + esc(vendorName(d.vendor)) + '</td><td>' + esc(d.group || '-') +
              '</td><td class="muted">' + ((d.proto || 'ssh') + ':' + (d.port || '')).toUpperCase() + '</td><td class="muted">' + esc(d.user || '-') + '</td></tr>').join('');
            prev.innerHTML = '<div style="font-size:12.5px;margin-bottom:8px">共 <b>' + plan.length + '</b> 台：新增 <b style="color:#12a06a">' +
              r.add + '</b> 台，覆盖已有 <b style="color:#b4791a">' + r.update + '</b> 台' +
              (r.warn && r.warn.length ? '<div class="muted" style="margin-top:4px">' + r.warn.map((x) => esc(x)).join('；') + '</div>' : '') + '</div>' +
              '<div class="tbl-wrap" style="max-height:280px"><table class="tbl"><thead><tr><th>设备名</th><th>管理 IP</th><th>厂商</th><th>分组</th><th>连接</th><th>用户</th></tr></thead><tbody>' +
              rows + '</tbody></table></div>' +
              (plan.length > 60 ? '<div class="muted" style="font-size:12px;margin-top:6px">只预览前 60 行，导入按全部 ' + plan.length + ' 台执行</div>' : '');
            go.disabled = false;
          };
          rd.readAsDataURL(f);
        };

        go.onclick = async () => {
          if (!plan || !plan.length) return toast('先选文件', 1);
          go.disabled = true; go.textContent = '导入中…';
          const r = await api('/api/devices/import', { rows: plan, overwrite: true });
          if (!r.ok) { go.disabled = false; go.textContent = '开始导入'; return toast(r.err || '导入失败', 1); }
          toast('导入完成：新增 ' + r.add + ' 台，更新 ' + r.update + ' 台' + (r.skip ? '，跳过 ' + r.skip + ' 台' : ''));
          mask.close();
          refresh();
        };
      },
    });
  return m;
}

function bindDev() {
  const app = $('#app');
  app.querySelectorAll('[data-pickdev]').forEach((cb) => cb.onchange = () => {
    const id = cb.dataset.pickdev;
    const rest = devPicked().filter((x) => x !== id);
    S.picked = cb.checked ? rest.concat([id]) : rest;
    const tr = cb.closest('tr');
    if (tr) tr.classList.toggle('picked', cb.checked);
    pickSync();
  });
  app.querySelectorAll('[data-edit]').forEach((b) => b.onclick = () => editDevice(b.dataset.edit));
  app.querySelectorAll('[data-detail]').forEach((b) => b.onclick = () => { S.ddId = b.dataset.detail; route('devdetail'); });
  app.querySelectorAll('[data-bak]').forEach((b) => b.onclick = () => startBackup([b.dataset.bak]));
  app.querySelectorAll('[data-del]').forEach((b) => b.onclick = () => delDevice(b.dataset.del));
  app.querySelectorAll('[data-conn]').forEach((b) => b.onclick = () => { S.devSel = b.dataset.conn; route('console'); });
  app.querySelectorAll('[data-test]').forEach((b) => b.onclick = () => testDev(b.dataset.test));
  app.querySelectorAll('[data-revealall]').forEach((b) => b.onclick = () => revealBoth(b.dataset.revealall));
  app.querySelectorAll('[data-reveal]').forEach((b) => b.onclick = () => revealPwd('dev', b.dataset.reveal));
  app.querySelectorAll('[data-setpw]').forEach((b) => b.onclick = () => setPwd('dev', b.dataset.setpw));
  app.querySelectorAll('[data-reveal2]').forEach((b) => b.onclick = () => revealPwd('dev2', b.dataset.reveal2));
  app.querySelectorAll('[data-setpw2]').forEach((b) => b.onclick = () => setPwd('dev2', b.dataset.setpw2));
}

function editDevice(id) {
  const d = S.dev.find((x) => x.id === id) || { name: '', ip: '', vendor: 'hw', model: '', group: '', lv1: '', lv2: '', user: '', auth: 'user', proto: 'ssh', port: 22, note: '' };
  const has2 = !!(S.pwds.dev2 || []).includes(d.id);
  const vOpt = Object.entries(S.vendors).map(([k, v]) => '<option value="' + k + '"' + (d.vendor === k ? ' selected' : '') + '>' + v + '</option>').join('');
  const gOpt = groups().map((g) => '<option' + (d.group === g ? ' selected' : '') + '>' + esc(g) + '</option>').join('');
  const l1Opt = lv1s().map((g) => '<option' + (d.lv1 === g ? ' selected' : '') + '>' + esc(g) + '</option>').join('');
  const l2Opt = lv2s().map((g) => '<option' + (d.lv2 === g ? ' selected' : '') + '>' + esc(g) + '</option>').join('');
  modal(
    '<div class="form-grid">' +
    fld('设备名 *', '<input id="fName" value="' + esc(d.name) + '" placeholder="ACC-TY-1F-01">') +
    fld('管理 IP *', '<input id="fIp" value="' + esc(d.ip) + '" placeholder="10.10.14.31">') +
    fld('厂商', '<select id="fVendor">' + vOpt + '</select>') +
    fld(S.lvName.lv1, '<input id="fLv1" list="l1List" value="' + esc(d.lv1 || '') + '" placeholder="示例校区"><datalist id="l1List">' + l1Opt + '</datalist>') +
    fld(S.lvName.lv2, '<input id="fLv2" list="l2List" value="' + esc(d.lv2 || '') + '" placeholder="9号楼"><datalist id="l2List">' + l2Opt + '</datalist>') +
    fld('分组', '<input id="fGroup" list="gList" value="' + esc(d.group || '') + '" placeholder="体育馆"><datalist id="gList">' + gOpt + '</datalist>') +
    fld('连接方式', '<select id="fProto"><option value="ssh"' + (d.proto !== 'telnet' ? ' selected' : '') + '>SSH</option><option value="telnet"' + (d.proto === 'telnet' ? ' selected' : '') + '>Telnet</option></select>') +
    fld('端口', '<input id="fPort" value="' + esc(d.port || (d.proto === 'telnet' ? 23 : 22)) + '" placeholder="22 / 23">') +
    fld('登录方式', '<select id="fAuth"><option value="user"' + (d.auth !== 'pass' ? ' selected' : '') + '>用户名 + 口令</option><option value="pass"' + (d.auth === 'pass' ? ' selected' : '') + '>仅登录口令（line password）</option></select>') +
    fld('登录用户名', '<input id="fUser" value="' + esc(d.user || '') + '" placeholder="netadmin">') +
    fld('存盘命令', '<select id="fSave" title="备份时要不要顺带执行 wri / save（把设备配置写进启动文件）">' +
      '<option value=""' + ((d.save || '') === '' ? ' selected' : '') + '>跟随厂商设置</option>' +
      '<option value="1"' + (d.save === '1' ? ' selected' : '') + '>执行（存盘）</option>' +
      '<option value="0"' + (d.save === '0' ? ' selected' : '') + '>跳过（只读不写）</option></select>') +
    fld('备注', '<input id="fNote" value="' + esc(d.note || '') + '">') +
    '</div>',
    {
      title: id ? '编辑设备' : '添加设备',
      foot: '<button class="btn" data-x>取消</button><button class="btn primary" id="fOk">保存</button>',
      onOpen(mask) {
        $('#fOk', mask).onclick = async () => {
          const dev = {
            id: d.id || '', name: $('#fName', mask).value.trim(), ip: $('#fIp', mask).value.trim(),
            vendor: $('#fVendor', mask).value, model: d.model || '',
            lv1: $('#fLv1', mask).value.trim(), lv2: $('#fLv2', mask).value.trim(),
            group: $('#fGroup', mask).value.trim(), user: $('#fUser', mask).value.trim(),
            auth: $('#fAuth', mask).value,
            proto: $('#fProto', mask).value, port: $('#fPort', mask).value.trim(),
            save: $('#fSave', mask).value,
            note: $('#fNote', mask).value.trim(), method: $('#fProto', mask).value,
          };
          if (!dev.name || !dev.ip) return toast('设备名与 IP 必填', 1);
          /* 设备名/目录会拼进备份文件名（分组\日期\时分-设备名.txt），IP 与端口会交给连接层，
             先挡掉路径符和明显非法的值，免得写出怪文件名或连到怪地址（v2.10.36） */
          if (/[\\/:*?"<>|]/.test(dev.name) || /[\x00-\x1f]/.test(dev.name)) return toast('设备名不能含 \\ / : * ? " < > |', 1);
          if (dev.name.length > 40) return toast('设备名最多 40 个字符', 1);
          if (!isAddr(dev.ip)) return toast('管理 IP 请填 IPv4（如 10.15.8.2）或主机名', 1);
          if (dev.port && !(parseInt(dev.port, 10) >= 1 && parseInt(dev.port, 10) <= 65535)) return toast('端口要填 1-65535', 1);
          if ([dev.lv1, dev.lv2, dev.group].some((x) => x && /[\\/:*?"<>|]/.test(x))) return toast('目录名不能含 \\ / : * ? " < > |', 1);
          if (dev.auth !== 'pass' && !dev.user) return toast('请填写登录用户名，或把登录方式改为「仅登录口令」', 1);
          const r = await api('/api/devices/save', { device: dev });
          if (!r.ok) return toast(r.err, 1);
          mask.close(); toast('已保存');
          await refresh();
          // 新加的设备顺手把口令填上（口令统一走「查看」那个弹窗，编辑弹窗不再管口令）
          if (!id && r.device && r.device.id) revealBoth(r.device.id);
        };
      },
    });
}
function fld(label, input) { return '<div class="f"><label>' + label + '</label>' + input + '</div>'; }

async function delDevice(id) {
  const d = S.dev.find((x) => x.id === id);
  modal('<p style="font-size:13.5px;line-height:1.8">确定删除设备 <b>' + esc(d ? d.name : id) + '</b>？<br><span style="color:var(--muted);font-size:12.5px">仅移除配置记录，已备份的文件不受影响。</span></p>',
    {
      title: '删除设备',
      foot: '<button class="btn" data-x>取消</button><button class="btn danger" id="dOk">删除</button>',
      onOpen(mask) {
        $('#dOk', mask).onclick = async () => { await api('/api/devices/delete', { id }); mask.close(); toast('已删除'); refresh(); };
      },
    });
}

// 口令加密开关检测（连接测试弹窗用；数据来自 /api/test 的 pwdscan）
// 只回答一件事：这台交换机有没有开 service password-encryption
function pwdScanBox(sc) {
  if (!sc || sc.on === undefined) return '';
  const scope = sc.checked ? '<span class="psm-n">已查 ' + sc.checked + ' 行配置</span>' : '';
  if (!sc.support) {
    return '<div class="pwdscan none"><div class="pwdscan-h"><b>口令加密检测</b>' +
      '<span class="tag"><i></i>该厂商无此开关</span>' + scope + '</div>' +
      '<div class="pwdscan-a">' + esc(sc.advice || '') + '</div></div>';
  }
  if (sc.on) {
    return '<div class="pwdscan ok"><div class="pwdscan-h"><b>口令加密检测</b>' +
      '<span class="tag ok"><i></i>已开启</span>' + scope + '</div>' +
      '<div class="pwdscan-a">第 ' + sc.line + ' 行 <code>service password-encryption</code>；' + esc(sc.advice || '') + '</div></div>';
  }
  return '<div class="pwdscan"><div class="pwdscan-h"><b>口令加密检测</b>' +
    '<span class="tag bad"><i></i>未开启</span>' + scope + '</div>' +
    '<div class="pwdscan-a">配置里找不到 <code>service password-encryption</code>，口令会以明文写进备份文件。' + esc(sc.advice || '') + '</div></div>';
}

async function testDev(id) {
  const m = modal('<div id="tbox"><div class="muted" style="font-size:13px">正在连接并采集，最多约 30 秒…</div></div>', { title: '连接测试' });
  const r = await api('/api/test', { id });
  const steps = (r.steps || []).map((s) => '<div style="display:flex;gap:9px;align-items:flex-start;padding:7px 0;border-bottom:1px solid var(--line2)">' +
    (s.ok ? '<span class="tag ok"><i></i>通过</span>' : '<span class="tag bad"><i></i>失败</span>') +
    '<div><b style="font-size:13px;font-weight:500">' + esc(s.name) + '</b><div class="muted" style="font-size:12px;margin-top:3px">' + esc(s.msg) + '</div></div></div>').join('');
  $('#tbox').innerHTML = pwdScanBox(r.pwdscan) + steps + (r.preview ? '<pre class="logbox" style="margin-top:12px">' + esc(r.preview) + '</pre>' : '');
  m.querySelector('.dlg-ft').innerHTML = '<button class="btn" data-x>关闭</button>' +
    (r.needUnlock ? '<button class="btn primary" id="tUn">去解锁</button>' : '') +
    (r.ok ? '<button class="btn primary" id="tGo">进入控制台</button>' : '');
  m.querySelector('[data-x]').onclick = () => m.close();
  const un = $('#tUn', m);
  if (un) un.onclick = () => { m.close(); route('settings'); toast('到「设置 → 口令保险柜」输入主密码解锁，再回来点连接测试'); };
  const go = $('#tGo', m);
  if (go) go.onclick = () => { m.close(); S.devSel = id; route('console'); };
}

/* ------------------------------------------------ 设备详情 */
function agoText(ts) {
  if (!ts) return '—';
  const diff = Date.now() / 1000 - ts;
  if (diff < 900) return '刚刚';
  if (diff < 86400) return Math.max(1, Math.floor(diff / 3600)) + ' 小时前';
  const d = Math.floor(diff / 86400);
  return d + ' 天前';
}

/* 配置高亮：注释整行、IP/掩码、常见网络命令关键字 */
const DD_RE = /(^[ \t]*[#!].*$)|(\b\d{1,3}(?:\.\d{1,3}){3}(?:\/\d{1,2})?\b)|(\b(?:interface|sysname|hostname|vlan|vlanif|ip|address|port|description|shutdown|undo|switchport|link-type|trunk|access|allow-pass|default|router|ospf|bgp|acl|rule|permit|deny|line|console|vty|user-interface|authentication-mode|password|username|local-user|privilege|service-type|enable|super|end|quit|return|stp|bpdu|spanning-tree|dhcp|snmp|community|ntp|logging|clock|timezone|security|ssh|telnet|mac-address|arp|qos|dot1q|mtu|duplex|speed|lacp|eth-trunk|loopback|mask|gateway|dns|domain|http|https|server|client)\b)/gm;
function hlCfg(text) {
  return esc(text).replace(DD_RE, (all, cmt, ip, kw) => {
    if (cmt) return '<span class="c">' + cmt + '</span>';
    if (ip) return '<span class="i">' + ip + '</span>';
    return '<span class="k">' + kw + '</span>';
  });
}

function ddStat(k, v, sub) {
  return '<div class="ddst"><div class="ddst-k">' + k + '</div><div class="ddst-v">' + v + '</div>' +
    (sub ? '<div class="ddst-s">' + sub + '</div>' : '') + '</div>';
}

async function viewDevDetail() {
  const d = S.dev.find((x) => x.id === S.ddId);
  if (!d) return route('devices');
  $('#app').innerHTML = '<div class="card"><div class="card-bd" style="color:var(--muted);font-size:13px">正在读取 ' +
    esc(d.name) + ' 的版本与配置…</div></div>';
  const r = await api('/api/device/detail?id=' + encodeURIComponent(d.id) + '&n=20');
  if (!r.ok) { $('#app').innerHTML = '<div class="card"><div class="card-bd" style="color:var(--bad)">' + esc(r.err || '读取失败') + '</div></div>'; return; }
  const items = r.items || [];
  const cur = r.current || {};
  const last = r.last || {};
  const has = S.pwds.dev.includes(d.id) || (S.pwds.dev2 || []).includes(d.id);
  const verName = items.length ? 'v' + items[0].v : '';
  const sha = String(cur.sha || '');
  const head =
    '<div class="ddtop"><div class="ddhead">' +
    '<div class="ddhl">' +
    '<div class="ddtitle"><button class="ddback" id="ddBack" title="返回设备列表">←</button>' +
    '<b>' + esc(d.name) + '</b><span class="ddip">' + esc(d.ip) + '</span>' +
    '<span class="tag plain">' + esc(vendorName(d.vendor)) + '</span>' +
    (d.group ? '<span class="tag plain">' + esc(d.group) + '</span>' : '') +
    (last.at ? (last.ok ? '<span class="tag ok"><i></i>成功</span>' : '<span class="tag bad"><i></i>失败</span>') : '') +
    '</div>' +
    '<div class="ddsub">' + esc([d.model, [d.lv1, d.lv2].filter(Boolean).join(' › '), '采集方式 ' + String((d.proto || 'ssh') + (d.port ? ':' + d.port : '')).toUpperCase(), d.auth === 'pass' ? '仅口令' : ('账号 ' + (d.user || '-'))].filter(Boolean).join(' · ')) + '</div>' +
    '</div>' +
    '<div class="ddacts">' +
    '<button class="btn" id="ddEdit">编辑</button>' +
    '<button class="btn" id="ddConn">远程登录</button>' +
    '<button class="btn" id="ddTest">连接测试</button>' +
    '<button class="btn" id="ddBak">立即备份</button>' +
    '<button class="btn" id="ddDl"' + (cur.rel ? '' : ' disabled') + '>下载最新配置</button>' +
    '<button class="btn primary" id="ddCmp"' + (items.length > 1 ? '' : ' disabled') + '>版本对比</button>' +
    '</div></div>' +
    '<div class="ddstats">' +
    ddStat('最近备份', last.at ? esc(fmtLastAt(last.at)) : '<span class="muted">—</span>',
      last.at ? (last.ok ? '成功' + (last.cost ? ' · ' + last.cost + 's' : '') : '失败 · ' + esc(String(last.err || '').slice(0, 18))) : '还没有记录') +
    ddStat('版本数量', '<b>' + (r.count || 0) + '</b> 份', items.length ? '时间轴取最近 ' + Math.min(6, items.length) + ' 个' : '执行一次备份后生成') +
    ddStat('最近变更', esc(agoText(cur.mtime ? (Date.parse(String(cur.mtime).replace(/-/g, '/')) / 1000) : 0)),
      items.length > 1 && items[0].same === false ? '本次 +' + items[0].add + ' / -' + items[0].del + ' 行' : (items.length ? '与上一版一致' : '')) +
    ddStat('登录账号', esc(d.auth === 'pass' ? '仅口令' : (d.user || '—')), '口令 ' + (has ? '已设置' : '未设置')) +
    ddStat('归档目录', '<span class="ddpath">' + esc([d.lv1, d.lv2, d.group].filter(Boolean).join(' / ') || '未分目录') + '</span>', '备份数据\\年月日\\ 起') +
    ddStat('文件校验', sha ? '<span class="ddsha">' + esc(sha.slice(0, 8)) + '…' + esc(sha.slice(-4)) + '</span>' : '<span class="muted">—</span>',
      cur.rel ? 'SHA-256 · ' + esc(String(cur.lines || 0)) + ' 行' : '没有配置可校验') +
    '</div></div>';

  const tl = items.length ? items.slice(0, 6).map((it, i) => {
    const prev = items[i + 1] || null;
    // 「配置变更」本身就是入口：点一下直接看这一版跟上一版差在哪（绿=新增、红=删除）
    const badge = it.same == null ? '<span class="ddvs">基线</span>'
      : it.same ? '<span class="ddvs">无变化</span>'
        : prev
          ? '<button class="ddvt ddvtb" data-ddtl="' + i + '" title="点击查看这一版改了哪里">' +
            '配置变更 <b>+' + it.add + '</b> / <b>-' + it.del + '</b><i>查看</i></button>'
          : '<span class="ddvt">配置变更 <b>+' + it.add + '</b> / <b>-' + it.del + '</b></span>';
    const ts = it.ts ? new Date(it.ts * 1000) : null;
    const tstr = it.mtime || (ts ? ts.toLocaleString('zh-CN', { hour12: false }) : '');
    return '<div class="ddvrow' + (i === 0 ? ' cur' : '') + '">' +
      '<span class="ddvdot"></span>' +
      '<div class="ddvmain"><div class="ddvtop"><span class="ddvn">v' + it.v + '</span>' + badge + '</div>' +
      '<div class="ddvtime">' + esc(tstr) + ' · ' + fmtSize(it.size) + '</div></div>' +
      '<div class="ddvops"><button class="btn sm" data-ddview="' + esc(it.rel) + '">查看</button>' +
      '<a class="btn sm" href="#" data-dl="/api/download?path=' + encodeURIComponent(it.rel) + '">下载</a></div>' +
      '</div>';
  }).join('') : '<div class="ddsptext">这台设备还没有备份文件，点右上角「立即备份」采集一份</div>';

  const cfgBody = cur.text
    ? '<pre class="ddcfg">' + hlCfg(cur.text) + '</pre>' + (cur.truncated ? '<div class="ddtrunc">配置过长，只显示前 600 KB</div>' : '')
    : '<div class="ddsptext">还没有可显示的配置</div>';

  // 近 30 天变更趋势：一条柱子一天，绿柱向上=新增行，红柱向下=删除行
  const trend = (r.trend || []).slice(-14);
  const tmax = Math.max(1, ...trend.map((x) => Math.max(x.add, x.del)));
  const dchart = trend.length
    ? '<div class="dchart">' + trend.map((x) => {
      const mmdd = x.day.slice(4, 6) + '-' + x.day.slice(6, 8);
      const ha = Math.max(2, Math.round((x.add / tmax) * 38));
      const hd = Math.max(2, Math.round((x.del / tmax) * 38));
      return '<div class="dcol" title="' + x.day + '：新增 ' + x.add + ' 行、删除 ' + x.del + ' 行，共 ' + x.n + ' 次变更">' +
        '<div class="dcol-up"><i class="' + (x.add ? '' : 'zero') + '" style="height:' + ha + 'px"></i></div>' +
        '<div class="dcol-line"></div>' +
        '<div class="dcol-dn"><i class="' + (x.del ? '' : 'zero') + '" style="height:' + hd + 'px"></i></div>' +
        '<span class="dcol-d">' + mmdd + '</span></div>';
    }).join('') + '</div>'
    : '<div class="ddsptext">最近 30 天没有变更记录，或者还不够两个版本可以对比</div>';

  $('#app').innerHTML = head +
    '<div class="ddcols">' +
    '<div class="card"><div class="card-hd"><h3>版本时间轴</h3><span class="sub">仅展示最近 ' + Math.min(6, items.length) + ' 个</span></div>' +
    '<div class="ddtl">' + tl + '</div></div>' +
    '<div class="card"><div class="card-hd"><h3>当前配置 ' + (verName ? '(' + verName + ')' : '') + '</h3>' +
    '<div class="r">' + (cur.text ? '<span class="tag ok"><i></i>完整性校验通过</span>' : '') + '</div></div>' +
    '<div class="card-bd flush">' + cfgBody + '</div></div>' +
    '</div>' +
    '<div class="card ddttrend"><div class="card-hd"><h3>近 30 天变更趋势</h3>' +
    '<span class="sub">绿 = 新增行 · 红 = 删除行 · 越靠右越新</span>' +
    '<span class="ddt-sum">' +
    (trend.length ? trend.length + ' 天有变更 · 合计 <b class="up">+' + trend.reduce((s, x) => s + x.add, 0) +
      '</b> / <b class="dn">-' + trend.reduce((s, x) => s + x.del, 0) + '</b> 行' : '暂无变更') +
    '</span></div>' +
    '<div class="card-bd">' + dchart + '</div></div>';

  $('#ddBack').onclick = () => { S.ddId = ''; route('devices'); };   // 箭头才是「真的回列表」，之后点导航也是列表
  $('#ddEdit').onclick = () => editDevice(d.id);
  $('#ddConn').onclick = () => { S.devSel = d.id; route('console'); connect(d.id); };   // 进控制台同时直接建连，不用再点一次
  $('#ddTest').onclick = () => testDev(d.id);
  $('#ddBak').onclick = () => startBackup([d.id]);
  const dl = $('#ddDl');
  if (dl && cur.rel) dl.onclick = () => dlFile('/api/download?path=' + encodeURIComponent(cur.rel));
  const cmp = $('#ddCmp');
  if (cmp) cmp.onclick = () => ddPickCompare(items);
  $$('[data-ddview]').forEach((b) => b.onclick = () => viewFile(b.dataset.ddview));
  // 时间轴上点「配置变更 +N / -M」：直接拿这一版和上一版比，弹窗里绿=新增、红=删除
  $$('[data-ddtl]').forEach((b) => b.onclick = () => {
    const i = +b.dataset.ddtl;
    const nw = items[i], od = items[i + 1];
    if (!nw || !od) return toast('这一版没有上一版可比', 1);
    ddCompareDev(nw, od);
  });
}

/* 详情页的「版本对比」：先让用户自己挑两版（默认最近两版），再交给 ddCompareDev */
function ddPickCompare(items) {
  if (!items || items.length < 2) return toast('至少要有两个版本才能对比', 1);
  const ts = (s) => String(s || '').replace(/^\d{4}-/, '').slice(0, 11);   // 2026-12-07 21:58:27 → 12-07 21:58
  const opt = (cur) => items.map((it, i) => '<option value="' + i + '"' + (i === cur ? ' selected' : '') + '>' +
    'v' + it.v + ' · ' + esc(ts(it.mtime)) + ' · ' + fmtSize(it.size) + '</option>').join('');
  const m = modal(
    '<div class="cmpbox">' +
    '<div class="cmpcol"><div class="cmplab">旧版本 <span>对比基准</span></div>' +
    '<select class="sel" id="cmpA">' + opt(1) + '</select></div>' +
    '<div class="cmparw">→</div>' +
    '<div class="cmpcol"><div class="cmplab">新版本 <span>看改了哪些</span></div>' +
    '<select class="sel" id="cmpB">' + opt(0) + '</select></div>' +
    '</div><div class="cmp-tip" id="cmpTip"></div>',
    {
      title: '版本对比 · 选择版本',
      foot: '<button class="btn" data-x>取消</button><button class="btn primary" id="cmpGo">开始对比</button>',
    });
  const aEl = $('#cmpA', m), bEl = $('#cmpB', m), tip = $('#cmpTip', m), go = $('#cmpGo', m);
  const pick = () => {
    const ia = +aEl.value, ib = +bEl.value;
    if (ia === ib) return null;
    // items 是从新到旧排的：索引小的更新，用户怎么选都自动按「旧 → 新」比
    return { newer: items[Math.min(ia, ib)], older: items[Math.max(ia, ib)] };
  };
  const sync = () => {
    const p = pick();
    if (!p) {
      tip.innerHTML = '<span class="warn">两边选的是同一版，换一个版本再对比</span>';
      go.disabled = true;
      return;
    }
    go.disabled = false;
    // ±行数只有在「两版正好相邻」时才成立（它是某一版相对上一版的差异，跨版选不适用）
    const near = Math.abs(+aEl.value - +bEl.value) === 1;
    const chg = !near ? '<span class="cmpchg">跨多个版本对比</span>'
      : (p.newer.same === false
        ? '<b class="okt">+' + p.newer.add + '</b> / <b class="badt">-' + p.newer.del + '</b> 行'
        : '<span class="cmpchg">两版配置内容一致</span>');
    tip.innerHTML = '将对比 <span class="mono">v' + p.older.v + '</span><span class="cmpa">→</span><span class="mono">v' + p.newer.v + '</span>' +
      '<span class="cmpwhen">' + esc(ts(p.older.mtime)) + ' → ' + esc(ts(p.newer.mtime)) + '</span>' +
      (chg ? '<span class="cmpchg">' + chg + '</span>' : '');
  };
  aEl.onchange = sync;
  bEl.onchange = sync;
  sync();
  go.onclick = () => {
    const p = pick();
    if (!p) return;
    m.close();
    ddCompareDev(p.newer, p.older);
  };
}

/* 详情页的「版本对比」：ddCompareDev(新, 旧) 出对比表 */
async function ddCompareDev(a, b) {
  if (!a || !b) return toast('至少要有两个版本才能对比', 1);
  const qs = 'a=' + encodeURIComponent(b.rel) + '&b=' + encodeURIComponent(a.rel);
  const cache = {};
  const load = async (m) => {
    if (!cache[m]) cache[m] = await api('/api/diff?' + qs + (m === 'split' ? '&mode=split' : ''));
    return cache[m];
  };
  const mask = modal('<div id="ddCmpBody"></div>', { title: '配置变更 v' + b.v + ' → v' + a.v, wide: true, foot: '<button class="btn" data-x>关闭</button>' });
  const paint = async () => {
    const box = $('#ddCmpBody', mask);
    if (!box) return;
    box.innerHTML = '<div style="padding:18px;color:var(--muted);font-size:13px">正在对比…</div>';
    const d = await load(S.diffMode);
    if (!d.ok) { box.innerHTML = '<p class="help">' + esc(d.err || '对比失败') + '</p>'; return; }
    const seg = '<div class="seg" id="ddSeg">' +
      '<button data-m="merge" class="' + (S.diffMode === 'merge' ? 'on' : '') + '">合并对比</button>' +
      '<button data-m="split" class="' + (S.diffMode === 'split' ? 'on' : '') + '">分开对比</button></div>';
    const head = '<div style="display:flex;align-items:center;gap:10px;font-size:12.5px;color:var(--muted);margin-bottom:10px">' +
      '<span class="mono">v' + b.v + ' · ' + esc(b.mtime) + '</span><span>→</span><span class="mono">v' + a.v + ' · ' + esc(a.mtime) + '</span>' +
      '<span style="color:var(--ok)">+' + d.plus + '</span><span style="color:var(--bad)">-' + d.minus + '</span>' +
      '<span style="margin-left:auto"></span>' + diffLnChk() + seg + '</div>';
    box.innerHTML = head + diffBodyHtml(d, S.diffMode, 'v' + b.v, 'v' + a.v) +
      (d.truncated ? '<p class="help" style="margin-top:8px;color:var(--warn)">内容过长，仅显示前 4000 行</p>' : '');
    $$('#ddSeg button').forEach((btn) => {
      btn.onclick = () => { S.diffMode = btn.dataset.m; localStorage.setItem('diffmode', S.diffMode); paint(); };
    });
    bindDiffLn(paint);
    // 打开就定位到第一处变更，别让人在两百多行配置里自己翻
    if (d.plus || d.minus) {
      const wrap = box.querySelector('.dmerge') || box.querySelector('.dsplit');
      const hit = box.querySelector('.dm-add, .dm-del, .ds-add, .ds-del, .ds-chg');
      if (wrap && hit) {
        const r1 = hit.getBoundingClientRect(), r2 = wrap.getBoundingClientRect();
        wrap.scrollTop += (r1.top - r2.top) - wrap.clientHeight / 2 + r1.height / 2;
      }
    }
  };
  paint();
}

/* ------------------------------------------------ 口令 */

/* 口令改动的二次确认：把「旧 → 新」的长度摆出来，可疑特征红字列清 */
function askPwdChange(list, devName) {
  return new Promise((resolve) => {
    let done = false;
    const fin = (v) => { if (!done) { done = true; resolve(v); } };
    const risky = list.some((c) => (c.marks || []).length);
    const rows = list.map((c) => '<div class="pwchg' + ((c.marks || []).length ? ' risk' : '') + '">' +
      '<div class="pwchg-h"><b>' + esc(c.label) + '</b><span>' + esc(c.old || '未设置') +
      '<i>→</i>' + esc(c.newv || c.new || '') + '</span></div>' +
      ((c.marks || []).length ? '<div class="pwchg-m">' + c.marks.map(esc).join('、') + '</div>' : '') +
      '</div>').join('');
    const m = modal('<div class="pwchgbox">' + rows + '</div>' +
      '<p class="pwchg-p">' + (risky
        ? '这条口令不像设备上真正在用的那一条。填错不会当场报错，但下次备份会卡在<b>认证</b>这一步，而旧口令已经被覆盖、撤不回来。'
        : '旧口令会被新口令覆盖，撤不回来。') +
      (devName ? '<br>确认这是 <b class="pwchg-dev">' + esc(devName) + '</b> 上的正确口令吗？' : '') + '</p>',
      {
        title: risky ? '口令看起来不对，确认保存？' : '口令有改动，确认保存？',
        foot: '<button class="btn" data-x id="pcNo">再想想</button>' +
          '<button class="btn ' + (risky ? 'danger' : 'primary') + '" id="pcYes">确认保存</button>',
        onClose() { fin(false); },
      });
    m.querySelector('#pcNo').onclick = () => m.close();
    m.querySelector('#pcYes').onclick = () => { fin(true); m.close(); };
  });
}

/* 一列「查看」：输一次主密码，登录口令与二层密码一起显示，并且可以就地修改（15 秒无操作自动关） */
async function revealBoth(id) {
  const d = S.dev.find((x) => x.id === id) || {};
  if (!S.vault.setup) return toast('还没有设置口令保险柜主密码，请先到「设置」里设置', 1);
  const pw = await askPassword('查看 / 修改口令 · ' + (d.name || ''), '输一次主密码，登录口令与二层密码一起显示，可以直接改完保存。');
  if (pw == null) return;
  const enc = encodeURIComponent(pw);
  const [a, b] = await Promise.all([
    api('/api/pwds/reveal?kind=dev&id=' + id + '&pw=' + enc),
    api('/api/pwds/reveal?kind=dev2&id=' + id + '&pw=' + enc),
  ]);
  const wrong = (r) => /主密码/.test(String(r.msg || ''));
  if (wrong(a) || wrong(b)) return toast('主密码不正确', 1);
  const v1 = a.ok ? String(a.value || '') : '';
  const v2 = b.ok ? String(b.value || '') : '';
  const row = (label, sub, val, key) =>
    '<div class="pwv"><div class="pwv-k">' + label + '<i>' + sub + '</i></div>' +
    '<input class="pwv-in" id="' + key + '" spellcheck="false" autocomplete="off" value="' + esc(val) + '" placeholder="未设置，输入口令后保存">' +
    '<button class="btn sm" data-cp="' + key + '">复制</button></div>';
  /* 登录用户名跟口令放在一起改：设备是「用户名 + 口令」认证时才有这一行 */
  const uRow = d.auth === 'pass' ? '' :
    '<div class="pwv"><div class="pwv-k">登录用户名</div>' +
    '<input class="pwv-in" id="pu" spellcheck="false" autocomplete="off" value="' + esc(d.user || '') + '" placeholder="登录账号，例如 netadmin">' +
    '<span class="pwv-ghost"></span></div>';
  const m = modal('<div class="pwvbox">' +
    uRow +
    row('登录口令', d.auth === 'pass' ? '仅口令登录' : (d.user ? '账号 ' + esc(d.user) : ''), v1, 'pv1') +
    row('二层密码', 'enable / super', v2, 'pv2') +
    '</div><p class="help" style="margin-top:10px;font-size:12px;color:var(--muted)">用户名、口令都能就地改，改完点「保存」；口令栏留空表示清除该项。15 秒不动自动关闭。</p>',
    {
      title: (d.name || '设备') + ' · 账号与口令',
      foot: '<button class="btn" data-x>关闭</button><button class="btn primary" id="pSave">保存</button>',
    });
  let timer = null, closed = false;
  const arm = () => {
    if (closed) return;
    clearTimeout(timer);
    timer = setTimeout(() => { if (m.isConnected) m.close(); }, 15000);
  };
  const keep = () => { closed = true; clearTimeout(timer); };
  ['pv1', 'pv2', 'pu'].forEach((k) => {
    const el = $('#' + k, m);
    if (el) {
      el.addEventListener('input', keep);          // 一开始改动就不再自动关闭
      el.addEventListener('focus', keep);
    }
  });
  m.querySelectorAll('[data-cp]').forEach((btn) => {
    btn.onclick = () => {
      const el = $('#' + btn.dataset.cp, m);
      const val = el ? el.value : '';
      if (!val) return toast('这一栏是空的', 1);
      navigator.clipboard.writeText(val);
      toast('已复制');
    };
  });
  $('#pSave', m).onclick = async () => {
    keep();
    const n1 = $('#pv1', m).value, n2 = $('#pv2', m).value;
    const uEl = $('#pu', m);
    const nu = uEl ? uEl.value.trim() : '';
    const nameChanged = !!uEl && nu !== String(d.user || '');
    if (nameChanged && !nu) return toast('登录用户名不能为空', 1);
    const chks = [];
    if (n1 !== v1) chks.push({ kind: 'dev', label: '登录口令', pw: n1, old: v1 ? v1.length + ' 位' : '未设置', newv: n1 ? n1.length + ' 位' : '清空' });
    if (n2 !== v2) chks.push({ kind: 'dev2', label: '二层密码', pw: n2, old: v2 ? v2.length + ' 位' : '未设置', newv: n2 ? n2.length + ' 位' : '清空' });
    if (!chks.length && !nameChanged) { m.close(); return toast('没有改动'); }
    /* 口令一改就回不去：先把长度变化与可疑特征摆出来，确认了才写 */
    if (chks.length) {
      const dry = await Promise.all(chks.map((c) => api('/api/pwds/set', { kind: c.kind, id, pw: c.pw, dry: true })));
      const pend = [];
      dry.forEach((r, i) => {
        if (r && r.needConfirm && r.chg) pend.push(Object.assign({}, chks[i], r.chg, { pw: chks[i].pw, label: r.chg.label || chks[i].label }));
      });
      if (pend.length && !(await askPwdChange(pend, d.name || d.ip))) return;
    }
    if (nameChanged) {
      const rr = await api('/api/devices/save', { device: Object.assign({}, d, { user: nu }) });
      if (!rr.ok) return toast(rr.err || '用户名保存失败', 1);
    }
    await Promise.all(chks.map((c) => api('/api/pwds/set', { kind: c.kind, id, pw: c.pw, confirm: true })));
    m.close();
    toast(nameChanged && chks.length ? '用户名与口令已保存' : nameChanged ? '用户名已保存' : '口令已保存');
    await refresh();
    if (S.route === 'devdetail') viewDevDetail(); else if (S.route === 'devices') { $('tbody').innerHTML = devRows(); bindDev(); pickSync(); }
  };
  arm();
}

async function revealPwd(kind, id) {
  const two = kind === 'dev2';
  const pw = await askPassword(two ? '查看二层密码' : '查看登录口令', '需校验主密码，口令明文仅显示 15 秒。');
  if (pw == null) return;
  const r = await api('/api/pwds/reveal?kind=' + kind + '&id=' + id + '&pw=' + encodeURIComponent(pw));
  if (!r.ok) return toast(r.msg || '主密码不正确', 1);
  const m = modal('<div style="font-family:var(--mono);font-size:16px;background:#0d1a2b;color:#d9ecff;padding:16px;border-radius:8px;word-break:break-all">' + esc(r.value) + '</div>' +
    '<p class="help" style="margin-top:10px;font-size:12px;color:var(--muted)">15 秒后自动关闭</p>',
    { title: two ? '二层密码（enable / super）' : '登录口令', foot: '<button class="btn" id="cp">复 制</button><button class="btn" data-x>关闭</button>' });
  $('#cp', m).onclick = () => { navigator.clipboard.writeText(r.value); toast('已复制'); };
  setTimeout(() => { if (m.isConnected) m.close(); }, 15000);
}

async function setPwd(kind, id) {
  const ok = await ensureUnlocked();
  if (!ok) return;
  const two = kind === 'dev2';
  modal('<div class="field" style="margin-top:0"><label>' + (two ? '二层密码（enable / super）' : '登录口令') + '</label><input id="np" type="password" placeholder="' + (two ? '思科/锐捷为 enable 密码，华为/华三为 super 密码' : '输入新的登录口令') + '"></div>' +
    '<p class="help" style="margin-top:10px;font-size:12px;color:var(--muted)">留空表示清除；AES-256-GCM 加密后写入本机 data 目录，导出表格不含明文。</p>',
    {
      title: two ? '设置二层密码' : '设置登录口令',
      foot: '<button class="btn" data-x>取消</button><button class="btn primary" id="pOk">保存</button>',
      onOpen(mask) {
        $('#np', mask).focus();
        $('#pOk', mask).onclick = async () => {
          const val = $('#np', mask).value;
          const chk = await api('/api/pwds/set', { kind, id, pw: val, dry: true });
          if (chk && chk.needConfirm && chk.chg) {
            const dev = S.dev.find((x) => x.id === id) || {};
            if (!(await askPwdChange([Object.assign({}, chk.chg, { pw: val })], dev.name || dev.ip))) return;
          }
          const r = await api('/api/pwds/set', { kind, id, pw: val, confirm: true });
          mask.close();
          toast(r.ok ? '已保存' : r.msg, !r.ok);
          if (r.ok) refresh();
        };
      },
    });
}

async function ensureUnlocked() {
  if (S.vault.unlocked) return true;
  if (!S.vault.setup) {
    setupVault();
    toast('请先创建主密码，完成后重试');
    return false;
  }
  const pw = await askPassword('解锁保险柜', '输入主密码以解锁口令保险柜。');
  if (!pw) return false;
  const r = await api('/api/vault/unlock', { pw });
  if (!r.ok) { toast(r.msg, 1); return false; }
  await refresh();
  return true;
}

async function doLock() {
  if (!S.vault.setup) { setupVault(); return; }
  if (S.vault.unlocked) {
    await api('/api/vault/lock', {});
    toast('保险柜已锁定');
  } else {
    const ok = await ensureUnlocked();      // 弹主密码 → /api/vault/unlock → refresh
    if (!ok) return;
    toast('保险柜已解锁');
  }
  refresh();
  syncLockBtn();
}

/* 顶栏那颗按钮跟着柜子状态换文案：锁着显示「解锁保险柜」，解锁后显示「锁定保险柜」 */
function syncLockBtn() {
  const b = document.getElementById('btnLock');
  if (!b) return;
  const v = S.vault || {};
  if (!v.setup) {
    b.textContent = '设置主密码';
    b.title = '还没有主密码，点这里创建';
    return;
  }
  if (v.unlocked) {
    b.textContent = '锁定保险柜';
    b.title = '锁定口令保险柜（查看口令、远程控制台要重新输主密码；定时备份不受影响）';
  } else {
    b.textContent = '解锁保险柜';
    b.title = '输入主密码解锁口令保险柜（连接测试不用解锁，查看口令和远程控制台才要）';
  }
}

/* ------------------------------------------------ 控制台 */
/* ------------------------------------------------ 控制台侧栏：目录 / AI / 翻译 */
function sidePanel(cur) {
  const sd = S.side;
  if (!sd.open) {
    /* v2.10.24：手机上折叠态给一条「设备目录 · N 台」的整条按钮，点一下才展开，
       不再把左侧那四个小图标竖着摆在终端旁边占地方 */
    if (isMob()) {
      return '<div class="cs-side mini mob">' +
        '<button class="smob-dir" data-side="tab" data-tab="tree">' +
        '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3.4 7c0-.86.7-1.56 1.56-1.56h3.5l1.86 2.03h8.06c.86 0 1.56.7 1.56 1.56v8.6c0 .86-.7 1.56-1.56 1.56H4.96c-.86 0-1.56-.7-1.56-1.56V7z"/></svg>' +
        '<span>设备目录</span><span class="n">' + (S.dev.length || 0) + ' 台</span>' +
        '<span class="cv"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 9l6 6 6-6"/></svg></span></button>' +
        '<button class="srail" data-side="tab" data-tab="ai" title="AI 助手">AI</button>' +
        '<button class="srail" data-side="tab" data-tab="tr" title="回显翻译">译</button></div>';
    }
    return '<div class="cs-side mini">' +
      '<button class="srail" data-side="open" title="展开侧栏">»</button>' +
      '<button class="srail" data-side="tab" data-tab="tree" title="设备目录">▤</button>' +
      '<button class="srail" data-side="tab" data-tab="ai" title="AI 助手">AI</button>' +
      '<button class="srail" data-side="tab" data-tab="tr" title="回显翻译">译</button></div>';
  }
  const tab = sd.tab;
  const body = tab === 'ai' ? aiInner(cur) : tab === 'tr' ? trView() : treeView();
  return '<div class="cs-side"><div class="cs-tabs">' +
    '<button class="' + (tab === 'tree' ? 'on' : '') + '" data-side="tab" data-tab="tree">目录</button>' +
    '<button class="' + (tab === 'ai' ? 'on' : '') + '" data-side="tab" data-tab="ai">AI</button>' +
    '<button class="' + (tab === 'tr' ? 'on' : '') + '" data-side="tab" data-tab="tr">翻译</button>' +
    '<button class="cs-fold" data-side="close" title="收起侧栏">«</button></div>' + body + '</div>';
}

/* v2.10.1：目录折叠箭头改成细描边 SVG chevron（展开时旋转 90°），不再用 ▸ / ▾ 字符 */
function carSvg(open) {
  const d = open
    ? '<path d="M3.4 9.2h17.2l-1.55 8.1c-.12.62-.66 1.06-1.29 1.06H5.66c-.63 0-1.17-.44-1.29-1.06L2.8 9.2z"/>' +
      '<path d="M3.4 9.2V7c0-.86.7-1.56 1.56-1.56h3.5l1.86 2.03h8.06c.86 0 1.56.7 1.56 1.56v.17"/>'
    : '<path d="M3.4 7c0-.86.7-1.56 1.56-1.56h3.5l1.86 2.03h8.06c.86 0 1.56.7 1.56 1.56v8.6c0 .86-.7 1.56-1.56 1.56H4.96c-.86 0-1.56-.7-1.56-1.56V7z"/>';
  return '<span class="car' + (open ? ' open' : '') + '">' +
    '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" ' +
    'stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + d + '</svg></span>';
}

function treeView() {
  const q = (S.side.q || '').toLowerCase();
  let list = S.dev.slice();
  if (q) list = list.filter((d) => (d.name + ' ' + d.ip + ' ' + (d.lv1 || '') + ' ' + (d.lv2 || '') + ' ' + (d.group || '') + ' ' + (d.vendor || '')).toLowerCase().includes(q));
  const head = '<div class="cs-srch cs-srch2"><input id="treeQ" placeholder="搜设备名 / IP，回车直连" value="' + esc(S.side.q || '') + '">' +
    '<button class="btn sm primary" id="treeGo" title="连接左边选中的设备">连接</button></div>';
  if (!list.length) {
    return head + '<div class="tree" style="padding:18px 12px;color:var(--muted);font-size:12.5px;line-height:1.9">没有匹配「' + esc(S.side.q || '') + '」的设备<br><span style="font-size:11.5px">在顶栏 IP 直连可直接开会话</span></div>';
  }
  const cur = S.sess && S.sess.id;
  const topen = S.side.topen || (S.side.topen = {});
  const openFor = (k) => (q ? true : topen[k] === true);   // 搜索时一律展开；每一级默认折叠（电脑端、手机端一致）
  const rank = (k) => (k === '未分类' || k === '未分组' ? 1 : 0);
  const sk = (arr) => arr.sort((a, b) => rank(a) - rank(b) || a.localeCompare(b, 'zh'));

  // 五级目录：全部目录 → 一级目录 → 二级目录 → 分组 → 设备
  const t = new Map();
  list.forEach((d) => {
    const a = d.lv1 || '未分类', b = d.lv2 || '未分类', c = d.group || '未分组';
    if (!t.has(a)) t.set(a, new Map());
    const m2 = t.get(a);
    if (!m2.has(b)) m2.set(b, new Map());
    const m3 = m2.get(b);
    if (!m3.has(c)) m3.set(c, []);
    m3.get(c).push(d);
  });
  const cntOf = (m) => sk([...m.keys()]).reduce((s, k) => {
    const v = m.get(k);
    return s + (v instanceof Map ? cntOf(v) : v.length);
  }, 0);
  const pad = (depth) => 6 + depth * 12;
  const rowHd = (key, name, n, depth) => '<div class="tgh d' + depth + '" style="padding-left:' + pad(depth) + 'px" data-tree="' + esc(key) + '">' +
    carSvg(openFor(key)) + '<span class="gn">' + esc(name) + '</span>' +
    '<span class="cnt">' + n + '</span></div>';
  /* v2.10.0：设备名在上、IP 居下一行，右侧直接给「连接」按钮；单击只选中，不用再双击 */
  const devRow = (d) => '<div class="tdev' + (cur === d.id ? ' on' : '') + '" style="padding-left:' + pad(4) + 'px" data-pick="' + d.id + '" title="单击选中，点右侧「连接」或双击都能开会话">' +
    '<span class="sd" style="background:' + (cur === d.id ? '#12a06a' : '#bccbd8') + '"></span>' +
    '<span class="nmw"><span class="nm">' + esc(d.name) + '</span><span class="ipa">' + esc(d.ip) + '</span></span>' +
    (cur === d.id ? '<span class="live">会话</span>' : '') +
    '<button class="tdgo" data-go="' + d.id + '" title="连接这台设备">' + (cur === d.id ? '重连' : '连接') + '</button></div>';

  const l1 = sk([...t.keys()]).map((a) => {
    const m2 = t.get(a);
    const k1 = 'L1\u0001' + a;
    const inner2 = sk([...m2.keys()]).map((b) => {
      const m3 = m2.get(b);
      const k2 = 'L2\u0001' + a + '\u0001' + b;
      const inner3 = sk([...m3.keys()]).map((c) => {
        const arr = m3.get(c);
        const k3 = 'G\u0001' + a + '\u0001' + b + '\u0001' + c;
        return rowHd(k3, c, arr.length, 3) + (openFor(k3) ? '<div class="tgi">' + arr.map(devRow).join('') + '</div>' : '');
      }).join('');
      return rowHd(k2, b, cntOf(m3), 2) + (openFor(k2) ? '<div class="tgi">' + inner3 + '</div>' : '');
    }).join('');
    return rowHd(k1, a, cntOf(m2), 1) + (openFor(k1) ? '<div class="tgi">' + inner2 + '</div>' : '');
  }).join('');

  const rootOpen = q ? true : topen.ROOT === true;
  /* v2.10.29：电脑端与手机端统一——每一级目录各自默认折叠，点一层只展开一层，
     设备行要展开到最末一层分组才出现；下面这行小字告诉用户点文件夹是干这个的 */
  return head + '<div class="tree"><div class="tgrp">' + rowHd('ROOT', S.lvName.root, list.length, 0) +
    (rootOpen ? '<div class="tgi">' + l1 + '</div>' : '') +
    '<div class="tfhint">点文件夹逐级展开，点连接后目录保持不动</div>' + '</div></div>';
}

function aiInner(cur) {
  const a = S.ai;
  const ai = S.aiCfg || {};
  const ctx = (cur ? esc(cur.name) + ' · ' + esc((cur.proto || 'ssh').toUpperCase()) + '/' + (cur.port || '') : '未选设备') +
    ' · 已记录 ' + (S.termBuf ? S.termBuf.split('\n').length : 0) + ' 行';
  const mode = ai.hasKey && ai.online !== false
    ? '<b class="mode" style="color:#12a06a">豆包在线</b>'
    : '<b class="mode" style="color:#b4791a">本地规则</b><i>' + (ai.online === false ? '在线已关' : '未填 Key') + '</i>';
  const msgs = a.msgs.length ? a.msgs.map((m) => m.role === 'u'
    ? '<div class="ai-msg u"><div class="bub">' + esc(m.text) + '</div></div>'
    : '<div class="ai-msg a"><div class="bub">' + fmtAI(m.text) +
      (m.note ? '<div class="ai-warn">' + esc(m.note) + '</div>' : '') +
      (m.script ? '<div class="ai-code">' + esc(m.script) + '</div><button class="btn sm" data-aiins="' + esc(m.script) + '">插入批量下发</button>' : '') +
      (m.model ? '<div class="ai-tag">' + esc(m.model) + '</div>' : '') +
      '</div></div>').join('')
    : '<div class="ai-msg a"><div class="bub">你好，我已读取当前会话上下文（' + ctx + '）。可以帮你解读回显、生成配置脚本、排查连不上或认证失败的问题。</div></div>';
  const chips = ['分析当前输出', '生成批量配置脚本', '认证失败怎么排查', '改过端口的设备怎么连'];
  return '<div class="ai-body"><div class="ai-ctx">' + mode + '<span>' + ctx + '</span></div>' +
    '<div class="ai-msgs" id="aiMsgs">' + msgs + '</div>' +
    '<div class="ai-chips">' + chips.map((c) => '<button data-chip="' + esc(c) + '">' + esc(c) + '</button>').join('') + '</div>' +
    '<div class="ai-in"><input id="aiInput" placeholder="问点什么，例如：GE0/0/8 起不来" autocomplete="off">' +
    '<button class="btn sm primary" id="aiGo">发送</button></div>' +
    '<p class="ai-foot">' + (ai.hasKey && ai.online !== false
      ? '由豆包在线模型回答，会把当前设备信息与最近回显一并发送。'
      : '未配置 API Key 时用本地规则应答；到「设置 → AI 助手」填入豆包 API Key 即切换在线模型。') + '</p></div>';
}

function fmtAI(t) {
  // 把 ```代码块``` 单独成块，其余保持换行
  const s = String(t || '');
  const parts = s.split(/```[a-zA-Z]*\n?/);
  if (parts.length === 1) return esc(s).replace(/\n/g, '<br>');
  let out = '';
  parts.forEach((p, i) => {
    if (!p) return;
    out += i % 2 ? '<div class="ai-code">' + esc(p.replace(/\n+$/, '')) + '</div>'
      : esc(p).replace(/\n/g, '<br>');
  });
  return out;
}

async function aiSend(text, cur) {
  const q = String(text || '').trim();
  if (!q) return;
  S.ai.msgs.push({ role: 'u', text: q });
  if (S.ai.msgs.length > 16) S.ai.msgs.shift();
  const ctx = (S.termBuf || '').split('\n').slice(-(S.aiCfg && S.aiCfg.ctx ? Math.min(S.aiCfg.ctx, 120) : 30)).join('\n');
  const r = await api('/api/ai', { q, id: cur && cur.id !== '__direct' ? cur.id : '', ctx });
  S.ai.msgs.push({ role: 'a', text: r.text || '（无应答）', script: r.script || '',
                   note: r.note || '', model: r.model || '' });
  if (S.ai.msgs.length > 16) S.ai.msgs.shift();
  S.side.tab = 'ai';
  viewConsole();
  const box = $('#aiMsgs'); if (box) box.scrollTop = box.scrollHeight;
}

function trView() {
  const t = S.tr;
  return '<div class="tr-body">' +
    '<div class="tr-row"><select class="sel" id="trDir" style="height:30px;flex:1">' +
    [['auto', '自动识别方向'], ['en2zh', '英 → 中'], ['zh2en', '中 → 英']].map((o) =>
      '<option value="' + o[0] + '"' + (t.dir === o[0] ? ' selected' : '') + '>' + o[1] + '</option>').join('') +
    '</select><button class="btn sm" id="trFill" title="取当前会话最后几行回显">取回显</button></div>' +
    '<textarea class="tr-src" id="trSrc" spellcheck="false" placeholder="粘贴设备回显、日志或告警；也可写中文说明转英文">' + esc(t.src) + '</textarea>' +
    '<div class="tr-row"><button class="btn sm primary" id="trRun">翻译</button><button class="btn sm" id="trClear">清空</button>' +
    '<button class="btn sm" id="trCopy">复制</button></div>' +
    '<div class="tr-out" id="trOut">' + (t.pairs && t.pairs.length
      ? '<div class="tr-lab">' + esc(t.note) + '</div>' + trPairsHtml(t.pairs)
      : '<div class="tr-empty">译文显示在这里，左右逐行对照。<br><span style="font-size:11.5px;color:var(--muted)">先「取回显」或粘贴回显，再点翻译：命令、配置项、告警提示分别按整句翻译，行数与原文一致。</span></div>') +
    '</div></div>';
}

function trPairsHtml(pairs) {
  return '<div class="tr-pairs">' + pairs.map((p) => {
    const kind = p.kind || 'keep';
    const left = p.src || '';
    const right = p.dst || '';
    // 译文与原文一致（如接口名、纯数字行）时不再重复显示，避免一半是废话
    if (!right || right === left) {
      return '<div class="tr-line k-same"><span class="tr-b">' + esc(left || ' ') + '</span></div>';
    }
    return '<div class="tr-line k-' + esc(kind) + '"><span class="tr-a">' + esc(left) +
      '</span><span class="tr-b">' + esc(right) + '</span></div>';
  }).join('') + '</div>';
}

async function trRun() {
  const ta = $('#trSrc'), sel = $('#trDir');
  S.tr.src = ta ? ta.value : '';
  S.tr.dir = sel ? sel.value : 'auto';
  const btn = $('#trRun');
  if (btn) { btn.disabled = true; btn.textContent = '翻译中…'; }
  const r = await api('/api/translate', { text: S.tr.src, dir: S.tr.dir });
  S.tr.out = r.out || '';
  S.tr.note = r.note || '';
  S.tr.pairs = r.pairs || [];
  viewConsole();
  const box = $('#trOut'); if (box) box.scrollTop = 0;
}

function bindSide(cur) {
  const sd = S.side;
  $$('[data-side]').forEach((b) => b.onclick = () => {
    const a = b.dataset.side;
    if (a === 'open') { sd.open = true; }
    else if (a === 'close') { sd.open = false; }
    else if (a === 'tab') { sd.tab = b.dataset.tab; sd.open = true; }
    /* v2.10.29：电脑端也按手机端规则——切回「目录」页签即恢复每级折叠 */
    if (a === 'tab' && b.dataset.tab === 'tree') sd.topen = {};
    viewConsole();
  });
  const q = $('#treeQ');
  if (q) {
    /* 停手 200ms 再整页重绘：连打时不再每敲一下重建一次目录树和终端 */
    q.oninput = debounce(() => {
      sd.q = q.value; viewConsole();
      const n = $('#treeQ'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); }
    }, 200);
    q.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); jumpConnect(q.value); } };
  }
  const tg = $('#treeGo');
  if (tg) tg.onclick = () => {
    const d = S.dev.find((x) => x.id === S.devSel) || S.dev[0];
    if (!d) return toast('目录里先选一台设备', 1);
    connect(d.id);
  };
  $$('[data-tree]').forEach((el) => el.onclick = (e) => {
    e.preventDefault();
    /* 手指一抬会不会顺手把键盘叫出来，交给下面的「按下就在终端里」判断 */
    const k = el.dataset.tree;
    const tp = S.side.topen || (S.side.topen = {});
    /* 每一级默认折叠 → 点一下只展开这一级（电脑端、手机端一致，v2.10.29） */
    tp[k] = tp[k] !== true;
    {
      /* 展开下一级时，把同一层已经展开过的兄弟收掉，屏上永远只有一条路，不会越点越长 */
      const pre = String(k).split('\u0001')[0];
      Object.keys(tp).forEach((x) => {
        if (x === k || x === 'ROOT') return;
        if (String(x).indexOf('\u0001') < 0) return;
        const lv = String(x).split('\u0001')[0];
        if (lv === pre) tp[x] = false;
      });
    }
    viewConsole();
  });
  $$('[data-pick]').forEach((el) => {
    el.onclick = () => {
      const d = S.dev.find((x) => x.id === el.dataset.pick);
      if (!d) return;
      S.devSel = d.id;
      $$('[data-pick]').forEach((x) => x.classList.toggle('on', x === el));
      // 单击只改「待连接对象」：终端标题仍显示当前会话/标签的设备名，不能跟着点谁变谁
      // 快捷命令也跟着当前会话走，免得拿别的厂商命令往这台设备上打
      const curDev = (S.sess && S.sess.id !== '__direct' ? S.dev.find((x) => x.id === S.sess.id) : null) || d;
      paintQuick(curDev);
    };
    // 双击仍然直连（电脑端老习惯留着）；手机上一律用行尾的「连接」按钮
    el.ondblclick = () => connect(el.dataset.pick);
  });
  $$('[data-go]').forEach((b) => {
    b.onclick = (e) => {
      e.preventDefault(); e.stopPropagation();
      /* v2.10.28：用户要求点「连接」后目录不再自动收回——保持当前展开的层级，方便接着点下一台 */
      connect(b.dataset.go);
    };
    b.onpointerdown = (e) => e.stopPropagation();
  });
  const aiGo = $('#aiGo'), aiIn = $('#aiInput');
  if (aiGo) aiGo.onclick = () => aiSend(aiIn.value, cur);
  if (aiIn) aiIn.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); aiSend(aiIn.value, cur); } };
  $$('[data-chip]').forEach((b) => b.onclick = () => aiSend(b.dataset.chip, cur));
  $$('[data-aiins]').forEach((b) => b.onclick = () => { S.batchSeed = b.dataset.aiins; batchDispatch(); });
  const trRunBtn = $('#trRun');
  if (trRunBtn) trRunBtn.onclick = () => trRun();
  const trFill = $('#trFill');
  if (trFill) trFill.onclick = () => {
    // 取最后 40 行真实回显，去掉本程序自己插的系统提示
    const all = String(S.termBuf || '').split('\n')
      .filter((l) => !/^\[.*\]$/.test(l.trim()))
      .slice(-40);
    const txt = all.join('\n');
    if (!txt.trim()) return toast('当前会话还没有回显', 1);
    S.tr.src = txt; S.tr.dir = 'auto'; S.tr.pairs = []; S.tr.out = ''; S.tr.note = '';
    viewConsole();
  };
  const trClear = $('#trClear');
  if (trClear) trClear.onclick = () => { S.tr = { src: '', out: '', note: '', dir: 'auto', pairs: [] }; viewConsole(); };
  const trCopy = $('#trCopy');
  if (trCopy) trCopy.onclick = () => {
    const txt = (S.tr.pairs && S.tr.pairs.length)
      ? S.tr.pairs.map((p) => p.dst || '').join('\n') : S.tr.out;
    if (!txt) return toast('还没有译文', 1);
    navigator.clipboard.writeText(txt).then(() => toast('译文已复制'), () => toast('复制失败，请手动选择', 1));
  };
}

function consoleBar(cur) {
  // v2.9.3：原来的顶部工具栏（IP 直连 / 设备下拉 / 连接 / 关闭会话 / 批量下发）已拆开——
  // 连接放进左侧目录搜索框旁，IP 直连与批量下发放右侧栏，关闭会话进终端卡片标题栏
  return '';
}

/* 终端内联命令行：没有输入框，终端自己接收键盘
   采用「流式行」模型：S.curLine 是设备还没换行的那一行（通常是提示符），
   本机输入的字符接在它后面显示，避免提示符和命令各占一行、行间多空行 */
function liveLine() {
  return '<div class="l live" id="live"><span class="curline" id="curline">' + esc(S.curLine || '') +
    '</span><span class="typed" id="typed">' + esc(S.cmdBuf || '') + '</span><i class="caret" id="caret"></i></div>';
}

function paintLive() {
  const cl = $('#curline');
  if (cl) cl.textContent = S.curLine || '';
  const ty = $('#typed');
  if (ty) ty.textContent = S.cmdBuf || '';
  const t = $('#term');
  if (t) t.scrollTop = t.scrollHeight;
}

function unLive(html) {
  return String(html || '').replace(/<div class="l live"[^>]*>[\s\S]*?<\/div>/, '');
}

function termSet(html) {
  const t = $('#term');
  if (!t) return;
  S.curLine = ''; S.curCol = 0; S.lastBlank = false; S.paging = false;
  t.innerHTML = unLive(html) + liveLine();
  focusCmd();
}

function termAdd(html) {
  const t = $('#term');
  if (!t) return;
  const live = $('#live', t);
  const box = document.createElement('div');
  box.innerHTML = html;
  const nodes = Array.from(box.childNodes);
  nodes.forEach((n) => t.insertBefore(n, live));
  t.scrollTop = t.scrollHeight;
}

/* 用 termBuf 重建终端（切标签、恢复会话时用）：直接按同样的终端语义重放 */
function termRestore() {
  const t = $('#term');
  if (!t) return;
  const buf = String(S.termBuf || '');
  S.termBuf = ''; S.curLine = ''; S.curCol = 0; S.lastBlank = false; S.paging = false;
  t.innerHTML = liveLine();
  if (buf) appendTerm(buf);
  S.cmdBuf = '';
  focusCmd();
}

function focusCmd() {
  const t = $('#term');
  if (!t) return;
  // 手机上真正的输入焦点在隐形输入框 #imeIn 上：以前这里一律 focus 终端 div，
  // 每发完一条命令、每次重画都会把焦点从输入框抢走，安卓软键盘立刻收起（「输入一次命令键盘就退出来」）
  if (isMob()) {
    const mi = $('#imeIn');
    if (mi) {
      try { mi.focus({ preventScroll: true }); } catch (_) { try { mi.focus(); } catch (x) { /* 忽略 */ } }
      const c0 = $('#caret');
      if (c0) c0.classList.add('on');
      t.scrollTop = t.scrollHeight;
      return;
    }
  }
  t.setAttribute('tabindex', '0');
  try { t.focus({ preventScroll: true }); } catch (_) { t.focus(); }
  const c = $('#caret');
  if (c) c.classList.add('on');
  t.scrollTop = t.scrollHeight;
}

function sendRaw(data) {
  if (!S.sess || !S.sess.alive || !data) return;
  // 按键是一个一个下发的，必须排队串行发，否则并发请求到服务端会乱序（会出现 vresion 这种字母互换）
  const q = S.rawQ || (S.rawQ = []);
  q.push(data);
  if (S.rawBusy) return;
  S.rawBusy = true;
  const drain = async () => {
    while (q.length) {
      const d = q.shift();
      try { await api('/api/session/raw', { sid: S.sess.sid, data: d, record: S.record }); } catch (e) { /* 会话断了由轮询兜底 */ }
    }
    S.rawBusy = false;
  };
  drain();
}

/* 识别设备分页提示（华为/锐捷 ---- More ----、思科 --More--、H3C ---- More ----）
   设备常在提示后跟 CR、空格或退格擦除，所以取“最后一行非空文本”再匹配，不要求整段以它结尾 */
const MORE_RE = /(?:^|[\s<>()\-])more[\s\-<>()]*$/i;
function moreOnScreen() {
  const raw = String(S.termBuf || '').slice(-600)
    .replace(/\x1b\[[0-9;?]*[A-Za-z]/g, '')
    .replace(/[\x00-\x08\x0b-\x1f]/g, '');
  const lines = raw.split('\n');
  for (let i = lines.length - 1; i >= 0; i--) {
    const ln = (lines[i] || '').trim();
    if (ln) return ln.length <= 60 && MORE_RE.test(ln);
  }
  return false;
}
function detectPaging() {
  const on = moreOnScreen();
  if (on && !S.paging) {
    S.paging = true;
    if (!S.pagingTip) { S.pagingTip = true; toast('分页中：空格 下一页 · 回车 下一行 · q 退出分页'); }
  } else if (!on) {
    S.paging = false;
  }
  document.body.classList.toggle('paging', !!S.paging);   // 手机端把「空格」键点亮，一眼知道在翻页
}

/* ================================================================
   v2.9.88 手机端控制台输入
   物理键盘走 consoleKey（keydown）；手机软键盘几乎不产生 keydown，
   所以另开一条通道：隐形输入框（input / composition 事件）+ 一行功能键
   ================================================================ */
/* v2.9.99 手机键条：按「设置里勾过的键」渲染，默认就是原来那 12 个键；最后一个齿轮是键条设置入口 */
const MKEY_CAT = [
  ['esc', 'Esc', '退出分页 / 取消当前输入'],
  ['tab', 'Tab', '命令补全'],
  ['cc', '^C', '中断当前输出（Ctrl+C）'],
  ['cd', '^D', '发送 EOT（Ctrl+D 退出 / 注销）'],
  ['cz', '^Z', 'Ctrl+Z 挂起回提示符'],
  ['ca', '^A', 'Ctrl+A 行首'],
  ['ce', '^E', 'Ctrl+E 行尾'],
  ['cl', '^L', 'Ctrl+L 清屏'],
  ['cw', '^W', 'Ctrl+W 删一个词'],
  ['cr', '^R', 'Ctrl+R 重画当前行'],
  ['up', '↑', '上一条历史命令'],
  ['dn', '↓', '下一条历史命令'],
  ['left', '←', '光标左移'],
  ['right', '→', '光标右移'],
  ['pu', 'Pg↑', '上一屏'],
  ['pd', 'Pg↓', '下一屏'],
  ['sp', '空格', '分页下一页'],
  ['q', 'q', '退出分页'],
  ['en', '回车', '直接执行 / 空行'],
  ['del', 'Del', '删一个字符'],
  ['home', 'Home', '行首'],
  ['end', 'End', '行尾'],
];
const MKEY_DEF = ['esc', 'tab', 'cc', 'up', 'dn', 'sp', 'q', 'left', 'right', 'pu', 'pd', 'cd'];
function mkeyIds() {
  try {
    const raw = JSON.parse(localStorage.getItem('cbc_mkeys') || 'null');
    if (Array.isArray(raw) && raw.length) {
      const ok = raw.filter((k) => MKEY_CAT.some((x) => x[0] === k));
      if (ok.length) return ok;
    }
  } catch (e) { /* 忽略 */ }
  return MKEY_DEF.slice();
}
function mobKeysHtml() {
  const ids = mkeyIds();
  const btn = (id) => {
    const it = MKEY_CAT.find((x) => x[0] === id);
    if (!it) return '';
    return '<button class="mk' + (it[1].length > 2 ? ' k-w' : '') + '" data-mk="' + it[0] +
      '" title="' + it[2] + '">' + it[1] + '</button>';
  };
  return ids.map(btn).join('') + '<button class="mk k-w" data-mk="kbcfg" title="键条设置：加组合键、增减按键">⚙</button>';
}

function imeNoSess() {
  if (S.reconnBusy) return toast('正在自动重连，稍等一下…');
  toast('还没连上设备，先在左边目录里选一台点「连接」', 1);
}

function imeSend(ch) {
  if (!S.sess || !S.sess.alive) { imeNoSess(); return; }
  // 分页提示只认后端状态 S.paging；以前这里还看 moreOnScreen()，只要回滚里还留着
  // 「-- More --」字样就把每个键都吞掉，表现就是「虚拟键盘点了没反应」
  if (S.paging) {
    if (ch === ' ') {
      S.paging = false;
      S.curLine = String(S.curLine || '').replace(/[\s\-<>()]*more[\s\-<>()]*$/i, '');
      S.cmdBuf = ''; paintLive(); sendRaw(' '); return;
    }
    if (ch === 'q' || ch === 'Q') { S.paging = false; sendRaw('q'); return; }
    if (ch === '\r') { S.paging = false; sendRaw('\r'); return; }
    S.paging = false;                     // 其它字符：当成提示已过时，接着正常输入
  }
  if (S.devLine) { sendRaw(ch); return; }
  if (ch === '?') {
    const p = S.cmdBuf || '';
    S.cmdBuf = ''; S.curCol = String(S.curLine || '').length; paintLive();
    sendRaw(p + '?'); S.devLine = true; return;
  }
  S.cmdBuf = (S.cmdBuf || '') + ch; paintLive();
}

function imeTyped(text) {
  const s = String(text || '').replace(/\r/g, '');
  if (!s) return;
  if (s.indexOf('\n') >= 0) {
    s.split('\n').forEach((ln) => { if (ln) imeTyped(ln); imeEnter(); });
    return;
  }
  Array.from(s).forEach((c) => imeSend(c));
}

function imeEnter() {
  if (!S.sess || !S.sess.alive) { imeNoSess(); return; }
  if (S.paging) { S.paging = false; sendRaw('\r'); return; }
  const line = (S.cmdBuf || '').trim();
  S.cmdBuf = ''; paintLive();
  if (!line) { sendRaw('\r'); return; }
  const hist = S.hist || (S.hist = []);
  hist.push(line); S.histIdx = hist.length;
  sendLine(line);
}

function imeBack() {
  if (!S.sess || !S.sess.alive) return;
  if (S.devLine) { sendRaw('\b'); return; }
  S.cmdBuf = (S.cmdBuf || '').slice(0, -1); paintLive();
}

function imeHist(d) {
  if (!S.sess || !S.sess.alive) { imeNoSess(); return; }
  if (S.devLine) { sendRaw(d > 0 ? '\x1b[A' : '\x1b[B'); return; }
  const hist = S.hist || (S.hist = []);
  if (S.histIdx === undefined) S.histIdx = hist.length;
  if (d > 0 && S.histIdx > 0) S.cmdBuf = hist[--S.histIdx] || '';
  if (d < 0) {
    if (S.histIdx < hist.length - 1) S.cmdBuf = hist[++S.histIdx] || '';
    else { S.histIdx = hist.length; S.cmdBuf = ''; }
  }
  paintLive();
}

function imeKey(k) {
  if (k === 'kbcfg') return mkeySheet();
  if (!S.sess || !S.sess.alive) { imeNoSess(); return; }
  if (k === 'cc') { api('/api/session/interrupt', { sid: S.sess.sid }); S.devLine = false; appendTerm('\n[已发送中断信号]\n'); return; }
  if (k === 'up') return imeHist(1);
  if (k === 'dn') return imeHist(-1);
  if (k === 'tab') {
    const p = S.cmdBuf || '';
    if (p) { S.cmdBuf = ''; S.curCol = String(S.curLine || '').length; paintLive(); sendRaw(p + '\t'); S.devLine = true; }
    else sendRaw('\t');
    return;
  }
  if (k === 'esc') {
    if (S.paging || moreOnScreen()) { S.paging = false; sendRaw('q'); }
    else { sendRaw('\x1b'); S.devLine = false; }
    return;
  }
  const SEQ = { sp: ' ', q: 'q', left: '\x1b[D', right: '\x1b[C', pu: '\x1b[5~', pd: '\x1b[6~', cd: '\x04',
    cz: '\x1a', ca: '\x01', ce: '\x05', cl: '\x0c', cw: '\x17', cr: '\x12',
    en: '\r', del: '\x1b[3~', home: '\x1b[H', end: '\x1b[F' };
  if (k === 'en' || k === 'del') S.devLine = false;
  if (SEQ[k] !== undefined) { sendRaw(SEQ[k]); return; }
}

function bindIME() {
  const inp = $('#imeIn');
  if (!inp) return;
  let comp = false, prevVal = '', lastSp = 0;
  inp.value = '';
  const flush = () => { inp.value = ''; prevVal = ''; };
  // 只把输入框里「新出现的可打印 ASCII」逐字发给设备。
  // 不能在 input 事件里同步清空输入框——安卓输入法（尤其九宫格 / 拼音）会因此停止上屏，
  // 空格和整块虚拟键盘就是这么「点了没反应」的；改成下一轮事件之后再清。
  const sendVal = (v) => {
    if (prevVal && !v.startsWith(prevVal)) prevVal = '';        // 输入法整段替换
    if (v.length <= prevVal.length) { prevVal = v; return; }
    const add = v.slice(prevVal.length);
    prevVal = v;
    Array.from(add).forEach((c) => {
      const code = c.charCodeAt(0);
      if (code === 10 || code === 13) { imeEnter(); return; }
      if (code < 32 || code > 126) return;                     // 控制符、汉字、全角标点都不发
      if (c === ' ' && Date.now() - lastSp < 120) return;      // keydown 那条已经发过空格
      imeSend(c);
    });
  };
  inp.addEventListener('compositionstart', () => { comp = true; });
  inp.addEventListener('beforeinput', (e) => {                 // 空格最先到的一条：抢在输入法吞掉它之前发
    if (e.inputType === 'insertText' && e.data === ' ') { lastSp = Date.now(); imeSend(' '); }
  });
  inp.addEventListener('compositionend', (e) => {
    comp = false;
    const d2 = String(e.data || '');
    // 拼音/九宫格敲空格其实是「选候选词」，上屏的是汉字；命令行里汉字没意义，
    // 用户按空格的意图就是个空格，这里补发一个
    if (d2 && /[^\x00-\x7f]/.test(d2) && Date.now() - lastSp > 300) { lastSp = Date.now(); imeSend(' '); }
  });
  inp.addEventListener('input', (e) => {
    const it = e.inputType || '';
    const v = inp.value;
    if (it === 'deleteContentBackward' || it === 'deleteContentForward') { flush(); imeBack(); return; }
    if (it === 'insertLineBreak') { flush(); imeEnter(); return; }
    if (!v) return;
    sendVal(v);                                                // 组字过程中的字母照样发（命令行本来就吃英文）
    setTimeout(() => { if (!comp) flush(); }, 0);
  });
  inp.addEventListener('keydown', (e) => {   // 外接蓝牙键盘 / 桌面调试 / 部分输入法空格走这条
    const k = e.key;
    if (k === ' ' || e.keyCode === 32) {
      lastSp = Date.now();
      imeSend(' ');                                            // 空格单独兜一手，输入法组字时也发
      if (!comp) e.preventDefault();
      return;
    }
    if (comp) return;
    if (k === 'Enter') { e.preventDefault(); imeEnter(); return; }
    if (k === 'Backspace') { e.preventDefault(); imeBack(); return; }
    if (k === 'Escape') { e.preventDefault(); imeKey('esc'); return; }
    if (k === 'Tab') { e.preventDefault(); imeKey('tab'); return; }
    if (k === 'ArrowUp') { e.preventDefault(); imeKey('up'); return; }
    if (k === 'ArrowDown') { e.preventDefault(); imeKey('dn'); return; }
  });

  $$('#mkeys [data-mk]').forEach((b) => {
    const run = (ev) => {
      if (ev) { ev.preventDefault(); ev.stopPropagation(); }
      imeKey(b.dataset.mk);
      const now = $('#imeIn');
      if (now) { try { now.focus({ preventScroll: true }); } catch (x) { /* 忽略 */ } }
    };
    b.addEventListener('pointerdown', run);
    b.onclick = (ev) => ev.preventDefault();
  });
  // 软键盘高度：键盘弹起时进入「专注打字」（只留终端 + 键条），按「真实可视底边」定高度
  let kbOn = false, baseVis = 0, baseInner = 0, kbPrev = 0;
  // 安卓内嵌浏览器（豆包 / 微信 webview）报的 vv.height 会比真正看得见的区域小一截
  // （手机实测差 60~70px，键条就悬在键盘上方留着一段白），所以按下列顺序取真实可视底边
  const measureVis = (vv, inner) => {
    try {                                      // ① Chromium 虚拟键盘 API：直接给键盘矩形的上沿
      const r = navigator.virtualKeyboard && navigator.virtualKeyboard.boundingRect;
      if (r && r.height > 20 && r.top > 0) return Math.round(r.top);
    } catch (e) { /* 这个浏览器没有，往下走 */ }
    const ch = document.documentElement.clientHeight;   // 布局视口高度
    // ② 布局视口自己缩下去了（浏览器把高度让给键盘，页面里配了 interactive-widget=resizes-content）：
    //    这时布局高就是真实可视底边，最准，不用猜
    if (baseInner && ch && ch < baseInner - 80 && ch >= inner - 8) return Math.round(ch);
    try {                                      // ③ 命中测试：键盘盖住的位置 elementFromPoint 取不到元素
      const hit = (y) => !!document.elementFromPoint(4, Math.max(0, Math.min(Math.round(y), inner - 1)));
      if (!hit(inner - 1)) {
        let lo = 0, hi = inner - 1, ok = 0;
        for (let i = 0; i < 12; i++) {
          const mid = (lo + hi) / 2;
          if (hit(mid)) { ok = mid; lo = mid; } else { hi = mid; }
        }
        const pb = Math.round(ok) + 1;
        // 只认「比 vv 略高一点、又没高得离谱」的值，防止探测在这种浏览器里不灵
        if (pb > vv.height + 6 && pb < vv.height + 160) return pb;
      }
    } catch (e) { /* 忽略 */ }
    // ④ 兜底：vv.height 往往比真实可视区小一截（webview 自带底部条），布局高更接近时取大的那个
    const cands = [Math.round(vv.height), ch || 0].filter((x) => x > 0 && (!baseInner || x < baseInner - 60));
    return cands.length ? Math.max.apply(null, cands) : Math.round(vv.height);
  };
  const sync = () => {
    const vv = window.visualViewport;
    const inner = window.innerHeight;
    if (!vv) {
      document.documentElement.style.setProperty('--kb', '0px');
      document.body.classList.remove('kbup');
      document.body.classList.remove('kbfocus');
      document.documentElement.classList.remove('kbfocus');
      return;
    }
    // 键盘收起时把「可视高度 / 布局高度」记成基线；不能用 innerHeight - vv.height 直接算，
    // 那会把键盘高度算大、键条被顶到半空
    if (kbPrev <= 40) {
      // 基线要跟着当前可视高走：以前用 Math.max 会把「浏览器还没露出工具栏时的大高」固定成基线，
      // 工具栏一出现就凭空多出几十像素，被误判成「键盘弹起」而跳进专注态（真机上就是没连设备也整屏终端）
      baseVis = vv.height;
      baseInner = inner;
    }
    const shrink = Math.max(0, baseInner - inner);          // 布局视口自己缩了多少
    // 注意：页面配了 interactive-widget=resizes-content 之后，键盘弹起时 vv.height 与布局高度会「同时」缩，
    // 再减一次 shrink 就成了重复扣减，kb 会被算成 0，专注态根本不触发（真机表现：键盘弹起但仍是大页面布局）
    let kb = Math.max(0, (baseVis || vv.height) - vv.height - (vv.offsetTop || 0));
    if (kb <= 40 && shrink > 80) kb = shrink;               // 反过来：只有布局缩、vv 没缩的那种浏览器，用布局差
    if (kb > inner * 0.75) kb = Math.round(inner * 0.75);   // 兜底：键盘不会占掉四分之三屏
    kbPrev = kb;
    // 只有真在打字（隐形输入框有焦点）且键盘确有高度，才进专注态；否则保持正常布局，留出目录和「连接」按钮
    const foc = document.activeElement && (document.activeElement.id === 'imeIn' || document.activeElement.id === 'term');
    const on = kb > 40 && !!foc;
    document.body.classList.toggle('kbup', on);
    document.body.classList.toggle('kbfocus', on);
    // 同时给 html 打标：页面画布底色由 html 决定，留白处也能跟着变深，不会露出浅灰条
    document.documentElement.classList.toggle('kbfocus', on);
    if (!on) {
      document.documentElement.style.setProperty('--kb', '0px');
      document.documentElement.style.setProperty('--kbvis', Math.round(vv.height) + 'px');
      const t = $('#term');
      if (t && t.style.height) t.style.height = '';         // 键盘收起：清掉可能残留的内联高度
      return;
    }
    const vis = measureVis(vv, inner);
    document.documentElement.style.setProperty('--kbvis', vis + 'px');
    document.documentElement.style.setProperty('--kb', Math.max(0, Math.round(inner - vis)) + 'px');
    // 专注打字时整块控制台钉在可视区（高度由 CSS 的 --kbvis 决定），这里只把终端滚到最新一行
    if (on !== kbOn) {
      kbOn = on;
      requestAnimationFrame(() => { const x = $('#term'); if (x) x.scrollTop = x.scrollHeight; });
      setTimeout(() => { const x = $('#term'); if (x) x.scrollTop = x.scrollHeight; }, 300);
    }
    const t2 = $('#term');
    if (t2) t2.style.height = '';
  };
  sync();
  window.addEventListener('resize', sync);
  const vv0 = window.visualViewport;
  if (vv0) { vv0.addEventListener('resize', sync); vv0.addEventListener('scroll', sync); }
  try {
    if (navigator.virtualKeyboard) navigator.virtualKeyboard.addEventListener('geometrychange', sync);
  } catch (e) { /* 忽略 */ }
  // 安卓 WebView 里软键盘弹出、切换输入法面板时不一定有 resize 事件，聚焦后再补量几轮
  document.addEventListener('focusin', (ev) => {
    const tgt = ev.target;
    if (!tgt || tgt.id !== 'imeIn') return;
    let n = 0;
    const tick = () => { sync(); if (++n < 10) setTimeout(tick, 160); };
    setTimeout(tick, 100);
  });
}

/* 手机「命令」：底部抽屉，点一条立刻在终端里执行 */
function mobCmds() {
  const d = S.dev.find((x) => x.id === (S.sess ? S.sess.id : S.devSel)) || S.dev[0];
  modal('<div class="qs-tip">点一条命令直接下发到当前会话；命令组先点开再选</div><div id="qSheetTree" class="qsheet-tree"></div>',
    { title: '快捷命令', wide: true, foot: '<button class="btn" data-x>收起</button>' });
  if (d) paintQuick(d, '#qSheetTree');
  else $('#qSheetTree').innerHTML = '<div class="qs-tip">先到「设备管理」加一台设备</div>';
}

/* 手机「直连」：先填地址，再走原来的直连流程（厂商 / 账号 / 口令） */
function mobDirect() {
  modal('<div class="field" style="margin-top:0"><label>设备地址</label>' +
    '<input id="mj" placeholder="10.10.0.1 或 telnet://10.10.0.1:2323" spellcheck="false"></div>' +
    '<p class="help">下一步再填厂商、账号与口令；直连不写台账。</p>',
    {
      title: 'IP 直连', foot: '<button class="btn" data-x>取消</button><button class="btn primary" id="mjGo">下一步</button>',
      onOpen(mask) {
        const go = () => {
          const v = String($('#mj', mask).value || '').trim();
          if (!v) return toast('请填设备地址', 1);
          mask.close();
          jumpConnect(v);
        };
        $('#mjGo', mask).onclick = go;
        $('#mj', mask).onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); go(); } };
        setTimeout(() => { const x = $('#mj', mask); if (x) x.focus(); }, 40);
      },
    });
}

function consoleKey(e) {
  if (!S.sess || !S.sess.alive || S.route !== 'console') return;
  if (document.querySelector('.mask')) return;
  const t = e.target;
  if (t && t.closest && t.closest('input,textarea,select,[contenteditable="true"]')) return;
  if (e.metaKey) return;
  const k = e.key;
  if (e.ctrlKey && e.altKey) return;
  if (e.ctrlKey && ['w', 'n', 't', 'r', 'p', 's', 'd', 'f', 'g'].includes(k.toLowerCase())) return;

  if (e.ctrlKey && !e.shiftKey && k.length === 1) {
    const ch = k.toLowerCase();
    e.preventDefault();
    if (ch === 'c') {
      api('/api/session/interrupt', { sid: S.sess.sid });
      S.devLine = false;
      appendTerm('\n[已发送中断信号]\n');
      return;
    }
    if (ch === 'v') return; // 交给粘贴事件
    const code = ch.charCodeAt(0) - 96;
    if (code >= 1 && code <= 26) { sendRaw(String.fromCharCode(code)); return; }
  }

  if (S.paging || moreOnScreen()) {
    // 分页状态下按键直接送到设备：空格下一页、回车下一行、q 退出、Esc 同 q
    if (k === ' ' || k === 'Spacebar' || k === 'Enter' || k === 'q' || k === 'Q' || k === 'Escape') {
      e.preventDefault();
      // 本地先把 ---- More ---- 提示擦掉，等设备回下一页
      S.curLine = String(S.curLine || '').replace(/[\s\-<>()]*more[\s\-<>()]*$/i, '');
      S.cmdBuf = '';
      S.paging = false;
      paintLive();
      sendRaw(k === ' ' || k === 'Spacebar' ? ' ' : (k === 'Enter' ? '\r' : 'q'));
      return;
    }
    if (k.length === 1) { e.preventDefault(); return; }
  }

  // Tab 补全之后这一行已经在设备上打字，后续按键原样送设备，由设备回显
  if (S.devLine) {
    if (k === 'Enter') { e.preventDefault(); sendRaw('\r'); S.devLine = false; return; }
    if (k === 'Backspace') { e.preventDefault(); sendRaw('\b'); return; }
    if (k === 'Tab') { e.preventDefault(); sendRaw('\t'); return; }
    if (k === 'Escape') { e.preventDefault(); sendRaw('\x1b'); S.devLine = false; return; }
    if (k === 'ArrowUp') { e.preventDefault(); sendRaw('\x1b[A'); return; }
    if (k === 'ArrowDown') { e.preventDefault(); sendRaw('\x1b[B'); return; }
    if (k === 'ArrowLeft') { e.preventDefault(); sendRaw('\x1b[D'); return; }
    if (k === 'ArrowRight') { e.preventDefault(); sendRaw('\x1b[C'); return; }
    if (k === 'Delete') { e.preventDefault(); sendRaw('\x1b[3~'); return; }
    if (k.length === 1) { e.preventDefault(); sendRaw(k); return; }
  }

  if (k === '?') {
    // 问号是设备的「就地帮助」触发键，不能等 Enter：把已键入的命令连同 ? 立刻发出去，
    // 设备会先打印帮助，再把提示符和这一行重画一遍（我们用 \r 与光标移动还原）。
    e.preventDefault();
    const partial = S.cmdBuf || '';
    S.cmdBuf = '';
    // 不清当前行：设备的帮助以换行开头，会把“提示符+已输入”这一行顶上去，然后重画一遍，
    // 跟真机一致；清掉反而会丢提示符或在帮助上方留半行残字。
    S.curCol = String(S.curLine || '').length;
    paintLive();
    sendRaw(partial + '?');
    S.devLine = true;
    return;
  }

  if (k === 'Enter') {
    e.preventDefault();
    const line = (S.cmdBuf || '').trim();
    S.cmdBuf = '';
    paintLive();
    if (!line) { sendRaw('\r'); return; }
    const hist = S.hist || (S.hist = []);
    hist.push(line); S.histIdx = hist.length;
    sendLine(line);
    return;
  }
  if (k === 'Backspace') { e.preventDefault(); S.cmdBuf = (S.cmdBuf || '').slice(0, -1); paintLive(); return; }
  if (k === 'Delete') { e.preventDefault(); sendRaw('\x1b[3~'); return; }
  if (k === 'Tab') {
    // 设备侧补全：把已键入的半条命令发过去，再发 TAB，让设备算补全。
    // 已输入的字符不本地保留——设备会把它们连同补全部分一起回显。
    e.preventDefault();
    const partial = S.cmdBuf || '';
    if (partial) {
      S.cmdBuf = '';
      S.curCol = String(S.curLine || '').length;
      paintLive();
      sendRaw(partial + '\t');
      S.devLine = true;
    } else {
      sendRaw('\t');
    }
    return;
  }
  if (k === 'Escape') { e.preventDefault(); sendRaw('\x1b'); return; }
  if (k === 'ArrowUp' || k === 'ArrowDown') {
    e.preventDefault();
    const hist = S.hist || (S.hist = []);
    if (S.histIdx === undefined) S.histIdx = hist.length;
    if (k === 'ArrowUp' && S.histIdx > 0) S.cmdBuf = hist[--S.histIdx] || '';
    if (k === 'ArrowDown') {
      if (S.histIdx < hist.length - 1) S.cmdBuf = hist[++S.histIdx] || '';
      else { S.histIdx = hist.length; S.cmdBuf = ''; }
    }
    paintLive();
    return;
  }
  if (k === 'ArrowLeft') { e.preventDefault(); sendRaw('\x1b[D'); return; }
  if (k === 'ArrowRight') { e.preventDefault(); sendRaw('\x1b[C'); return; }
  if (k === 'Home') { e.preventDefault(); sendRaw('\x1b[H'); return; }
  if (k === 'End') { e.preventDefault(); sendRaw('\x1b[F'); return; }
  if (k === 'PageUp') { e.preventDefault(); sendRaw('\x1b[5~'); return; }
  if (k === 'PageDown') { e.preventDefault(); sendRaw('\x1b[6~'); return; }
  if (k.length === 1) {
    e.preventDefault();
    S.cmdBuf = (S.cmdBuf || '') + k;
    paintLive();
  }
}

function viewConsole() {
  try { if (localStorage.getItem('cmax') === '1') S.cmax = true; } catch (e) { /* 忽略 */ }
  if (S.cmax) document.body.classList.add('cmax');
  /* v2.10.29：电脑端与手机端一致——每级目录默认折叠，进控制台时把展开状态清空 */
  if (!S.sideInit) {
    S.sideInit = 1;
    S.side.topen = {};
  }
  try { if (String(localStorage.getItem('cmkb')) === '0') document.body.classList.add('nokb'); } catch (e) { /* 忽略 */ }
  if (!S.dev.length && !S.direct) {
    $('#app').innerHTML = '<div class="page-head"><div><h1>远程控制台</h1><p>真实 SSH / Telnet 会话 · 在终端里直接打字 · Enter 执行 · Ctrl+C 中断</p></div></div>' +
      consoleBar(null) +
      '<div class="card"><div class="card-bd" style="text-align:center;padding:40px;color:var(--muted)">还没有设备，请先到「设备管理」添加，或在上方用 IP 直连</div></div>';
    bindJump();
    return;
  }
  const directCur = S.direct ? { id: '__direct', name: S.direct.name, ip: S.direct.ip, vendor: S.direct.vendor, proto: S.direct.proto } : null;
  const cur = (S.sess && S.sess.id === '__direct' && directCur) ? directCur
    : (S.dev.find((d) => d.id === (S.sess ? S.sess.id : S.devSel)) || S.dev[0] || directCur);
  const opts = '';
  $('#app').innerHTML =
    '<div class="page-head"><div><h1>远程控制台</h1><p>真实 SSH / Telnet 会话 · 在终端里直接打字 · Enter 执行 · Ctrl+C 中断</p></div></div>' +
    consoleBar(cur) +
    '<div class="cs-wrap' + (S.side.open ? '' : ' mini') + '">' + sidePanel(cur) +
    '<div class="console-grid' + (S.rfold ? ' mini' : '') + '"><div class="card">' +
    '<div class="tabs tcard" id="cTabs"></div>' +
    '<div class="card-hd"><h3 id="cTitle">' + esc(cur ? cur.name : '') + '</h3>' +
    '<span class="sub" id="cStat">' + (S.sess && S.sess.alive ? '已连接' : '未连接') + '</span>' +
    '<div class="r"><label class="rdonly" title="勾上后开始记录；取消勾选或关闭会话时自动存档到 会话日志 文件夹"><input type="checkbox" id="rec"' + (S.record ? ' checked' : '') + '> 记录</label>' +
    '<label class="rdonly" title="勾上后，每次存档完同时弹浏览器下载一份"><input type="checkbox" id="recDl"' + (S.recDl ? ' checked' : '') + '> 另存为</label>' +
    '<button class="btn sm" id="cClose">断开</button>' +
    '<button class="btn sm" id="cSave">保存日志</button>' +
    '<button class="btn sm" id="cmDir" title="展开 / 收起左侧设备目录">目录</button>' +
    '<button class="btn sm" id="cmKb" title="显示 / 隐藏底部虚拟键条">键盘</button>' +
    '<button class="btn sm" id="cMax">' + (S.cmax ? '缩小' : '放大') + '</button>' +
    '<button class="btn sm" id="cClear">清屏</button></div></div>' +
    '<div class="term" id="term"></div>' +
    '<div class="ime-wrap"><input id="imeIn" class="ime-in" type="text" inputmode="url" autocapitalize="off" autocomplete="off" autocorrect="off" spellcheck="false" aria-label="终端输入"></div>' +
    '<div class="term-foot"><b>Enter</b> 执行 <span class="dot">·</span> <b>↑↓</b> 历史 <span class="dot">·</span> <b>Tab</b> 命令补全 <span class="dot">·</span> <b>Ctrl+C</b> 中断 <span class="dot">·</span> <b>记录</b> 勾上才开始记，存档在会话日志</div>' +
    '<div class="mkeys" id="mkeys">' + mobKeysHtml() + '</div></div>' +
    '<div class="cs-right' + (S.rfold ? ' mini' : '') + '">' +
    (S.rfold
      ? '<div class="cr-rail">' + (isMob()
        ? '<button class="cr-vbtn" data-mob="direct" title="不写台账，直接填 IP 开会话">直连</button>' +
          '<button class="cr-vbtn" data-mob="cmds" title="点选命令直接下发">命令</button>'
        : '<button class="cr-vbtn" data-rfold="1" title="展开 IP 直连">直连</button>' +
          '<button class="cr-vbtn" data-rfold="1" title="展开 快捷命令">命令</button>') + '</div>'
      : '<button class="cr-fold" data-rfold="1" title="收到右侧">»</button>' +
        '<div class="card"><div class="card-hd"><h3>IP 直连</h3><span class="sub">不写台账</span></div>' +
        '<div class="card-bd"><div class="jump inline" style="margin:0;display:flex;gap:6px">' +
        '<input id="jump" placeholder="10.10.0.1 或 telnet://ip:2222" spellcheck="false" value="' + esc(S.jumpVal || '') + '">' +
        '<button class="btn sm primary" id="jumpGo">直连</button></div>' +
        '<div class="cs-tip" style="margin-top:7px;white-space:normal">支持 ip、ip:端口、telnet://ip:端口；直连会话不写进设备台账</div></div></div>' +
        '<div class="card"><div class="card-hd"><h3>快捷命令</h3><span class="sub">按厂商</span><div class="r"><button class="btn sm" id="qEdit">编辑</button></div></div>' +
        '<div style="max-height:426px;overflow:auto" id="qPanel"></div>' +
        '<div class="card-bd"><button class="btn primary" id="cBatch" style="width:100%">批量下发</button></div></div>') +
    '</div></div></div>';

  paintQuick(cur);
  bindSide(cur);
  if (S.sess) {
    if (S.termBuf) termRestore(); else termSet('');
    startPoll();
  } else if (S.termBuf) {
    // 没有活动会话时也要把已记录的内容（例如批量下发回显）还原出来，不能被占位提示冲掉
    termRestore();
    termAdd('<div class="l sys">当前没有活动会话，以上为此前的批量下发 / 会话内容。</div>');
    S.curLine = '';
  } else {
    termSet('<div class="l sys">未连接。选择设备后点右上角「连接」建立真实 SSH / Telnet 会话。</div>');
  }
  $('#cClose').onclick = () => closeSession(true);
  $('#cSave').onclick = () => logSave(false);
  $('#cClear').onclick = () => { termSet(''); };
  const maxBtn = $('#cMax');
  if (maxBtn) maxBtn.onclick = () => {
    S.cmax = !S.cmax;
    document.body.classList.toggle('cmax', !!S.cmax);
    maxBtn.textContent = S.cmax ? '缩小' : '放大';
    if (!S.cmax) { document.body.classList.remove('cside'); S.cside = false; }
    try { localStorage.setItem('cmax', S.cmax ? '1' : '0'); } catch (x) { /* 忽略 */ }
  };
  /* 放大态里再给一个「目录」开关：把左侧设备目录浮在终端上，点设备就连过去，点完自动收起 */
  const dirBtn = $('#cmDir');
  const paintDir = () => {
    document.body.classList.toggle('cside', !!S.cside);
    if (dirBtn) dirBtn.textContent = (S.cmax ? S.cside : S.side.open) ? '收起' : '目录';
  };
  if (dirBtn) dirBtn.onclick = (e) => {
    e.stopPropagation();
    /* 非放大态（普通布局，手机上常见）：直接展开/收起左侧目录条，再渲染一次 */
    if (!S.cmax) {
      S.side.open = !S.side.open;
      viewConsole();
      return;
    }
    S.cside = !S.cside;
    paintDir();
  };
  paintDir();
  /* 放大态加一个「键盘」开关：底部那两条虚拟键条嫌占地方就收起来，状态记在本机浏览器里 */
  const kbBtn = $('#cmKb');
  const paintKb = () => {
    if (!kbBtn) return;
    const off = document.body.classList.contains('nokb');
    kbBtn.classList.toggle('off', off);
    kbBtn.setAttribute('aria-pressed', off ? 'false' : 'true');
  };
  if (kbBtn) kbBtn.onclick = (e) => {
    e.stopPropagation();
    const off = !document.body.classList.contains('nokb');
    document.body.classList.toggle('nokb', off);
    try { localStorage.setItem('cmkb', off ? '0' : '1'); } catch (x) { /* 忽略 */ }
    paintKb();
  };
  paintKb();
  /* 抽屉盖上来之后点别处就收：点终端、点键条、点标题栏都能关，不必非再点一次「收起」 */
  if (!S.csideWatch) {
    S.csideWatch = 1;
    document.addEventListener('pointerdown', (e) => {
      if (!document.body.classList.contains('cside')) return;
      const t = e.target;
      if (t && t.closest && (t.closest('.cs-side') || t.closest('#cmDir'))) return;
      S.cside = false;
      document.body.classList.remove('cside');
      const d = $('#cmDir'); if (d) d.textContent = '目录';
    }, true);
  }
  const qeBtn = $('#qEdit'); if (qeBtn) qeBtn.onclick = () => editQuick();
  $$('[data-rfold]').forEach((b) => b.onclick = () => {
    S.rfold = !S.rfold;
    try { localStorage.setItem('rfold', S.rfold ? '1' : '0'); } catch (x) { /* 忽略 */ }
    viewConsole();
  });
  /* 手机：右侧两个按钮不再展开成卡片堆，而是分别开「IP 直连」引导框与「快捷命令」底部抽屉 */
  $$('[data-mob]').forEach((b) => b.onclick = () => {
    if (b.dataset.mob === 'cmds') mobCmds(); else mobDirect();
  });
  bindIME();
  $('#rec').onchange = (e) => recToggle(e.target.checked);
  $('#recDl').onchange = (e) => {
    S.recDl = e.target.checked;
    try { localStorage.setItem('recDl', S.recDl ? '1' : ''); } catch (x) { /* 忽略 */ }
    if (S.recDl) toast('另存为已开：每次存档会同时下载一份');
    renderRecBox();
  };
  const cbBtn = $('#cBatch'); if (cbBtn) cbBtn.onclick = () => batchDispatch();
  bindJump();
  paintTabs();

  const termBox = $('#term');
  /* v2.10.26：点目录行会整页重绘，手指抬起时可能已经落在「新画出来的终端」上，
     以前会被当成「点了终端」而去抢焦点，安卓软键盘就自己弹出来。现在只在「按下时确实在终端里」才给焦点。 */
  if (!S.termDownWatch) {
    S.termDownWatch = 1;
    document.addEventListener('pointerdown', (e) => {
      const t = e.target;
      S.termDown = !!(t && t.closest && t.closest('#term'));
    }, true);
  }
  termBox.addEventListener('mouseup', () => {
    if (!S.termDown) return;
    const sel = window.getSelection();
    if (sel && String(sel).length) return;
    if (isMob()) { const mi = $('#imeIn'); if (mi) { try { mi.focus({ preventScroll: true }); } catch (x) { /* 忽略 */ } return; } }
    focusCmd();
  });
  termBox.addEventListener('blur', () => {
    const c = $('#caret');
    if (c) c.classList.remove('on');
  });
  paintLive();
  if (S.sess && S.sess.alive) focusCmd();
}

document.addEventListener('keydown', consoleKey);
document.addEventListener('paste', (e) => {
  if (!S.sess || !S.sess.alive || S.route !== 'console') return;
  if (document.querySelector('.mask')) return;
  const t = e.target;
  if (t && t.closest && t.closest('input,textarea,select,[contenteditable="true"]')) return;
  const text = (e.clipboardData || window.clipboardData).getData('text');
  if (!text) return;
  e.preventDefault();
  const lines = text.replace(/\r/g, '').split('\n').filter((x, i, a) => i < a.length - 1 ? x.trim() : x);
  if (lines.length > 1) {
    lines.forEach((ln) => { if (ln.trim()) sendLine(ln.trim()); });
    return;
  }
  S.cmdBuf = (S.cmdBuf || '') + text;
  paintLive();
});

function paintQuick(dev, sel) {
  const box = sel || '#qPanel';
  const cur = ((dev && dev.vendor) || 'hw');
  const open = S.qOpen || (S.qOpen = {});
  // 目录树：厂商 → 命令组 → 命令。当前设备的厂商排最前并展开，其余厂商折叠但可点开
  const keys = Object.keys(S.vendors || {}).filter((k) => S.quick.some((q) => q.vendor === k));
  if (S.quick.some((q) => !keys.includes(q.vendor))) keys.push('__other');
  keys.sort((a, b) => (a === cur ? -1 : b === cur ? 1 : 0));
  const groupsOf = (k) => S.quick.filter((q) => (k === '__other' ? !Object.keys(S.vendors || {}).includes(q.vendor) : q.vendor === k));
  const vName = (k) => (k === '__other' ? '未归类厂商' : vendorName(k));
  const html = keys.map((k) => {
    const list = groupsOf(k);
    const vOn = open['v:' + k] === true;   // 厂商默认折叠，点标题才展开
    const isCur = k === cur;
    return '<div class="qvend' + (isCur ? ' cur' : '') + '">' +
      '<div class="qvend-hd" data-qv="' + esc(k) + '">' + carSvg(vOn) +
      '<span class="vn">' + esc(vName(k)) + '</span>' +
      (isCur ? '<span class="vtag">当前机型</span>' : '') +
      '<span class="qcnt">' + list.length + ' 组</span></div>' +
      (vOn ? '<div class="qvend-bd">' + list.map((q) => {
        const on = !!open[q.vendor + '/' + q.name];
        const key = q.vendor + '/' + q.name;
        return '<div class="qcmd' + (on ? ' open' : '') + '" data-q="' + esc(key) + '">' +
          carSvg(on) +
          '<span class="qname">' + esc(q.name) + '</span>' +
          '<span class="qcnt">' + q.cmds.length + '</span></div>' +
          (on ? '<div class="qcmds">' + q.cmds.map((c) =>
            '<div class="qline" data-qrun="' + esc(c) + '" title="点击执行这条">' + esc(c) + '</div>').join('') +
            '<div class="qline qall" data-qall="' + esc(key) + '">▶ 依次执行全部 ' + q.cmds.length + ' 条</div></div>' : '');
      }).join('') + '</div>' : '') + '</div>';
  }).join('');
  const panelEl = $(box);
  if (!panelEl) return;                 // 右侧栏收起时没有容器，别硬写
  panelEl.innerHTML = html || '<div style="padding:20px;color:var(--muted);font-size:13px">还没有快捷命令，点右上「编辑」添加</div>';
  $$(box + ' [data-qv]').forEach((el) => el.onclick = () => {
    const k = el.dataset.qv;
    S.qOpen['v:' + k] = !(S.qOpen['v:' + k] === true);
    paintQuick(dev, sel);
  });
  $$(box + ' .qcmd').forEach((el) => el.onclick = () => {
    const n = el.dataset.q;
    S.qOpen[n] = !S.qOpen[n];
    paintQuick(dev, sel);
  });
  $$(box + ' [data-qrun]').forEach((el) => el.onclick = (e) => { e.stopPropagation(); runQuickOne(el.dataset.qrun); });
  $$(box + ' [data-qall]').forEach((el) => el.onclick = (e) => { e.stopPropagation(); runQuick(el.dataset.qall); });
}

async function runQuickOne(cmd) {
  if (!S.sess || !S.sess.alive) return toast('请先连接设备', 1);
  await sendLine(cmd);
  focusCmd();
}

async function runQuick(key) {
  const k = String(key || '');
  const q = S.quick.find((x) => (x.vendor + '/' + x.name) === k) || S.quick.find((x) => x.name === k);
  if (!q) return;
  if (!S.sess || !S.sess.alive) return toast('请先连接设备', 1);
  for (const c of q.cmds) { await sendLine(c); await new Promise((r) => setTimeout(r, 550)); }
}

async function connect(id) {
  if (id === '__direct') {
    if (!S.directCfg) return toast('请用顶栏 IP 直连重新建立会话', 1);
    return openDirect(S.directCfg);
  }
  const d = S.dev.find((x) => x.id === id);
  if (!d) return;
  // 这台已经开着会话就切过去，不重复建连
  const exist = S.tabs.find((t) => t.id === id && t.alive);
  if (exist) { switchTab(exist.sid); return toast('已切换到 ' + d.name + ' 的会话'); }
  if (S.tabs.filter((t) => t.alive).length >= 8) return toast('同时最多 8 个会话，先关掉不用的标签', 1);
  S.connBusy = S.connBusy || {};
  if (S.connBusy[id]) return;                        // 这台正在建连，别重复开一个
  S.connBusy[id] = 1;
  const seq = (S.connSeq = (S.connSeq || 0) + 1);    // 每点一次算一票，最后点的那台才抢前台
  const prevSid = S.sess && S.sess.sid;
  saveTabBuf();
  stopPoll();
  S.sess = null;
  S.termBuf = ''; S.curLine = ''; S.curCol = 0; S.lastBlank = false; S.paging = false;
  termSet('<div class="l sys">正在连接 ' + esc(d.name + ' ' + d.ip + ' (' + (d.proto || 'ssh').toUpperCase() + ')…') + '</div>');
  $('#cStat').textContent = '连接中';
  const r = await api('/api/session/open', { id, readonly: false });
  delete S.connBusy[id];
  if (!r.ok) {
    if (seq === S.connSeq) {
      termAdd('<div class="l err">连接失败：' + esc(r.err) + '</div>');
      $('#cStat').textContent = '连接失败';
      toast(r.err, 1);
      if (prevSid) switchTab(prevSid);   // 连不上就回到原来的会话
    } else {
      toast(d.name + ' 连接失败：' + r.err, 1);
    }
    return;
  }
  const boot = (r.elev ? r.elev + '\n' : '') + (r.text || '');
  const tab = { sid: r.sid, id, name: d.name, ip: d.ip, off: r.next || 0, alive: true, buf: '', curLine: '', rec: false };
  S.tabs = S.tabs.filter((t) => t.sid !== r.sid).concat([tab]);
  if (seq !== S.connSeq) {
    // 后面还有更新的那次连接在跑：这台只挂成后台标签，回显留在它自己身上，不许写进当前终端
    tab.buf = boot;
    toast(d.name + ' 已连上，放在后面的标签里');
    paintTabs();
    return;
  }
  S.sess = { id, sid: r.sid, alive: true, name: d.name, ip: d.ip };
  S.curLine = ''; S.curCol = 0; S.cmdBuf = ''; S.devLine = false; S.echoWait = null;
  S.devSel = id;
  S.record = false;
  S.off = tab.off;
  S.tabSid = r.sid;
  termSet('<div class="l ok">会话已建立 · ' + esc(d.name + ' ' + d.ip) + '</div>');
  if (r.text) appendTerm(r.text);
  tab.buf = '会话已建立 · ' + d.name + ' ' + d.ip + '\n' + (r.text || '') + (r.elev ? r.elev + '\n' : '');
  tab.curLine = '';
  if (r.elev) {
    const bad = r.state === 'bad' || r.state === 'need2';
    termAdd('<div class="l ' + (bad ? 'err' : 'ok') + '">' + esc(r.elev) + '</div>');
    if (bad) toast(r.elev, 1);
  }
  $('#cStat').textContent = '已连接';
  S.prompt = d.name + '>';
  const tt = $('#cTitle'); if (tt) tt.textContent = d.name;   // 标题跟着当前会话走，别停在上一次的设备名
  paintQuick(d);
  paintLive();
  paintTabs();
  startPoll();
  focusCmd();
}

/* ------------------------------------------------ IP 直连 */
function bindJump() {
  const jg = $('#jumpGo'), ji = $('#jump');
  if (!jg || !ji) return;
  ji.oninput = () => { S.jumpVal = ji.value; };
  jg.onclick = () => jumpConnect(ji.value);
  ji.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); jumpConnect(ji.value); } };
}

function jumpConnect(raw) {
  let s = String(raw || '').trim();
  if (!s) return toast('请输入设备 IP，例如 10.10.0.1 或 telnet://10.10.0.1:2323', 1);
  let proto = 'ssh';
  if (/^telnet:\/\//i.test(s)) { proto = 'telnet'; s = s.replace(/^telnet:\/\//i, ''); }
  else if (/^ssh:\/\//i.test(s)) { proto = 'ssh'; s = s.replace(/^ssh:\/\//i, ''); }
  let host = s, port = '';
  const m = s.match(/^([^\s:]+):(\d+)$/);
  if (m) { host = m[1]; port = m[2]; }
  if (!/^[\w.-]+$/.test(host)) return toast('IP 或域名格式不正确', 1);
  const vendors = Object.keys(S.vendors || {}).length ? S.vendors : { hw: '华为', h3c: '华三', cisco: '思科', ruijie: '锐捷' };
  const vOpts = Object.keys(vendors).map((k) => '<option value="' + k + '">' + esc(vendors[k]) + '</option>').join('');
  modal('<div class="grid-2" style="gap:12px">' +
    '<div class="field" style="margin-top:0"><label>设备地址</label><input id="ji" value="' + esc(host) + '"></div>' +
    '<div class="field" style="margin-top:0"><label>端口</label><input id="jp" value="' + esc(port) + '" placeholder="' + (proto === 'ssh' ? '22' : '23') + '"></div>' +
    '<div class="field"><label>厂商</label><select id="jv">' + vOpts + '</select></div>' +
    '<div class="field"><label>登录方式</label><select id="jm"><option value="ssh"' + (proto === 'ssh' ? ' selected' : '') + '>SSH</option>' +
    '<option value="telnet"' + (proto === 'telnet' ? ' selected' : '') + '>Telnet</option></select></div>' +
    '<div class="field"><label>用户名</label><input id="ju" placeholder="admin"></div>' +
    '<div class="field"><label>登录密码</label><input id="jw" type="password"></div>' +
    '</div><div class="field"><label>二层密码（思科/锐捷 enable、华为/华三 super，可留空）</label><input id="j2" type="password"></div>' +
    '<p class="help">直连不写入设备台账，口令只在本次会话内存中使用。</p>',
    {
      title: 'IP 直连会话', wide: true,
      foot: '<button class="btn" data-x>取消</button><button class="btn primary" id="jGo">连接</button>',
      onOpen(mask) {
        setTimeout(() => $('#ju', mask).focus(), 40);
        $('#jGo', mask).onclick = async () => {
          const cfg = {
            ip: $('#ji', mask).value.trim(), port: $('#jp', mask).value.trim(),
            vendor: $('#jv', mask).value, proto: $('#jm', mask).value,
            user: $('#ju', mask).value.trim(), pwd: $('#jw', mask).value, pwd2: $('#j2', mask).value,
          };
          if (!cfg.ip) return toast('请填写设备地址', 1);
          mask.close();
          await openDirect(cfg);
        };
      },
    });
}

async function openDirect(cfg) {
  // 直连也开成新标签，不打断已有会话
  const seq = (S.connSeq = (S.connSeq || 0) + 1);
  saveTabBuf();
  stopPoll();
  S.sess = null;
  S.termBuf = ''; S.curLine = ''; S.curCol = 0; S.lastBlank = false; S.paging = false;
  const r = await api('/api/session/open', { direct: cfg, readonly: false });
  if (!r.ok) return toast(r.err || '直连失败', 1);
  S.directCfg = cfg;
  S.direct = { name: '直连 ' + cfg.ip, ip: cfg.ip, vendor: cfg.vendor || 'hw', proto: cfg.proto || 'ssh' };
  const boot = (r.elev ? r.elev + '\n' : '') + (r.text || '');
  if (seq !== S.connSeq) {
    // 后面还有更新的连接在跑，这条直连先挂后台标签，回显不写进当前终端
    S.tabs = S.tabs.filter((t) => t.sid !== r.sid).concat([{ sid: r.sid, id: '__direct', name: S.direct.name, ip: cfg.ip, off: r.next || 0, alive: true, buf: boot, curLine: '', rec: false }]);
    toast('直连 ' + cfg.ip + ' 已建立，放在后面的标签里');
    paintTabs();
    return;
  }
  S.sess = { id: '__direct', sid: r.sid, alive: true, name: S.direct.name, ip: cfg.ip };
  S.record = false;
  S.curLine = ''; S.curCol = 0; S.cmdBuf = ''; S.devLine = false; S.echoWait = null;
  S.tabs = S.tabs.filter((t) => t.sid !== r.sid);
  S.tabs.push({ sid: r.sid, id: '__direct', name: S.direct.name, ip: cfg.ip, off: r.next || 0, alive: true, rec: false });
  S.tabSid = r.sid;
  S.off = r.next || 0;
  // 设备回显里已经把提示符写进当前行，UI 提示另起一行放在最前面，别插在提示符后面
  S.termBuf = (r.elev ? r.elev + '\n' : '') + (r.text || '');
  S.tabs = S.tabs.map((t) => (t.sid === r.sid ? Object.assign(t, { buf: S.termBuf, curLine: S.curLine || '' }) : t));
  S.prompt = '直连 ' + cfg.ip + '>';
  if (location.hash === '#/console') viewConsole(); else location.hash = '#/console';
  startPoll();
  toast(r.state === 'bad' || r.state === 'need2' ? (r.elev || '权限提升失败') : '直连会话已建立', r.state === 'bad' || r.state === 'need2');
}

function saveTabBuf() {
  const t = S.tabs.find((x) => x.sid === (S.sess && S.sess.sid));
  if (!t) return;
  t.buf = S.termBuf;
  t.curLine = S.curLine;
  t.off = S.off;
  t.alive = !!(S.sess && S.sess.alive);
}

function paintTabs() {
  const box = $('#cTabs');
  if (!box) return;
  if (!S.tabs.length) { box.innerHTML = ''; return; }
  box.innerHTML = S.tabs.map((t) =>
    '<div class="tab' + (t.sid === S.tabSid ? ' on' : '') + '" data-tab="' + t.sid + '">' +
    (t.dot ? '<span class="dot" title="有新的批量回显"></span>' : '') +
    '<span class="nm">' + esc(t.name) + '</span><span class="x" data-closetab="' + t.sid + '">×</span></div>').join('');
  $$('[data-tab]', box).forEach((el) => el.onclick = (e) => {
    if (e.target.dataset && e.target.dataset.closetab) return;
    switchTab(el.dataset.tab);
  });
  $$('[data-closetab]', box).forEach((el) => el.onclick = (e) => { e.stopPropagation(); closeTab(el.dataset.closetab); });
}

function switchTab(sid) {
  const t = S.tabs.find((x) => x.sid === sid);
  if (!t) return;
  if (S.sess && S.sess.sid === sid) return;
  saveTabBuf();
  stopPoll();
  t.dot = false;
  S.sess = { id: t.id, sid, alive: t.alive };
  S.tabSid = sid;
  S.devSel = t.id;
  S.off = t.off || 0;
  // 各标签各自保留回显，切回来原样恢复
  S.termBuf = t.buf || '';
  S.curLine = t.curLine || '';
  S.cmdBuf = '';
  S.devLine = false; S.paging = false; S.lastBlank = false;
  const d = S.dev.find((x) => x.id === t.id);
  termRestore();
  if (!String(t.buf || '').trim()) {
    termSet('<div class="l ok">会话 · ' + esc(t.name || (d && d.name) || '') + (t.alive ? '' : '（已断开）') + '</div>');
  }
  if (d) { $('#cTitle').textContent = d.name; S.prompt = d.name + '>'; paintQuick(d); }
  S.record = !!t.rec;
  renderRecBox();
  $('#cStat').textContent = t.alive ? '已连接' : '已断开';
  paintTabs();
  if (t.alive) startPoll();
  focusCmd();
}

async function closeTab(sid) {
  const tb = S.tabs.find((t) => t.sid === sid);
  const rec = !!(tb && tb.rec);
  const r = await api('/api/session/close', { sid, saveLog: rec, download: !!(rec && S.recDl) });
  if (r && r.text) dlText(r.text, r.log);
  if (rec && r && r.log) toast('记录已存档：会话日志\\' + r.log);
  S.tabs = S.tabs.filter((t) => t.sid !== sid);
  if (S.tabSid === sid) {
    stopPoll();
    S.sess = null; S.tabSid = '';
    const term = $('#term'); if (term) termSet('<div class="l sys">会话已关闭</div>');
    const next = S.tabs[S.tabs.length - 1];
    if (next) switchTab(next.sid);
  }
  paintTabs();
  $('#cStat').textContent = '未连接';
}

function startPoll() {
  stopPoll();
  const gen = (S.pollGen = (S.pollGen || 0) + 1);
  S.pollTimer = setInterval(async () => {
    if (!S.sess) return stopPoll();
    const mySid = S.sess.sid;
    const myOff = S.off;
    const q = await api('/api/session/poll?sid=' + mySid + '&off=' + myOff);
    // 回执回来时如果已经切了会话 / 重开了轮询，这份数据属于上一台，直接丢掉，绝不能写进现在的终端
    if (gen !== S.pollGen || !S.sess || S.sess.sid !== mySid) return;
    if (!q.ok) {
      // 限速是临时的：别把它当成会话失效，更不要因此断开重连
      if (q.rate) {
        S.pollHit = (S.pollHit || 0) + 1;
        if (S.pollHit === 1) toast('服务端限速，正在自动降速重试…');
        return;
      }
      dropSession(q.err || '会话已失效'); return;
    }
    S.pollHit = 0;
    if (q.text) appendTerm(q.text);
    S.off = q.next;
    const tab = S.tabs.find((t) => t.sid === mySid);
    if (tab) { tab.off = S.off; tab.alive = q.alive; }
    if (!q.alive && S.sess.alive) dropSession('设备那头把会话关掉了');
  }, 450);
}
function stopPoll() { S.pollGen = (S.pollGen || 0) + 1; if (S.pollTimer) clearInterval(S.pollTimer); S.pollTimer = null; }
function updateStat() { const el = $('#cStat'); if (el) el.textContent = S.sess && S.sess.alive ? '已连接' : '已断开'; }

/* 会话掉了：先标记、停轮询，再自动重连（同一台设备，最多 3 次、间隔逐渐拉长）
   手机上设备那头偶尔会把空闲的 exec 会话掐掉，或 SSH 被网络抖一下断开，以前只能看到
   一串「还没连上设备」的红提示，现在自己接回去 */
async function dropSession(reason) {
  if (!S.sess) return;
  const cur = { sid: S.sess.sid, id: S.sess.id, name: S.sess.name, ip: S.sess.ip };
  S.sess.alive = false;
  stopPoll();
  updateStat();
  const tab = S.tabs.find((t) => t.sid === cur.sid);
  if (tab) tab.alive = false;
  paintTabs();
  if (S.reconnBusy) return;                 // 已经在重连了，别叠加
  S.reconnBusy = true;
  appendTerm('\n[会话已断开' + (reason ? '：' + reason : '') + '，正在自动重连…]\n');
  toast('连接掉了，正在自动重连…');
  const waits = [1200, 2500, 5000];
  for (let i = 0; i < waits.length; i++) {
    await new Promise((r) => setTimeout(r, waits[i]));
    // 这期间用户自己切了别处 / 手动重连了 / 关掉了会话，就不再插手
    if (!S.sess || S.sess.sid !== cur.sid) { S.reconnBusy = false; return; }
    let r = null;
    try {
      r = cur.id === '__direct' && S.directCfg
        ? await api('/api/session/open', { direct: S.directCfg, readonly: false })
        : await api('/api/session/open', { id: cur.id, readonly: false });
    } catch (e) { r = null; }
    if (r && r.ok) {
      const nt = { sid: r.sid, id: cur.id, name: cur.name || '设备', ip: cur.ip || '', off: r.next || 0,
        alive: true, buf: '', curLine: '', rec: false };
      S.tabs = S.tabs.filter((t) => t.sid !== r.sid && t.sid !== cur.sid).concat([nt]);
      S.sess = { id: cur.id, sid: r.sid, alive: true, name: cur.name, ip: cur.ip };
      S.off = nt.off; S.tabSid = r.sid;
      S.curLine = ''; S.curCol = 0; S.cmdBuf = ''; S.paging = false; S.echoWait = null;
      appendTerm('[已自动重连 · ' + (cur.name || '') + ']' + (r.elev ? '\n' + r.elev : '') + '\n');
      $('#cStat').textContent = '已连接';
      paintTabs(); startPoll(); focusCmd();
      S.reconnBusy = false;
      toast('已自动重连');
      return;
    }
  }
  S.reconnBusy = false;
  appendTerm('[自动重连失败，回到目录里点一次「连接」]\n');
  toast('自动重连失败，请手动重连', 1);
}

function pushLine(text, term, live) {
  text = String(text == null ? '' : text).replace(/[ \t]+$/, '');   // 行尾空格（擦提示留下的）去掉
  if (!text.replace(/[ \t]/g, '')) text = '';   // 纯空格行按空行算
  // 连续空行只留一行，避免设备每行末尾多回一个换行时满屏空行
  if (text === '') {
    if (S.lastBlank) return;
    S.lastBlank = true;
  } else {
    S.lastBlank = false;
  }
  const div = document.createElement('div');
  div.className = 'l out';
  if (text === '') div.innerHTML = '&nbsp;';
  else div.textContent = text;
  term.insertBefore(div, live);
}

function appendTerm(text) {
  // 按真实终端语义处理：\r 回行首覆盖（设备擦 More、刷新行都靠它）、\b 退一格、\n 换行。
  // 以前把 \r 一律当 \n，才会出现“一行里夹着 --More--”“回车后乱码”。
  let t = String(text || '')
    .replace(/\x1b\[[0-9;?]*K/g, '\u0001')      // 清到行尾
    .replace(/\x1b\[(\d*)C/g, (m, n) => '\u0003'.repeat(Math.min(400, parseInt(n || '1', 10))))   // 光标右移
    .replace(/\x1b\[(\d*)D/g, (m, n) => '\b'.repeat(Math.min(400, parseInt(n || '1', 10))))       // 光标左移
    .replace(/\x1b\[(\d*)G/g, (m, n) => '\r' + '\u0003'.repeat(Math.min(400, Math.max(0, parseInt(n || '1', 10) - 1))))
    .replace(/\x1b\[[0-9;?]*[A-Za-z]/g, '')     // 其它 ANSI 序列直接丢掉
    .replace(/\x00/g, '');
  if (!t) return;
  S.termBuf = (S.termBuf + t).slice(-120000);
  if (S.echoWait && t.indexOf(S.echoWait) >= 0) { S.echoWait = null; clearTimeout(S.echoT); }
  const term = $('#term');
  if (!term) { S.curLine = (S.curLine + t).slice(-4000); return; }
  const live = $('#live', term);
  const atBottom = term.scrollHeight - term.scrollTop - term.clientHeight < 60;
  for (const ch of t) {
    if (ch === '\n') {
      pushLine(S.curLine, term, live);
      S.curLine = ''; S.curCol = 0;
      continue;
    }
    if (ch === '\r') { S.curCol = 0; continue; }
    if (ch === '\b') { S.curCol = Math.max(0, S.curCol - 1); continue; }
    if (ch === '\u0003') {                      // 光标右移一格（ANSI ESC[nC）
      const c = S.curCol | 0;
      if (c >= S.curLine.length) S.curLine += ' ';
      S.curCol = c + 1;
      continue;
    }
    if (ch === '\u0001') { S.curLine = S.curLine.slice(0, S.curCol); continue; }
    const col = S.curCol | 0;
    if (col >= S.curLine.length) S.curLine += (col > S.curLine.length ? ' '.repeat(col - S.curLine.length) : '') + ch;
    else S.curLine = S.curLine.slice(0, col) + ch + S.curLine.slice(col + 1);
    S.curCol = col + 1;
  }
  // 设备擦提示时留下的行尾空格（比提示符长）要去掉，否则后面输入的命令会隔着一串空格
  const trimTail = S.curLine.replace(/[ \t]+$/, '');
  if (trimTail !== S.curLine) { S.curLine = trimTail; S.curCol = Math.min(S.curCol | 0, trimTail.length); }
  paintLive();
  detectPaging();
  if (atBottom) term.scrollTop = term.scrollHeight;
}

async function sendLine(line) {
  if (!S.sess || !S.sess.alive) { appendTerm('[未连接]\n'); return; }
  // 命令由设备回显；若 800ms 内没回显（个别设备关了 echo），本地补一行
  S.cmdBuf = '';
  paintLive();
  S.echoWait = line;
  clearTimeout(S.echoT);
  S.echoT = setTimeout(() => { if (S.echoWait === line) { S.echoWait = null; appendTerm(line + '\n'); } }, 800);
  const r = await api('/api/session/send', { sid: S.sess.sid, line, record: S.record });
  if (r && r.needConfirm) {
    const ok = await confirmWrites(r.writes, line);
    if (!ok) { appendTerm('! 已取消（只读模式拦截）\n'); return; }
    await api('/api/session/send', { sid: S.sess.sid, line, record: S.record, confirm: true });
  } else if (r && !r.ok) {
    appendTerm('! ' + (r.err || '下发失败') + '\n');
  }
  focusCmd();
}

function confirmWrites(writes, text) {
  return new Promise((resolve) => {
    let done = false;
    const fin = (v) => { if (!done) { done = true; resolve(v); } };
    const m = modal('<p style="font-size:13px;line-height:1.9">以下命令会改动设备配置，确认下发？</p>' +
      '<pre class="logbox" style="margin-top:10px;max-height:220px">' + esc((writes && writes.length ? writes.join('\n') : text)) + '</pre>' +
      '<p class="help" style="margin-top:10px;font-size:12px;color:var(--warn)">建议先确认该设备最近一次配置备份可用；操作将记入审计日志。</p>',
      {
        title: '写命令确认',
        foot: '<button class="btn" data-x>取消</button><button class="btn danger" id="wOk">确认下发</button>',
        onOpen(mask) {
          $('#wOk', mask).onclick = () => { fin(true); mask.close(); };
          mask.querySelector('[data-x]').onclick = () => { fin(false); mask.close(); };
        },
        onClose() { fin(false); },
      });
  });
}

/* 批量下发：多设备串行执行同一段脚本 */
function batchDispatch() {
  if (!S.dev.length) return toast('还没有设备', 1);
  const rows = S.dev.map((d) =>
    '<label style="display:flex;align-items:center;gap:8px;padding:7px 4px;border-bottom:1px solid var(--line2);font-size:13px">' +
    '<input type="checkbox" data-bd="' + d.id + '"><b style="font-weight:500">' + esc(d.name) + '</b>' +
    '<span class="muted mono" style="font-size:12px">' + esc(d.ip) + '</span>' +
    '<span class="tag plain" style="margin-left:auto">' + esc(vendorName(d.vendor)) + '</span></label>').join('');
  const m = modal('<div style="font-size:13px;color:var(--ink2);margin-bottom:8px">目标设备（串行执行，失败自动跳过）</div>' +
    '<div style="max-height:180px;overflow:auto;border:1px solid var(--line);border-radius:8px;padding:4px 10px">' + rows + '</div>' +
    '<div class="field"><label>脚本（一行一条命令，写命令需二次确认）</label>' +
    '<textarea id="bdScript" rows="6" style="width:100%;font-family:var(--mono);font-size:12.5px;padding:10px;border:1px solid var(--line);border-radius:8px" placeholder="display clock&#10;display version">' + esc(S.batchSeed || '') + '</textarea></div>' +
    '<div id="bdOut" style="margin-top:10px"></div>',
    {
      title: '批量下发', wide: true,
      onClose() { S.batchSeed = ''; },
      foot: '<button class="btn" data-x>取消</button><button class="btn primary" id="bdRun">开始下发</button>',
      onOpen(mask) {
        $('#bdRun', mask).onclick = async () => {
          const ids = $$('[data-bd]', mask).filter((c) => c.checked).map((c) => c.dataset.bd);
          const script = $('#bdScript', mask).value;
          if (!ids.length) return toast('请选择至少一台设备', 1);
          if (!script.trim()) return toast('脚本为空', 1);
          let r = await api('/api/batch/run', { ids, script });
          if (r.needConfirm) {
            const ok = await confirmWrites(r.writes, script);
            if (!ok) return;
            r = await api('/api/batch/run', { ids, script, confirm: true });
          }
          if (!r.ok) return toast(r.err || '下发失败', 1);
          const jid = r.job.id;
          const scriptText = script;
          $('#bdOut', mask).innerHTML = '<div class="muted" style="font-size:12.5px">执行中…（回显会同步打到控制台）</div>';
          $('#bdOut', mask).onclick = (e) => {
            const el = e.target.closest ? e.target.closest('[data-echo]') : null;
            if (!el) return;
            const pre = el.closest('div').parentElement.querySelector('pre');
            if (pre) pre.style.display = pre.style.display === 'none' ? 'block' : 'none';
          };
          const t = setInterval(async () => {
            const q = await api('/api/backup/job?id=' + jid);
            if (!q.ok) { clearInterval(t); return; }
            const j = q.job;
            const outBox = $('#bdOut');
            if (outBox) outBox.innerHTML = '<div style="font-size:12.5px;color:var(--muted);margin-bottom:6px">进度 ' + j.done + '/' + j.total +
              (j.current ? ' · ' + esc(j.current) : '') + '</div>' +
              j.items.map((it) => '<div style="padding:6px 0;border-bottom:1px solid var(--line2)"><div style="display:flex;gap:8px;font-size:12.5px"><b style="font-weight:500;min-width:120px">' + esc(it.name) +
                '</b>' + (it.ok ? '<span class="tag ok"><i></i>成功</span>' : '<span class="tag bad"><i></i>' + esc(it.err || '失败') + '</span>') +
                (it.ok && it.echo ? '<span class="link" style="margin-left:auto" data-echo="' + esc(it.name) + '">查看回显</span>' : '') + '</div>' +
                (it.ok && it.echo ? '<pre class="logbox" data-echobox="' + esc(it.name) + '" style="display:none;max-height:200px;margin-top:6px">' + esc(it.echo) + '</pre>' : '') + '</div>').join('');
            if (j.state === 'done') {
              clearInterval(t);
              const bad = (j.items || []).filter((x) => !x.ok).length;
              toast('批量下发完成：成功 ' + (j.total - bad) + ' 台' + (bad ? '，失败 ' + bad + ' 台' : ''), !!bad);
              batchEchoToConsole(j, scriptText);
            }
          }, 900);
        };
      },
    });
}

function batchEchoToConsole(job, script) {
  const items = (job && job.items) || [];
  if (!items.length) return;
  const cmds = String(script || '').split('\n').filter((x) => x.trim()).length;
  const head = '[批量下发] ' + items.length + ' 台 · ' + cmds + ' 条命令';
  const activeSid = (S.sess && S.sess.sid) || '';
  let txt = head + '\n';
  let html = '<div class="l sys">' + esc(head) + '</div>';
  let moved = 0;
  items.forEach((it) => {
    const line = '— ' + (it.name || '') + ' · ' + (it.ok ? '成功' : '失败：' + (it.err || ''));
    const body = it.ok && it.echo ? String(it.echo).replace(/\r/g, '').split('\n').slice(-40).join('\n') : '';
    let one = line + '\n' + (body ? body + '\n' : '');
    // 这台设备自己开着会话标签（且不是当前标签）→ 直接写进那个标签，别串到别人屏上
    const tab = S.tabs.find((t) => t.sid !== activeSid && t.id === it.id);
    if (tab) {
      tab.buf = ((tab.buf || '') + '\n' + one).slice(-120000);
      tab.dot = true;
      moved++;
      return;
    }
    txt += one;
    html += '<div class="l ' + (it.ok ? 'ok' : 'err') + '">' + esc(line) + '</div>';
    if (body) html += '<pre class="batch-out">' + esc(body) + '</pre>';
  });
  if (moved) {
    const tip = '另有 ' + moved + ' 台的结果已写进各自会话标签（标签上有橙点）';
    txt += tip + '\n';
    html += '<div class="l sys">' + esc(tip) + '</div>';
  }
  S.termBuf = (S.termBuf + '\n' + txt).slice(-120000);
  if (S.route === 'console' && $('#term')) { termAdd(html); paintLive(); }
  else toast(moved ? ('批量回显已写入 ' + moved + ' 个设备会话') : '批量回显已记录，切到「远程控制台」可查看');
  paintTabs();
}

async function closeSession(save) {
  let wasRec = false;
  if (S.sess) {
    const sid = S.sess.sid;
    wasRec = !!S.record;
    stopPoll();
    const r = await api('/api/session/close', { sid, saveLog: wasRec, download: !!(wasRec && S.recDl) });
    S.sess = null; S.record = false;
    S.rawQ = []; S.rawBusy = false; S.devLine = false;
    S.tabs = S.tabs.filter((t) => t.sid !== sid);
    if (S.tabSid === sid) S.tabSid = '';
    paintTabs(); renderRecBox();
    if (r && r.text) dlText(r.text, r.log);
  }
  updateStat();
  if (save) { toast(wasRec ? '会话已关闭，记录已存档到 会话日志' : '会话已关闭'); focusCmd(); }
}

/* 记录：勾上从现在开始记；取消勾选＝停下并存档到 会话日志 */
async function recToggle(on) {
  if (!S.sess) { S.record = false; renderRecBox(); return toast('请先连接设备再开记录', 1); }
  const r = await api('/api/session/record', { sid: S.sess.sid, on });
  if (!r.ok) { S.record = false; renderRecBox(); return toast(r.err, 1); }
  S.record = on;
  const t = S.tabs.find((x) => x.sid === S.sess.sid);
  if (t) t.rec = on;
  renderRecBox();
  if (on) toast('开始记录：之后的下发与回显都会存档到 会话日志');
  else {
    await logSave(true);            // 取消勾选即落盘（这时若勾着另存为，这一份会下载）
    S.recDl = false;                // 记录停了，另存为也跟着取消，不留一个悬着的勾
    try { localStorage.setItem('recDl', ''); } catch (x) { /* 忽略 */ }
    renderRecBox();
  }
}

/* 存档但不断开会话；另存为勾着就顺带下载一份 */
async function logSave(auto) {
  if (!S.sess) { if (!auto) toast('当前没有活动会话', 1); return; }
  const r = await api('/api/session/logsave', { sid: S.sess.sid, download: !!S.recDl });
  if (!r.ok) { if (!auto) toast(r.err, 1); return; }
  if (r.text) dlText(r.text, r.log);
  toast('已存档：会话日志\\' + r.log);
}

function dlText(text, name) {
  try {
    const fn = String(name || ('会话-' + Date.now() + '.txt')).replace(/[\\/:*?"<>|]/g, '_');
    const blob = new Blob(['\ufeff' + text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = /\.txt$/i.test(fn) ? fn : fn + '.txt';
    document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 2000);
  } catch (e) { toast('下载失败：' + e.message, 1); }
}

function renderRecBox() {
  const el = $('#rec'); if (el) el.checked = !!S.record;
  const dl = $('#recDl'); if (dl) dl.checked = !!S.recDl;
  const lb1 = el && el.closest('label'); if (lb1) lb1.classList.toggle('on', !!S.record);
  const lb2 = dl && dl.closest('label'); if (lb2) lb2.classList.toggle('on', !!S.recDl);
}

/* 控制台快捷键已合并到 consoleKey：按键原样送到设备 */

/* ------------------------------------------------ 快捷命令编辑 */
function editQuick() {
  const tmp = S.quick.map((q) => ({ name: q.name, vendor: q.vendor, cmds: q.cmds.slice() }));
  const vmap = Object.assign({}, S.vendors || {});
  const vbase = Object.assign({}, S.vbase || {});
  const delV = [];
  const BUILTIN_V = ['hw', 'h3c', 'cisco', 'ruijie', 'other'];
  const fold = S.qeFold = S.qeFold || {};
  let adding = false;
  const styleOpts = (cur) => [['hw', 'display 风格（华为/华三）'], ['cisco', 'show 风格（思科/锐捷）'], ['other', '自动判断']]
    .map(([v, t]) => '<option value="' + v + '"' + (cur === v ? ' selected' : '') + '>' + t + '</option>').join('');

  const render = () => '<div class="qe-vnames"><div class="qe-vh"><span>厂商（名称可改，也能自己新增；命令分组按这里显示）</span>' +
    '<button class="btn sm" data-newv="1">＋ 新增厂商</button></div>' +
    Object.keys(vmap).map((k) => '<label class="qe-vrow"><span>' + esc(k) + '</span>' +
      '<input class="qe-vname" data-vk="' + esc(k) + '" value="' + esc(vmap[k] || '') + '" maxlength="20">' +
      (BUILTIN_V.includes(k) ? '' : '<button class="btn sm danger" data-delv="' + esc(k) + '" title="删除这个厂商">删</button>') +
      '</label>').join('') +
    (adding ? '<div class="qe-newv"><input id="nvName" placeholder="厂商名称，如 中兴 / 天融信 / MikroTik" maxlength="20">' +
      '<input id="nvKey" placeholder="代号，可留空" maxlength="20">' +
      '<select id="nvBase">' + styleOpts('hw') + '</select>' +
      '<button class="btn sm primary" data-nvok="1">添加</button>' +
      '<button class="btn sm" data-nvno="1">取消</button></div>' : '') +
    '</div>' +
    Object.keys(vmap).map((k) => {
      const rows = tmp.map((q, i) => ({ q, i })).filter((x) => x.q.vendor === k);
      const open = !!fold[k];            // 编辑弹窗里厂商分区默认全部折叠
      return '<div class="qe-sec' + (open ? ' open' : '') + '"><div class="qe-sech" data-foldv="' + esc(k) + '">' +
        carSvg(open) + '<span class="vnm">' + esc(vmap[k] || k) + '</span>' +
        '<span class="sub">' + rows.length + ' 组</span>' +
        '<button class="btn sm" data-addv="' + esc(k) + '">＋ 加一组</button></div>' +
        (open ? '<div class="qe-sec-bd">' + (rows.length ? rows.map(({ q, i }) =>
          '<div class="qe-row" data-i="' + i + '"><div class="qe-hd">' +
          '<input class="qe-name" value="' + esc(q.name) + '" placeholder="命令组名称">' +
          '<button class="btn sm danger" data-del="' + i + '">删除</button></div>' +
          '<textarea class="qe-cmds" rows="' + Math.min(8, Math.max(2, q.cmds.length + 1)) + '" placeholder="一条命令一行，例如&#10;display version&#10;display vlan">' + esc(q.cmds.join('\n')) + '</textarea></div>').join('')
          : '<div class="qe-empty">这个厂商还没有命令组</div>') + '</div>' : '') + '</div>';
    }).join('');

  const m = modal('<div id="qBox">' + render() + '</div>',
    {
      title: '编辑快捷命令（按厂商分类 · 一条一行）', wide: true,
      foot: '<button class="btn" data-x>取消</button><button class="btn primary" id="qSave">保存</button>',
      onOpen(mask) {
        const sync = () => {
          $$('.qe-vname', mask).forEach((el) => { const v = el.value.trim(); if (v) vmap[el.dataset.vk] = v; });
          $$('.qe-row', mask).forEach((row) => {
            const i = +row.dataset.i;
            if (!tmp[i]) return;
            tmp[i].name = $('.qe-name', row).value.trim();
            tmp[i].cmds = $('.qe-cmds', row).value.split('\n').map((s) => s.trim()).filter(Boolean);
          });
        };
        const repaint = () => { $('#qBox', mask).innerHTML = render(); };
        mask.addEventListener('click', (e) => {
          const t = e.target;
          const ds = t.dataset || {};
          if (ds.del != null) { sync(); tmp.splice(+ds.del, 1); repaint(); return; }
          if (ds.addv) {
            sync();
            tmp.push({ name: '新命令组', vendor: ds.addv, cmds: [] });
            fold[ds.addv] = true;
            repaint();
            return;
          }
          if (ds.newv) { sync(); adding = true; repaint(); const el = $('#nvName', mask); if (el) el.focus(); return; }
          if (ds.nvno) { sync(); adding = false; repaint(); return; }
          if (ds.nvok) {
            const nm = ($('#nvName', mask).value || '').trim();
            if (!nm) return toast('请填厂商名称', 1);
            if (Object.values(vmap).indexOf(nm) >= 0) return toast('已经有同名厂商了', 1);
            let key = ($('#nvKey', mask).value || '').trim().toLowerCase();
            if (key && !/^[a-z][a-z0-9_-]{0,19}$/.test(key)) return toast('代号只能用字母开头的字母/数字/下划线', 1);
            if (!key) {
              const ascii = nm.toLowerCase().replace(/[^a-z0-9]/g, '');
              key = (ascii && /^[a-z]/.test(ascii)) ? ascii.slice(0, 20) : '';
            }
            let n = 1;
            while (!key || vmap[key]) { key = 'v' + n; n += 1; }
            sync();
            vmap[key] = nm;
            vbase[key] = $('#nvBase', mask).value;
            fold[key] = true;
            adding = false;
            repaint();
            toast('已加上 ' + nm + '，接着给它加命令组');
            return;
          }
          if (ds.delv) {
            const k = ds.delv;
            if (tmp.some((q) => q.vendor === k)) return toast('先删掉「' + (vmap[k] || k) + '」下面的命令组，再删这个厂商', 1);
            sync();
            delete vmap[k]; delete vbase[k];
            if (delV.indexOf(k) < 0) delV.push(k);
            repaint();
            return;
          }
          if (ds.foldv) {
            if (t.closest('button')) return;
            sync();                         // 折叠前先收下已输入的命令，别一折就丢
            const k = ds.foldv;
            fold[k] = !(!!fold[k]);
            repaint();
          }
        });
        $('#qSave', mask).onclick = async () => {
          sync();
          const rv = await api('/api/vendors', { map: vmap, base: vbase, del: delV });
          if (!rv.ok) return toast(rv.err, 1);
          const list = tmp.filter((q) => q.name && q.cmds.length);
          const r = await api('/api/quick/save', { list });
          if (!r.ok) return toast(r.err, 1);
          mask.close(); await refresh();
          const d = S.dev.find((x) => x.id === (S.sess ? S.sess.id : S.devSel)) || S.dev[0];
          if (d) paintQuick(d);
          toast('快捷命令与厂商设置已保存');
        };
      },
    });
}

/* ------------------------------------------------ 远程主机 */
function viewHosts() {
  const rows = S.hosts.length ? S.hosts.map((h) => {
    const has = S.pwds.host.includes(h.id);
    return '<tr><td class="strong" data-th="名称">' + esc(h.name) + '</td><td data-th="类型"><span class="tag ' + (h.kind === 'rdp' ? 'info' : 'plain') + '">' + (h.kind || 'rdp').toUpperCase() + '</span></td>' +
      '<td class="mono" data-th="地址">' + esc(h.url || h.ip) + (h.port && h.kind === 'rdp' ? ':' + h.port : '') + '</td>' +
      '<td class="muted" data-th="账号">' + esc(h.user || '-') + '</td>' +
      '<td style="white-space:nowrap" data-th="登录口令">' + (has ? '<span class="pwm">●●●●●●</span><span class="link" data-rev="' + h.id + '">查看</span>'
        : '<span class="muted">未设置</span>') + ' <span class="link" data-sp="' + h.id + '">' + (has ? '修改' : '设置') + '</span></td>' +
      '<td class="muted" data-th="备注">' + esc(h.note || '-') + '</td>' +
      '<td style="white-space:nowrap" data-th="操作">' +
      (h.kind === 'web'
        ? '<span class="link" data-ext="' + h.id + '" title="用系统默认浏览器打开，登录由你自己输">浏览器打开</span> '
        : '<span class="link" data-open="' + h.id + '" title="' + (has ? '已存登录口令，打开时自动填入账号与口令' : '未存口令，打开后需手动输入') + '">打开</span> ') +
      '<span class="link" data-ed="' + h.id + '">编辑</span> ' +
      '<span class="link danger" data-dl="' + h.id + '">删除</span></td></tr>';
  }).join('') : '<tr><td colspan="7" style="padding:32px;text-align:center;color:var(--muted)">还没有远程主机</td></tr>';

  $('#app').innerHTML =
    '<div class="page-head"><div><h1>远程主机</h1><p>RDP 桌面一键拉起本机客户端并自动填账号口令；Web 管理页交给系统浏览器打开</p></div>' +
    '<div class="actions"><button class="btn" id="expH">导出主机</button><button class="btn" id="addH">添加主机</button>' +
    '<button class="btn" id="expAll">导出全部（含设备）</button></div></div>' +
    '<div class="card"><div class="card-bd flush"><div class="tbl-wrap"><table class="tbl hosts"><thead><tr><th>名称</th><th>类型</th><th>地址</th><th>账号</th><th>登录口令</th><th>备注</th><th>操作</th></tr></thead>' +
    '<tbody>' + rows + '</tbody></table></div></div></div>';

  $('#addH').onclick = () => editHost(null);
  $('#expH').onclick = () => location.href = '/api/export?kind=hosts';
  $('#expAll').onclick = () => location.href = '/api/export?kind=all';
  $$('[data-open]').forEach((b) => b.onclick = async () => {
    const h = S.hosts.find((x) => x.id === b.dataset.open) || {};
    if ((h.kind || 'rdp') !== 'rdp') return;                       // Web 主机走「浏览器打开」，这里不管
    if (isPhone()) return openRdpOnPhone(h);                       // 手机端不点亮电脑那台：给地址账号自己连
    const r = await api('/api/hosts/open', { id: b.dataset.open });
    if (!r.ok) return toast(r.err, 1);
    if (r.auto) return toast('已拉起远程桌面，账号与口令已自动填入');
    toast(r.rdp ? '已拉起远程桌面，账号已填入（没有可用的口令）' : '已拉起本机客户端');
  });
  $$('[data-ext]').forEach((b) => b.onclick = async () => {
    const h = S.hosts.find((x) => x.id === b.dataset.ext) || {};
    if (isPhone()) return openWebOnPhone(h);                       // 手机上就在手机浏览器里开，不去动电脑
    const r = await api('/api/hosts/open', { id: b.dataset.ext });
    toast(r.ok ? '已交给系统浏览器打开' : r.err, !r.ok);
  });
  $$('[data-ed]').forEach((b) => b.onclick = () => editHost(b.dataset.ed));
  $$('[data-dl]').forEach((b) => b.onclick = async () => {
    if (!confirm('确定删除该主机？')) return;
    await api('/api/hosts/delete', { id: b.dataset.dl }); toast('已删除'); refresh();
  });
  $$('[data-rev]').forEach((b) => b.onclick = () => revealPwd('host', b.dataset.rev));
  $$('[data-sp]').forEach((b) => b.onclick = () => setPwd('host', b.dataset.sp));
}

/* 这台是不是手机/平板：是的话「打开」不能再让服务器那台电脑弹窗，一切在手机侧处理 */
function isPhone() {
  return /Android|iPhone|iPad|iPod|Mobile|HarmonyOS/i.test(navigator.userAgent || '') ||
    (window.matchMedia && matchMedia('(pointer:coarse)').matches && innerWidth < 820);
}

/* Web 管理页：手机端直接开设备自己的地址（不走备份中心代理，地址栏就是设备 IP） */
function openWebOnPhone(h) {
  const target = h.url || ('http://' + (h.ip || ''));
  const w = window.open(target, '_blank');
  if (!w) return toast('手机浏览器拦了新窗口，允许弹窗后再点一次', 1);
  toast('已在手机上打开 ' + target);
}

/* RDP 桌面：手机端没有 mstsc，也不该去点亮电脑那台；把地址账号摆出来方便复制 */
function openRdpOnPhone(h) {
  const addr = (h.ip || '') + (h.port ? ':' + h.port : '');
  const m = modal('<div class="form-grid">' +
    fld('远程地址', '<input id="phAddr" value="' + esc(addr) + '" readonly>') +
    fld('账号', '<input id="phUser" value="' + esc(h.user || '-') + '" readonly>') + '</div>' +
    '<p class="help" style="margin-top:8px;font-size:12px;color:var(--muted)">手机端不会去拉起电脑上的远程桌面窗口。复制地址和账号，用手机上的远程桌面 App（如 Microsoft Remote Desktop / RD Client）连过去即可；点输入框可整段选中。</p>',
    { title: '手机端打开远程桌面 · ' + esc(h.name || ''), foot: '<button class="btn" id="phCopyAll">复制地址与账号</button><button class="btn primary" data-x>知道了</button>' });
  $('#phCopyAll', m).onclick = () => {
    const txt = addr + '  ' + (h.user || '');
    const done = () => toast('地址与账号已复制');
    const fail = () => toast('复制失败，请长按输入框手动复制', 1);
    if (navigator.clipboard) navigator.clipboard.writeText(txt).then(done, fail);
    else fail();
  };
  $('#phAddr', m).onclick = (e) => e.target.select();
  $('#phUser', m).onclick = (e) => e.target.select();
}

function editHost(id) {
  const h = S.hosts.find((x) => x.id === id) || { name: '', kind: 'rdp', ip: '', port: '', url: '', user: '', note: '' };
  modal('<div class="form-grid">' +
    fld('名称 *', '<input id="hName" value="' + esc(h.name) + '" placeholder="核心机房跳板机">') +
    fld('类型', '<select id="hKind"><option value="rdp"' + (h.kind === 'rdp' ? ' selected' : '') + '>RDP 远程桌面</option><option value="web"' + (h.kind === 'web' ? ' selected' : '') + '>Web 管理页</option></select>') +
    fld('显示方式', '<select id="hDisp"><option value="full"' + (h.display !== 'win' ? ' selected' : '') + '>全屏（推荐，可随时还原成窗口）</option><option value="win"' + (h.display === 'win' ? ' selected' : '') + '>窗口（可拉伸，画面自适应）</option></select>') +
    fld('IP / 地址', '<input id="hIp" value="' + esc(h.ip) + '" placeholder="10.10.0.9">') +
    fld('端口', '<input id="hPort" value="' + esc(h.port || '') + '" placeholder="RDP 3389">') +
    fld('Web 地址（选填）', '<input id="hUrl" value="' + esc(h.url || '') + '" placeholder="https://10.10.0.9">') +
    fld('账号', '<input id="hUser" value="' + esc(h.user) + '">') +
    fld('登录口令', '<input id="hPwd" type="password" placeholder="留空则不修改">') +
    fld('备注', '<input id="hNote" value="' + esc(h.note || '') + '">') + '</div>',
    {
      title: id ? '编辑主机' : '添加主机',
      foot: '<button class="btn" data-x>取消</button><button class="btn primary" id="hOk">保存</button>',
      onOpen(mask) {
        $('#hOk', mask).onclick = async () => {
          const host = {
            id: h.id || '', name: $('#hName', mask).value.trim(), kind: $('#hKind', mask).value,
            display: $('#hDisp', mask).value,
            ip: $('#hIp', mask).value.trim(), port: $('#hPort', mask).value.trim(),
            url: $('#hUrl', mask).value.trim(), user: $('#hUser', mask).value.trim(),
            note: $('#hNote', mask).value.trim(),
          };
          if (!host.name) return toast('名称必填', 1);
          const hp = $('#hPwd', mask).value;
          if (hp && !S.vault.unlocked) { if (!await ensureUnlocked()) return; }
          const r = await api('/api/hosts/save', { host, pwd: hp || '' });
          if (!r.ok) return toast(r.err, 1);
          mask.close(); toast('已保存'); refresh();
        };
      },
    });
}

/* ------------------------------------------------ 配置对比（上传两份文件，与备份对比同一套视图） */

/* 结果渲染：备份记录「对比所选」和「配置对比」页共用，保证两边长得一模一样 */
/* 对比区右上角的「显示行号」勾选框：三处对比入口共用，勾选状态记在 localStorage */
function diffLnChk() {
  return '<label class="rdonly" style="gap:6px"><input type="checkbox" class="dfLn"' +
    (S.diffLn ? ' checked' : '') + '> 显示行号</label>';
}

function bindDiffLn(repaint) {
  $$('.dfLn').forEach((el) => {
    el.onchange = () => {
      S.diffLn = el.checked;
      localStorage.setItem('diffln', S.diffLn ? '1' : '0');
      repaint();
    };
  });
}

function diffBodyHtml(d, mode, na, nb, showLn) {
  const ln = showLn == null ? S.diffLn : showLn;
  if (mode === 'split') {
    const pairs = d.pairs || [];
    if (!pairs.length) {
      return '<div style="padding:24px;text-align:center;color:var(--muted);font-size:13px">两份配置内容相同</div>';
    }
    const cols = ln
      ? '<colgroup><col style="width:46px"><col><col style="width:46px"><col></colgroup>'
      : '<colgroup><col><col></colgroup>';
    const head = ln
      ? '<thead><tr><th colspan="2">旧 · ' + esc(na) + '</th><th colspan="2">新 · ' + esc(nb) + '</th></tr></thead>'
      : '<thead><tr><th>旧 · ' + esc(na) + '</th><th>新 · ' + esc(nb) + '</th></tr></thead>';
    return '<div class="dsplit"><table>' + cols + head + '<tbody>' +
      pairs.map((r) => {
        const cls = r[0] === '~' ? 'ds-chg' : r[0] === '-' ? 'ds-del' : r[0] === '+' ? 'ds-add' : 'ds-eq';
        return '<tr class="' + cls + '">' +
          (ln ? '<td class="ln">' + (r[1] == null ? '' : r[1]) + '</td>' : '') +
          '<td class="tx a">' + esc(r[2] == null ? '' : r[2]) + '</td>' +
          (ln ? '<td class="ln">' + (r[3] == null ? '' : r[3]) + '</td>' : '') +
          '<td class="tx b">' + esc(r[4] == null ? '' : r[4]) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }
  if (!(d.rows || []).length) {
    return '<div style="padding:24px;text-align:center;color:var(--muted);font-size:13px">两份配置内容相同</div>';
  }
  // 合并视图的行号按 unified 顺序自己数：'-' 走旧文件号、'+' 走新文件号、其余两边同步
  let o = 0, n = 0;
  const no = (r) => {
    if (r[0] === '+') { n += 1; return n; }
    if (r[0] === '-') { o += 1; return o; }
    o += 1; n += 1; return o;
  };
  return '<div class="dmerge">' + d.rows.map((r) => {
    const cls = r[0] === '+' ? 'dm-add' : r[0] === '-' ? 'dm-del' : 'dm-eq';
    const num = no(r);
    return '<div class="' + cls + '">' +
      (ln ? '<span class="dnum">' + num + '</span>' : '') +
      esc(r[0] + ' ' + r[1]) + '</div>';
  }).join('') + '</div>';
}

/* 读文件：UTF-8 优先，失败按 GBK 解（老锐捷/华为导出的配置常是 GBK） */
function readCfgFile(file) {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onerror = () => reject(new Error('读取失败'));
    fr.onload = () => {
      const buf = fr.result;
      let text = '';
      try {
        text = new TextDecoder('utf-8', { fatal: true }).decode(buf);
      } catch (e) {
        try { text = new TextDecoder('gbk').decode(buf); } catch (e2) { text = new TextDecoder('utf-8').decode(buf); }
      }
      resolve(text.replace(/\r\n/g, '\n').replace(/\r/g, '\n'));
    };
    fr.readAsArrayBuffer(file);
  });
}

function viewDiff() {
  const dz = (side, title) =>
    '<div class="dz" id="dz' + side + '" data-side="' + side + '">' +
    '<input type="file" hidden id="f' + side + '">' +
    '<div class="dz-empty">' +
    '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' +
    '<path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/></svg>' +
    '<b>' + title + '</b>' +
    '<span>点击选择文件，或把文件拖进来</span>' +
    '<em>支持 .txt / .cfg / .conf / .log，单个 ≤ 4MB</em></div>' +
    '<div class="dz-file" hidden></div></div>';

  $('#app').innerHTML =
    '<div class="page-head"><div><h1>配置对比</h1>' +
    '<p>把两份导出的配置直接拖进来对比，不写入备份目录 · 与「备份记录 → 对比所选」同一套合并/分开视图</p></div>' +
    '<div class="actions"><button class="btn" id="dfClear">清空重来</button></div></div>' +
    '<div class="grid-2">' + dz('A', '旧配置') + dz('B', '新配置') + '</div>' +
    '<div class="card" style="margin-top:14px"><div class="card-bd" style="display:flex;align-items:center;gap:14px;flex-wrap:wrap">' +
    '<div class="seg" id="dfSeg">' +
    '<button data-m="merge" class="' + (S.diffMode === 'merge' ? 'on' : '') + '">合并对比</button>' +
    '<button data-m="split" class="' + (S.diffMode === 'split' ? 'on' : '') + '">分开对比</button></div>' +
    '<label class="rdonly" style="gap:7px"><input type="checkbox" id="dfIg"> 忽略行首尾空白</label>' +
    diffLnChk() +
    '<button class="btn primary" id="dfGo" disabled>开始对比</button>' +
    '<span class="help" id="dfTip" style="margin:0">两边都选好文件后即可对比；文件只在内存里过一遍，不落盘。</span>' +
    '</div></div>' +
    '<div id="dfOut" style="margin-top:14px"></div>';

  const pick = { A: null, B: null };

  const paintZone = (side) => {
    const z = $('#dz' + side);
    const cur = pick[side];
    const empty = z.querySelector('.dz-empty');
    const info = z.querySelector('.dz-file');
    z.classList.toggle('filled', !!cur);
    empty.style.display = cur ? 'none' : 'flex';
    info.style.display = cur ? 'block' : 'none';
    if (cur) {
      info.innerHTML = '<div style="display:flex;align-items:center;gap:10px;min-width:0">' +
        '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" style="flex:none"><path d="M6 3h9l4 4v14H6z"/><path d="M9 12h7M9 16h5"/></svg>' +
        '<div style="min-width:0"><b style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + esc(cur.name) + '</b>' +
        '<span style="font-size:12px;color:var(--muted)">' + cur.lines + ' 行 · ' + (cur.size / 1024).toFixed(1) + ' KB</span></div>' +
        '<button class="btn sm" style="margin-left:auto" data-re>重新选择</button></div>';
      info.querySelector('[data-re]').onclick = (e) => { e.stopPropagation(); $('#f' + side).click(); };
    }
    $('#dfGo').disabled = !(pick.A && pick.B);
  };

  const take = async (side, file) => {
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) return toast('文件太大，单个上限 4MB', 1);
    try {
      const text = await readCfgFile(file);
      pick[side] = { name: file.name, size: file.size, text, lines: text.split('\n').length };
      paintZone(side);
      paintOut();
    } catch (e) {
      toast('读取失败：' + (e.message || e), 1);
    }
  };

  ['A', 'B'].forEach((side) => {
    const z = $('#dz' + side);
    z.onclick = () => $('#f' + side).click();
    $('#f' + side).onchange = (e) => take(side, e.target.files[0]);
    z.ondragover = (e) => { e.preventDefault(); z.classList.add('hot'); };
    z.ondragleave = () => z.classList.remove('hot');
    z.ondrop = (e) => {
      e.preventDefault(); z.classList.remove('hot');
      take(side, e.dataTransfer.files && e.dataTransfer.files[0]);
    };
    paintZone(side);
  });

  const cache = {};
  const paintOut = async () => {
    const box = $('#dfOut');
    if (!pick.A || !pick.B) { box.innerHTML = ''; return; }
    const key = S.diffMode + '|' + (($('#dfIg') && $('#dfIg').checked) ? '1' : '0');
    box.innerHTML = '<div class="card"><div class="card-bd" style="color:var(--muted);font-size:13px">正在对比…</div></div>';
    let d = cache[key];
    if (!d) {
      d = await api('/api/diff/files', {
        a: pick.A.text, b: pick.B.text, name_a: pick.A.name, name_b: pick.B.name,
        mode: S.diffMode, ignore: !!($('#dfIg') && $('#dfIg').checked),
      });
      if (!d.ok) {
        box.innerHTML = '<div class="card"><div class="card-bd"><p class="help" style="margin:0">' + esc(d.err || '对比失败') + '</p></div></div>';
        return;
      }
      cache[key] = d;
    }
    box.innerHTML = '<div class="card"><div class="card-bd">' +
      '<div style="display:flex;align-items:center;gap:10px;font-size:12.5px;color:var(--muted);margin-bottom:10px;flex-wrap:wrap">' +
      '<span class="mono">' + esc(pick.A.name) + '</span><span>→</span><span class="mono">' + esc(pick.B.name) + '</span>' +
      '<span style="color:var(--ok)">+' + d.plus + '</span><span style="color:var(--bad)">−' + d.minus + '</span>' +
      (S.diffMode === 'split' && d.same != null ? '<span>' + d.same + ' 行相同</span>' : '') +
      '<span style="margin-left:auto">' + (d.a ? d.a.lines : '') + ' 行 / ' + (d.b ? d.b.lines : '') + ' 行</span></div>' +
      diffBodyHtml(d, S.diffMode, pick.A.name, pick.B.name) +
      (d.truncated ? '<p class="help" style="margin-top:8px;color:var(--warn)">内容过长，仅显示前 4000 行</p>' : '') +
      '</div></div>';
  };

  $$('#dfSeg button').forEach((b) => {
    b.onclick = () => {
      S.diffMode = b.dataset.m;
      localStorage.setItem('diffmode', S.diffMode);
      $$('#dfSeg button').forEach((x) => x.classList.toggle('on', x === b));
      paintOut();
    };
  });
  $('#dfIg').onchange = () => paintOut();
  bindDiffLn(paintOut);
  $('#dfGo').onclick = () => paintOut();
  $('#dfClear').onclick = () => {
    pick.A = pick.B = null;
    ['A', 'B'].forEach((s) => { $('#f' + s).value = ''; paintZone(s); });
    paintOut();
    toast('已清空');
  };
}

/* ------------------------------------------------ 备份记录（版本 + 对比） */
/* 手机备份记录卡：文件名一行（等长省略）、大小时间一行、目录与查看下载一行 */
function verCards(vis, dev) {
  if (!dev) return '<div class="mobempty">这个目录下没有设备，换一个 ' + esc(S.lvName.lv1) +
    ' / ' + esc(S.lvName.lv2) + ' / 分组 再试</div>';
  if (!vis.length) return '<div class="mobempty">' + (S.versions.length
    ? '这个时间范围内没有记录，把时间改成「全部时间」就能看到这台设备的全部 ' + S.versions.length + ' 个版本'
    : '该设备还没有备份记录，先执行一次备份') + '</div>';
  return '<div class="vercards">' + vis.map((v, i) =>
    '<div class="vercard"><div class="vc-top"><span class="vc-name">' + esc(v.name) + '</span>' +
      '<input type="checkbox" data-cmp="' + i + '"></div>' +
    '<div class="vc-sub">' + esc(fmtSize(v.size)) + ' · ' + esc(v.mtime) + '</div>' +
    '<div class="vc-ft"><span class="muted">' + esc(String(v.group || '').split(' / ').join(' › ')) + '</span>' +
      '<div class="dc-ops"><button class="btn sm" data-v="' + esc(v.rel) + '">查看</button>' +
      '<a class="btn sm" href="#" data-dl="/api/download?path=' + encodeURIComponent(v.rel) + '">下载</a></div></div></div>').join('') + '</div>';
}

async function viewVersions() {
  if (!S.dev.length) {
    $('#app').innerHTML = '<div class="page-head"><div><h1>备份记录</h1><p>按设备查看历史配置与差异</p></div></div>' +
      '<div class="card"><div class="card-bd" style="text-align:center;padding:40px;color:var(--muted)">还没有设备，先到「设备管理」添加</div></div>';
    return;
  }
  // 先按 一级目录 → 二级目录 → 分组 收敛，再选设备，设备多了也好找
  const inScope = (d) => (!S.verLv1 || d.lv1 === S.verLv1) && (!S.verLv2 || d.lv2 === S.verLv2) && (!S.verGrp || d.group === S.verGrp);
  const scope = S.dev.filter(inScope);
  if (S.verDev && !scope.some((d) => d.id === S.verDev)) S.verDev = '';
  const dev = scope.find((d) => d.id === S.verDev) || scope[0] || null;
  if (dev) S.verDev = dev.id;
  const r = dev ? await api('/api/versions?id=' + dev.id) : { items: [] };
  S.versions = r.items || [];

  // 时间范围：默认「全部时间」，看到的就是这台设备的完整历史；只有主动收窄才过滤
  const pad2 = (n) => (n < 10 ? '0' : '') + n;
  const ymdOf = (d) => d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate());
  const nowD = new Date();
  const todayS = ymdOf(nowD);
  const backS = (n) => ymdOf(new Date(nowD.getTime() - n * 86400000));
  const dayOf = (v) => {
    const s = String(v.day || '');
    if (/^\d{8}$/.test(s)) return s;
    return v.ts ? ymdOf(new Date(v.ts * 1000)) : '';
  };
  const keepDay = (v) => {
    if (!S.verDays) return true;
    const d = dayOf(v);
    if (!d) return false;
    if (S.verDays === 'today') return d === todayS;
    if (S.verDays === '7') return d >= backS(6);
    if (S.verDays === '30') return d >= backS(29);
    if (S.verDays === 'year') return d.slice(0, 4) === todayS.slice(0, 4);
    return true;
  };
  const vis = S.versions.filter(keepDay);
  const rows = !dev ? '<tr><td colspan="6" style="padding:32px;text-align:center;color:var(--muted)">这个目录下没有设备，换一个 ' + esc(S.lvName.lv1) + ' / ' + esc(S.lvName.lv2) + ' / 分组 再试</td></tr>'
    : vis.length ? vis.map((v, i) =>
      '<tr><td style="width:34px"><input type="checkbox" data-cmp="' + i + '"></td>' +
      '<td>' + esc(String(v.group || '').split(' / ').join(' › ')) + '</td><td class="mono">' + esc(v.name) + '</td>' +
      '<td class="muted">' + fmtSize(v.size) + '</td><td class="muted">' + esc(v.mtime) + '</td>' +
      '<td style="white-space:nowrap"><span class="link" data-v="' + esc(v.rel) + '">查看</span> ' +
      '<a class="link" href="#" data-dl="/api/download?path=' + encodeURIComponent(v.rel) + '">下载</a></td></tr>').join('')
    : (S.versions.length
      ? '<tr><td colspan="6" style="padding:32px;text-align:center;color:var(--muted)">这个时间范围内没有记录，把时间改成「全部时间」就能看到这台设备的全部 ' + S.versions.length + ' 个版本</td></tr>'
      : '<tr><td colspan="6" style="padding:32px;text-align:center;color:var(--muted)">该设备还没有备份记录，先执行一次备份</td></tr>');

  const l1s = uniqSort(S.dev.map((d) => d.lv1));
  const l2s = uniqSort(S.dev.filter((d) => !S.verLv1 || d.lv1 === S.verLv1).map((d) => d.lv2));
  const gs = uniqSort(S.dev.filter((d) => (!S.verLv1 || d.lv1 === S.verLv1) && (!S.verLv2 || d.lv2 === S.verLv2)).map((d) => d.group));

  $('#app').innerHTML =
    '<div class="page-head"><div><h1>备份记录</h1><p>先按 ' + esc(S.lvName.lv1) + ' → ' + esc(S.lvName.lv2) + ' → 分组 缩小范围，再选设备与时间看历史版本 · 勾选两份可对比</p></div>' +
    '<div class="actions"><button class="btn primary" id="vBak"' + (dev ? '' : ' disabled') + '>立即备份此设备</button></div></div>' +
    '<div class="card"><div class="toolbar">' +
    '<select class="sel" id="vf1"><option value="">全部' + esc(S.lvName.lv1) + '</option>' +
    l1s.map((g) => '<option' + (S.verLv1 === g ? ' selected' : '') + '>' + esc(g) + '</option>').join('') + '</select>' +
    '<select class="sel" id="vf2"><option value="">全部' + esc(S.lvName.lv2) + '</option>' +
    l2s.map((g) => '<option' + (S.verLv2 === g ? ' selected' : '') + '>' + esc(g) + '</option>').join('') + '</select>' +
    '<select class="sel" id="vfg"><option value="">全部分组</option>' +
    gs.map((g) => '<option' + (S.verGrp === g ? ' selected' : '') + '>' + esc(g) + '</option>').join('') + '</select>' +
    '<select class="sel" id="verDev"' + (scope.length ? '' : ' disabled') + '>' + (scope.length
      ? scope.map((d) => '<option value="' + d.id + '"' + (dev && d.id === dev.id ? ' selected' : '') + '>' +
        esc(d.name + ' · ' + d.ip) + '</option>').join('')
      : '<option value="">（该目录下没有设备）</option>') + '</select>' +
    '<select class="sel" id="vfd" title="按备份时间筛选，默认全部时间">' +
    [['', '全部时间'], ['today', '今天'], ['7', '最近 7 天'], ['30', '最近 30 天'], ['year', '今年']]
      .map((o) => '<option value="' + o[0] + '"' + (S.verDays === o[0] ? ' selected' : '') + '>' + o[1] + '</option>').join('') +
    '</select>' +
    '<div class="r"><span class="muted" style="font-size:12.5px">当前范围 ' + scope.length + ' 台设备</span>' +
    '<button class="btn sm" id="vDiff">对比所选</button></div></div>' +
    '<div class="card-hd"><h3>' + esc(dev ? dev.name : '未选择设备') + '</h3><span class="sub">' +
    (dev ? vis.length + ' 个版本' + (vis.length !== S.versions.length ? '（共 ' + S.versions.length + ' 个）' : '') +
      ' · ' + esc(String(dev.lv1 || '').split(' / ').join(' › ')) +
      (dev.lv2 ? ' › ' + esc(dev.lv2) : '') + (dev.group ? ' › ' + esc(dev.group) : '') : '换个目录看看') + '</span></div>' +
    (isMob()
      ? '<div class="card-bd flush">' + verCards(vis, dev) + '</div></div>'
      : '<div class="card-bd flush"><table class="tbl"><thead><tr><th></th><th>目录</th><th>文件名</th><th>大小</th><th>备份时间</th><th>操作</th></tr></thead>' +
        '<tbody>' + rows + '</tbody></table></div></div>');

  $('#vf1').onchange = (e) => {
    S.verLv1 = e.target.value;
    if (S.verLv2 && !S.dev.some((d) => (!S.verLv1 || d.lv1 === S.verLv1) && d.lv2 === S.verLv2)) S.verLv2 = '';
    if (S.verGrp && !S.dev.some((d) => (!S.verLv1 || d.lv1 === S.verLv1) && (!S.verLv2 || d.lv2 === S.verLv2) && d.group === S.verGrp)) S.verGrp = '';
    viewVersions();
  };
  $('#vf2').onchange = (e) => {
    S.verLv2 = e.target.value;
    if (S.verGrp && !S.dev.some((d) => (!S.verLv1 || d.lv1 === S.verLv1) && (!S.verLv2 || d.lv2 === S.verLv2) && d.group === S.verGrp)) S.verGrp = '';
    viewVersions();
  };
  $('#vfg').onchange = (e) => { S.verGrp = e.target.value; viewVersions(); };
  if (scope.length) $('#verDev').onchange = (e) => { S.verDev = e.target.value; viewVersions(); };
  $('#vfd').onchange = (e) => { S.verDays = e.target.value; viewVersions(); };
  if (dev) $('#vBak').onclick = () => startBackup([dev.id]);
  $('#vDiff').onclick = async () => {
    const picks = $$('[data-cmp]').filter((c) => c.checked).map((c) => vis[+c.dataset.cmp]);
    if (picks.length !== 2) return toast('请勾选两个版本（先后不影响，蓝色为新增）', 1);
    picks.sort((a, b) => (a.day + a.hm).localeCompare(b.day + b.hm));
    const qs = 'a=' + encodeURIComponent(picks[0].rel) + '&b=' + encodeURIComponent(picks[1].rel);
    const cache = {};
    const load = async (m) => {
      if (!cache[m]) cache[m] = await api('/api/diff?' + qs + (m === 'split' ? '&mode=split' : ''));
      return cache[m];
    };
    const mask = modal('<div id="diffBody"></div>', {
      title: '配置对比', wide: true, foot: '<button class="btn" data-x>关闭</button>',
    });
    const paint = async () => {
      const box = $('#diffBody', mask);
      if (!box) return;
      box.innerHTML = '<div style="padding:18px;color:var(--muted);font-size:13px">正在对比…</div>';
      const d = await load(S.diffMode);
      if (!d.ok) { box.innerHTML = '<p class="help">' + esc(d.err || '对比失败') + '</p>'; return; }
      const seg = '<div class="seg" id="diffSeg">' +
        '<button data-m="merge" class="' + (S.diffMode === 'merge' ? 'on' : '') + '">合并对比</button>' +
        '<button data-m="split" class="' + (S.diffMode === 'split' ? 'on' : '') + '">分开对比</button></div>';
      const head = '<div style="display:flex;align-items:center;gap:10px;font-size:12.5px;color:var(--muted);margin-bottom:10px">' +
        '<span class="mono">' + esc(picks[0].name) + '</span><span>→</span><span class="mono">' + esc(picks[1].name) + '</span>' +
        '<span style="color:var(--ok)">+' + d.plus + '</span><span style="color:var(--bad)">-' + d.minus + '</span>' +
        (S.diffMode === 'split' && d.same != null ? '<span>' + d.same + ' 行相同</span>' : '') +
        '<span style="margin-left:auto"></span>' + diffLnChk() + seg + '</div>';
      box.innerHTML = head + diffBodyHtml(d, S.diffMode, picks[0].name, picks[1].name) +
        (d.truncated ? '<p class="help" style="margin-top:8px;color:var(--warn)">内容过长，仅显示前 4000 行</p>' : '');
      $$('#diffSeg button').forEach((b) => {
        b.onclick = () => { S.diffMode = b.dataset.m; localStorage.setItem('diffmode', S.diffMode); paint(); };
      });
      bindDiffLn(paint);
    };
    paint();
  };
  $$('[data-v]').forEach((b) => b.onclick = () => viewFile(b.dataset.v));
}

/* ------------------------------------------------ 审计 */
async function viewAudit() {
  const r = await api('/api/audit?limit=300');
  const items = r.items || [];
  /* 来源：核心审计原本只有 时间/操作/对象/说明/结果，v2.10.37 起壳层补 ip + dev（手机 / 电脑） */
  const src = (x) => (x.ip
    ? esc(x.ip) + (x.dev ? '<br><span style="opacity:.62;font-size:11.5px">' + esc(x.dev) + '</span>' : '')
    : '<span class="muted">—</span>');
  $('#app').innerHTML =
    '<div class="page-head"><div><h1>审计日志</h1><p>登录、查看口令、写命令、备份与配置变更留痕（含来源 IP 与手机 / 电脑）</p></div>' +
    '<div class="actions"><button class="btn" id="aRefresh">刷新</button></div></div>' +
    '<div class="card"><div class="card-bd flush">' + (items.length ?
      (isMob()
        // 手机上五列表格挤成竖排文字（时间和「登录」都被压成一字一行），改成一行一条的卡片式列表
        ? items.map((x) => '<div class="li audrow"><div class="txt"><span class="atime">' + esc(x.t) + '</span>' +
            '<b>' + esc(x.act) + ' · ' + esc(x.target || '-') +
            (x.ok ? '<span class="tag ok"><i></i>成功</span>' : '<span class="tag bad"><i></i>失败</span>') + '</b>' +
            (x.detail ? '<span class="adet">' + esc(x.detail) + '</span>' : '') +
            (x.ip ? '<span class="adet">来自 ' + esc(x.ip) + ' · ' + esc(x.dev || '未知') + '</span>' : '') +
            '</div></div>').join('')
        : '<table class="tbl"><thead><tr><th style="width:150px">时间</th><th style="width:110px">操作</th><th>对象</th><th>说明</th><th style="width:150px">来源</th><th style="width:70px">结果</th></tr></thead><tbody>' +
      items.map((x) => '<tr><td class="mono muted">' + esc(x.t) + '</td><td>' + esc(x.act) + '</td><td>' + esc(x.target || '-') +
        '</td><td class="muted">' + esc(x.detail || '') + '</td><td class="mono muted">' + src(x) +
        '</td><td>' + (x.ok ? '<span class="tag ok"><i></i>成功</span>' : '<span class="tag bad"><i></i>失败</span>') + '</td></tr>').join('') +
      '</tbody></table>')
      : '<div style="padding:32px;text-align:center;color:var(--muted);font-size:13px">还没有审计记录</div>') +
    '</div></div>';
  $('#aRefresh').onclick = () => viewAudit();
}

/* ------------------------------------------------ 告警中心 */
async function viewAlerts() {
  const r = await api('/api/alerts');
  const items = r.items || [];
  S.alertN = r.unread || 0;
  renderNav();
  const row = (a) => '<div class="li"><div class="ic" style="color:' + (a.level === 'bad' ? '#c0392b' : '#c98a12') + '">' +
    '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3a6 6 0 0 0-6 6v4l-2 4h16l-2-4V9a6 6 0 0 0-6-6z"/><path d="M10 20a2 2 0 0 0 4 0"/></svg></div>' +
    '<div class="txt"><b>' + esc(a.title) + (a.dev ? ' · ' + esc(a.dev) : '') + '</b>' +
    (lvOf(a) ? '<span class="apt">' + esc(lvOf(a)) + '</span>' : '') +
    '<span>' + esc(a.t || '') + (a.detail ? ' · ' + esc(a.detail) : '') + '</span></div>' +
    '<div class="rt" style="display:flex;align-items:center;gap:8px">' +
    '<span class="tag ' + (a.level === 'bad' ? 'bad' : a.level === 'warn' ? 'warn' : 'plain') + '"><i></i>' +
    (a.level === 'bad' ? '异常' : a.level === 'warn' ? '提醒' : '信息') + '</span>' +
    (a.id && !a.ack ? '<button class="btn sm" data-ack="' + a.id + '">标记已读</button>' : '<span class="muted" style="font-size:11.5px">' + (a.ack ? '已读' : '自动检测') + '</span>') +
    '</div></div>';
  const unread = items.filter((x) => !x.ack);
  const acked = items.filter((x) => x.ack);
  $('#app').innerHTML =
    '<div class="page-head"><div><h1>告警中心</h1><p>备份失败、下发失败、长期未备份、保险柜锁定等异常集中处理</p></div>' +
    '<div class="actions"><button class="btn" id="aRefresh">刷新</button>' +
    '<button class="btn primary" id="aAckAll">全部标记已读</button></div></div>' +
    '<div class="card"><div class="card-hd"><h3>未处理</h3><span class="sub">' + unread.length + ' 条</span></div>' +
    '<div class="card-bd flush">' + (unread.length ? unread.map(row).join('')
      : '<div style="padding:34px;text-align:center;color:var(--muted);font-size:13px">没有未处理告警，备份与下发一切正常</div>') + '</div></div>' +
    '<div class="card" style="margin-top:14px"><div class="card-hd"><h3>已读记录</h3><span class="sub">最近 50 条</span></div>' +
    '<div class="card-bd flush">' + (acked.length ? acked.slice(0, 50).map(row).join('')
      : '<div style="padding:26px;text-align:center;color:var(--muted);font-size:13px">还没有已读记录</div>') + '</div></div>';

  $('#aRefresh').onclick = () => viewAlerts();
  $('#aAckAll').onclick = async () => {
    const q = await api('/api/alerts/ack', { id: 'all' });
    if (!q.ok) return toast('操作失败', 1);
    toast('已标记 ' + q.n + ' 条');
    viewAlerts();
  };
  $$('[data-ack]').forEach((b) => b.onclick = async () => {
    await api('/api/alerts/ack', { id: b.dataset.ack });
    viewAlerts();
  });
}

/* ------------------------------------------------ 归档 */
async function viewArchive() {
  let day = S.day || '';
  const r = await api('/api/archive?day=' + day);
  // 没选日期时后端会落到最近一个有备份的那天，把它带回来，省得以为「今天没文件」
  if (r.ok && r.day) day = r.day;
  if (!day) day = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  S.day = day;
  S.archive = r.ok ? r.tree : { groups: [], zips: [] };

  // 目录筛选：一级目录 → 二级目录 → 分组 → 设备，按文件名里的设备名回查设备记录
  const inScope = (d) => (!S.arLv1 || d.lv1 === S.arLv1) && (!S.arLv2 || d.lv2 === S.arLv2) && (!S.arGrp || d.group === S.arGrp);
  const scope = S.dev.filter(inScope);
  if (S.arDev && !scope.some((d) => d.id === S.arDev)) S.arDev = '';
  const devByName = {};
  S.dev.forEach((d) => { devByName[d.name] = d; });
  const nameOf = (f) => { const m = /^\d{8}-\d{4}-(.+)\.txt$/.exec(f.name); return m ? m[1] : ''; };
  const fileOk = (f) => {
    const d = devByName[nameOf(f)];
    if (S.arDev) return !!d && d.id === S.arDev;
    if (!d) return !S.arLv1 && !S.arLv2 && !S.arGrp;   // 设备已不在册的旧文件，只在“全部”下显示
    return inScope(d);
  };
  const groups = S.archive.groups
    .map((g) => Object.assign({}, g, { files: g.files.filter(fileOk) }))
    .filter((g) => g.files.length);
  const total = groups.reduce((n, g) => n + g.files.length, 0);

  const groupsHtml = groups.length ? groups.map((g) =>
    '<div class="card" style="margin-bottom:12px"><div class="card-hd"><h3>' + esc(String(g.group || '').split(' / ').join(' › ')) + '</h3><span class="sub">' + g.files.length + ' 份</span></div>' +
    (isMob()
      // 手机上三列的小表格挤不开，文件名会被裁掉半截；改成一行一份：文件名整行可折行、大小与「查看」在右边
      ? '<div class="card-bd flush">' + g.files.map((f) =>
          '<div class="li arcrow"><div class="txt"><b class="afn">' + esc(f.name) + '</b>' +
          '<span>' + fmtSize(f.size) + ' · ' + esc((g.group || '').split(' / ').slice(-1)[0] || '') +
          ' · <span class="link" data-view="' + esc(f.rel || (g.rel + f.name)) + '">查看</span></span></div></div>').join('') + '</div>'
      : '<div class="card-bd flush"><table class="tbl"><tbody>' + g.files.map((f) =>
          '<tr><td class="mono">' + esc(f.name) + '</td><td class="muted" style="width:90px">' + fmtSize(f.size) + '</td>' +
          '<td style="width:60px"><span class="link" data-view="' + esc(f.rel || (g.rel + f.name)) + '">查看</span></td></tr>').join('') +
        '</tbody></table></div>') + '</div>').join('')
    : '<div class="card"><div class="card-bd" style="text-align:center;color:var(--muted);padding:34px;font-size:13px">' +
      (S.archive.groups.length ? '当前筛选条件下没有备份文件，换个目录或清空筛选再看看' : day + ' 没有备份文件') + '</div></div>';

  const l1s = uniqSort(S.dev.map((d) => d.lv1));
  const l2s = uniqSort(S.dev.filter((d) => !S.arLv1 || d.lv1 === S.arLv1).map((d) => d.lv2));
  const gs = uniqSort(S.dev.filter((d) => (!S.arLv1 || d.lv1 === S.arLv1) && (!S.arLv2 || d.lv2 === S.arLv2)).map((d) => d.group));

  $('#app').innerHTML =
    '<div class="page-head"><div><h1>备份归档</h1><p>年月日\\一级目录\\二级目录\\分组\\年月日-时分-设备名.txt · ZIP 统一存放 归档ZIP\\年\\ · 压缩包可在应用内直接打开查看</p></div>' +
    '<div class="actions"><input class="sel" id="day" type="date" value="' + day.slice(0, 4) + '-' + day.slice(4, 6) + '-' + day.slice(6) + '">' +
    '<button class="btn" data-act="openRoot">打开目录</button><button class="btn primary" data-act="zip">打包当天</button></div></div>' +
    '<div class="card" style="margin-bottom:12px"><div class="toolbar">' +
    '<select class="sel" id="af1"><option value="">全部' + esc(S.lvName.lv1) + '</option>' +
    l1s.map((g) => '<option' + (S.arLv1 === g ? ' selected' : '') + '>' + esc(g) + '</option>').join('') + '</select>' +
    '<select class="sel" id="af2"><option value="">全部' + esc(S.lvName.lv2) + '</option>' +
    l2s.map((g) => '<option' + (S.arLv2 === g ? ' selected' : '') + '>' + esc(g) + '</option>').join('') + '</select>' +
    '<select class="sel" id="afg"><option value="">全部分组</option>' +
    gs.map((g) => '<option' + (S.arGrp === g ? ' selected' : '') + '>' + esc(g) + '</option>').join('') + '</select>' +
    '<select class="sel" id="arDev"' + (scope.length ? '' : ' disabled') + '><option value="">全部设备</option>' + (scope.length
      ? scope.map((d) => '<option value="' + d.id + '"' + (S.arDev === d.id ? ' selected' : '') + '>' + esc(d.name + ' · ' + d.ip) + '</option>').join('')
      : '<option value="">（该目录下没有设备）</option>') + '</select>' +
    '<div class="r"><span class="muted" style="font-size:12.5px">当天 ' + total + ' 份 · ' + scope.length + ' 台设备</span>' +
    ((S.arLv1 || S.arLv2 || S.arGrp || S.arDev) ? '<button class="btn sm" id="aClr">清空筛选</button>' : '') + '</div></div>' +
    '<div class="card-bd" style="padding:0">' +
    '<div style="padding:14px 18px 0"><div class="card"><div class="card-hd"><h3>ZIP 归档</h3><span class="sub">归档ZIP\\年\\ · 点「下载」把整个压缩包存到本地，点「在应用内打开」可不解压直接翻包内文件</span></div>' +
    '<div class="card-bd flush">' + (S.archive.zips.length ? S.archive.zips.map((z) =>
      '<div class="li ziprow"><div class="ic"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 7h16v13H4z"/><path d="M2 4h20v3H2z"/></svg></div>' +
      '<div class="txt"><b>' + esc(z.name) + '</b><span>' + fmtSize(z.size) + ' · ' + esc(z.path) + '</span></div>' +
      '<div class="rt" style="display:flex;gap:6px;flex-shrink:0"><a class="btn sm primary" href="#" data-dl="/api/download?path=' + encodeURIComponent(z.path) + '">下载</a>' +
      '<button class="btn sm" data-zopen="' + esc(z.path) + '">' + (isMob() ? '查看' : '在应用内打开') + '</button>' +
      '<button class="btn sm" data-zip="' + esc(z.name) + '">' + (isMob() ? '目录' : '打开目录') + '</button></div></div>').join('')
      : '<div style="padding:24px;text-align:center;color:var(--muted);font-size:13px">今年还没有 ZIP</div>') +
    '</div></div></div>' +
    '<div style="padding:14px 18px 4px">' + groupsHtml + '</div></div></div></div>';

  $('#day').onchange = (e) => { S.day = e.target.value.replace(/-/g, ''); viewArchive(); };
  $('#af1').onchange = (e) => {
    S.arLv1 = e.target.value;
    if (S.arLv2 && !S.dev.some((d) => (!S.arLv1 || d.lv1 === S.arLv1) && d.lv2 === S.arLv2)) S.arLv2 = '';
    if (S.arGrp && !S.dev.some((d) => (!S.arLv1 || d.lv1 === S.arLv1) && (!S.arLv2 || d.lv2 === S.arLv2) && d.group === S.arGrp)) S.arGrp = '';
    viewArchive();
  };
  $('#af2').onchange = (e) => {
    S.arLv2 = e.target.value;
    if (S.arGrp && !S.dev.some((d) => (!S.arLv1 || d.lv1 === S.arLv1) && (!S.arLv2 || d.lv2 === S.arLv2) && d.group === S.arGrp)) S.arGrp = '';
    viewArchive();
  };
  $('#afg').onchange = (e) => { S.arGrp = e.target.value; viewArchive(); };
  if (scope.length) $('#arDev').onchange = (e) => { S.arDev = e.target.value; viewArchive(); };
  if ($('#aClr')) $('#aClr').onclick = () => { S.arLv1 = S.arLv2 = S.arGrp = S.arDev = ''; viewArchive(); };
  $$('[data-view]').forEach((b) => b.onclick = () => viewFile(b.dataset.view));
  $$('[data-act]').forEach((b) => b.onclick = () => act(b.dataset.act));
  $$('[data-zopen]').forEach((b) => b.onclick = () => viewZip(b.dataset.zopen));
  $$('[data-zip]').forEach((b) => b.onclick = () => openLocal('归档ZIP'));
}

/* 压缩包在应用内打开：像文件夹一样一级一级点进去，可直接看文本、单独下载 */
async function viewZip(rel) {
  const r = await api('/api/zip/list?path=' + encodeURIComponent(rel));
  if (!r.ok) return toast(r.err || '打开压缩包失败', 1);
  S.zip = Object.assign({ rel }, r);
  S.zpath = [];
  S.zq = '';
  S.route = 'zip';
  location.hash = '#/zip';
  renderNav();
  $('#crumb').textContent = '备份归档 / 压缩包';
  drawZip();
}
function drawZip() {
  const z = S.zip;
  if (!z) return route('archive');
  $('#topMeta').innerHTML = '设备 <b>' + S.dev.length + '</b> · 今日备份 <b>' + (S.stats.today || 0) + '</b> · 告警 <b>' + (S.alertN || 0) + '</b> · 保险柜 <b>' + (S.vault.unlocked ? '已解锁' : S.vault.setup ? '已锁定' : '未设置') + '</b>';
  syncLockBtn();
  const q = S.zq.trim().toLowerCase();
  const path = S.zpath || [];
  const prefix = path.join('/');
  let folders = [];
  let files = [];
  if (q) {                       // 搜索：跨全部目录平铺，带包内目录列
    files = z.items.filter((x) => x.name.toLowerCase().includes(q));
  } else {
    const pre = prefix ? prefix + '/' : '';
    const map = {};
    z.items.forEach((it) => {
      if (pre && it.name.indexOf(pre) !== 0) return;
      const rest = it.name.slice(pre.length);
      const seg = rest.split('/');
      if (seg.length > 1) {
        const nm = seg[0];
        if (!map[nm]) map[nm] = { name: nm, n: 0, size: 0 };
        map[nm].n++; map[nm].size += it.size;
      } else {
        files.push(it);
      }
    });
    folders = Object.keys(map).map((k) => map[k]).sort((a, b) => String(a.name).localeCompare(String(b.name), 'zh'));
  }
  const icoDir = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#c98a12" stroke-width="1.7" style="vertical-align:-3px;margin-right:6px"><path d="M3 7h6l2 2h10v10H3z"/></svg>';
  const icoFile = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#7c8b9c" stroke-width="1.7" style="vertical-align:-3px;margin-right:6px"><path d="M6 3h9l4 4v14H6z"/><path d="M9 13h6M9 17h4"/></svg>';
  const crumb = ['<span class="link" data-zc="0">' + esc(z.name) + '</span>']
    .concat(path.map((seg, i) => '<span class="muted"> › </span><span class="link" data-zc="' + (i + 1) + '">' + esc(seg) + '</span>')).join('');
  const rows = folders.map((f) =>
    '<tr class="zrow" data-zdir="' + esc(f.name) + '"><td>' + icoDir + '<b>' + esc(f.name) + '</b>' +
    '<span class="muted" style="margin-left:8px;font-size:12px">' + f.n + ' 个文件</span></td>' +
    '<td class="muted" style="width:100px">' + fmtSize(f.size) + '</td><td style="width:150px"></td>' +
    '<td style="width:110px"><span class="link">进入</span></td></tr>').join('')
    .concat(files.map((f) =>
      '<tr><td>' + icoFile + '<span class="mono">' + esc(f.file) + '</span>' +
      (q ? '<span class="muted" style="margin-left:10px;font-size:12px">' + esc(String(f.dir || '').split('/').join(' › ') || '（根）') + '</span>' : '') + '</td>' +
      '<td class="muted" style="width:100px">' + fmtSize(f.size) + '</td><td class="muted" style="width:150px">' + esc(f.t) + '</td>' +
      '<td style="width:110px;white-space:nowrap"><span class="link" data-zf="' + esc(f.name) + '">查看</span> ' +
      '<a class="link" href="#" data-dl="/api/zip/dl?path=' + encodeURIComponent(z.rel) + '&name=' + encodeURIComponent(f.name) + '">下载</a></td></tr>').join(''));
  $('#app').innerHTML =
    '<div class="page-head"><div><h1>' + esc(z.name) + '</h1><p>压缩包内直接查看 · 共 ' + z.count + ' 个文件 · ' + fmtSize(z.size) + ' · ZIP 原件不动</p></div>' +
    '<div class="actions"><a class="btn primary" href="#" data-dl="/api/download?path=' + encodeURIComponent(z.rel) + '">下载 ZIP</a>' +
    '<button class="btn" id="zBack">返回备份归档</button>' +
    '<button class="btn" id="zDir">打开所在目录</button></div></div>' +
    '<div class="card"><div class="toolbar"><span class="muted" style="font-size:12.5px;line-height:30px">' + crumb + '</span>' +
    '<div class="r"><div class="srch" style="width:330px"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>' +
    '<input id="zq" placeholder="搜文件名，如 9号楼 或 S5750" value="' + esc(S.zq) + '" style="width:100%"></div>' +
    '<span class="muted" style="font-size:12.5px">' + (q ? '搜到 ' + files.length + ' 个' : '当前目录 ' + files.length + ' 个文件 · ' + folders.length + ' 个子目录') + '</span></div></div>' +
    '<div class="card-bd flush"><table class="tbl"><thead><tr><th>名称</th><th>大小</th><th>包内时间</th><th>操作</th></tr></thead><tbody>' +
    (rows || '<tr><td colspan="4" style="padding:30px;text-align:center;color:var(--muted)">' +
      (q ? '没有匹配的文件，换个关键词' : (z.count ? '这个目录下没有文件' : '压缩包是空的')) + '</td></tr>') +
    '</tbody></table></div></div>';
  $('#zBack').onclick = () => { S.zip = null; route('archive'); };
  $('#zDir').onclick = () => openLocal('归档ZIP');
  /* 包内搜索同样防抖，手机软键盘连打时不至于一直重绘表格 */
  $('#zq').oninput = debounce(() => {
    S.zq = $('#zq') ? $('#zq').value : ''; drawZip();
    const i = $('#zq'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); }
  }, 160);
  $$('[data-zc]').forEach((b) => b.onclick = () => { S.zpath = S.zpath.slice(0, +b.dataset.zc); S.zq = ''; drawZip(); });
  $$('[data-zdir]').forEach((b) => b.onclick = () => { S.zpath = (S.zpath || []).concat([b.dataset.zdir]); S.zq = ''; drawZip(); });
  $$('[data-zf]').forEach((b) => b.onclick = () => {
    api('/api/zip/file?path=' + encodeURIComponent(z.rel) + '&name=' + encodeURIComponent(b.dataset.zf)).then((r2) => {
      if (!r2.ok) return toast(r2.err || '读取失败', 1);
      modal('<pre class="logbox">' + esc(r2.text) + '</pre>', { title: b.dataset.zf, wide: true });
    });
  });
}

/* ------------------------------------------------ 日志 */
const MAG_SVG = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/></svg>';
function logDayText(d) { return d && d.length === 8 ? d.slice(0, 4) + '-' + d.slice(4, 6) + '-' + d.slice(6) : (d || '旧结构'); }
function logDevOf(name) { return (S.dev || []).find((x) => x.name === name) || null; }
function logDevGroup(name) { const d = logDevOf(name); return d ? (d.group || '') : ''; }
function logDevLv(name, k) { const d = logDevOf(name); return d ? (d[k] || '') : ''; }
function logFiltered() {
  const q = (S.logq || '').trim().toLowerCase();
  const day = S.logDay || '';
  const grp = S.logGrp || '';
  const l1 = S.logLv1 || '';
  const l2 = S.logLv2 || '';
  return (S.logs || []).filter((l) => {
    if (day && l.date !== day) return false;
    if (l1 && logDevLv(l.dev, 'lv1') !== l1) return false;
    if (l2 && logDevLv(l.dev, 'lv2') !== l2) return false;
    if (grp && logDevGroup(l.dev) !== grp) return false;
    if (q && !((l.dev || '').toLowerCase().includes(q) || (l.name || '').toLowerCase().includes(q))) return false;
    return true;
  });
}
function drawLogs() {
  const list = logFiltered();
  const box = $('#llist');
  if (!box) return;
  box.innerHTML = list.length ? list.map((l) =>
    '<div class="li"><div class="ic"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M6 3h9l4 4v14H6z"/><path d="M9 12h7M9 16h5"/></svg></div>' +
    '<div class="txt"><b>' + esc(l.dev) + '</b><span>' + esc(logDayText(l.date)) + (l.time ? ' ' + esc(l.time) : '') +
    (function () { const d = logDevOf(l.dev); const p = d ? [d.lv1, d.lv2, d.group].filter(Boolean) : []; return p.length ? ' · ' + esc(p.join(' › ')) : ''; })() +
    ' · ' + esc(l.dir ? '会话日志\\' + l.dir : '会话日志') + ' · ' + fmtSize(l.size) + '</span></div>' +
    '<div class="rt"><button class="btn sm" data-log="' + esc(l.name) + '" data-ldir="' + esc(l.dir) + '">查看</button></div></div>').join('')
    : '<div style="padding:32px;text-align:center;color:var(--muted);font-size:13px">' +
      ((S.logs || []).length ? '没有匹配的会话日志，换个关键词或点「清空」' : '还没有会话日志') + '</div>';
  const meta = $('#lmeta');
  if (meta) meta.textContent = (S.logs || []).length ? (list.length + ' / ' + (S.logs || []).length + ' 份') : '';
  $$('[data-log]', box).forEach((b) => b.onclick = async () => {
    const x = await api('/api/log?dir=' + encodeURIComponent(b.dataset.ldir || '') + '&name=' + encodeURIComponent(b.dataset.log));
    if (!x.ok) return toast(x.err, 1);
    modal('<pre class="logbox">' + esc(x.text) + '</pre>', { title: b.dataset.log, wide: true });
  });
}
async function viewLogs() {
  const r = await api('/api/logs');
  S.logs = (r.items || []).slice().sort((a, b) => (b.date + b.name).localeCompare(a.date + a.name));
  S.logDays = (r.days || []).slice().sort((a, b) => b.localeCompare(a));      // 新日期在前
  if (!S.logq) S.logq = '';
  if (S.logLv1 && !uniqSort((S.dev || []).map((d) => d.lv1)).includes(S.logLv1)) S.logLv1 = '';
  if (S.logLv2 && !uniqSort((S.dev || []).filter((d) => !S.logLv1 || d.lv1 === S.logLv1).map((d) => d.lv2)).includes(S.logLv2)) S.logLv2 = '';
  const l1s = uniqSort((S.dev || []).map((d) => d.lv1));
  const l2s = uniqSort((S.dev || []).filter((d) => !S.logLv1 || d.lv1 === S.logLv1).map((d) => d.lv2));
  const groups = uniqSort((S.dev || []).filter((d) => (!S.logLv1 || d.lv1 === S.logLv1) && (!S.logLv2 || d.lv2 === S.logLv2)).map((d) => d.group));
  if (S.logGrp && !groups.includes(S.logGrp)) S.logGrp = '';
  const opt = (v, cur, label) => '<option value="' + esc(v) + '"' + (cur === v ? ' selected' : '') + '>' + esc(label) + '</option>';
  $('#app').innerHTML =
    '<div class="page-head"><div><h1>会话日志</h1><p>会话日志\\年月日\\年月日时分秒-设备名.txt</p></div>' +
    '<div class="actions"><button class="btn" id="openLog">打开日志目录</button></div></div>' +
    '<div class="card"><div class="toolbar">' +
    '<div class="srch">' + MAG_SVG + '<input id="lq" placeholder="搜设备名或文件名，如 S5750" value="' + esc(S.logq) + '"></div>' +
    '<select class="sel" id="lday"><option value="">全部日期</option>' +
    S.logDays.map((d) => opt(d, S.logDay, logDayText(d))).join('') + '</select>' +
    (l1s.length ? '<select class="sel" id="llv1"><option value="">全部' + esc(S.lvName.lv1) + '</option>' +
      l1s.map((v) => opt(v, S.logLv1, v)).join('') + '</select>' : '') +
    (l2s.length ? '<select class="sel" id="llv2"><option value="">全部' + esc(S.lvName.lv2) + '</option>' +
      l2s.map((v) => opt(v, S.logLv2, v)).join('') + '</select>' : '') +
    '<select class="sel" id="lgrp"><option value="">全部分组</option>' +
    groups.map((g) => opt(g, S.logGrp, g)).join('') + '</select>' +
    '<div class="r"><span class="muted" id="lmeta"></span><button class="btn sm" id="lclear">清空</button></div>' +
    '</div><div class="card-bd flush"><div id="llist"></div></div></div>';
  $('#openLog').onclick = () => openLocal('会话日志');
  $('#lq').oninput = (e) => { S.logq = e.target.value; drawLogs(); };
  $('#lday').onchange = (e) => { S.logDay = e.target.value; drawLogs(); };
  $('#lgrp').onchange = (e) => { S.logGrp = e.target.value; drawLogs(); };
  const lv1Sel = $('#llv1');
  if (lv1Sel) lv1Sel.onchange = (e) => { S.logLv1 = e.target.value; S.logLv2 = ''; S.logGrp = ''; viewLogs(); };
  const lv2Sel = $('#llv2');
  if (lv2Sel) lv2Sel.onchange = (e) => { S.logLv2 = e.target.value; S.logGrp = ''; viewLogs(); };
  $('#lclear').onclick = () => { S.logq = ''; S.logDay = ''; S.logLv1 = ''; S.logLv2 = ''; S.logGrp = ''; viewLogs(); };
  drawLogs();
}

/* ------------------------------------------------ 设置 */
function schedText(s) {
  const t = (s.times || []).join('、');
  const names = ['一', '二', '三', '四', '五', '六', '日'];
  let d = '每天';
  if (s.mode === 'weekly') d = '每周' + (s.weekdays || []).map((i) => '周' + names[i]).join('、');
  else if (s.mode === 'monthly') d = '每月 ' + (s.monthdays || []).join('、') + ' 日';
  return d + ' ' + t;
}

function schedDraftGet() {
  if (!S.schedDraft) {
    const s = S.schedule || {};
    S.schedDraft = {
      enabled: !!s.enabled, zip: s.zip !== false,
      zipOn: false, zipTime: s.zipTime || '23:30',
      items: Array.isArray(s.items) ? JSON.parse(JSON.stringify(s.items)) : [],
    };
  }
  return S.schedDraft;
}

function schedDetail(s) {
  const names = ['一', '二', '三', '四', '五', '六', '日'];
  const t = (s.times || []).join('、');
  if (s.mode === 'weekly') return (s.weekdays || []).map((i) => '周' + names[i]).join('、') + ' · ' + t;
  if (s.mode === 'monthly') return (s.monthdays || []).join('、') + ' 日 · ' + t;
  return t;
}

function schedListHtml(kind) {
  const d = schedDraftGet();
  const want = kind === 'zip' ? 'zip' : 'backup';
  const rows = [];
  d.items.forEach((it, i) => { if ((it.kind === 'zip' ? 'zip' : 'backup') === want) rows.push([it, i]); });
  if (!rows.length) {
    return '<div class="sc-empty">' + (want === 'zip'
      ? '还没有打包计划。点下面「+ 打包计划」添加，例如「每天 23:30」把当天全部配置打成 归档ZIP。'
      : '还没有备份计划。点下面「+ 备份计划」添加，例如「每天 02:00」采集全部设备配置。') + '</div>';
  }
  return '<div class="sc-items">' + rows.map(([it, i]) =>
    '<div class="sc-item">' +
    '<span class="sc-tag ' + it.mode + '">' + ({ daily: '每日', weekly: '每周', monthly: '每月' }[it.mode] || '每日') + '</span>' +
    '<span class="sc-lab">' + esc(schedDetail(it)) + (want === 'zip' ? ' · 把当天全部配置打成 归档ZIP' : ' · 采集全部设备配置') + '</span>' +
    '<button class="link" data-sc-ed="' + i + '">编辑</button>' +
    '<button class="link danger" data-sc-del="' + i + '">删除</button></div>').join('') + '</div>';
}

function schedSumText() {
  const d = schedDraftGet();
  const nb = d.items.filter((x) => x.kind !== 'zip').length;
  return '当前 ' + d.items.length + ' 条：备份 ' + nb + ' · 打包 ' + (d.items.length - nb);
}

function schedHelpText() {
  const d = schedDraftGet();
  return '备份计划与打包计划各自独立触发：同一分钟内命中的多条备份计划只跑一次全量，打包计划一天只打一次。' +
    '失败按重试策略再试，全部失败记告警。程序需保持运行（可在托盘里最小化），关机或睡眠期间错过的时点不会补跑' +
    (d.items.length ? '；当前' + (d.enabled ? '已开启' : '未开启') + '。' : '。');
}

function schedEdit(item, kind, cb) {
  const today = new Date();
  const defWd = item ? [0, 1, 2, 3, 4, 5, 6] : [today.getDay()];
  const it = Object.assign({ mode: 'daily', times: kind === 'zip' ? ['23:30'] : ['02:00'], weekdays: defWd, monthdays: [item ? 1 : today.getDate()] }, item || {});
  let mode = it.mode || 'daily';
  const k = it.kind === 'zip' ? 'zip' : 'backup';
  const wd = new Set(it.weekdays && it.weekdays.length ? it.weekdays : defWd);
  const names = ['一', '二', '三', '四', '五', '六', '日'];
  modal('<div class="field" style="margin-top:0"><label>计划类型</label><div class="seg" id="seKind">' +
    [['backup', '备份配置'], ['zip', '打包 ZIP']].map((x) =>
      '<button type="button" data-kind="' + x[0] + '"' + (k === x[0] ? ' class="on"' : '') + '>' + x[1] + '</button>').join('') +
    '</div></div>' +
    '<div class="field" style="margin-top:0"><label>执行频率</label><div class="seg" id="seMode">' +
    [['daily', '每日'], ['weekly', '每周'], ['monthly', '每月']].map((x) =>
      '<button type="button" data-mode="' + x[0] + '"' + (mode === x[0] ? ' class="on"' : '') + '>' + x[1] + '</button>').join('') +
    '</div></div>' +
    '<div class="field" id="seWdWrap"><label>星期几（可多选）</label><div class="seg wk" id="seWd">' +
    names.map((n, i) => '<button type="button" data-wd="' + i + '"' + (wd.has(i) ? ' class="on"' : '') + '>' + n + '</button>').join('') +
    '</div></div>' +
    '<div class="field" id="seMdWrap"><label>每月几号（1~31，多个用逗号）</label><input id="seMd" value="' + esc((it.monthdays || [1]).join(',')) + '" placeholder="1,15"></div>' +
    '<div class="field"><label>执行时间（24 小时制，多个用逗号，最多 6 个）</label><input id="seTimes" value="' + esc((it.times || ['02:00']).join(',')) + '" placeholder="02:00,14:30"></div>',
    {
      title: item ? '编辑计划' : '新增计划',
      foot: '<button class="btn" data-x>取消</button><button class="btn primary" id="seOk">确定</button>',
      onOpen(mask) {
        const sync = () => {
          const w = $('#seWdWrap', mask), m = $('#seMdWrap', mask);
          if (w) w.style.display = mode === 'weekly' ? '' : 'none';
          if (m) m.style.display = mode === 'monthly' ? '' : 'none';
          $$('#seMode button', mask).forEach((b) => b.classList.toggle('on', b.dataset.mode === mode));
          $$('#seKind button', mask).forEach((b) => b.classList.toggle('on', b.dataset.kind === kind));
          $$('#seWd button', mask).forEach((b) => b.classList.toggle('on', wd.has(+b.dataset.wd)));
        };
        $$('#seKind button', mask).forEach((b) => b.onclick = () => { kind = b.dataset.kind; sync(); });
        $$('#seMode button', mask).forEach((b) => b.onclick = () => { mode = b.dataset.mode; sync(); });
        $$('#seWd button', mask).forEach((b) => b.onclick = () => {
          const i = +b.dataset.wd;
          if (wd.has(i)) { if (wd.size > 1) wd.delete(i); else return toast('至少保留一天', 1); }
          else wd.add(i);
          sync();
        });
        sync();
        $('#seOk', mask).onclick = () => {
          const times = $('#seTimes', mask).value.split(/[,，\s]+/).map((x) => x.trim()).filter(Boolean);
          const bad = times.filter((t) => !/^([01]\d|2[0-3]):[0-5]\d$/.test(t));
          if (bad.length) return toast('时间格式应为 HH:MM，例如 02:00', 1);
          if (!times.length) return toast('至少填一个时间', 1);
          if (times.length > 6) return toast('最多 6 个时间点', 1);
          let mds = [];
          if (mode === 'monthly') {
            mds = $('#seMd', mask).value.split(/[,，\s]+/).map((x) => x.trim()).filter(Boolean).map(Number);
            if (!mds.length || mds.some((n) => !(n >= 1 && n <= 31))) return toast('请填 1~31 的日期', 1);
          }
          cb({
            id: it.id, kind, mode, times,
            weekdays: mode === 'weekly' ? [...wd] : [],
            monthdays: mode === 'monthly' ? mds : [],
          });
          mask.close();
        };
      },
    });
}

function trEngineLabel(e) {
  return ({ auto: '自动（本地术语 + 免费在线）', local: '仅本地规则', mymemory: 'MyMemory 在线',
    libre: 'LibreTranslate 自建', ai: 'AI 模型' })[e || 'auto'] || '自动';
}

/* 保险柜闲置自动锁定：在设置卡片里显示倒计时 */
let vaultLeftTimer = null;
function drawVaultLeft() {
  if (vaultLeftTimer) { clearInterval(vaultLeftTimer); vaultLeftTimer = null; }
  const el = $('#vLeft');
  if (!el) return;
  const mins = S.vault.autolock || 0;
  let left = S.vault.left || 0;
  if (!S.vault.unlocked || !mins || !left) { el.textContent = ''; return; }
  const paint = () => {
    if (left <= 0) { el.textContent = '（已自动锁定）'; return; }
    el.textContent = '（闲置 ' + mins + ' 分钟后自动锁定，剩 ' +
      Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0') + '）';
  };
  paint();
  vaultLeftTimer = setInterval(() => {
    left--;
    paint();
    if (left <= 0) { clearInterval(vaultLeftTimer); vaultLeftTimer = null; }
  }, 1000);
}

/* ------------------------------------------------ 计划任务（独立页） */
function viewSchedule() {
  const d = schedDraftGet();
  $('#app').innerHTML =
    '<div class="page-head"><div><h1>计划任务</h1>' +
    '<p>备份计划与打包计划分两块管理，各自独立触发 · 关掉浏览器不影响，程序要在托盘里跑着</p></div>' +
    '<div class="actions"><button class="btn" id="scGoSet">系统设置</button>' +
    '<button class="btn primary" id="scSave">保存计划</button></div></div>' +
    '<div class="card"><div class="card-hd"><h3>定时任务</h3><span class="sub" id="scSub">' + (d.enabled ? '已开启' : '未开启') + '</span></div><div class="card-bd">' +
    '<label class="chk" style="margin:0 0 10px"><input type="checkbox" id="scEn"' + (d.enabled ? ' checked' : '') + '><span>开启定时任务</span>' +
    '<span id="scSum" style="margin-left:auto;font-size:12.5px;color:var(--muted);font-family:inherit;font-weight:400">' + schedSumText() + '</span></label>' +
    '<p class="help" id="scHelp" style="margin-top:10px">' + schedHelpText() + '</p></div></div>' +
    '<div class="grid-2" style="margin-top:14px">' +
    '<div class="card"><div class="card-hd"><h3>备份计划</h3><span class="sub">到点采集全部设备配置</span></div><div class="card-bd">' +
    '<div id="scListBk">' + schedListHtml('backup') + '</div>' +
    '<div style="margin-top:12px"><button class="btn" id="scAdd">+ 备份计划</button></div></div></div>' +
    '<div class="card"><div class="card-hd"><h3>打包计划</h3><span class="sub">到点把当天配置打成 ZIP</span></div><div class="card-bd">' +
    '<div id="scListZip">' + schedListHtml('zip') + '</div>' +
    '<div style="margin-top:12px"><button class="btn" id="scAddZip">+ 打包计划</button></div></div></div>' +
    '</div>' +
    '<div class="card" style="margin-top:14px"><div class="card-hd"><h3>口径说明</h3><span class="sub">怎么触发、错过怎么办</span></div><div class="card-bd">' +
    '<p style="font-size:13px;line-height:2;color:var(--ink2);margin:0">' +
    '· 备份计划到点对<b>全部设备串行采集</b>，失败按重试策略再试，全部失败记告警；同一分钟内多条备份计划只跑一次全量。<br>' +
    '· 打包计划把当天全部配置打成 <span class="mono">归档ZIP\\年\\年月日-交换机配置备份.zip</span>，一天只打一次，同分钟命中不重复打。<br>' +
    '· 每次触发都写审计「定时备份」/「定时打包」，明细注明命中的计划。<br>' +
    '· 程序需保持运行（平时就在托盘里待着）；关机或睡眠期间错过的时点<b>不会补跑</b>。<br>' +
    '· 顶部「开启定时任务」一关，备份和打包都不再触发。</p>' +
    '<div style="margin-top:14px;padding:12px 14px;background:#f6f9fc;border-radius:9px;font-size:12.5px;color:var(--muted);line-height:1.9">' +
    '想让它开机就自己在后台跑：到<b>系统设置 → 后台与开机自启</b>勾上「开机自动启动」。</div></div></div>' +
    '<div style="height:14px"></div>';

  const redraw = () => {
    $('#scListBk').innerHTML = schedListHtml('backup');
    $('#scListZip').innerHTML = schedListHtml('zip');
    $('#scHelp').innerHTML = schedHelpText();
    if ($('#scSum')) $('#scSum').textContent = schedSumText();
    bindList();
  };
  const bindList = () => {
    $$('[data-sc-ed]').forEach((b) => b.onclick = () => {
      const i = +b.dataset.scEd;
      const dd = schedDraftGet();
      schedEdit(dd.items[i], dd.items[i].kind, (nv) => { nv.id = dd.items[i].id; dd.items[i] = nv; redraw(); });
    });
    $$('[data-sc-del]').forEach((b) => b.onclick = () => {
      const i = +b.dataset.scDel;
      const dd = schedDraftGet();
      if (!confirm('删除这条计划：' + (dd.items[i].kind === 'zip' ? '打包 ' : '备份 ') + schedText(dd.items[i]) + '？')) return;
      dd.items.splice(i, 1);
      redraw();
    });
  };
  bindList();

  $('#scEn').onchange = (e) => {
    schedDraftGet().enabled = e.target.checked;
    if ($('#scSub')) $('#scSub').textContent = e.target.checked ? '已开启' : '未开启';
  };
  ['backup', 'zip'].forEach((kind) => {
    const btn = $('#scAdd' + (kind === 'zip' ? 'Zip' : ''));
    if (!btn) return;
    btn.onclick = () => {
      const dd = schedDraftGet();
      if (dd.items.length >= 8) return toast('最多 8 条计划', 1);
      schedEdit(null, kind, (nv) => {
        nv.id = 's' + Date.now().toString(36).slice(-5);
        nv.kind = kind;
        dd.items.push(nv);
        redraw();
      });
    };
  });
  $('#scGoSet').onclick = () => route('settings');
  $('#scSave').onclick = async () => {
    const dd = schedDraftGet();
    dd.enabled = $('#scEn').checked;
    if (dd.enabled && !dd.items.length) return toast('先新增至少一条计划', 1);
    const r = await api('/api/schedule', { enabled: dd.enabled, zip: dd.zip, items: dd.items });
    if (!r.ok) return toast(r.err || '保存失败', 1);
    S.schedule = r.schedule;
    S.schedDraft = null;
    toast(r.schedule.enabled ? '已保存 ' + r.schedule.items.length + ' 条计划' : '已关闭定时任务');
    viewSchedule();
  };
}

/* ------------------------------------------------ 计划任务（独立页） */

/* 设置页分段折叠：记住每段展开/收起（只存本机浏览器） */
const SEC_KEY = 'cbc_setsec';
function secStateRead() {
  try { return JSON.parse(localStorage.getItem(SEC_KEY) || '{}') || {}; } catch (e) { return {}; }
}
function setSecOpen() {
  const st = secStateRead();
  const list = [].slice.call(document.querySelectorAll('.set-sec'));
  list.forEach((d, i) => {
    const k = d.getAttribute('data-k') || ('s' + i);
    d.open = Object.prototype.hasOwnProperty.call(st, k) ? !!st[k] : i === 0;
  });
  const all = document.querySelector('#setAll');
  if (all) all.textContent = list.every((d) => d.open) ? '全部收起' : '全部展开';
}
function secAllSet(open) {
  const list = [].slice.call(document.querySelectorAll('.set-sec'));
  list.forEach((d, i) => {
    d.open = open;
    const st = secStateRead();
    st[d.getAttribute('data-k') || ('s' + i)] = open;
    try { localStorage.setItem(SEC_KEY, JSON.stringify(st)); } catch (e) { /* 忽略 */ }
  });
  const all = document.querySelector('#setAll');
  if (all) all.textContent = open ? '全部收起' : '全部展开';
}
function bindSecOpen() {
  [].slice.call(document.querySelectorAll('.set-sec')).forEach((d, i) => {
    d.addEventListener('toggle', () => {
      const st = secStateRead();
      st[d.getAttribute('data-k') || ('s' + i)] = d.open;
      try { localStorage.setItem(SEC_KEY, JSON.stringify(st)); } catch (e) { /* 忽略 */ }
      const all = document.querySelector('#setAll');
      const list = [].slice.call(document.querySelectorAll('.set-sec'));
      if (all) all.textContent = list.every((x) => x.open) ? '全部收起' : '全部展开';
    });
  });
  const all = document.querySelector('#setAll');
  if (all) all.onclick = () => {
    const list = [].slice.call(document.querySelectorAll('.set-sec'));
    secAllSet(!list.every((d) => d.open));
  };
}

/* ------------------------------------------------ 用户权限（账号与角色） */
const USP_ROLE = { admin: ['adm', '管理员'], engineer: ['eng', '运维工程师'], view: ['ro', '只读'] };
const WD_TXT = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
function uspFilter() {
  const q = (S.uspQ || '').trim().toLowerCase();
  const r = S.uspRole || '';
  return (S.accounts || []).filter((a) => {
    if (r && a.role !== r) return false;
    if (!q) return true;
    return ((a.name || '') + ' ' + (a.user || '') + ' ' + (a.dept || '')).toLowerCase().indexOf(q) >= 0;
  });
}
function drawUserRows() {
  const list = uspFilter();
  S.uspN = list.length;
  const rows = list.map((a) => {
    const rc = USP_ROLE[a.role] || USP_ROLE.view;
    return '<tr data-u="' + esc(a.user) + '">' +
      '<td><span class="usp-name">' + '<span class="usp-av">' + esc((a.name || a.user || '·').slice(0, 1)) + '</span>' +
        '<b>' + esc(a.name || '（未填姓名）') + '</b></span></td>' +
      '<td class="mono">' + esc(a.user) + (a.admin ? '<span class="usp-self">本机</span>' : '') + '</td>' +
      '<td><span class="usp-role ' + rc[0] + '">' + rc[1] + '</span></td>' +
      '<td class="muted">' + esc(a.dept || '—') + '</td>' +
      '<td class="muted">' + esc(a.lastTxt || '从未登录') + '</td>' +
      '<td><label class="sw' + (a.admin ? ' lock' : '') + '" title="' + (a.admin ? '管理员账号不能停用' : '停用后立即踢下线') + '">' +
        '<input type="checkbox" data-en="' + esc(a.user) + '"' + (a.enabled ? ' checked' : '') +
        (a.admin ? ' disabled' : '') + '><span></span></label></td>' +
      '<td class="usp-ops">' +
        '<span class="link" data-uedit="' + esc(a.user) + '">改</span>' +
        (a.admin ? '' : '<span class="link danger" data-udel="' + esc(a.user) + '">删</span>') + '</td></tr>';
  }).join('');
  const el = $('#uspBody');
  if (el) el.innerHTML = rows || '<tr><td colspan="7" class="muted" style="padding:26px;text-align:center">没有匹配的账号</div></tr>';
  const n = (S.accounts || []).length;
  const roles = {};
  (S.accounts || []).forEach((a) => { roles[a.role] = 1; });
  const c = $('#uspCount');
  if (c) c.textContent = '共 ' + n + ' 个账号 · ' + Object.keys(roles).length + ' 个角色' +
    (S.uspQ || S.uspRole ? '（筛出 ' + (S.uspN || 0) + ' 个）' : '');
  $$('#uspBody [data-en]').forEach((cb) => {
    cb.onchange = async () => {
      const r = await api('/api/users', { act: 'set', user: cb.dataset.en, enabled: cb.checked });
      if (!r.ok) { toast(r.err || '保存失败', 1); return drawUserRows(); }
      S.accounts = r.accounts || S.accounts;
      toast('已' + (cb.checked ? '启用' : '停用') + ' ' + cb.dataset.en);
      S.accounts = r.accounts; drawUserRows();
    };
  });
  $$('#uspBody [data-udel]').forEach((b) => {
    b.onclick = async () => {
      const u = b.dataset.udel;
      const m = modal('<p style="margin:0;font-size:13px;line-height:1.9">确定删除账号 <b>' + esc(u) + '</b>？<br>' +
        '<span class="muted">删掉后这个账号立即下线，不能再登录；已有的审计记录不受影响。</span></p>',
        { title: '删除账号', foot: '<button class="btn" data-x>取消</button><button class="btn danger" id="udok">确认删除</button>' });
      $('#udok', m).onclick = async () => {
        const r = await api('/api/users', { act: 'del', del: u });
        m.close();
        if (!r.ok) return toast(r.err || '删除失败', 1);
        S.accounts = r.accounts || S.accounts; toast('已删除 ' + u); route('users');
      };
    };
  });
  $$('#uspBody [data-uedit]').forEach((b) => {
    b.onclick = () => uspEdit(b.dataset.uedit);
  });
}
function uspForm(a, isNew) {
  a = a || {};
  const r0 = a.role || 'view';
  const opt = (k, t) => '<option value="' + k + '"' + (r0 === k ? ' selected' : '') + '>' + t + '</option>';
  return '<div class="set-row" style="gap:12px">' +
    '<div class="field" style="flex:1;margin-top:0"><label>姓名</label>' +
    '<input id="ufName" maxlength="20" placeholder="如 张三" value="' + esc(a.name || '') + '"></div>' +
    '<div class="field" style="flex:1;margin-top:0"><label>账号（登录用）</label>' +
    '<input id="ufUser" maxlength="20" placeholder="如 zhangsan" value="' + esc(a.user || '') + '"' + (isNew ? '' : ' disabled') + '></div></div>' +
    '<div class="set-row" style="gap:12px;margin-top:12px">' +
    '<div class="field" style="flex:1;margin-top:0"><label>角色</label>' +
    (a.admin ? '<div class="usp-ro-fix"><span class="usp-role adm">管理员</span><span class="muted" style="font-size:12px">本机管理员，角色固定</span></div>'
      : '<select id="ufRole">' + opt('engineer', '运维工程师（能备份、改设备、改口令）') + opt('view', '只读（只能查看与下载）') + '</select>') + '</div>' +
    '<div class="field" style="flex:1;margin-top:0"><label>所属部门</label>' +
    '<input id="ufDept" maxlength="20" placeholder="如 网络中心" value="' + esc(a.dept || '') + '"></div></div>' +
    '<div class="field" style="margin-top:12px"><label>' + (isNew ? '初始密码（≥8 位）' : '重置密码（留空 = 不改）') + '</label>' +
    '<input id="ufPw" type="password" autocomplete="new-password" placeholder="' + (isNew ? '至少 8 位' : '不填就不动') + '"></div>' +
    '<p class="help" style="margin-top:8px">权限是在服务端接口上校验的：只读只能看与下载；工程师能备份、改设备、改口令，但不能改系统设置；管理员全开。</p>';
}
function uspAdd() {
  const m = modal(uspForm({}, true), {
    title: '新增用户', foot: '<button class="btn" data-x>取消</button><button class="btn primary" id="ufok">添加</button>',
    onOpen(mk) { setTimeout(() => $('#ufName', mk).focus(), 30); },
  });
  $('#ufok', m).onclick = async () => {
    const r = await api('/api/users', {
      act: 'add', name: $('#ufName', m).value, user: $('#ufUser', m).value,
      pw: $('#ufPw', m).value, role: $('#ufRole', m).value, dept: $('#ufDept', m).value,
    });
    if (!r.ok) return toast(r.err || '添加失败', 1);
    m.close(); S.accounts = r.accounts || S.accounts;
    toast('已添加，账号 ' + $('#ufUser', m).value); route('users');
  };
}
function uspEdit(user) {
  const a = (S.accounts || []).find((x) => x.user === user);
  if (!a) return;
  const m = modal(uspForm(a, false), {
    title: '修改用户 · ' + user,
    foot: '<button class="btn" data-x>取消</button><button class="btn primary" id="ufok">保存</button>',
  });
  $('#ufok', m).onclick = async () => {
    const rl = $('#ufRole', m);
    const r = await api('/api/users', {
      act: 'set', user, name: $('#ufName', m).value, role: rl ? rl.value : undefined,
      dept: $('#ufDept', m).value, pw: $('#ufPw', m).value,
    });
    if (!r.ok) return toast(r.err || '保存失败', 1);
    m.close(); S.accounts = r.accounts || S.accounts; toast('已保存 ' + user); route('users');
  };
}
function viewUsers() {
  if (S.role !== 'admin') {
    $('#app').innerHTML = '<div class="page-head"><div><h1>用户权限</h1><p>账号与角色</p></div></div>' +
      '<div class="card"><div class="card-bd"><p class="set-p" style="margin:0">当前登录的是 <b>' + (S.role === 'engineer' ? '运维工程师' : '只读') +
      '</b> 账号（' + esc(S.user || '') + '），只有管理员能管理账号与角色。</p></div></div>';
    return;
  }
  $('#app').innerHTML = '<div class="page-head"><div><h1>用户权限</h1><p>账号与角色 · 权限在服务端接口上校验</p></div>' +
    '<div class="actions"><button class="btn primary" id="uspAdd">+ 新增用户</button></div></div>' +
    '<div class="card usp-filter"><div class="card-bd"><div class="usp-bar">' +
    '<svg class="usp-sico" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>' +
    '<input id="uspQ" placeholder="搜索姓名 / 账号 / 部门" value="' + esc(S.uspQ || '') + '">' +
    '<select id="uspRole"><option value="">全部角色</option><option value="admin">管理员</option>' +
    '<option value="engineer">运维工程师</option><option value="view">只读</option></select>' +
    '<span class="usp-sum" id="uspCount"></span>' +
    '</div></div></div>' +
    '<div class="card usp-card"><div class="card-bd flush">' +
    '<div class="tbl-wrap usp-wrap"><table class="tbl usp-tbl"><thead><tr>' +
    '<th style="width:190px">姓名</th><th style="width:140px">账号</th><th style="width:100px">角色</th>' +
    '<th style="width:150px">所属部门</th><th style="width:160px">最近登录</th>' +
    '<th style="width:80px">状态</th><th style="width:90px">操作</th></tr></thead><tbody id="uspBody"></tbody></table></div>' +
    '<div class="usp-foot"><span class="usp-hint">按住表格可左右拖动查看，不用去够底下的滚动条</span></div>' +
    '</div></div>' +
    '<div class="usp-note"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.6v.9"/></svg>' +
    '权限在接口层校验：只读仅能查看与下载，不能触发备份、修改设备或调整策略；运维工程师可以备份与改设备，系统设置只有管理员能改。' +
    '被拦下的操作都会写进审计。</div>';
  const q = $('#uspQ'), rs = $('#uspRole');
  rs.value = S.uspRole || '';
  q.oninput = () => { S.uspQ = q.value; drawUserRows(); };
  rs.onchange = () => { S.uspRole = rs.value; drawUserRows(); };
  $('#uspAdd').onclick = uspAdd;
  drawUserRows();
}
/* 出口网卡（v2.10.38）：把接口拿到的状态刷到设置页那一块（下拉 + 当前出口） */
function paintEgr(d) {
  const sel = $('#egrNic');
  if (!sel || !d) return;
  const cur = d.nic || '';
  const list = (d.ifaces || []).filter((x) => x && x.ip);
  const optOf = (x) => '<option value="' + esc(x.ip) + '">' + esc(x.ip) + ' · ' + esc(x.name || '') + '</option>';
  sel.innerHTML = '<option value="">自动（跟随系统路由）</option>' + list.map(optOf).join('') +
    (cur && !list.some((x) => x.ip === cur)
      ? '<option value="' + esc(cur) + '">' + esc(cur) + '（该网卡已不存在）</option>' : '');
  sel.value = cur;
  const box = sel.closest('.net-egr');
  if (box) {
    const b = box.querySelector('.set-kv b'), h = box.querySelector('.net-none');
    if (b) b.innerHTML = cur ? '<span class="mono">' + esc(cur) + '</span>' : '自动（跟随系统路由表）';
    if (h) h.textContent = cur
      ? '备份、连接、测试都从这张网卡发出；这张网卡一拔，这些功能就都连不上设备'
      : '按 Windows 路由表决定走哪张网卡，与手工打开网页访问无关';
  }
  S.egr = { nic: cur, ifaces: list };
}

function viewSettings() {
  const V = S.vault || {};
  const vset = !!V.setup, vunl = !!V.unlocked;
  const exportBtn = (kind, label) =>
    '<a class="btn" href="#" data-dl="/api/export?kind=' + kind + '">' + label + '</a>';
  const sec = (key, icon, title, inside, count, body) =>
    '<details class="set-sec" data-k="' + key + '"><summary>' +
    '<span class="ico"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + (ICON[icon] || '') + '</svg></span>' +
    '<span class="tt"><b>' + title + '</b><i>' + inside + '</i></span>' +
    '<span class="cnt">' + count + ' 项</span><span class="cv"></span></summary>' +
    '<div class="set-body">' + body + '</div></details>';

  /* 厂商与备份命令（v2.9.52）：这里的厂商名单就是设备管理里「厂商」下拉的选项；命令可多行 */
  const BUILTIN_V = ['hw', 'h3c', 'cisco', 'ruijie', 'other'];
  const VSTYLE = {
    hw: 'display 风格', h3c: 'display 风格', cisco: 'show 风格', ruijie: 'show 风格', other: '自动判断',
  };
  const styleOpts = (cur) => [['hw', 'display 风格'], ['cisco', 'show 风格'], ['other', '自动判断']]
    .map(([v, t]) => '<option value="' + v + '"' +
      ((cur === v || (v === 'hw' && cur === 'h3c') || (v === 'cisco' && cur === 'ruijie')) ? ' selected' : '') +
      '>' + t + '</option>').join('');
  const vdNames = Object.keys(S.vendors || {});
  const vdRow = (k) => {
    const cmds = (S.vcmds && S.vcmds[k]) || [];
    const saveOn = !(S.vsave && S.vsave[k] === false);
    const svDefault = (S.vsavecmd && S.vsavecmd[k]) || ((S.vbase || {})[k] === 'hw' || (S.vbase || {})[k] === 'h3c' ? 'save' : 'wri');
    const isB = BUILTIN_V.includes(k);
    return '<div class="vdrow" data-vk="' + esc(k) + '">' +
      '<div class="vdhd"><input class="vd-name" spellcheck="false" maxlength="20" title="厂商名称：改了设备管理里的厂商下拉跟着变" value="' + esc((S.vendors || {})[k] || k) + '">' +
      '<span class="vd-key" title="代号：设备里存的是它，改名不影响已有设备">' + esc(k) + '</span>' +
      (isB
        ? '<span class="vd-fix">' + esc(VSTYLE[(S.vbase || {})[k] || k] || '') + '</span>'
        : '<select class="sel vd-base" title="命令风格：决定提权用 enable 还是 super">' + styleOpts((S.vbase || {})[k]) + '</select>' +
          '<button class="btn sm danger" data-vdel="' + esc(k) + '" title="删除这个厂商">删</button>') +
      '</div>' +
      '<textarea class="vd-cmds" spellcheck="false" rows="' + Math.min(6, Math.max(2, cmds.length)) + '" placeholder="一条命令一行，按顺序下发，例如：&#10;screen-length 0 temporary&#10;display current-configuration">' + esc(cmds.join('\n')) + '</textarea>' +
      '<div class="vd-saveline">' +
        '<label class="vd-sv" title="关掉后备份只读不写：不下发 wri / save，设备启动配置保持原样">' +
          '<input type="checkbox" class="vd-save"' + (saveOn ? ' checked' : '') + '>' +
          '<span>备份时顺带存盘</span></label>' +
        '<span class="vd-svsep"></span>' +
        '<input class="vd-savecmd' + (saveOn ? '' : ' off') + '" spellcheck="false" maxlength="80"' +
          ' title="存盘命令：备份最后下发的这一条，可自己改（如 wri / write memory / save / copy run start）；未勾选时不生效"' +
          ' placeholder="' + esc(svDefault) + '" value="' + esc((S.vsavecmd && S.vsavecmd[k] !== svDefault) ? (S.vsavecmd[k] || '') : '') + '">' +
      '</div>' +
      '</div>';
  };
  $$('.vd-save').forEach((cb) => {
    cb.onchange = () => {
      const box = cb.closest('.vdrow');
      const inp = box && $('.vd-savecmd', box);
      if (inp) { inp.classList.toggle('off', !cb.checked); }
    };
  });

  $('#app').innerHTML =
    '<div class="page-head"><div><h1>系统设置</h1>' +
    '<p>备份位置 · 安全与后台驻留 · 容错策略 · 厂商命令 · 智能与翻译</p></div>' +
    '<div style="margin-left:auto"><button class="btn sm" id="setAll">全部展开</button></div></div>' +

    sec('base', 'vault', '基础配置', '根目录 · 口令保险柜', 2,
    '<div class="grid-2 set-grid">' +
    '<div class="card"><div class="card-hd"><h3>备份根目录</h3><span class="sub">可换成网络盘或 D 盘</span></div><div class="card-bd">' +
    '<div class="field" style="margin-top:0"><label>根目录</label><input id="rootIn" value="' + esc(S.root) + '">' +
    '<span class="help">配置存 <span class="mono">分组\\年月日-时分-设备名.txt</span>；ZIP 存 <span class="mono">归档ZIP\\年\\</span>；日志存 <span class="mono">会话日志\\</span></span></div>' +
    '<div class="set-acts"><button class="btn primary" id="rootSave">保存路径</button>' +
    '<button class="btn" id="rootOpen">打开目录</button></div></div></div>' +

    '<div class="card"><div class="card-hd"><h3>口令保险柜</h3><span class="sub">AES-256-GCM</span></div><div class="card-bd">' +
    '<p class="set-p">设备与远程主机的登录口令、二层密码以 <b>AES-256-GCM</b> 加密保存在本机 data 目录，导出表格不含明文；查看明文需输入主密码。</p>' +
    '<div class="set-kv">当前状态<b class="' + (vset && vunl ? 'ok' : 'warn') + '">' + (vset ? (vunl ? '已解锁' : '已锁定') : '未设置主密码') + '</b><span id="vLeft" class="mono"></span></div>' +
    (vset ? '' : '<div class="set-tip">还没有主密码：点「设置主密码」创建（≥8 位、不能纯数字）。未设置前无法保存设备口令与二层密码。</div>') +
    '<div class="set-acts">' +
    (vset ? (vunl ? '<button class="btn" id="vLock">锁定</button><button class="btn" id="vChange">修改主密码</button>'
      : '<button class="btn primary" id="vUnlock">解锁</button><button class="btn" id="vChange">修改主密码</button>')
      : '<button class="btn primary" id="vSetup">设置主密码</button>') +
    '</div>' +
    (vset ? '<div class="set-div"><div class="field" style="margin-top:0;max-width:250px"><label>闲置多久自动锁定</label><select id="vLockMin">' +
      [[0, '关闭（一直保持解锁）'], [1, '1 分钟'], [5, '5 分钟'], [10, '10 分钟'], [15, '15 分钟'], [30, '30 分钟'], [60, '60 分钟']]
        .map(x => '<option value="' + x[0] + '">' + x[1] + '</option>').join('') +
      '</select><span class="help">这段时间没有查看 / 修改口令就自动重新上锁，用一次重新计时；后台定时备份不受影响。</span></div></div>' : '') +
    '</div></div></div>') +

    sec('auto', 'schedule', '后台与自动化', '开机自启 · 网页闲置关闭', 2,
    '<div class="grid-2 set-grid">' +
    '<div class="card"><div class="card-hd"><h3>后台与开机自启</h3><span class="sub">托盘驻留 · 登录自动运行</span></div><div class="card-bd">' +
    '<label class="chk"><input type="checkbox" id="autoOn" disabled><span>开机自动启动（登录 Windows 后自动运行，不弹浏览器）</span></label>' +
    '<div id="autoOut" class="set-note" style="margin-top:10px">读取中…</div>' +
    '<div class="set-div"><div class="set-kv" style="margin-top:0">启动方式<b>没有命令行窗口</b></div>' +
    '<p class="set-p" style="margin-top:6px">双击 exe 后程序直接在后台跑，只在任务栏托盘显示图标；后台输出写到 <span class="mono">data\\run.log</span>（超过 2MB 自动滚存 <span class="mono">run.log.1</span>）。</p>' +
    '<div id="autoTrayOut" class="set-note" style="margin-top:10px">读取中…</div>' +
    '<div class="set-acts"><button class="btn" id="trayLog">打开运行日志</button></div></div>' +
    '<details class="set-more"><summary>开机自启写在哪 · 托盘菜单能干什么</summary>' +
    '<p class="set-p">开机自启写的是当前用户的启动项（注册表 <span class="mono">HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run</span>，名称「交换机配置备份中心」），不需要管理员权限，取消勾选即删除；换电脑或挪动 exe 位置后重新勾一次。<br>' +
    '托盘图标在任务栏右下角<b>通知区</b>（可能收在「^」里，可拖出来常驻）：<b>右键</b>「打开管理界面 / 立即全部备份 / 今日打包 / 打开运行日志 / 退出程序」，<b>双击</b>打开界面；备份进行时悬停显示「备份中 2/10 · 设备名」。关浏览器不会退出程序。</p></details>' +
    '</div></div>' +

    '<div class="set-col">' +
    '<div class="card"><div class="card-hd"><h3>网页闲置自动关闭</h3><span class="sub">只关页面 · 后台照跑</span></div><div class="card-bd">' +
    '<div class="set-row"><div class="field" style="margin-top:0;width:200px"><label>闲置多少分钟后自动关闭页面</label>' +
    '<input id="wiMin" type="number" min="0" step="1" placeholder="30" value="' + ((S.webidle && S.webidle.min) || 0) + '"></div>' +
    '<button class="btn primary" id="wiSave">保存</button>' +
    '<span class="set-note" style="margin:0">填 0 = 不关闭，时长不限</span></div>' +
    '<p class="set-p" style="margin-top:12px">只关浏览器这一页，exe 继续在托盘运行，定时备份、计划打包、告警照常执行。当前：<b>' +
    ((S.webidle && S.webidle.min) ? '闲置 ' + idleText(S.webidle.min) + '后自动关闭' : '未开启（页面一直开着）') + '</b>。' +
    '备份或打包进行中不关页；页面关掉后双击托盘图标即可重新打开。</p></div></div>' +
    '</div></div></div>') +

    sec('net', 'net', '网络访问', '仅本机 / 单网卡 / 多网卡 · 端口可改 · 开局域网必须配来源白名单', 2,
    (function () {
      const nz = S.net || {}, nc = nz.net || {};
      const mode = nc.mode || 'local', curIp = nc.iface || '';
      const picked = (nc.ifaces || []).slice();
      const al = nc.allow || { on: false, list: [] };
      const ifs = nz.ifaces || [];
      const port = nz.port || 8765;
      const me = nz.client || '';
      const tz = nz.tls || {};
      const tlsOn = tz.on !== false;
      const tlsOnly = !!nc.tlsOnly;
      const fpArr = (tz.fp || '').split(':').filter(Boolean);
      const fpShort = fpArr.slice(0, 8).join(':') + (fpArr.length > 8 ? ' …' : '');
      const tlsLan = (nz.urlsTls || []).filter((u) => u.indexOf('127.0.0.1') < 0);
      const eg = S.egr || {}, egNic = eg.nic || '';
      const eifs = (eg.ifaces && eg.ifaces.length) ? eg.ifaces : ifs.map((x) => ({ name: x.name, ip: x.ip }));
      const egrOpts = '<option value="">自动（跟随系统路由）</option>' +
        eifs.map((x) => '<option value="' + esc(x.ip) + '"' + (x.ip === egNic ? ' selected' : '') + '>' +
          esc(x.ip) + ' · ' + esc(x.name) + '</option>').join('') +
        (egNic && !eifs.some((x) => x.ip === egNic) ? '<option value="' + esc(egNic) + '" selected>' + esc(egNic) + '（该网卡已不存在）</option>' : '');
      const MODES = [['local', '仅本机'], ['single', '单网卡'], ['multi', '多网卡']];
      const isOn = (ip) => (mode === 'multi'
        ? (picked.indexOf('*') >= 0 || picked.indexOf(ip) >= 0)
        : (mode === 'single' && ip === curIp));
      const rowOf = (x) =>
        '<div class="netrow' + (isOn(x.ip) ? ' on' : '') + (x.up ? '' : ' dimrow') + '" data-ip="' + esc(x.ip) + '">' +
        '<span class="net-rd"></span>' +
        '<span class="net-nm" title="' + esc(x.name) + '">' + esc(x.name) + '</span>' +
        '<span class="net-ip mono">' + esc(x.ip) + '</span>' +
        '<span class="net-mac mono">' + esc(x.mac || '—') + '</span>' +
        '<span class="net-st' + (x.up ? ' up' : '') + '">' + (x.up ? '已连接' : '未连接') + '</span>' +
        '</div>';
      const allOn = mode === 'multi' && picked.indexOf('*') >= 0;
      const allRow = '<div class="netrow net-all' + (allOn ? ' on' : '') + '" id="netAllRow" data-ip="*"' +
        (mode === 'multi' ? '' : ' style="display:none"') + '>' +
        '<span class="net-rd"></span>' +
        '<span class="net-nm">全部网卡（含以后新插的）</span>' +
        '<span class="net-ip mono">0.0.0.0</span><span class="net-mac mono">—</span>' +
        '<span class="net-st up">省事</span></div>';
      const rows = ifs.length ? ifs.map(rowOf).join('')
        : '<div class="set-note" style="margin:0;padding:10px 12px">没有枚举到带 IPv4 地址的网卡，可勾「全部网卡」</div>';
      const cls = mode === 'multi' ? ' multi' : (mode === 'single' ? '' : ' dim');
      const lan = (nz.urls || []).filter((u) => u.indexOf('127.0.0.1') < 0);
      return '<div class="card"><div class="card-hd"><h3>网页监听与局域网访问</h3><span class="sub">默认只给本机用 · 改完立即生效</span></div><div class="card-bd">' +
        '<div class="net-head">' +
        '<div class="rn-seg net-seg" id="netSeg">' + MODES.map(([k2, t]) => '<button type="button" class="rn-opt' + (k2 === mode ? ' on' : '') + '" data-k="' + k2 + '">' + t + '</button>').join('') + '</div>' +
        '<span class="set-note net-tip" id="netTip"></span>' +
        '<div class="net-portbox"><span class="net-plb">端口</span>' +
        '<input id="netPort" type="number" min="1024" max="65535" value="' + port + '">' +
        '<span class="net-ph">1024~65535</span></div></div>' +
        '<div class="net-list' + cls + '" id="netList">' + allRow + rows + '</div>' +
        '<div class="set-acts"><button class="btn primary" id="netSave">保存并应用</button>' +
        '<span class="set-note" style="margin:0">不用重启程序；改端口后这一页会自动跳到新地址</span></div>' +
        '<div class="net-now">' +
        '<div class="set-kv" style="margin-top:0">当前监听<b>' + esc((nz.bound || []).map((v) => (v === '0.0.0.0' ? '全部网卡' : v)).join(' · ') || '127.0.0.1') + ' · 端口 ' + port + '</b></div>' +
        '<div class="net-urls">' + (lan.length
          ? lan.map((u) => '<a href="' + esc(u) + '" target="_blank" rel="noopener">' + esc(u) + '</a>').join('')
          : '<span class="net-none">只有本机地址 http://127.0.0.1:' + port + '/</span>') + '</div></div>' +
        '<div class="net-alw">' +
        '<label class="chk" style="margin-top:0"><input type="checkbox" id="netAllowOn"' + (al.on ? ' checked' : '') + '>' +
        '<span><b>只允许名单里的地址访问</b>（本机 127.0.0.1 永远放行，不会把自己锁在外面）</span></label>' +
        '<div class="field" style="margin-top:10px"><label>允许访问的 IP / 网段（一行一条）</label>' +
        '<textarea id="netAllow" rows="5" spellcheck="false" placeholder="192.168.5.0/24&#10;219.220.112.10&#10;10.15.*">' + esc((al.list || []).join('\n')) + '</textarea>' +
        '<span class="help">支持单个 IP、网段 <span class="mono">192.168.5.0/24</span>、通配 <span class="mono">192.168.5.*</span>、<span class="mono">*</span> 表示全部；逗号也能当分隔。你现在的来源地址是 <b class="mono">' + esc(me || '—') + '</b></span></div>' +
        '<p class="set-p" style="margin-top:10px">白名单关掉时，任何能连到本机的地址都能打开页面，仍然要账号口令登录。</p>' +
        '</div>' +
        '<p class="set-p" style="margin-top:12px">开局域网访问后，同网段的电脑用上面这些地址就能打开本页。建议给要看的人单开「只读」账号，别把管理员口令发出去；第一次监听网卡时 Windows 可能弹一次防火墙提示，选「允许专用网络」。</p>' +
        '<div class="net-tls">' +
        '<label class="chk" style="margin-top:0"><input type="checkbox" id="netTlsOn"' + (tlsOn ? ' checked' : '') + '>' +
        '<span><b>启用 HTTPS</b>（与 HTTP 共用同一个端口，不用另记端口；手机用 https:// 打开时不再被判成「不安全」）</span></label>' +
        '<label class="chk tls-only' + (tlsOn ? '' : ' dim') + '"><input type="checkbox" id="netTlsOnly"' +
        (tlsOnly ? ' checked' : '') + (tlsOn ? '' : ' disabled') + '>' +
        '<span>只允许 HTTPS：用 http:// 打开会自动跳到 https://，接口直接拒绝 http（共用端口就没意义了；'
        + '本机托盘也不再用 http 打开）</span></label>' +
        '<div class="tls-box">' +
        '<div class="tls-kv">' +
        '<span>有效期</span><b>' + (tz.fp
          ? esc(tz.notAfter || '—') + ' 到期 · 自签 10 年'
          : '还没生成，保存并应用后自动生成（约 1 秒）') + '</b>' +
        (tz.fp ? '<span>指纹</span><b class="mono tls-fp" title="' + esc(tz.fp) + '">' + esc(fpShort) + '</b>' : '') +
        '<span>覆盖地址</span><b class="tls-ips">' + esc((tz.ips || []).join(' · ') || '127.0.0.1（按当前网卡生成）') + '</b>' +
        '</div>' +
        (tlsLan.length ? '<div class="net-urls tls-urls">' + tlsLan.map((u) =>
          '<a href="' + esc(u) + '" target="_blank" rel="noopener">' + esc(u) + '</a>').join('') + '</div>' : '') +
        '<div class="set-acts" style="margin-top:12px"><button class="btn" id="tlsRegen">重新生成证书</button>' +
        '<button class="btn" id="tlsCert" title="把这个自签证书装进手机根证书后，https 就不再提示「不是私密连接」">下载证书</button>' +
        '<span class="set-note" style="margin:0">换网段或改 IP 后要重签，否则手机报「证书名不符」</span></div>' +
        '<p class="set-p" style="margin-top:8px">自签证书只是没有第三方签名，加密强度与公网证书一样。手机第一次用 https:// 打开会提示「此连接不是私密连接」，点「高级 → 继续前往」即可，之后不再提示；' +
        '要彻底去掉提示：点上面的「下载证书」，在手机上把 cbc-cert.pem 装成「受信任的根证书」（安卓：设置 → 安全 → 加密与凭据 → 安装证书 → CA 证书），之后再打开就不提示了。</p>' +
        '</div>' +
        '<div class="net-egr">' +
        '<div class="field" style="margin-top:0;max-width:470px"><label>访问设备走哪张网卡（备份 · 控制台 · 测试连通性）</label>' +
        '<div class="set-row" style="gap:8px;align-items:center">' +
        '<select class="sel" id="egrNic" style="flex:1;min-width:0" title="备份、SSH/Telnet 连接、Ping 测试都从这张网卡发出">' + egrOpts + '</select>' +
        '<button class="btn" id="egrSave" style="flex:none">保存</button></div>' +
        '<span class="help">默认「自动」＝Windows 按路由表自己挑。设备在别的网段、只有某张网卡能通时，选那张网卡即可；' +
        '改完立即生效，不用重启。它只管「本机去连设备」，不影响网页监听和白名单。</span></div>' +
        '<div class="set-kv" style="margin-top:4px">当前出口<b>' + (egNic
          ? '<span class="mono">' + esc(egNic) + '</span>'
          : '自动（跟随系统路由表）') + '</b>' +
        '<span class="net-none">' + (egNic
          ? '备份、连接、测试都从这张网卡发出；这张网卡一拔，这些功能就都连不上设备'
          : '按 Windows 路由表决定走哪张网卡，与手工打开网页访问无关') + '</span></div>' +
        '</div>' +
        '</div></div>';
    })()) +

    sec('speed', 'sliders', '采集与重试', '并发台数 · 等待方式 · 失败自动重试补跑', 2,
    '<div class="grid-2 set-grid">' +
    '<div class="card"><div class="card-hd"><h3>采集速度</h3><span class="sub">并发台数 · 等待方式 · 自动降档</span></div><div class="card-bd">' +
    '<div class="set-row" style="gap:14px">' +
    '<div class="field" style="flex:1;min-width:150px;margin-top:0"><label>同时采集几台（1~16）</label>' +
    '<input id="spConcur" type="number" min="1" max="16" value="' + ((S.speed && S.speed.concur) || 8) + '"></div>' +
    '<div class="field" style="flex:1;min-width:170px;margin-top:0"><label>等待方式</label>' +
    '<select class="sel" id="spFast">' +
    '<option value="1"' + (!S.speed || S.speed.fast !== false ? ' selected' : '') + '>快采：认到提示符就走</option>' +
    '<option value="0"' + (S.speed && S.speed.fast === false ? ' selected' : '') + '>稳采：等安静 2.5 秒</option>' +
    '</select></div></div>' +
    (lv1s().length
      ? '<div class="field" style="margin-top:12px"><label>按一级目录限流（留空 = 跟随上面的并发数）</label>' +
        '<div class="spg">' + lv1s().map((n) => '<span class="spg-i"><em>' + esc(n) + '</em>' +
          '<input class="spg-in" data-g="' + esc(n) + '" type="number" min="1" max="16" placeholder="不限" value="' +
          (((S.speed && S.speed.groups) || {})[n] || '') + '"></span>').join('') + '</div>' +
        '<span class="help">例：某个校区专线只有 100M，就给它填 2，别的校区照 8 台跑，谁也不用等谁。</span></div>' : '') +
    '<label class="chk" style="margin-top:12px"><input type="checkbox" id="spAuto"' +
    (!S.speed || S.speed.auto !== false ? ' checked' : '') + '><span>连着 3 台失败就自动把并发减半，成功一次再抬回来</span></label>' +
    '<div class="set-acts"><button class="btn primary" id="spSave">保存采集速度</button></div>' +
    '<ul class="set-p" style="margin:10px 0 0;padding-left:18px">' +
    '<li><b>快采</b>：认出设备提示符（<span class="mono">#</span> / <span class="mono">&gt;</span> / <span class="mono">&lt;&gt;</span> / <span class="mono">[]</span>）就发下一条，不再固定等 2.5 秒，单台从十几秒压到几秒。</li>' +
    '<li><b>并发</b>：每台各走一条独立 SSH 连接，互不影响；100 台按 8 台并行，从二十多分钟降到几分钟。</li>' +
    '<li>设备老、链路差就打开「自动降档」：连不上时自己退，恢复后自己回，不用守着调参数。</li>' +
    '</ul>' +
    '<p class="set-p" style="margin-top:10px">当前：<b>' +
    ((S.speed && S.speed.concur) || 8) + ' 台并行 · ' + ((!S.speed || S.speed.fast !== false) ? '快采' : '稳采') +
    (Object.keys((S.speed && S.speed.groups) || {}).length ? ' · 分组限流 ' + Object.keys(S.speed.groups).length + ' 条' : '') +
    ((!S.speed || S.speed.auto !== false) ? ' · 失败自动降档' : '') + '</b></p></div></div>' +

    '<div class="card"><div class="card-hd"><h3>失败自动重试与补跑</h3><span class="sub">当场再试 · 忙完补跑</span></div><div class="card-bd">' +
    '<div class="set-row" style="gap:14px">' +
    '<div class="field" style="flex:1;min-width:130px;margin-top:0"><label>当场重试次数（0~5）</label>' +
    '<input id="rtN" type="number" min="0" max="5" value="' + ((S.retry && S.retry.n) || 0) + '"></div>' +
    '<div class="field" style="flex:1;min-width:130px;margin-top:0"><label>每次间隔（秒，5~300）</label>' +
    '<input id="rtGap" type="number" min="5" max="300" value="' + ((S.retry && S.retry.gap) || 60) + '"></div></div>' +
    '<div class="set-row" style="gap:14px;margin-top:10px">' +
    '<div class="field" style="flex:1;min-width:130px;margin-top:0"><label>跑完补跑几轮（0~3）</label>' +
    '<input id="rtAgain" type="number" min="0" max="3" value="' + (S.retry && S.retry.again != null ? S.retry.again : 1) + '"></div>' +
    '<div class="field" style="flex:1;min-width:130px;margin-top:0"><label>补跑前等多久（秒，30~3600）</label>' +
    '<input id="rtAgainGap" type="number" min="30" max="3600" value="' + ((S.retry && S.retry.again_gap) || 300) + '"></div></div>' +
    '<div class="set-acts"><button class="btn primary" id="rtSave">保存重试策略</button></div>' +
    '<p class="set-p">整批跑完还有失败的，隔一段时间自动把这批再跑一轮，不用人守着点。补跑本身不再补跑，避免无限循环；每次重试、补跑都写审计。当前：<b>' +
    ((S.retry && S.retry.n) || 0) + ' 次 / 间隔 ' + ((S.retry && S.retry.gap) || 60) + ' 秒，跑完补跑 ' +
    (S.retry && S.retry.again != null ? S.retry.again : 1) + ' 轮</b></p></div></div>' +
    '</div>') +

    sec('data', 'archive', '版本与归档', '保留版数 · 外置归档 · 数据导出', 2,
    '<div class="grid-2 set-grid">' +

    '<div class="card" style="grid-column:1/-1"><div class="card-hd"><h3>版本保留与外置归档</h3><span class="sub">自动清老版本 · 顺手拷一份到外置盘</span></div><div class="card-bd">' +
    '<div class="set-row" style="gap:14px">' +
    '<div class="field" style="flex:1;min-width:150px;margin-top:0"><label>每台设备保留最近几版（1~3650）</label>' +
    '<input id="rnKeep" type="number" min="1" max="3650" value="' + ((S.retain && S.retain.keep) || 30) + '"></div>' +
    '<div class="field" style="flex:1;min-width:150px;margin-top:0"><label>本地 ZIP 保留几天（0 = 不清）</label>' +
    '<input id="rnZip" type="number" min="0" max="3650" value="' + ((S.retain && S.retain.zipdays) || 0) + '"></div></div>' +
    '<div class="field" style="margin-top:12px"><label>外置归档目录（U 盘 / 移动硬盘 / 网络盘，留空 = 不归档）</label>' +
    '<input id="rnArc" placeholder="例如 D:\\配置归档\\交换机" value="' + esc((S.retain && S.retain.archive) || '') + '">' +
    '<span class="help">每天打完 ZIP 自动复制一份过去；外置盘没插也不影响本地存档，只在审计里记一条失败。</span></div>' +
    (function () {
      const rp = (S.retain && S.retain.period) || ((S.retain && S.retain.monthly === false) ? 'none' : 'month');
      const wd = Math.min(7, Math.max(1, parseInt((S.retain && S.retain.weekday) || 7, 10) || 7));
      const md = Math.min(31, Math.max(0, parseInt((S.retain && S.retain.mday) || 0, 10) || 0));
      const per = { day: '每天', week: '每周', month: '每月', none: '不留档' };
      const tail = { day: '每天最后一份', week: '每周' + WD_TXT[wd - 1] + '那份',
                     month: (md ? '每月 ' + md + ' 号那份' : '每月最后一份'), none: '' };
      const tip = rp === 'week' ? '例：留每周' + WD_TXT[wd - 1] + '那天最后一份，方便做周报对比'
        : rp === 'month' ? (md ? '例：留每月 ' + md + ' 号那天最后一份，方便做月报对比' : '例：留每月最后一天那份，方便做月报对比')
        : '例：留每天最后一份，方便做日报对比';
      return '<div class="rn-period"><div class="rn-period-lb"><b>周期额外留档</b>' +
        '<span class="help" style="margin:2px 0 0">保留版数之外，再按周期留一份（不受上面版数限制）</span></div>' +
        '<div class="rn-seg" id="rnSeg">' +
        ['day', 'week', 'month', 'none'].map((k) =>
          '<button type="button" class="rn-opt' + (k === rp ? ' on' : '') + '" data-k="' + k + '">' + per[k] + '</button>').join('') +
        '</div></div>' +
        '<p class="set-p" style="margin-top:4px">当前额外留档：<b id="rnPeriodNow">' + (tail[rp] || '不留档') + '</b>' +
        (rp === 'none' ? '（只按版数保留）' : '（' + tip + '）') + '</p>' +
        '<div class="rn-when" id="rnWhen" style="display:' + ((rp === 'day' || rp === 'none') ? 'none' : 'flex') + '">' +
        '<span class="rn-when-lb">留哪一天</span>' +
        '<select class="sel rn-wd" id="rnWeekday" style="display:' + (rp === 'week' ? 'inline-block' : 'none') + '">' +
        WD_TXT.map((t, i) => '<option value="' + (i + 1) + '"' + (i + 1 === wd ? ' selected' : '') + '>' + t + '</option>').join('') +
        '</select>' +
        '<span class="rn-mday" id="rnMdayBox" style="display:' + (rp === 'month' ? 'inline-flex' : 'none') + '">' +
        '<input type="number" min="0" max="31" id="rnMday" value="' + md + '">' +
        '<span class="rn-mday-tx">号（0 或 31 = 月末）</span></span>' +
        '<span class="help rn-when-h">取那天最后一次备份，时刻跟「计划任务」里设的一致，不用另设</span></div>' +
        '<label class="chk" style="margin-top:12px"><input type="checkbox" id="rnKeepChg"' +
        ((!S.retain || S.retain.keepchg !== false) ? ' checked' : '') + '><span><b>变更版本永久保留</b>，不参与滚动</span></label>' +
        '<span class="help chg-help">配置真改过的那一版一直留着；同时另存一份到 <span class="mono">备份数据\\变更配置\\年月日\\</span> 下，打包时按月打成 <span class="mono">年月-变更配置.zip</span>。' +
        '回溯「谁哪天改了什么」不会被清掉</span>';
    })() +
    '<label class="chk" style="margin-top:8px"><input type="checkbox" id="rnAuto"' +
    ((!S.retain || S.retain.auto !== false) ? ' checked' : '') + '><span>每次备份成功后自动清理超出保留数的老版本</span></label>' +
    '<div class="set-acts"><button class="btn primary" id="rnSave">保存保留策略</button>' +
    '<button class="btn" id="rnClean">立即清理一次</button></div>' +
    '<p class="set-p">清理只删老文件，不动当天的；审计写「清理旧版本」，删了几份、剩几份都能查。当前：<b>留 ' +
    ((S.retain && S.retain.keep) || 30) + ' 版' +
    (function () {
      const rp = (S.retain && S.retain.period) || ((S.retain && S.retain.monthly === false) ? 'none' : 'month');
      const wd = Math.min(7, Math.max(1, parseInt((S.retain && S.retain.weekday) || 7, 10) || 7));
      const md = Math.min(31, Math.max(0, parseInt((S.retain && S.retain.mday) || 0, 10) || 0));
      return rp === 'week' ? ' + 每周' + WD_TXT[wd - 1] + '版'
        : rp === 'month' ? (md ? ' + 每月 ' + md + ' 号版' : ' + 每月末版')
        : rp === 'day' ? ' + 每天末版' : '';
    })() + ((S.retain && S.retain.keepchg !== false) ? ' + 变更版永久保留（另存变更配置）' : '') +
    ((S.retain && S.retain.archive) ? ' · 归档到 ' + esc(S.retain.archive) : ' · 未配外置归档') + '</b></p></div></div>' +

    '<div class="card" style="grid-column:1/-1"><div class="card-hd"><h3>数据导出</h3><span class="sub">CSV · 不含明文口令</span></div><div class="card-bd">' +
    '<p class="set-p">导出台账、远程主机清单、配置版本清单和备份情况报表；口令列只写「已加密保存 / 未设置」，不含明文。</p>' +
    '<div class="set-acts" style="margin-top:16px">' +
    exportBtn('devices', '导出设备清单') + exportBtn('hosts', '导出远程主机清单') + exportBtn('versions', '导出配置版本清单') +
    exportBtn('stats', '导出备份情况报表') + exportBtn('all', '导出全部') +
    '</div>' +
    '<p class="set-p" style="margin-top:10px">「版本清单」逐条列出版本号、大小、行数，适合做交接台账；「备份报表」每台一行，看版本总数、近 7 天 / 近 30 天各备份成功几次、今天有没有备。</p></div></div>' +
    '</div>') +

    sec('vendor', 'sliders', '厂商与备份命令', '厂商名单 · 采集命令', vdNames.length,
    '<div class="card"><div class="card-hd"><h3>按厂商配备份命令</h3><span class="sub">设备管理里的「厂商」就是这里的名单</span></div><div class="card-bd">' +
    '<p class="set-p" style="margin-top:0">每个厂商单独配采集命令，<b>一条一行、可以写多行</b>：登录提权后按顺序下发，<b>最后一条读取命令的输出</b>存成这次备份的配置。厂商名可以改（设备里存的是代号，改名不影响已有设备），也可以自己新增厂商——新增后会同时出现在设备管理的「厂商」下拉里。</p>' +
    '<p class="set-p">保存配置的命令（<span class="mono">wri</span> / <span class="mono">save</span> / <span class="mono">sa f</span> / <span class="mono">copy run start</span>）可以放在最后一行：照样在设备上执行、把配置存盘，但它的回显不会顶掉存档，档案仍取它前面那条读取命令（如 <span class="mono">show running-config</span>）。这类命令会真的写入设备，谁改过配置还没保存，跑一次备份就等于替他保存了。</p>' +
    '<div class="vdgrid">' + vdNames.map(vdRow).join('') + '</div>' +
    '<div class="vdnew">' +
    '<input id="nvName" placeholder="新厂商名称，如 中兴 / 天融信" maxlength="20">' +
    '<input id="nvKey" placeholder="代号，可留空" maxlength="20">' +
    '<select class="sel" id="nvBase">' + styleOpts('hw') + '</select>' +
    '<button class="btn sm" id="vdAdd">＋ 新增厂商</button></div>' +
    '<div class="set-acts"><button class="btn primary" id="vdSave">保存厂商与命令</button>' +
    '<span class="set-note" style="margin:0;align-self:center">命令留空的厂商按风格走默认：华为 / 华三 <span class="mono">display current-configuration</span>，思科 / 锐捷 <span class="mono">show running-config</span></span></div>' +
    '</div></div>') +

    sec('ai', 'spark', '智能与翻译', 'AI 助手 · 翻译引擎', 2,
    '<div class="grid-2 set-grid">' +
    '<div class="card"><div class="card-hd"><h3>AI 助手</h3><span class="sub">默认豆包 · 在线回答</span></div><div class="card-bd">' +
    '<label class="chk"><input type="checkbox" id="aiOn"' + (S.aiCfg && S.aiCfg.online ? ' checked' : '') + '><span>启用在线 AI（关闭后只用本地规则）</span></label>' +
    '<div class="field" style="margin-top:14px"><label>API Key（火山方舟 / 豆包，只存本机并加密）</label>' +
    '<input id="aiKey" type="password" autocomplete="new-password" placeholder="' + (S.aiCfg && S.aiCfg.hasKey ? '已保存，留空则不修改' : '粘贴方舟 API Key，例如 1f2e3d...') + '"></div>' +
    '<div class="set-row">' +
    '<div class="field" style="flex:1;min-width:170px"><label>模型</label><input id="aiModel" list="aiModels" value="' + esc((S.aiCfg && S.aiCfg.model) || 'doubao-seed-1-6-250615') + '">' +
    '<datalist id="aiModels"><option value="doubao-seed-1-6-250615"><option value="doubao-seed-1-6-flash-250828"><option value="doubao-pro-32k-241215"></datalist></div>' +
    '<div class="field" style="flex:0 0 120px"><label>附带回显行数</label><input id="aiCtx" type="number" min="5" max="120" value="' + ((S.aiCfg && S.aiCfg.ctx) || 30) + '"></div></div>' +
    '<div class="field"><label>接口地址（兼容 OpenAI 格式，可换 DeepSeek 等）</label><input id="aiBase" value="' + esc((S.aiCfg && S.aiCfg.base) || 'https://ark.cn-beijing.volces.com/api/v3') + '"></div>' +
    '<div class="set-acts"><button class="btn primary" id="aiSave">保存</button>' +
    '<button class="btn" id="aiTest">测试连接</button>' +
    '<button class="btn" id="aiClear">清除密钥</button></div>' +
    '<p class="set-p" style="margin-top:12px">状态：<b>' + (S.aiCfg && S.aiCfg.hasKey ? '已配置密钥' : '未配置密钥（当前为本地规则应答）') + '</b>。' +
    '在线时会把设备名、IP、厂商与最近若干行回显发给模型；涉密现场请关闭在线或缩短行数。</p>' +
    '<details class="set-more"><summary>模型怎么填 · 想换其它服务商</summary>' +
    '<p class="set-p">豆包模型示例：<span class="mono">doubao-seed-1-6-250615</span>（默认）、<span class="mono">doubao-seed-1-6-flash-250828</span>、<span class="mono">doubao-pro-32k-241215</span>；也可把「接口地址」填成自建 OpenAI 兼容网关（DeepSeek、OneAPI 等），密钥照旧填在上一栏。</p></details>' +
    '</div></div>' +

    '<div class="card"><div class="card-hd"><h3>翻译引擎</h3><span class="sub">默认本地术语 + 免费在线补译</span></div><div class="card-bd">' +
    '<div class="field" style="margin-top:0"><label>引擎</label><select id="trEngine">' +
    [
      ['auto', '自动：本地术语优先，句子交给免费在线翻译（推荐）'],
      ['local', '只用本地规则（不联网，术语表翻译）'],
      ['mymemory', '只用 MyMemory（免费公共接口，无需 Key）'],
      ['libre', '只用 LibreTranslate（开源，自建地址）'],
      ['ai', 'AI 模型（需在上方「AI 助手」配置 Key）'],
    ].map((o) => '<option value="' + o[0] + '"' + ((S.trCfg && S.trCfg.engine) === o[0] ? ' selected' : '') + '>' + o[1] + '</option>').join('') +
    '</select></div>' +
    '<div class="field"><label>LibreTranslate 地址（开源项目，可离线部署在校内服务器）</label>' +
    '<input id="trLibre" placeholder="例如 http://10.15.0.20:5000" value="' + esc((S.trCfg && S.trCfg.libre) || '') + '"></div>' +
    '<div class="field"><label>MyMemory 联系邮箱（可选，填了免费额度从 5000 字符/天升到 50000）</label>' +
    '<input id="trEmail" placeholder="留空即可，仅用于提高免费额度" value="' + esc((S.trCfg && S.trCfg.email) || '') + '"></div>' +
    '<div class="set-acts"><button class="btn primary" id="trCfgSave">保存引擎</button>' +
    '<button class="btn" id="trCfgTest">测试翻译</button></div>' +
    '<p class="set-p" id="trCfgOut" style="margin-top:12px">当前：<b>' + esc(trEngineLabel(S.trCfg && S.trCfg.engine)) + '</b>。' +
    '命令和配置项走本地术语表（零延迟、术语准确），整句告警/描述走免费在线翻译；译文缓存到 data\\cache，重复内容不再联网。</p>' +
    '<details class="set-more"><summary>额度与自建服务说明</summary>' +
    '<p class="set-p">MyMemory 公共接口每天有免费字符额度，超了会自动回落本地规则；LibreTranslate 是开源可自建的服务，校园网内网部署后填地址即可，完全免费、数据不出内网。</p></details>' +
    '</div></div></div>') +

    sec('about', 'info', '关于', '版本 · 数据位置', 1,
    '<div class="card"><div class="card-bd set-row" style="align-items:center;gap:26px">' +
    '<div><div style="font-size:14px;font-weight:600">交换机配置备份中心 <span style="font-weight:500;color:var(--muted)">v' + esc(S.ver || '2.9.91') + '</span></div>' +
    '<div class="set-note" style="margin-top:6px">本地单机运行，数据不出本机 · 登录账号 <b>' + esc(S.user || 'admin') + '</b></div></div>' +
    '<div class="set-note" style="margin-left:auto;text-align:right">备份根目录 <span class="mono">' + esc(S.root) + '</span><br>' +
    '退出走托盘右键「退出程序」；关浏览器或闲置关页都不影响后台任务</div></div></div>');

  setSecOpen();

  /* 出口网卡的当前值以接口为准（首屏字符串里先用缓存的，随后校正） */
  if ($('.net-egr')) {
    api('/api/cbc/egress').then((r) => { if (r && r.ok) paintEgr(r); }).catch(() => {});
  }

  /* ---- 网络访问：单选 / 多选 / 端口 / 白名单 ---- */
  const netList = $('#netList');
  if (netList) {
    const TIPS = {
      local: '只有本机能打开（127.0.0.1）。默认就这样，最省心。',
      single: '只在这张网卡上监听：选中那张卡的 IP 能访问；换网线或 IP 变了要回来重选。开放局域网必须同时开「来源地址白名单」。',
      multi: '可勾多张网卡，勾哪张听哪张；勾「全部网卡」= 绑定 0.0.0.0，以后新插的也算。开放局域网必须同时开「来源地址白名单」。',
    };
    let nmode = (S.net && S.net.net && S.net.net.mode) || 'local';
    const allRow = $('#netAllRow');
    const paint = () => {
      $$('#netSeg .rn-opt').forEach((b) => b.classList.toggle('on', b.dataset.k === nmode));
      netList.classList.toggle('multi', nmode === 'multi');
      netList.classList.toggle('dim', nmode === 'local');
      if (allRow) allRow.style.display = nmode === 'multi' ? '' : 'none';
      const tip = $('#netTip');
      if (tip) tip.textContent = TIPS[nmode] || '';
    };
    paint();
    $$('#netSeg .rn-opt').forEach((b) => b.onclick = () => { nmode = b.dataset.k; paint(); });
    $$('#netList .netrow').forEach((r) => r.onclick = () => {
      const ip = r.dataset.ip;
      if (nmode === 'multi') {
        const goOn = !r.classList.contains('on');
        if (ip === '*') {
          $$('#netList .netrow').forEach((o) => o.classList.toggle('on', o === r && goOn));
        } else {
          r.classList.toggle('on', goOn);
          if (goOn && allRow) allRow.classList.remove('on');
        }
        return;
      }
      if (nmode === 'local') { nmode = 'single'; paint(); }
      $$('#netList .netrow').forEach((o) => o.classList.toggle('on', o === r && ip !== '*'));
    });
    $('#netSave').onclick = async () => {
      const picked = $$('#netList .netrow.on').map((r) => r.dataset.ip).filter((x) => x !== '*');
      const star = !!(allRow && allRow.classList.contains('on') && nmode === 'multi');
      if (nmode === 'single' && !picked.length) return toast('先点一行网卡，再保存', 1);
      if (nmode === 'multi' && !star && !picked.length) return toast('勾选要监听的网卡，或勾「全部网卡」', 1);
      const body = {
        mode: nmode, iface: '', ifaces: [],
        port: parseInt(($('#netPort').value || '').trim(), 10) || 0,
        allowOn: !!($('#netAllowOn') && $('#netAllowOn').checked),
        allowList: ($('#netAllow') || {}).value || '',
        tlsOn: !!($('#netTlsOn') && $('#netTlsOn').checked),
        tlsOnly: !!($('#netTlsOnly') && $('#netTlsOnly').checked),
      };
      if (nmode === 'single') body.iface = picked[0];
      if (nmode === 'multi') body.ifaces = star ? ['*'] : picked;
      const oldPort = (S.net && S.net.port) || 0;
      const btn = $('#netSave');
      btn.disabled = true;
      let r;
      try { r = await api('/api/net', body); } catch (e) { r = { ok: false, err: '连不上本机服务' }; }
      btn.disabled = false;
      if (!r.ok) return toast(r.err || '应用失败', 1);
      S.net = r;
      if (r.port && oldPort && r.port !== oldPort) {
        toast('端口已改为 ' + r.port + '，正在跳到新地址…');
        setTimeout(() => { location.href = location.protocol + '//' + location.hostname + ':' + r.port + '/'; }, 900);
        return;
      }
      toast(r.msg || '已应用');
      viewSettings();
    };
    const tlsMain = $('#netTlsOn'), tlsSub = $('#netTlsOnly');
    if (tlsMain && tlsSub) {
      tlsMain.onchange = () => {
        const on = tlsMain.checked;
        tlsSub.disabled = !on;
        if (!on) tlsSub.checked = false;
        const lb = tlsSub.closest('.tls-only');
        if (lb) lb.classList.toggle('dim', !on);
      };
    }
    /* ---- 出口网卡：备份 / 控制台 / 测试走哪张网卡 ---- */
  const egrSave = $('#egrSave');
  if (egrSave) egrSave.onclick = async () => {
    const sel = $('#egrNic');
    const nic = sel ? sel.value : '';
    egrSave.disabled = true;
    let r;
    try { r = await api('/api/cbc/egress', { nic }); } catch (e) { r = { ok: false, err: '连不上本机服务' }; }
    egrSave.disabled = false;
    if (!r.ok) return toast(r.err || '保存失败', 1);
    paintEgr(r);
    toast(nic ? '已切到 ' + nic + '：备份、连接、测试都走这张网卡' : '已改为自动（跟随系统路由表）');
  };

  const tlsBtn = $('#tlsRegen');
    const certBtn = $('#tlsCert');
    if (certBtn) certBtn.onclick = () => {
      // 证书是公开文件，直接让浏览器下载；手机上下一份装进根证书就不再提示「不是私密连接」
      const a = document.createElement('a');
      a.href = '/cbc-cert.pem';
      a.download = 'cbc-cert.pem';
      document.body.appendChild(a);
      a.click();
      a.remove();
      toast('已开始下载 cbc-cert.pem，手机上装成受信任的根证书即可');
    };
    if (tlsBtn) tlsBtn.onclick = async () => {
      if (!confirm('重新生成证书？生成后手机、电脑第一次打开都要再点一次「继续前往」。')) return;
      tlsBtn.disabled = true;
      let r;
      try { r = await api('/api/tls/regen', {}); } catch (e) { r = { ok: false, err: '连不上本机服务' }; }
      tlsBtn.disabled = false;
      if (!r.ok) return toast(r.err || r.msg || '生成失败', 1);
      toast('证书已更新，有效至 ' + (r.notAfter || '—'));
      S.net = { ...(S.net || {}), tls: r, urlsTls: r.urlsTls || [] };
      viewSettings();
    };
  }

  $('#rootSave').onclick = async () => {
    const r = await api('/api/root/set', { root: $('#rootIn').value.trim() });
    if (r.ok) { toast('已保存'); refresh(); }
  };

  /* ---- 厂商与备份命令 ---- */
  const vdDel = [];
  const vdCollect = () => {
    const map = {}, base = {}, cmds = {}, save = {}, savecmd = {};
    let err = '';
    $$('.vdrow').forEach((row) => {
      const k = row.dataset.vk;
      const nm = $('.vd-name', row).value.trim();
      if (!nm && !err) err = '厂商名称不能为空';
      map[k] = nm || k;
      const bs = $('.vd-base', row);
      if (bs) base[k] = bs.value;
      cmds[k] = $('.vd-cmds', row).value.split('\n').map((s) => s.trim()).filter(Boolean);
      const sb = $('.vd-save', row);
      save[k] = sb ? !!sb.checked : true;
      const sc = $('.vd-savecmd', row);
      savecmd[k] = sc ? sc.value.trim() : '';
    });
    return { map, base, cmds, save, savecmd, err };
  };
  $$('[data-vdel]').forEach((b) => b.onclick = () => {
    const k = b.dataset.vdel;
    if (S.dev.some((x) => x.vendor === k)) return toast('还有设备在用这个厂商，先改掉设备的厂商再删', 1);
    if (vdDel.indexOf(k) < 0) vdDel.push(k);
    const row = b.closest('.vdrow');
    if (row) row.remove();
    toast('已标记删除，点「保存厂商与命令」生效');
  });
  const vdAdd = $('#vdAdd');
  if (vdAdd) vdAdd.onclick = async () => {
    const nm = ($('#nvName').value || '').trim();
    if (!nm) return toast('请填厂商名称', 1);
    if (Object.values(S.vendors || {}).indexOf(nm) >= 0) return toast('已经有同名厂商了', 1);
    let key = ($('#nvKey').value || '').trim().toLowerCase();
    if (key && !/^[a-z][a-z0-9_-]{0,19}$/.test(key)) return toast('代号只能用字母开头的字母/数字/下划线', 1);
    if (!key) {
      const ascii = nm.toLowerCase().replace(/[^a-z0-9]/g, '');
      key = (ascii && /^[a-z]/.test(ascii)) ? ascii.slice(0, 20) : '';
    }
    let n = 1;
    while (!key || (S.vendors || {})[key]) { key = 'v' + n; n += 1; }
    const c = vdCollect();
    if (c.err) return toast(c.err, 1);
    c.map[key] = nm;
    c.base[key] = $('#nvBase').value;
    const r = await api('/api/vendors', { map: c.map, base: c.base, del: vdDel, cmds: c.cmds, vsave: c.save, vsavecmd: c.savecmd });
    if (!r.ok) return toast(r.err || '保存失败', 1);
    await refresh();
    toast('已新增厂商 ' + nm + '，接着给它填备份命令');
    viewSettings();
  };
  const vdSaveBtn = $('#vdSave');
  if (vdSaveBtn) vdSaveBtn.onclick = async () => {
    const c = vdCollect();
    if (c.err) return toast(c.err, 1);
    vdSaveBtn.disabled = true;
    const r = await api('/api/vendors', { map: c.map, base: c.base, del: vdDel, cmds: c.cmds, vsave: c.save, vsavecmd: c.savecmd });
    vdSaveBtn.disabled = false;
    if (!r.ok) return toast(r.err || '保存失败', 1);
    S.vendors = r.vendors || S.vendors;
    S.vbase = r.vbase || S.vbase;
    S.vcmds = r.vcmds || S.vcmds;
    S.vsave = r.vsave || S.vsave;
    S.vsavecmd = r.vsavecmd || S.vsavecmd;
    await refresh();
    toast('厂商与备份命令已保存');
    viewSettings();
  };
  $('#rootOpen').onclick = () => openLocal();
  bindSecOpen();
  const wiSave = $('#wiSave');
  if (wiSave) wiSave.onclick = async () => {
    const m = parseInt($('#wiMin').value, 10);
    if (!isFinite(m) || m < 0 || Math.round(m) !== m) return toast('请填 0 或更大的整数分钟（时长不限）', 1);
    const r = await api('/api/webidle', { min: m });
    if (!r.ok) return toast(r.err || '保存失败', 1);
    S.webidle = { min: r.min };
    idleSync();
    toast(r.msg || '已保存');
    viewSettings();
  };
  const autoOn = $('#autoOn');
  const autoOut = $('#autoOut');
  if (autoOn) {
    const drawAuto = (r) => {
      if (!r || !r.ok) {
        autoOut.innerHTML = '状态读取失败：' + esc((r && r.err) || '未知错误') +
          (r && r.want ? ' · 计划命令 <span class="mono">' + esc(r.want) + '</span>' : '');
        return;
      }
      autoOn.disabled = false;
      autoOn.checked = !!r.enabled;
      autoOut.innerHTML =
        '当前状态：' + (r.enabled ? '<b style="color:var(--ok)">已开启</b>，登录 Windows 后自动在后台运行（不弹浏览器）'
          : '<b>未开启</b>，勾选后写入开机启动项') +
        '<div style="margin-top:8px;padding:8px 11px;background:#f6f8fb;border-radius:8px;font-size:11.5px;line-height:1.75;word-break:break-all">' +
        '启动命令 <span class="mono">' + esc(r.enabled ? (r.cmd || r.want) : r.want) + '</span></div>';
    };
    api('/api/autostart').then(drawAuto).catch(() => { autoOut.innerHTML = '状态读取失败'; });
    autoOn.onchange = async () => {
      autoOn.disabled = true;
      let r = null;
      try { r = await api('/api/autostart', { on: autoOn.checked }); } catch (e) { r = null; }
      autoOn.disabled = false;
      if (!r || !r.ok) {
        autoOn.checked = !autoOn.checked;
        toast((r && r.err) || '设置失败', 1);
        return;
      }
      drawAuto(r);
      toast(r.enabled ? '已开启开机自启（后台运行）' : '已关闭开机自启');
    };
    const trayOut = $('#autoTrayOut');
    const drawTray = (t) => {
      if (!t || !t.ok) {
        trayOut.innerHTML = '状态读取失败';
        return;
      }
      trayOut.innerHTML = '托盘图标' + (t.tray ? '<b style="color:var(--ok)">已就位</b>，右键可打开界面 / 备份 / 打包 / 退出' : '不可用（非 Windows 或无任务栏）');
    };
    api('/api/tray').then(drawTray).catch(() => { trayOut.innerHTML = '状态读取失败'; });
    const logBtn = $('#trayLog');
    if (logBtn) logBtn.onclick = async () => {
      const r = await api('/api/open/log', {});
      if (!r || !r.ok) toast('打开失败', 1);
    };
  }
  const spSave = $('#spSave');
  if (spSave) spSave.onclick = async () => {
    const concur = Math.max(1, Math.min(16, parseInt($('#spConcur').value || '8', 10) || 8));
    const fast = $('#spFast').value === '1';
    const auto = !!$('#spAuto') && $('#spAuto').checked;
    const groups = {};
    $$('.spg-in').forEach((i) => {
      const v = parseInt(i.value || '', 10);
      if (v >= 1) groups[i.dataset.g] = Math.max(1, Math.min(16, v));
    });
    const r = await api('/api/speed', { concur, fast, groups, auto });
    if (!r.ok) return toast(r.err || '保存失败', 1);
    S.speed = r.speed;
    toast('已保存：' + concur + ' 台并行 · ' + (fast ? '快采' : '稳采') +
      (Object.keys(groups).length ? ' · 分组限流 ' + Object.keys(groups).length + ' 条' : '') + (auto ? ' · 失败降档' : ''));
    viewSettings();
  };
  const rtSave = $('#rtSave');
  if (rtSave) rtSave.onclick = async () => {
    const n = Math.max(0, Math.min(5, parseInt($('#rtN').value || '0', 10) || 0));
    const gap = Math.max(5, Math.min(300, parseInt($('#rtGap').value || '60', 10) || 60));
    const again = Math.max(0, Math.min(3, parseInt($('#rtAgain').value || '0', 10) || 0));
    const again_gap = Math.max(30, Math.min(3600, parseInt($('#rtAgainGap').value || '300', 10) || 300));
    const r = await api('/api/retry', { n, gap, again, again_gap });
    if (!r.ok) return toast(r.err || '保存失败', 1);
    S.retry = r.retry;
    toast('已保存：重试 ' + n + ' 次 / ' + gap + ' 秒，跑完补跑 ' + again + ' 轮');
    refresh();
  };
  function rnWhenSync(rp) {
    const box = $('#rnWhen'); if (!box) return;
    box.style.display = (rp === 'day' || rp === 'none') ? 'none' : 'flex';
    const wdEl = $('#rnWeekday'); if (wdEl) wdEl.style.display = (rp === 'week') ? 'inline-block' : 'none';
    const mdEl = $('#rnMdayBox'); if (mdEl) mdEl.style.display = (rp === 'month') ? 'inline-flex' : 'none';
    const now = $('#rnPeriodNow');
    if (now) {
      const w = wdEl ? (parseInt(wdEl.value || '7', 10) || 7) : 7;
      const m = $('#rnMday') ? Math.max(0, Math.min(31, parseInt($('#rnMday').value || '0', 10) || 0)) : 0;
      now.textContent = rp === 'week' ? '每周' + WD_TXT[w - 1] + '那份'
        : rp === 'month' ? (m ? '每月 ' + m + ' 号那份' : '每月最后一份')
        : rp === 'day' ? '每天最后一份' : '不留档';
    }
  }
  const rnSeg = $('#rnSeg');
  if (rnSeg) rnSeg.onclick = (e) => {
    const b = e.target.closest('.rn-opt');
    if (!b) return;
    [].forEach.call(rnSeg.querySelectorAll('.rn-opt'), (x) => x.classList.toggle('on', x === b));
    rnWhenSync(b.getAttribute('data-k'));
  };
  if ($('#rnWeekday')) $('#rnWeekday').onchange = () => rnWhenSync('week');
  if ($('#rnMday')) $('#rnMday').onchange = () => rnWhenSync('month');
  const rnSave = $('#rnSave');
  if (rnSave) rnSave.onclick = async () => {
    const keep = Math.max(1, Math.min(3650, parseInt($('#rnKeep').value || '30', 10) || 30));
    const zipdays = Math.max(0, Math.min(3650, parseInt($('#rnZip').value || '0', 10) || 0));
    const sel = $('#rnSeg') && $('#rnSeg').querySelector('.rn-opt.on');
    const period = sel ? sel.getAttribute('data-k') : 'month';
    const weekday = Math.max(1, Math.min(7, parseInt(($('#rnWeekday') || {}).value || '7', 10) || 7));
    const mday = Math.max(0, Math.min(31, parseInt(($('#rnMday') || {}).value || '0', 10) || 0));
    const r = await api('/api/retain', {
      keep, period, weekday, mday, auto: $('#rnAuto').checked,
      keepchg: $('#rnKeepChg').checked, chgcopy: $('#rnKeepChg').checked,
      archive: ($('#rnArc').value || '').trim(), zipdays,
    });
    if (!r.ok) return toast(r.err || '保存失败', 1);
    S.retain = r.retain;
    const ptxt = period === 'week' ? ' + 每周' + WD_TXT[weekday - 1] + '版'
      : period === 'month' ? (mday ? ' + 每月 ' + mday + ' 号版' : ' + 每月末版')
      : period === 'day' ? ' + 每天末版' : '';
    toast('已保存：留 ' + keep + ' 版' + ptxt +
      ($('#rnKeepChg').checked ? ' · 变更版永久保留' : '') +
      (S.retain.archive ? ' · 归档到外置盘' : ''));
    viewSettings();
  };
  const rnClean = $('#rnClean');
  if (rnClean) rnClean.onclick = async () => {
    rnClean.disabled = true;
    const r = await api('/api/retain/clean', {});
    rnClean.disabled = false;
    if (!r.ok) return toast(r.err || '清理失败', 1);
    toast(r.removed ? ('已清理 ' + r.removed + ' 份超出保留数的老版本') : '没有需要清理的老版本');
    refresh();
  };
  const vwAdd = $('#vwAdd');
  if (vwAdd) vwAdd.onclick = async () => {
    const r = await api('/api/users', { user: ($('#vwUser').value || '').trim(), pw: $('#vwPw').value || '' });
    if (!r.ok) return toast(r.msg || r.err || '添加失败', 1);
    S.viewers = r.viewers || [];
    toast('已添加账号');
    viewSettings();
  };
  $$('[data-vwdel]').forEach((b) => b.onclick = async () => {
    const r = await api('/api/users', { del: b.dataset.vwdel });
    if (!r.ok) return toast(r.msg || r.err || '删除失败', 1);
    S.viewers = r.viewers || [];
    toast('已删除账号');
    viewSettings();
  });
  const trSave = $('#trCfgSave');
  if (trSave) trSave.onclick = async () => {
    const r = await api('/api/translate/cfg', {
      engine: $('#trEngine').value, libre: $('#trLibre').value.trim(), email: $('#trEmail').value.trim(),
    });
    if (!r.ok) return toast(r.err || '保存失败', 1);
    S.trCfg = r.cfg;
    toast('翻译引擎已保存：' + trEngineLabel(r.cfg.engine));
    viewSettings();
  };
  const trTest = $('#trCfgTest');
  if (trTest) trTest.onclick = async () => {
    trTest.disabled = true; trTest.textContent = '测试中…';
    const box = $('#trCfgOut');
    const r = await api('/api/translate/test', {
      text: 'Building configuration...\nSpanning tree protocol is disabled on this interface.',
    });
    trTest.disabled = false; trTest.textContent = '测试翻译';
    if (!r.ok) { box.innerHTML = '测试失败：' + esc(r.err || '未知错误'); return; }
    box.innerHTML = '测试结果（' + r.ms + ' ms）：<b>' + esc(r.note) + '</b><br>' +
      (r.pairs || []).map((p) => '<span style="color:var(--muted)">' + esc(p.src) + '</span> → ' + esc(p.dst)).join('<br>');
  };
  const aiSave = $('#aiSave');
  if (aiSave) aiSave.onclick = async () => {
    const key = $('#aiKey').value.trim();
    const r = await api('/api/ai/save', {
      online: $('#aiOn').checked, key, model: $('#aiModel').value.trim(),
      base: $('#aiBase').value.trim(), ctx: parseInt($('#aiCtx').value || '30', 10) || 30,
    });
    if (!r.ok) return toast(r.err || '保存失败', 1);
    S.aiCfg = r.ai;
    toast(key ? '已保存，在线 AI 就绪' : '设置已保存');
    refresh();
  };
  const aiTest = $('#aiTest');
  if (aiTest) aiTest.onclick = async () => {
    aiTest.disabled = true; aiTest.textContent = '测试中…';
    const r = await api('/api/ai/test', {});
    aiTest.disabled = false; aiTest.textContent = '测试连接';
    if (r.ok) {
      modal('<div style="font-size:13px;line-height:1.9;color:var(--ink2);padding:4px 0">' + fmtAI(r.text || '') +
        '<div style="margin-top:10px;color:var(--muted);font-size:12px">模型：' + esc(r.model || '') + '</div></div>',
        { title: '连接成功', foot: '<button class="btn primary" data-x>知道了</button>' });
    } else {
      toast('连接失败：' + (r.err || '未知错误'), 1);
    }
  };
  const aiClear = $('#aiClear');
  if (aiClear) aiClear.onclick = async () => {
    if (!confirm('清除已保存的 API Key？清除后 AI 退回本地规则应答。')) return;
    const r = await api('/api/ai/save', { online: $('#aiOn').checked, keyClear: true,
      model: $('#aiModel').value.trim(), base: $('#aiBase').value.trim(),
      ctx: parseInt($('#aiCtx').value || '30', 10) || 30 });
    if (r.ok) { S.aiCfg = r.ai; toast('密钥已清除'); refresh(); }
  };
  const vs = $('#vSetup');
  if (vs) vs.onclick = () => setupVault();
  const vu = $('#vUnlock'); if (vu) vu.onclick = async () => { if (await ensureUnlocked()) { toast('已解锁'); refresh(); } };
  const vl = $('#vLock'); if (vl) vl.onclick = () => doLock();
  const vlm = $('#vLockMin');
  if (vlm) {
    vlm.value = String(S.vault.autolock === undefined ? 15 : S.vault.autolock);
    vlm.onchange = async () => {
      const m = parseInt(vlm.value, 10) || 0;
      const r = await api('/api/vault/autolock', { min: m });
      if (!r.ok) return toast('保存失败', 1);
      S.vault.autolock = r.autolock; S.vault.left = r.left;
      toast(r.msg || '已保存');
      drawVaultLeft();
    };
  }
  drawVaultLeft();
  const vc = $('#vChange');
  if (vc) vc.onclick = async () => {
    const cur = await askPassword('修改主密码', '请先输入当前主密码。');
    if (!cur) return;
    const r = await api('/api/vault/unlock', { pw: cur });
    if (!r.ok) return toast('当前主密码不正确', 1);
    modal('<div class="field" style="margin-top:0"><label>新主密码（≥8 位）</label><input id="np1" type="password"></div>' +
      '<div class="field"><label>确认新主密码</label><input id="np2" type="password"></div>',
      {
        title: '设置新主密码', foot: '<button class="btn" data-x>取消</button><button class="btn primary" id="cOk">确定</button>',
        onOpen(mask) {
          $('#cOk', mask).onclick = async () => {
            const a = $('#np1', mask).value, b = $('#np2', mask).value;
            if (a.length < 8 || /^\d+$/.test(a)) return toast('至少 8 位，且不能是纯数字', 1);
            if (a !== b) return toast('两次输入不一致', 1);
            const r2 = await api('/api/vault/rekey', { old: cur, new: a });
            if (!r2.ok) return toast(r2.msg, 1);
            mask.close(); toast('主密码已更新，原有口令已重新加密'); refresh();
          };
        },
      });
  };
}

/* 首次设置主密码：明确两步输入，不依赖解锁流程 */
function setupVault() {
  modal('<p style="font-size:13px;line-height:1.9;color:var(--ink2)">主密码用于加密设备登录口令与二层密码，<b>只在本机内存中校验</b>，遗忘后只能清空已存口令重来。</p>' +
    '<div class="field"><label>主密码（≥8 位）</label><input id="vp1" type="password" autocomplete="new-password" placeholder="例如 Jmu@2026"></div>' +
    '<div class="field"><label>确认主密码</label><input id="vp2" type="password" autocomplete="new-password"></div>',
    {
      title: '设置主密码',
      foot: '<button class="btn" data-x>取消</button><button class="btn primary" id="vpOk">创建</button>',
      onOpen(mask) {
        setTimeout(() => $('#vp1', mask).focus(), 40);
        $('#vpOk', mask).onclick = async () => {
          const a = $('#vp1', mask).value, b = $('#vp2', mask).value;
          if (a.length < 8 || /^\d+$/.test(a)) return toast('主密码至少 8 位，且不能是纯数字', 1);
          if (a !== b) return toast('两次输入不一致', 1);
          const r = await api('/api/vault/setup', { pw: a });
          if (!r.ok) return toast(r.msg || '设置失败', 1);
          mask.close(); toast('主密码已创建，保险柜已解锁'); refresh();
        };
      },
    });
}

window.addEventListener('hashchange', () => {
  const k = location.hash.replace('#/', '');
  if (k && k !== S.route) route(k);
});
window.addEventListener('beforeunload', () => { if (S.sess) navigator.sendBeacon && navigator.sendBeacon('/api/session/close', JSON.stringify({ sid: S.sess.sid })); });
boot();

/* 程序退出（托盘右键「退出程序」）后，这个页面要自己关掉：
   先试 window.close()；Chrome/Edge 只允许脚本关闭由脚本打开的标签页，
   被拦下时就把整页换成「程序已退出」，避免留一个连不上的死界面。 */
function pageExited() {
  if (window.__exited) return;
  window.__exited = true;
  try { clearInterval(S.pollTimer); } catch (e) {}
  try { clearInterval(S.jobTimer); } catch (e) {}
  try { clearInterval(vaultLeftTimer); } catch (e) {}
  try { window.close(); } catch (e) {}
  setTimeout(() => {
    document.title = '程序已退出';
    document.documentElement.innerHTML =
      '<head><meta charset="utf-8"><title>程序已退出</title></head>' +
      '<body style="margin:0;height:100vh;display:flex;align-items:center;justify-content:center;' +
      'background:#f4f6fa;font-family:-apple-system,Segoe UI,Microsoft YaHei,sans-serif;color:#0f172a">' +
      '<div style="text-align:center;padding:34px 46px;background:#fff;border:1px solid #e6eaf2;border-radius:14px;' +
      'box-shadow:0 10px 30px rgba(15,23,42,.06)">' +
      '<div style="font-size:17px;font-weight:700;letter-spacing:.3px">交换机配置备份中心已退出</div>' +
      '<div style="margin-top:10px;font-size:13px;color:#64748b;line-height:1.9">程序已从托盘退出，这个页面可以关掉了（Ctrl+W）。<br>' +
      '需要再用时，双击 exe 重新启动即可。</div>' +
      '<button onclick="location.reload()" style="margin-top:18px;padding:8px 18px;border:1px solid #d7deea;' +
      'background:#fff;border-radius:8px;font-size:13px;cursor:pointer;color:#1e293b">重新连接</button></div></body>';
  }, 260);
}

(function watchExit() {
  let miss = 0;
  const tick = async () => {
    if (window.__exited) return;
    try {
      const r = await fetch('/api/alive', { cache: 'no-store' });
      const j = await r.json();
      miss = 0;
      if (j && j.exit) return pageExited();
    } catch (e) {
      if (++miss >= 3) return pageExited();     // 连续 3 次连不上 ≈ 程序已经没了
    }
    setTimeout(tick, miss ? 400 : 2000);        // 连不上时加密重试，2 秒内就能判定
  };
  setTimeout(tick, 1500);
})();

/* 网页闲置自定义时长后自动关闭页面（程序继续在托盘跑） */
const IDLE = { min: 0, last: Date.now() };

/* 时长说人话：90 → 90 分钟（1.5 小时），1440 → 1 天 */
function idleText(m) {
  m = Math.round(Number(m) || 0);
  if (m <= 0) return '0 分钟';
  if (m % 1440 === 0) return m + ' 分钟（' + (m / 1440) + ' 天）';
  if (m % 60 === 0) return m + ' 分钟（' + (m / 60) + ' 小时）';
  if (m > 60) return m + ' 分钟（约 ' + (m / 60).toFixed(1) + ' 小时）';
  return m + ' 分钟';
}

function idleSync() {
  const m = (S.webidle && Number(S.webidle.min)) || 0;
  IDLE.min = m > 0 ? m : 0;
  IDLE.last = Date.now();
}

function pageIdleClosed() {
  if (window.__idleClosed || window.__exited) return;
  window.__idleClosed = true;
  const m = IDLE.min;
  try { clearInterval(S.pollTimer); } catch (e) {}
  try { clearInterval(S.jobTimer); } catch (e) {}
  try { clearInterval(vaultLeftTimer); } catch (e) {}
  try { window.close(); } catch (e) {}
  setTimeout(() => {
    document.title = '页面已闲置关闭';
    document.documentElement.innerHTML =
      '<head><meta charset="utf-8"><title>页面已闲置关闭</title></head>' +
      '<body style="margin:0;height:100vh;display:flex;align-items:center;justify-content:center;' +
      'background:#f4f6fa;font-family:-apple-system,Segoe UI,Microsoft YaHei,sans-serif;color:#0f172a">' +
      '<div style="text-align:center;padding:34px 46px;background:#fff;border:1px solid #e6eaf2;border-radius:14px;' +
      'box-shadow:0 10px 30px rgba(15,23,42,.06)">' +
      '<div style="font-size:17px;font-weight:700;letter-spacing:.3px">页面已闲置关闭</div>' +
      '<div style="margin-top:10px;font-size:13px;color:#64748b;line-height:1.9">' +
      '已闲置 ' + idleText(m) + '没有操作，这个页面自动关闭了。<br>' +
      '程序仍在系统托盘运行，<b>定时备份与计划打包不受影响</b>。<br>' +
      '需要继续操作时，双击托盘图标即可重新打开管理界面。</div>' +
      '<button onclick="location.reload()" style="margin-top:18px;padding:8px 18px;border:1px solid #d7deea;' +
      'background:#fff;border-radius:8px;font-size:13px;cursor:pointer;color:#1e293b">重新打开页面</button></div></body>';
  }, 260);
}

(function watchIdle() {
  const bump = () => { IDLE.last = Date.now(); };
  ['mousemove', 'mousedown', 'keydown', 'wheel', 'scroll', 'touchstart'].forEach((ev) =>
    document.addEventListener(ev, bump, { passive: true, capture: true }));
  setInterval(() => {
    if (window.__exited || window.__idleClosed || !IDLE.min) return;
    if (S.jobObj && S.jobObj.state === 'running') { IDLE.last = Date.now(); return; }  // 备份/打包进行中先不关
    if (Date.now() - IDLE.last >= IDLE.min * 60000) pageIdleClosed();
  }, 5000);
})();


/* v2.9.98 手机端拖动滚动（带惯性）：部分安卓内嵌浏览器会吞掉手势，这里自己接管 touchmove，
   1:1 跟手 + 松手按速度继续滑（requestAnimationFrame 衰减），比上一版干拖顺很多。 */
(function mobDragScroll(){
  var sc = null, sy = 0, sx = 0, st = 0, on = false, lock = 0;
  var lastY = 0, lastT = 0, vy = 0, raf = 0;
  function cont(){ return document.getElementById('app'); }
  function skip(t){
    if (!t || !t.closest) return true;
    return !!t.closest('.term,.mkeys,.dlg,.mask,.jobpanel,.jobball,#toastRoot,aside,#nav,select,input,textarea,.tbl-wrap,.cs-side,.qsheet,.logbox,.vb-wrap');
  }
  function stopRaf(){ if (raf) { cancelAnimationFrame(raf); raf = 0; } }
  document.addEventListener('touchstart', function(e){
    stopRaf(); sc = cont(); on = false; lock = 0; vy = 0;
    if (!sc || e.touches.length !== 1 || skip(e.target)) return;
    if (sc.scrollHeight - sc.clientHeight < 4) return;
    on = true;
    sy = lastY = e.touches[0].clientY; sx = e.touches[0].clientX;
    st = sc.scrollTop; lastT = e.timeStamp || Date.now();
  }, {passive: true});
  document.addEventListener('touchmove', function(e){
    if (!on || !sc) return;
    var t = e.touches[0], dy = t.clientY - sy, dx = t.clientX - sx;
    if (!lock) {
      if (Math.abs(dy) < 3 && Math.abs(dx) < 3) return;         // 手抖先不动，避免一点就跳
      if (Math.abs(dx) > Math.abs(dy) + 6) { lock = 2; return; }  // 明确是横划，交还浏览器
      lock = 1;
    }
    if (lock !== 1) return;
    var now = e.timeStamp || Date.now(), dt = Math.max(1, now - lastT);
    vy = (t.clientY - lastY) / dt;                               // px/ms，用来算松手后的惯性
    lastY = t.clientY; lastT = now;
    var mx = sc.scrollHeight - sc.clientHeight;
    sc.scrollTop = Math.max(0, Math.min(mx, st - dy));
    if (e.cancelable) e.preventDefault();
  }, {passive: false});
  function fling(){
    if (!sc || Math.abs(vy) < 0.02) return;
    var v = vy * 16, mx = sc.scrollHeight - sc.clientHeight;
    if (v > 90) v = 90; if (v < -90) v = -90;
    (function step(){
      v *= 0.95;
      if (Math.abs(v) < 0.8) { raf = 0; return; }
      sc.scrollTop = Math.max(0, Math.min(mx, sc.scrollTop - v));
      raf = requestAnimationFrame(step);
    })();
  }
  document.addEventListener('touchend', function(){
    on = false;
    if (lock === 1) fling();
  }, {passive: true});
  document.addEventListener('touchcancel', function(){ on = false; stopRaf(); }, {passive: true});
})();


/* v2.9.99 键条设置面板：手机上点键条末尾的齿轮打开；勾上就出现在键条里，组合键（^C/^Z 等）也在这选 */
function mkeySheet() {
  const old = document.getElementById('mkeyPanel');
  if (old) { old.remove(); return; }
  const ids = mkeyIds();
  const box = document.createElement('div');
  box.id = 'mkeyPanel';
  box.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:800;background:#fff;' +
    'border-radius:16px 16px 0 0;box-shadow:0 -12px 40px rgba(8,20,32,.28);padding:14px 14px calc(16px + env(safe-area-inset-bottom));' +
    'max-height:70vh;overflow:auto;-webkit-overflow-scrolling:touch';
  const chips = MKEY_CAT.map(([id, t, tip]) => {
    const on = ids.includes(id);
    return '<button class="btn sm" data-set="' + id + '" data-on="' + (on ? 1 : 0) + '" title="' + tip +
      '" style="margin:0 6px 8px 0;' + (on ? 'background:#1478b8;color:#fff;border-color:#1478b8' : '') +
      '">' + t + '</button>';
  }).join('');
  box.innerHTML =
    '<div style="display:flex;align-items:center;gap:8px;margin-bottom:10px">' +
      '<b style="font-size:14px">手机键条设置</b>' +
      '<span style="color:#6b7c8d;font-size:12px">勾上就出现在键条里，顺序按下面排列</span>' +
      '<span style="flex:1"></span>' +
      '<button class="btn sm" data-reset="1">恢复默认</button>' +
      '<button class="btn sm primary" data-close="1">完成</button>' +
    '</div>' +
    '<div style="color:#6b7c8d;font-size:12px;margin-bottom:8px">带 ^ 的是组合键（Ctrl+C、Ctrl+Z、Ctrl+D 等），点一下就能发。</div>' +
    '<div>' + chips + '</div>';
  document.body.appendChild(box);
  const save = (arr) => { localStorage.setItem('cbc_mkeys', JSON.stringify(arr)); };
  box.querySelectorAll('[data-set]').forEach((b) => {
    b.onclick = () => {
      let cur = mkeyIds();
      const id = b.dataset.set;
      cur = cur.includes(id) ? cur.filter((x) => x !== id) : cur.concat([id]);
      if (!cur.length) { toast('至少留一个键'); return; }
      save(cur);
      const wasOn = b.getAttribute('data-on') === '1';
      b.setAttribute('data-on', wasOn ? '0' : '1');
      b.style.background = wasOn ? '' : '#1478b8';
      b.style.color = wasOn ? '' : '#fff';
      b.style.borderColor = wasOn ? '' : '#1478b8';
      const strip = document.getElementById('mkeys');
      if (strip) strip.innerHTML = mobKeysHtml();
      bindMkeys();
      toast('已保存，键条已更新');
    };
  });
  box.querySelector('[data-reset]').onclick = () => {
    save(MKEY_DEF.slice());
    const strip = document.getElementById('mkeys');
    if (strip) strip.innerHTML = mobKeysHtml();
    bindMkeys();
    box.remove();
    toast('键条已恢复默认');
  };
  box.querySelector('[data-close]').onclick = () => box.remove();
  setTimeout(() => box.querySelector('[data-close]').focus && 0, 0);
}

/* 重新给新渲染出来的键绑定事件（原来那次绑定只作用于首次渲染的按钮） */
function bindMkeys() {
  const $$q = (sel, root) => Array.prototype.slice.call((root || document).querySelectorAll(sel));
  $$q('#mkeys [data-mk]').forEach((b) => {
    const run = (ev) => {
      if (ev) { ev.preventDefault(); ev.stopPropagation(); }
      imeKey(b.dataset.mk);
      const now = document.getElementById('imeIn');
      if (now && b.dataset.mk !== 'kbcfg') { try { now.focus({ preventScroll: true }); } catch (x) { /* 忽略 */ } }
    };
    b.addEventListener('pointerdown', run);
    b.onclick = (ev) => ev.preventDefault();
  });
}

/* v2.10.20 表格拖动：表格比卡片宽时，按住表格直接左右拖就能滑，不用去找底下的滚动条 */
(function tablePan() {
  let st = null, suppress = false;
  document.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const w = e.target.closest && e.target.closest('.tbl-wrap');
    if (!w || w.scrollWidth <= w.clientWidth + 2) return;
    if (e.target.closest('input,button,select,textarea,a,label,.sw')) return;
    st = { w: w, x: e.clientX, l: w.scrollLeft, moved: false };
    suppress = false;
  }, true);
  document.addEventListener('pointermove', (e) => {
    if (!st) return;
    const dx = e.clientX - st.x;
    if (!st.moved && Math.abs(dx) < 4) return;
    st.moved = true;
    st.w.scrollLeft = st.l - dx;
    st.w.classList.add('panning');
    e.preventDefault();
  }, { passive: false });
  document.addEventListener('pointerup', () => {
    if (!st) return;
    suppress = st.moved;
    st.w.classList.remove('panning');
    st = null;
  });
  document.addEventListener('pointercancel', () => {
    if (!st) return;
    st.w.classList.remove('panning');
    st = null;
  });
  document.addEventListener('click', (e) => {
    if (!suppress) return;
    suppress = false;
    e.stopPropagation();
    e.preventDefault();
  }, true);
  document.addEventListener('wheel', (e) => {
    const w = e.target.closest && e.target.closest('.tbl-wrap');
    if (!w || w.scrollWidth <= w.clientWidth + 2) return;
    const dx = e.deltaX || 0, dy = e.deltaY || 0;
    if (e.shiftKey || Math.abs(dx) > Math.abs(dy)) {
      w.scrollLeft += (e.shiftKey && !dx) ? dy : dx;
      e.preventDefault();
    }
  }, { passive: false });
})();
