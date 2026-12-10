import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(<App />);

// The optional local WebP is served by GitHub Pages from public/.
// If absent, retain the existing dashboard and no broken-image element.
const bannerUrl = new URL(import.meta.env.BASE_URL + 'telecentro-fundo.webp', window.location.origin);
const banner = new Image();
banner.onload = () => {
  const root = document.documentElement;
  root.style.setProperty('--tc-banner-image', 'url("' + bannerUrl.href + '")');
  root.classList.add('tc-has-banner');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let frame = 0;
  const update = () => {
    frame = 0;
    const y = Math.max(0, window.scrollY);
    const offset = reduced.matches ? 0 : Math.min(46, y * .16);
    const bannerOffset = reduced.matches ? 0 : Math.min(20, y * .09);
    root.style.setProperty('--tc-background-offset', offset.toFixed(2) + 'px');
    root.style.setProperty('--tc-banner-offset', bannerOffset.toFixed(2) + 'px');
  };
  const schedule = () => { if (!frame) frame = window.requestAnimationFrame(update); };
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule, { passive: true });
  reduced.addEventListener('change', schedule);
  update();
};
banner.src = bannerUrl.href;
