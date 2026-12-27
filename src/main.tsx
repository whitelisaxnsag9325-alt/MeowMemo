import React from 'react';
import ReactDOM from 'react-dom/client';
import './styles/tokens.css';
import './styles/liquid-glass.css';
import './styles/paper.css';
import './styles/app.css';
import App from './App';

if (typeof document !== 'undefined') {
  // Prevent iOS Safari pinch/gesture zoom without interfering with taps or scrolling
  document.addEventListener('gesturestart', (e) => e.preventDefault(), { passive: false });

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

// Register offline-first PWA Service Worker (works on GitHub Pages HTTPS & localhost preview)
if (typeof window !== 'undefined' && 'serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {
      // Ignore if running in an environment where SW registration is blocked
    });
  });
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
