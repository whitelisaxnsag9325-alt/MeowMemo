import React from 'react';
import ReactDOM from 'react-dom/client';
import './styles/tokens.css';
import './styles/liquid-glass.css';
import './styles/paper.css';
import './styles/app.css';
import App from './App';

// Prevent iOS Safari pinch/gesture zoom without interfering with single taps or scrolling
if (typeof document !== 'undefined') {
  document.addEventListener('gesturestart', (e) => e.preventDefault(), { passive: false });
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
