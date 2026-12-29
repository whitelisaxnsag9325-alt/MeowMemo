'use strict';
const $ = id => document.getElementById(id);
const modal = document.querySelector('dialog');
const labels = {backup:'备份', pause:'暂停', restore:'恢复上线', remove:'删除站点', erase:'删除仓库'};
const statuses = {live:'已启用', protected:'受保护', paused:'已暂停', removed:'已撤下'};
const fragment = location.hash.slice(1);
let landing = fragment;
try {
  if (/^(github|tencent):/.test(fragment)) sessionStorage.setItem('target',fragment);
  if (!fragment) landing = sessionStorage.getItem('target') || '';
} catch { /* The default tab still works. */ }
const [tab, ref] = landing.split(':');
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

async function api(method, fields={}) {
  const res = await fetch('api', {method:'POST', cache:'no-store', redirect:'error',
    headers:{'Content-Type':'application/json', 'X-MeowMemo':'manage'},
    body:JSON.stringify({method, ...fields})});
  const data = await res.json();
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
  document.querySelectorAll('button').forEach(btn => btn.disabled = true);
  try { await task(); }
  catch (e) {
    note(e instanceof TypeError || e instanceof SyntaxError ? '连接中断，请先刷新核对操作结果。' : e.message, true);
    window.scrollTo(0,0);
  } finally {
    busy = false;
    document.querySelectorAll('button').forEach(btn => btn.disabled = false);
    checkPhrase();
  }
}

async function connect() {
  note('正在前往 GitHub…');
  const {url,manifest} = await api('start');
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
}

function checkPhrase() {
  $('submit').disabled = busy || !pending || $('typed').value !== pending.phrase;
}

async function prepare(project, action) {
  pending = await api('prepare', {id:project.id, action});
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
  const box = el('section','');
  const line = el('div','','line');
  line.append(el('b',p.name),el('small',statuses[p.status]));
  const link = el('a',p.url);
  link.href = p.url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  box.append(line,link);
  if (p.status === 'protected') return box;
  function button(action, danger=false) {
    const btn = el('button',labels[action],danger ? 'danger' : '');
    btn.onclick = () => run(() => prepare(p,action));
    return btn;
  }
  const row = el('div','','buttons');
  row.append(button('backup'),button(p.status === 'live' ? 'pause' : 'restore'));
  box.append(row);
  if (p.status === 'live' || page === 'github') {
    const more = el('details','');
    more.append(el('summary','删除选项'));
    if (p.status === 'live') more.append(button('remove',true));
    if (page === 'github') more.append(button('erase',true));
    box.append(more);
  }
  return box;
}

async function refresh(result='') {
  const list = $('list');
  list.replaceChildren();
  for (const btn of document.querySelectorAll('nav button')) btn.classList.toggle('active',btn.dataset.page === page);
  note(result || '正在检查项目…');
  let rows;
  if (page === 'github') {
    if (role !== 'owner') {
      const btn = el('button',ready ? '登录 GitHub' : '连接 GitHub','primary');
      btn.onclick = () => { $('auth').hidden = false; $('panel').hidden = true; $('codeBox').hidden = true; };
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
        const box = el('section','');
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
  rows.forEach(p => list.append(card(p)));
}

async function init() {
  const state = await api('status');
  ({role,ready} = state);
  $('title').textContent = ready ? '登录 GitHub' : '首次连接 GitHub';
  $('steps').hidden = $('scope').hidden = ready;
  $('hint').textContent = '请使用 '+state.owner+' 登录。'+(ready ? '验证后即可管理两个平台。' : '首次授权请在同一浏览器完成。');
  $('auth').hidden = !!role;
  $('panel').hidden = $('exit').hidden = !role;
  if (!role) {
    note(tab === 'error' ? '未完成验证，请检查账号并在同一浏览器重试。' :
      tab === 'installed' ? '已返回管理页，请登录核对权限。' : '管理线上网站需要单独验证。',tab === 'error');
    return;
  }
  if (role === 'cloud') page = 'tencent';
  try { sessionStorage.removeItem('target'); } catch { /* Optional. */ }
  await refresh();
}

$('connect').onclick = () => run(connect);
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
  btn.onclick = () => run(async () => {page=btn.dataset.page; await refresh();});
}
window.onpageshow = e => { if (e.persisted) location.reload(); };
run(init);
