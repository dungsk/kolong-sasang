// Entry point: load what this device saved, draw, keep files for offline use.
import { ST, loadStore, persistNow } from './store.js';
import { render, view } from './sasang.js';

await loadStore();
render();
addEventListener('pagehide', persistNow);
document.addEventListener('visibilitychange', () => { if (document.hidden) persistNow(); });
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').catch(() => {});

window.kolong = { ST, view }; // for debugging in the browser console
