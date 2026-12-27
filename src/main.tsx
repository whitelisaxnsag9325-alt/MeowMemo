import React from 'react';
import ReactDOM from 'react-dom/client';
import './styles/tokens.css';
import './styles/liquid-glass.css';
import './styles/paper.css';
import './styles/app.css';
import App from './App';
import { APP_VERSION } from './types/memo';

if (typeof document !== 'undefined') {
  // Prevent iOS Safari pinch/gesture zoom without interfering with taps or scrolling
  document.addEventListener('gesturestart', (e) => e.preventDefault(), { passive: false });

  // Prevent accidental long-press text selection & iOS copy callout outside editable fields
  const isEditableTarget = (target: EventTarget | null): boolean => {
    const el =
      target instanceof Element
        ? target
        : target instanceof Node
          ? target.parentElement
          : null;
    if (!el) return false;
    return Boolean(
      el.closest(
        'input:not([type="button"]):not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="color"]), textarea, [contenteditable="true"], .selectable-text'
      )
    );
  };

  document.addEventListener('selectstart', (e) => {
    if (!isEditableTarget(e.target)) {
      e.preventDefault();
    }
  });
  document.addEventListener('contextmenu', (e) => {
    if (window.matchMedia('(pointer: coarse)').matches && !isEditableTarget(e.target)) {
      e.preventDefault();
    }
  });

  // Distinguish keyboard vs pointer/touch modality so keyboard Tab gets crisp focus rings
  // while mouse/touch taps NEVER leave sticky pink focus borders on cards or buttons
  const setKeyboardMode = (e: KeyboardEvent) => {
    if (
      e.key === 'Tab' ||
      e.key === 'ArrowUp' ||
      e.key === 'ArrowDown' ||
      e.key === 'ArrowLeft' ||
      e.key === 'ArrowRight'
    ) {
      document.documentElement.dataset.input = 'keyboard';
    }
  };
  const clearKeyboardMode = () => {
    delete document.documentElement.dataset.input;
  };
  window.addEventListener('keydown', setKeyboardMode, { passive: true });
  window.addEventListener('pointerdown', clearKeyboardMode, { passive: true });
  window.addEventListener('touchstart', clearKeyboardMode, { passive: true });
}

// Register offline-first PWA Service Worker with automatic iOS Home-Screen update sync
if (typeof window !== 'undefined' && import.meta.env.PROD) {
  let reloading = false;
  let lastCheckAt = 0;

  const isUserTyping = () => {
    const tag = document.activeElement?.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA';
  };

  const triggerSafeReload = (targetVersion?: string) => {
    if (reloading) return;
    if (targetVersion) {
      try {
        if (sessionStorage.getItem('meowmemo_reloaded_for') === targetVersion) return;
        sessionStorage.setItem('meowmemo_reloaded_for', targetVersion);
      } catch {
        // ignore
      }
    }
    reloading = true;
    window.dispatchEvent(new Event('meowmemo:flush'));
    window.setTimeout(() => {
      window.location.reload();
    }, 60);
  };

  let swReg: ServiceWorkerRegistration | null = null;

  const checkForUpdate = async (force = false) => {
    if (!navigator.onLine) return;
    const now = Date.now();
    if (!force && now - lastCheckAt < 25000) return;
    lastCheckAt = now;

    try {
      if (swReg) {
        await swReg.update();
        if (swReg.waiting) {
          swReg.waiting.postMessage({ type: 'SKIP_WAITING' });
        }
      }
    } catch {
      // ignore SW update check error when offline
    }

    // Direct manifest version check bypasses iOS HTTP cache & suspended PWA stale shells
    try {
      const res = await fetch(`./manifest.json?t=${now}`, { cache: 'no-store' });
      if (!res.ok) return;
      const manifest = (await res.json()) as { version?: string };
      if (manifest.version && manifest.version !== APP_VERSION && !isUserTyping()) {
        if ('caches' in window) {
          const keys = await caches.keys();
          await Promise.all(
            keys
              .filter(
                (k) =>
                  k.startsWith('meowmemo-offline-') && k !== `meowmemo-offline-v${manifest.version}`
              )
              .map((k) => caches.delete(k))
          );
        }
        triggerSafeReload(manifest.version);
      }
    } catch {
      // ignore offline fetch failure
    }
  };

  if ('serviceWorker' in navigator) {
    const hadController = Boolean(navigator.serviceWorker.controller);

    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (hadController && !isUserTyping()) {
        triggerSafeReload();
      }
    });

    window.addEventListener('load', () => {
      navigator.serviceWorker
        .register('./sw.js', { scope: './', updateViaCache: 'none' })
        .then((reg) => {
          swReg = reg;
          if (reg.waiting) {
            reg.waiting.postMessage({ type: 'SKIP_WAITING' });
          }
          reg.addEventListener('updatefound', () => {
            const installing = reg.installing;
            if (!installing) return;
            installing.addEventListener('statechange', () => {
              if (installing.state === 'installed' && navigator.serviceWorker.controller) {
                installing.postMessage({ type: 'SKIP_WAITING' });
              }
            });
          });
          void checkForUpdate(true);
        })
        .catch(() => {
          void checkForUpdate(true);
        });
    });
  } else {
    window.addEventListener('load', () => {
      void checkForUpdate(true);
    });
  }

  // Re-check whenever an iPhone Home-Screen PWA resumes from background or regains network
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      void checkForUpdate();
    }
  });
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) {
      void checkForUpdate(true);
    }
  });
  window.addEventListener('online', () => {
    void checkForUpdate(true);
  });
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
