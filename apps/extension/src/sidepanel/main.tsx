import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { SidePanelApp } from './SidePanelApp';
import './index.css';

if (new URLSearchParams(window.location.search).get('presentation') === 'popup') {
  document.documentElement.classList.add('popup');
}

createRoot(document.getElementById('root')!).render(<StrictMode><SidePanelApp /></StrictMode>);
