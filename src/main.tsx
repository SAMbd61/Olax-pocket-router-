import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import './index.css';

function isCapacitorNative(): boolean {
  if (typeof window === 'undefined') return false;
  const cap = (window as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  return Boolean(cap?.isNativePlatform?.());
}

function showFatalBootError(reason: string) {
  if (/WebSocket closed without opened|\[vite\]/i.test(reason)) return;
  const root = document.getElementById('root');
  if (!root || root.childElementCount > 0) return;

  const wrapper = document.createElement('div');
  wrapper.className =
    'flex min-h-screen items-center justify-center bg-[#071014] p-5 text-slate-100';

  const card = document.createElement('div');
  card.className =
    'w-full max-w-sm rounded-2xl border border-rose-500/40 bg-[#0d1b22] p-6 shadow-2xl';

  const title = document.createElement('h1');
  title.className = 'text-lg font-bold text-rose-300';
  title.textContent = 'Olax চালু হতে পারেনি';

  const msg = document.createElement('p');
  msg.className =
    'mt-3 break-words rounded-lg bg-black/40 p-2.5 font-mono text-[11px] text-rose-200';
  msg.textContent = reason;

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'mt-4 w-full rounded-xl bg-teal-600 px-3 py-2.5 text-xs font-semibold text-white';
  btn.textContent = 'পুনরায় লোড করুন';
  btn.onclick = () => window.location.reload();

  card.append(title, msg, btn);
  wrapper.append(card);
  root.replaceChildren(wrapper);
}

window.addEventListener('error', (event) => {
  showFatalBootError(event.message || String(event.error || 'Unknown startup error'));
});

window.addEventListener('unhandledrejection', (event) => {
  const err = event.reason;
  showFatalBootError(err instanceof Error ? err.message : String(err || 'Unhandled rejection'));
});

if ('serviceWorker' in navigator) {
  if (isCapacitorNative()) {
    // Native APK already serves bundled local assets; unregister any stale SW so it never causes blank screens.
    navigator.serviceWorker
      .getRegistrations()
      .then((regs) => Promise.all(regs.map((r) => r.unregister())))
      .catch(() => {});
    if ('caches' in window) {
      caches
        .keys()
        .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
        .catch(() => {});
    }
  } else {
    try {
      registerSW({
        immediate: true,
        onRegisterError(err) {
          console.warn('[PWA] SW register skipped:', err);
        },
      });
    } catch {
      // Ignore SW setup errors in restricted browsers/WebViews
    }
  }
}

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  );
}
