import React from 'react';
import ReactDOM from 'react-dom/client';
import './styles/tokens.css';
import './styles/liquid-glass.css';
import './styles/app.css';
import App from './App';
import { startUpdates } from './utils/updates';

if (typeof document !== 'undefined') {
  document.addEventListener('gesturestart', (e) => e.preventDefault(), { passive: false });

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

if (import.meta.env.PROD) startUpdates();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
