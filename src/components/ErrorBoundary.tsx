import { Component, ErrorInfo, ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || String(error),
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[Olax ErrorBoundary]', error, info);
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleResetAndReload = async () => {
    try {
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      sessionStorage.clear();
    } catch {
      // Ignore cleanup errors
    }
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <div className="flex min-h-screen items-center justify-center bg-[#071014] p-5 text-slate-100">
        <div className="w-full max-w-sm rounded-2xl border border-rose-500/40 bg-[#0d1b22] p-6 shadow-2xl">
          <h1 className="text-lg font-bold text-rose-300">অ্যাপ লোড করতে সমস্যা হয়েছে</h1>
          <p className="mt-2 text-xs leading-relaxed text-slate-300">
            দয়া করে আবার চেষ্টা করুন অথবা ক্যাশ রিসেট করুন।
          </p>
          {this.state.message && (
            <div className="mt-3 max-h-32 overflow-auto rounded-lg bg-black/40 p-2.5 font-mono text-[11px] text-rose-200 break-words">
              {this.state.message}
            </div>
          )}
          <div className="mt-4 flex gap-2">
            <button
              type="button"
              onClick={this.handleReload}
              className="flex-1 rounded-xl bg-teal-600 px-3 py-2.5 text-xs font-semibold text-white"
            >
              পুনরায় লোড
            </button>
            <button
              type="button"
              onClick={() => {
                void this.handleResetAndReload();
              }}
              className="flex-1 rounded-xl border border-slate-600 bg-slate-800 px-3 py-2.5 text-xs font-semibold text-slate-200"
            >
              ক্যাশ রিসেট
            </button>
          </div>
        </div>
      </div>
    );
  }
}
