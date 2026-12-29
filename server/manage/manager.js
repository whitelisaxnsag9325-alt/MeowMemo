'use strict';
const $ = id => document.getElementById(id);
const modal = $('actionDialog');
const verify = $('verify');
let requested;
const resumeKey = 'meowmemo_verify_action';
const labels = {backup:'备份', pause:'暂停', restore:'恢复上线', remove:'删除站点', erase:'删除仓库'};
const statuses = {live:'已启用', protected:'受保护', paused:'已暂停', removed:'已撤下'};
const fragment = location.hash.slice(1);
let landing = fragment;
try {
  if (/^(github|tencent):/.test(fragment)) sessionStorage.setItem('target',fragment);
  if (!fragment) landing = sessionStorage.getItem('target') || '';
} catch { /* The default tab still works. */ }
const [tab, ref, appearance, scale] = landing.split(':');
const root = document.documentElement;
try {
  if (['system','light','dark'].includes(appearance)) sessionStorage.setItem('appearance',appearance);
  if (['standard','large','xlarge'].includes(scale)) sessionStorage.setItem('textScale',scale);
  root.dataset.theme = sessionStorage.getItem('appearance') || 'system';
  root.dataset.scale = sessionStorage.getItem('textScale') || 'standard';
} catch { /* System defaults work without storage. */ }
const scheme = matchMedia('(prefers-color-scheme: dark)');
function syncTheme() {
  const dark = root.dataset.theme === 'dark' || (root.dataset.theme !== 'light' && scheme.matches);
  root.dataset.dark = String(dark);
  document.querySelector('meta[name="theme-color"]').content = dark ? '#101218' : '#F4F6FA';
}
syncTheme();
scheme.addEventListener('change', syncTheme);

function icon(name) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  const use = document.createElementNS(ns, 'use');
  svg.setAttribute('aria-hidden','true');
  use.setAttribute('href','#'+name);
  svg.append(use);
  return svg;
}
let page = tab === 'tencent' ? tab : 'github';
let pending, role, ready, busy = false;

function note(text, error=false) {
  $('message').textContent = text;
  $('message').className = error ? 'error' : '';
}

function el(tag, text, cls='') {
  const node = document.createElement(tag);
  node.textContent = text;
  node.className = cls;
  return node;
}

async function api(method, fields={}, cancel) {
  // Bound sign-in waits only. Never abandon a backup or mutation on a short timer.
  const controller = cancel || new AbortController();
  const timer = ['status','start'].includes(method) ? setTimeout(() => controller.abort(),10000) : null;
  let data, res;
  try {
    res = await fetch('api', {method:'POST', cache:'no-store', redirect:'error', signal:controller.signal,
      headers:{'Content-Type':'application/json', 'X-MeowMemo':'manage'},
      body:JSON.stringify({method, ...fields})});
    data = await res.json();
  } catch (error) {
    if (controller.signal.aborted) throw Error('管理服务连接超时，请检查网络后重试。');
    throw error;
  } finally { clearTimeout(timer); }
  if (data.error) {
    if (data.error === '请重新登录。') location.reload();
    throw Error(data.error);
  }
  if (!res.ok) throw Error('服务暂不可用，请稍后再试。');
  return data;
}

async function run(task) {
  if (busy) return;
  busy = true;
  root.setAttribute('aria-busy','true');
  document.querySelectorAll('button').forEach(btn => btn.disabled = true);
  try { await task(); }
  catch (e) {
    $('loading').hidden = true;
    $('retry').hidden = !$('panel').hidden || !$('auth').hidden;
    note(e instanceof TypeError || e instanceof SyntaxError ? '连接中断，请先刷新核对操作结果。' : e.message, true);
    window.scrollTo(0,0);
  } finally {
    busy = false;
    root.removeAttribute('aria-busy');
    document.querySelectorAll('button').forEach(btn => btn.disabled = false);
    checkPhrase();
  }
}

const handoff = $('handoff');
let attempt;
let loginExpires = 0;

function cancelLogin() {
  if (!attempt) return;
  const {controller, timer, deletion, navigated} = attempt;
  attempt = null;
  clearTimeout(timer);
  controller.abort();
  if (navigated) window.stop();
  handoff.close();
  if (deletion) {
    try { sessionStorage.removeItem(resumeKey); } catch { /* Optional. */ }
  }
}

$('stopLogin').onclick = cancelLogin;
handoff.oncancel = event => { event.preventDefault(); cancelLogin(); };

