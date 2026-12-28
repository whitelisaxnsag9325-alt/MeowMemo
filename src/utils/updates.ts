import { APP_VERSION } from '../types/project';

let registration: ServiceWorkerRegistration | undefined;
let checking: Promise<string> | undefined;
let lastCheck = 0;
let updateReady = false;
const readyMessage = '新版已就绪，关闭设置后将自动刷新。';

export async function offlineReady(): Promise<boolean> {
  try {
    if (!navigator.serviceWorker?.controller || !('caches' in window)) return false;
    const keys = await caches.keys();
    return keys.some((key) => key.startsWith(`meowmemo-offline-v${APP_VERSION}-`));
  } catch {
    return false;
  }
}

function scheduleReload() {
  if (updateReady) return;
  updateReady = true;
  window.dispatchEvent(new Event('meowmemo:updated'));
  const reloadWhenIdle = () => {
    if (document.hidden || document.querySelector('[role="dialog"], [role="alertdialog"], .undo-toast') ||
        document.activeElement?.matches('input, textarea, [contenteditable="true"]')) {
      window.setTimeout(reloadWhenIdle, 500);
      return;
    }
    window.dispatchEvent(new Event('meowmemo:flush'));
    window.location.reload();
  };
  window.setTimeout(reloadWhenIdle, 250);
}

async function runCheck(): Promise<string> {
  if (!('serviceWorker' in navigator)) {
    return '当前浏览器不支持自动更新，请联网后重新打开页面。';
  }
  if (!registration) {
    registration = await navigator.serviceWorker.register('./sw.js', {
      scope: './', updateViaCache: 'none',
    });
  } else if (!registration.installing) {
    await registration.update();
  }
  if (updateReady) return readyMessage;
  if (registration.installing || registration.waiting) return '正在准备离线资源，请稍候。';
  return `已是最新版本 v${APP_VERSION}`;
}

export function checkForUpdate(force = false): Promise<string> {
  if (updateReady) return Promise.resolve(readyMessage);
  if (checking) return checking;
  if (!navigator.onLine) return Promise.resolve('当前离线，将在恢复联网后自动检查。');
  if (!force && (document.hidden || Date.now() - lastCheck < 10_000)) return Promise.resolve('');
  lastCheck = Date.now();
  checking = runCheck()
    .catch(() => '检查更新失败，稍后会自动重试。')
    .finally(() => { checking = undefined; });
  return checking;
}

export function startUpdates() {
  if (!('serviceWorker' in navigator)) return;
  let controller = navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    const next = navigator.serviceWorker.controller;
    if (controller && next && controller !== next) scheduleReload();
    controller = next;
  });
  void checkForUpdate(true);
  const resume = () => { void checkForUpdate(); };
  document.addEventListener('visibilitychange', resume);
  window.addEventListener('pageshow', resume);
  window.addEventListener('online', () => { void checkForUpdate(true); });
  window.setInterval(resume, 60_000);
}
