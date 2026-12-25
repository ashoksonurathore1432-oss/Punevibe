import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { resolveAssetUrl } from './shared/assetUrl.ts';

createRoot(document.getElementById('root')!).render(<App />);

// Register PWA service worker using relative BASE_URL scope so it works under "/" and "/Punevibe/"
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    const swUrl = resolveAssetUrl('/sw.js');
    const swScope = import.meta.env.BASE_URL || './';
    navigator.serviceWorker
      .register(swUrl, { scope: swScope })
      .catch(() => {
        // Ignore SW registration failure on restricted browsers/iframes
      });
  });
}