function watchNavigation(url) {
  const link = $('openAgain');
  link.hidden = !url;
  if (url) link.href = url;
  attempt.navigated = true;
  $('handoffHint').textContent = '请在当前窗口完成验证，授权后会自动返回。';
  clearTimeout(attempt.timer);
  attempt.timer = setTimeout(() => {
    $('handoffTitle').textContent = '还没打开 GitHub？';
    $('handoffHint').textContent = '可以换用蜂窝网络后重试。若仍打不开，请取消并返回，在 Safari 里从管理页重新登录。';
  }, 5000);
}

$('openAgain').onclick = event => {
  if (!attempt || Date.now() >= attempt.expires) {
    event.preventDefault();
    cancelLogin();
    note('链接已过期，请重新开始验证。',true);
    window.scrollTo(0,0);
    return;
  }
  window.stop();
  watchNavigation($('openAgain').href);
};

async function connect(deletion=false, direct='') {
  note('');
  const current = {controller:new AbortController(), deletion, expires:loginExpires};
  attempt = current;
  $('handoffTitle').textContent = '打开 GitHub';
  $('handoffHint').textContent = '正在获取登录链接…';
  $('openAgain').hidden = true;
  $('stopLogin').disabled = false;
  handoff.showModal();
  if (direct) {
    // Let the user's tap follow the native link in the current browser.
    watchNavigation(direct);
    return;
  }
  loginExpires = 0;
  try {
    const {url,manifest} = await api('start',{deletion},current.controller);
    if (attempt !== current) return;
    current.expires = Date.now()+540000;
    watchNavigation(manifest ? '' : url);
    if (!manifest) return location.assign(url);
    const form = el('form','');
    form.action = url;
    form.method = 'post';
    form.acceptCharset = 'UTF-8';
    const field = el('input','');
    field.type = 'hidden';
    field.name = field.id = 'manifest';
    field.value = JSON.stringify(manifest);
    form.append(field);
    document.body.append(form);
    form.submit();
  } catch (error) {
    if (attempt !== current) return;
    cancelLogin();
    throw error;
  }
}

function checkPhrase() {
  $('submit').disabled = busy || !pending || $('typed').value !== pending.phrase;
}

async function prepare(project, action) {
  pending = await api('prepare', {id:project.id, action});
  if (pending.verify) {
    requested = {id:project.id, action, page};
    pending = null;
    $('verifyGithub').hidden = role !== 'owner';
    $('verifyCloud').hidden = role !== 'cloud';
    $('verifyHint').textContent = role === 'owner'
      ? '请再次选择你的 GitHub 账号。验证成功后，本浏览器可管理两个平台的删除操作。'
      : '请再验证一次手机管理码。此项信任仅用于腾讯云。';
    if (action === 'pause') $('verifyHint').textContent += ' GitHub 暂停和删除站点都会关闭 Pages，均需验证。';
    $('verifyCode').value = '';
    verify.showModal();
    return;
  }
  const gh = project.id.startsWith('g');
  const notices = {
    backup:gh ? '备份 Git 分支、标签和 Pages 配置，不含 LFS 文件、议题、附件、密钥或其他仓库设置。' :
      '备份当前发布文件。含数据库的项目会同时保存 SQLite 快照和上传文件。',
    pause:gh ? '备份源码和配置后关闭 Pages，网址将无法访问。仓库保留，之后可重新开启。' :
      '备份后，网站和对应接口将返回 503。后台服务与数据保留。',
    restore:gh ? '重新开启 Pages。使用 Actions 发布的项目可能还需到仓库手动运行工作流。' :
      '重新开放当前服务器上的版本。此操作不会用旧备份覆盖数据库。',
    remove:gh ? '备份源码和配置后删除 Pages 站点，保留仓库和重新开启所需的配置。' :
      '备份后撤下网站和接口，访问将返回 410。发布文件、后台进程和数据保留，可恢复上线。',
    erase:'永久删除整个 GitHub 仓库及站点。删除前核验 Git 备份，但无法靠它恢复议题、附件、LFS 内容、密钥、权限等。请先另存这些数据。'
  };
  $('action').textContent = labels[action];
  $('target').textContent = pending.project.name;
  $('url').textContent = pending.project.url;
  $('warning').textContent = notices[action];
  $('challenge').hidden = !pending.phrase;
  $('phrase').textContent = pending.phrase;
  $('typed').value = '';
  $('submit').textContent = '确认'+labels[action];
  $('submit').className = pending.phrase ? 'danger' : '';
  modal.showModal();
}

