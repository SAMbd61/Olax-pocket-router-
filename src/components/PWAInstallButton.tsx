import { useState } from 'react';
import { Download, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  language: 'bn' | 'en';
}

export function PWAInstallButton({ language }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const isBn = language === 'bn';

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => {
          void install();
        }}
        aria-label={isBn ? 'অ্যাপ ইনস্টল করুন' : 'Install App'}
        className="flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full bg-emerald-500/25 px-3 text-xs font-semibold text-white ring-1 ring-emerald-300/40 transition-colors hover:bg-emerald-500/35"
      >
        <Download className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">{isBn ? 'ইনস্টল' : 'Install'}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          aria-label={isBn ? 'হোম স্ক্রিনে যোগ করুন' : 'Add to Home Screen'}
          className="flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full bg-white/15 px-3 text-xs font-semibold text-white transition-colors hover:bg-white/25"
        >
          <Download className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">{isBn ? 'অ্যাপ' : 'App'}</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
            <div className="w-full max-w-sm rounded-2xl border border-teal-500/30 bg-[#0b151a] p-5 text-slate-100 shadow-2xl">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-base font-bold text-white">
                  {isBn ? 'iPhone / iPad-এ ইনস্টল' : 'Install on iPhone / iPad'}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label={isBn ? 'বন্ধ করুন' : 'Close'}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-slate-200 hover:bg-white/20"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-slate-300">
                {isBn ? (
                  <>
                    ১. Safari-র নিচে <strong>Share</strong> বোতামে ট্যাপ করুন।
                    <br />
                    ২. এরপর <strong>Add to Home Screen</strong> নির্বাচন করুন।
                  </>
                ) : (
                  <>
                    1. Tap the <strong>Share</strong> button in Safari.
                    <br />
                    2. Scroll down and tap <strong>Add to Home Screen</strong>.
                  </>
                )}
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 w-full rounded-xl bg-teal-600 py-2 text-xs font-semibold text-white hover:bg-teal-500"
              >
                {isBn ? 'ঠিক আছে' : 'Got it'}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
