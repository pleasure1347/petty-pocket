import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/ibm-plex-sans/wght.css';
import '@fontsource-variable/noto-sans-sc';
import './index.css';
import { App } from './app/App';
import { listenForInstall } from './lib/pwa';

listenForInstall();
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