function card(p) {
  const box = el('section','','card project '+page);
  const line = el('div','','line');
  const glyph = el('span','','glyph');
  glyph.append(icon(page === 'github' ? 'github' : 'cloudMark'));
  const title = el('div','','info');
  const status = el('small',statuses[p.status], 'status '+p.status);
  const link = el('a',page === 'github' ? '查看仓库' : '打开网站');
  link.setAttribute('aria-label',link.textContent+' '+p.name);
  link.href = p.url;
  link.title = p.url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.append(icon('link'));
  title.append(el('b',p.name),link);
  line.append(glyph,title,status);
  box.append(line);
  if (p.status === 'protected') return box;
  function button(action, danger=false) {
    const btn = el('button',labels[action],danger ? 'danger' : '');
    btn.prepend(icon(({backup:'box',pause:'pause',restore:'play'})[action] || 'trash'));
    btn.onclick = () => run(() => prepare(p,action));
    return btn;
  }
  const row = el('div','','buttons');
  row.append(button('backup'),button(p.status === 'live' ? 'pause' : 'restore'));
  box.append(row);
  if (p.status === 'live' || page === 'github') {
    const more = el('details','');
    const toggle = el('summary','删除选项');
    toggle.append(icon('chevron'));
    more.append(toggle);
    if (p.status === 'live') more.append(button('remove',true));
    if (page === 'github') more.append(button('erase',true));
    box.append(more);
  }
  return box;
}

async function refresh(result='') {
  const list = $('list');
  list.replaceChildren();
  for (const btn of document.querySelectorAll('nav button')) {
    btn.classList.toggle('active',btn.dataset.page === page);
    btn.setAttribute('aria-pressed',String(btn.dataset.page === page));
  }
  $('footnote').hidden = page === 'history';
  note(result || '正在检查项目…');
  let rows;
  if (page === 'github') {
    if (role !== 'owner') {
      const btn = el('button',ready ? '登录 GitHub' : '连接 GitHub','primary');
      btn.onclick = () => {
        note('');
        $('auth').hidden = false;
        $('panel').hidden = $('bar').hidden = $('codeBox').hidden = true;
        $('returnCloud').hidden = false;
      };
      list.append(btn);
      return note('本次仅验证了腾讯云管理码。');
    }
    const data = await api('github');
    if (!data.rows) {
      const a = el('a','安装 GitHub App','link');
      a.href = data.install;
      list.append(a);
      return note('请选择 All repositories，完成后返回这里刷新。');
    }
    rows = data.rows;
  } else {
    const data = await api('list');
    if (page === 'history') {
      for (const item of data.history) {
        const box = el('section','','card event');
        box.append(el('small',new Date(item.at*1000).toLocaleString('zh-CN')),
          el('h2',item.name+' · '+labels[item.action]),el('p',item.result));
        list.append(box);
      }
      return note(data.history.length ? '最近的操作与备份记录' : '还没有操作记录。');
    }
    rows = data.cloud;
  }
  function matches(p) {
    const key = page === 'github' ? p.name : new URL(p.url).pathname;
    return tab === page && ref === encodeURIComponent(key.toLowerCase());
  }
  rows.sort((a,b) => Number(matches(b))-Number(matches(a)));
  note(result || (rows.length+' 个项目 · '+(page === 'github' ? '仅显示公开 Pages 和已撤下的站点' : '仅显示已配置管理权限的站点')));
  rows.forEach(p => {
    const item = card(p);
    if (matches(p)) item.classList.add('focused');
    list.append(item);
  });
}

function showTrust(state) {
  const stamp = seconds => new Date(seconds*1000).toLocaleString('zh-CN', {
    year:'numeric', month:'numeric', day:'numeric', hour:'2-digit', minute:'2-digit', hour12:false
  });
  const enabled = state.deleteUntil*1000 > Date.now();
  $('expiry').textContent = enabled ? '管理和删除已验证' : '管理已验证';
  $('generalUntil').textContent = '管理信任到期时间 '+stamp(state.until);
  $('deleteUntil').textContent = enabled ? '删除信任到期时间 '+stamp(state.deleteUntil) :
    '首次删除需单独验证身份，之后 30 天内不再重复验证。';
  $('forget').hidden = !enabled;
  $('logoutAll').hidden = state.role !== 'owner';
}

async function resumeDeletion(item) {
  if (!item || !['github','tencent'].includes(item.page) ||
      !['pause','remove','erase'].includes(item.action) || typeof item.id !== 'string') return;
  page = item.page;
  await refresh('已验证删除权限。请核对项目名称和网址。');
  await prepare({id:item.id},item.action);
}

async function init() {
  const state = await api('status',{loginLink:true});
  loginExpires = state.loginUrl ? Date.now()+540000 : 0;
  $('connect').href = state.loginUrl || './';
  ({role,ready} = state);
  $('loading').hidden = true;
  $('bar').hidden = !role;
  $('owner').textContent = state.owner;
  $('title').textContent = ready ? '管理线上项目' : '连接 GitHub';
  $('connect').querySelector('span').textContent = ready ? '使用 GitHub 登录' : '前往 GitHub 创建应用';
  $('steps').hidden = $('scope').hidden = ready;
  $('hint').textContent = ready ? '登录后即可管理 GitHub Pages 和腾讯云项目' : '首次授权请在同一浏览器完成';
  $('auth').hidden = !!role;
  $('panel').hidden = $('exit').hidden = !role;
  if (!role) {
    note(tab === 'error' ? '未完成验证，请检查账号并在同一浏览器重试。' :
      tab === 'installed' ? '已返回管理页，请登录核对权限。' : '',tab === 'error');
    return;
  }
  showTrust(state);
  if (role === 'cloud') page = 'tencent';
  try { sessionStorage.removeItem('target'); } catch { /* Optional. */ }
  if (fragment === 'verified' || fragment === 'error') {
    history.replaceState(null,'',location.pathname);
    let item;
    try {
      item = JSON.parse(sessionStorage.getItem(resumeKey));
      sessionStorage.removeItem(resumeKey);
    } catch { /* Select the project again if storage is unavailable. */ }
    if (fragment === 'verified' && state.deleteUntil && item) return resumeDeletion(item);
    return refresh(fragment === 'error' ? '未完成验证，请在同一浏览器重试。' : '已验证，请重新选择项目。');
  }
  await refresh();
}

$('verifyGithub').onclick = () => run(async () => {
  verify.close();
  try { sessionStorage.setItem(resumeKey,JSON.stringify(requested)); } catch { /* Optional. */ }
  await connect(true);
});
$('cancelVerify').onclick = () => verify.close();
verify.onclose = () => { $('verifyCode').value = ''; $('verifyFile').value = ''; };

async function validateCloud(code) {
  verify.close();
  await api('verifyCloud',{code:code.trim()});
  showTrust(await api('status'));
  await resumeDeletion(requested);
}
$('verifyCloud').onsubmit = e => {
  e.preventDefault();
  run(() => validateCloud($('verifyCode').value));
};
$('verifyFile').onchange = () => run(async () => {
  const file = $('verifyFile').files[0];
  if (!file) return;
  if (file.size > 512) { verify.close(); throw Error('请选择管理码 TXT。'); }
  await validateCloud(await file.text());
});
$('forget').onclick = () => run(async () => {
  await api('forgetDeletion');
  showTrust(await api('status'));
  note('已取消删除信任，下次删除需重新验证。');
});
$('logoutAll').onclick = () => run(async () => {
  if (!window.confirm('退出所有设备？包括当前设备，之后需要重新登录。')) return;
  await api('logoutAll');
  location.replace('./');
});
$('retry').onclick = () => location.reload();
$('returnCloud').onclick = () => { page='tencent'; run(init); };
$('connect').onclick = event => {
  if (busy || attempt) return event.preventDefault();
  const direct = Date.now() < loginExpires ? $('connect').href : '';
  if (!direct) event.preventDefault();
  run(() => connect(false,direct));
};
$('file').onchange = () => run(async () => {
  const file = $('file').files[0];
  if (!file || file.size > 512) throw Error('请选择管理码 TXT。');
  $('code').value = (await file.text()).trim();
  $('file').value = '';
  await cloudLogin();
});
async function cloudLogin() {
  const code = $('code').value.trim();
  $('code').value = '';
  await api('cloud',{code});
  await init();
}
$('cloud').onsubmit = e => {e.preventDefault(); run(cloudLogin);};
$('exit').onclick = () => run(async () => {await api('logout'); location.replace('./');});
$('cancel').onclick = () => modal.close();
$('typed').oninput = checkPhrase;
$('confirm').onsubmit = e => {
  e.preventDefault();
  if ($('submit').disabled) return;
  run(async () => {
    const phrase = $('typed').value;
    modal.close();
    window.scrollTo(0,0);
    note('正在处理，备份可能需要几分钟。请保持页面打开。');
    const data = await api('confirm',{nonce:pending.nonce,phrase});
    await refresh(data.message);
  });
};
$('refresh').onclick = () => run(() => refresh());
for (const btn of document.querySelectorAll('nav button')) {
  btn.onclick = () => run(async () => {page=btn.dataset.page; $('trust').open=false; window.scrollTo(0,0); await refresh();});
}
document.addEventListener('visibilitychange', async () => {
  if (document.hidden || !role || busy || attempt) return;
  try {
    const state = await api('status');
    if (state.role !== role) location.reload();
    else showTrust(state);
  } catch { /* All operations are checked again by the server. */ }
});
window.onpageshow = e => { if (e.persisted) location.reload(); };
run(init);
