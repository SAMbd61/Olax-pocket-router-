import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Check,
  Gauge,
  Infinity as InfinityIcon,
  Minus,
  Plus,
  X,
} from 'lucide-react';
import { Language, QosSupportStatus } from '../types';
import {
  canonicalizeMbps,
  DEVICE_SPEED_PRESETS_MBPS,
  formatMbpsNumber,
  GLOBAL_SPEED_PRESETS_MBPS,
  isUnlimitedSpeed,
  parseCustomSpeedToMbps,
  SpeedUnit,
} from '../utils/speedLimit';

export interface SpeedLimitModalProps {
  open: boolean;
  mode: 'device' | 'global';
  targetName: string;
  targetSubtitle?: string;
  initialDown: string;
  initialUp: string;
  language: Language;
  qosSupport: QosSupportStatus;
  onClose: () => void;
  onSave: (downValue: string, upValue: string, applyToAll?: boolean) => void;
}

type UploadMode = 'unlimited' | 'same' | 'custom';

export function SpeedLimitModal({
  open,
  mode,
  targetName,
  targetSubtitle,
  initialDown,
  initialUp,
  language,
  qosSupport,
  onClose,
  onSave,
}: SpeedLimitModalProps) {
  const isBn = language === 'bn';
  const isGlobal = mode === 'global';
  const unlimitedKey = isGlobal ? 'full' : 'unlimited';

  const [limitEnabled, setLimitEnabled] = useState(false);
  const [downUnit, setDownUnit] = useState<SpeedUnit>('mbps');
  const [downInput, setDownInput] = useState('5');
  const [uploadMode, setUploadMode] = useState<UploadMode>('unlimited');
  const [upUnit, setUpUnit] = useState<SpeedUnit>('mbps');
  const [upInput, setUpInput] = useState('2');
  const [applyToAll, setApplyToAll] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setApplyToAll(false);

    const downUnlim = isUnlimitedSpeed(initialDown);
    const upUnlim = isUnlimitedSpeed(initialUp);
    setLimitEnabled(!downUnlim || !upUnlim);

    if (!downUnlim) {
      const n = Number(initialDown);
      if (Number.isFinite(n) && n < 1) {
        setDownUnit('kbps');
        setDownInput(String(Math.round(n * 1000)));
      } else {
        setDownUnit('mbps');
        setDownInput(String(Number(n.toFixed(2))));
      }
    } else {
      setDownUnit('mbps');
      setDownInput('5');
    }

    if (upUnlim) {
      setUploadMode('unlimited');
      setUpUnit('mbps');
      setUpInput('2');
    } else if (!downUnlim && Math.abs(Number(initialUp) - Number(initialDown)) < 0.001) {
      setUploadMode('same');
      setUpUnit('mbps');
      setUpInput(String(Number(Number(initialUp).toFixed(2))));
    } else {
      setUploadMode('custom');
      const un = Number(initialUp);
      if (Number.isFinite(un) && un < 1) {
        setUpUnit('kbps');
        setUpInput(String(Math.round(un * 1000)));
      } else {
        setUpUnit('mbps');
        setUpInput(String(Number(un.toFixed(2))));
      }
    }
  }, [open, initialDown, initialUp]);

  const presets = isGlobal ? GLOBAL_SPEED_PRESETS_MBPS : DEVICE_SPEED_PRESETS_MBPS;

  const currentDownMbps = useMemo(() => {
    const parsed = parseCustomSpeedToMbps(downInput, downUnit);
    return parsed ? Number(parsed) : 0;
  }, [downInput, downUnit]);

  if (!open) return null;

  const handleSelectPreset = (mbps: number) => {
    setError('');
    setLimitEnabled(true);
    if (mbps < 1) {
      setDownUnit('kbps');
      setDownInput(String(Math.round(mbps * 1000)));
    } else {
      setDownUnit('mbps');
      setDownInput(String(mbps));
    }
  };

  const handleDownUnitSwitch = (nextUnit: SpeedUnit) => {
    if (nextUnit === downUnit) return;
    const num = Number(downInput);
    if (Number.isFinite(num) && num > 0) {
      if (nextUnit === 'kbps') {
        setDownInput(String(Math.round(num * 1000)));
      } else {
        setDownInput(String(Number((num / 1000).toFixed(3))));
      }
    }
    setDownUnit(nextUnit);
  };

  const handleUpUnitSwitch = (nextUnit: SpeedUnit) => {
    if (nextUnit === upUnit) return;
    const num = Number(upInput);
    if (Number.isFinite(num) && num > 0) {
      if (nextUnit === 'kbps') {
        setUpInput(String(Math.round(num * 1000)));
      } else {
        setUpInput(String(Number((num / 1000).toFixed(3))));
      }
    }
    setUpUnit(nextUnit);
  };

  const stepDown = (direction: -1 | 1) => {
    setError('');
    setLimitEnabled(true);
    const current = Number(downInput) || 0;
    if (downUnit === 'kbps') {
      const step = current >= 512 ? 128 : 64;
      const next = Math.min(1000000, Math.max(64, Math.round((current + direction * step) / 64) * 64));
      setDownInput(String(next));
    } else {
      const step = current < 2 ? 0.5 : current < 10 ? 1 : current < 30 ? 2 : 5;
      const next = Math.min(1000, Math.max(0.1, Number((current + direction * step).toFixed(2))));
      setDownInput(String(next));
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (!limitEnabled) {
      onSave(unlimitedKey, unlimitedKey, isGlobal ? applyToAll : false);
      onClose();
      return;
    }

    const parsedDown = parseCustomSpeedToMbps(downInput, downUnit);
    if (!parsedDown) {
      setError(
        isBn
          ? 'সঠিক ডাউনলোড স্পিড দিন (64 Kbps থেকে 1000 Mbps এর মধ্যে)।'
          : 'Enter a valid download speed (64 Kbps to 1000 Mbps).'
      );
      return;
    }

    let finalUp = unlimitedKey;
    if (uploadMode === 'same') {
      finalUp = parsedDown;
    } else if (uploadMode === 'custom') {
      const parsedUp = parseCustomSpeedToMbps(upInput, upUnit);
      if (!parsedUp) {
        setError(
          isBn
            ? 'সঠিক আপলোড স্পিড দিন (64 Kbps থেকে 1000 Mbps এর মধ্যে)।'
            : 'Enter a valid upload speed (64 Kbps to 1000 Mbps).'
        );
        return;
      }
      finalUp = parsedUp;
    }

    onSave(parsedDown, finalUp, isGlobal ? applyToAll : false);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-lg rounded-t-3xl border border-slate-200 bg-white shadow-2xl sm:rounded-2xl dark:border-slate-700 dark:bg-[#0f172a]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-100 text-teal-700 dark:bg-teal-950/70 dark:text-teal-300">
              <Gauge className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h3 className="truncate text-base font-bold text-slate-900 dark:text-slate-100">
                {targetName}
              </h3>
              <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                {targetSubtitle ||
                  (isGlobal
                    ? isBn
                      ? 'সব ডিভাইসের জন্য মোট ইন্টারনেট স্পিড লিমিট'
                      : 'Global speed cap across all devices'
                    : isBn
                      ? 'এই ডিভাইসের ডাউনলোড ও আপলোড স্পিড নির্ধারণ করুন'
                      : 'Set download and upload cap for this device')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isBn ? 'বন্ধ করুন' : 'Close'}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="max-h-[82vh] space-y-4 overflow-y-auto px-5 py-4">
          {/* Mode Toggle: Unlimited vs Custom Limit */}
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1 dark:bg-slate-800/80">
            <button
              type="button"
              onClick={() => {
                setLimitEnabled(false);
                setError('');
              }}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2.5 text-xs font-bold transition-colors ${
                !limitEnabled
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-700 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              <InfinityIcon className="h-4 w-4" />
              {isBn ? 'আনলিমিটেড' : 'Unlimited'}
            </button>
            <button
              type="button"
              onClick={() => {
                setLimitEnabled(true);
                setError('');
              }}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2.5 text-xs font-bold transition-colors ${
                limitEnabled
                  ? 'bg-teal-600 text-white shadow-xs'
                  : 'text-slate-700 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              <Gauge className="h-4 w-4" />
              {isBn ? 'নির্দিষ্ট স্পিড' : 'Specific Speed'}
            </button>
          </div>

          {!limitEnabled ? (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-4 text-center dark:border-emerald-900/60 dark:bg-emerald-950/30">
              <p className="text-sm font-semibold text-emerald-800 dark:text-emerald-200">
                {isBn
                  ? 'কোনো স্পিড সীমা থাকবে না (পূর্ণ ইন্টারনেট স্পিড)'
                  : 'No speed cap applied (full internet speed)'}
              </p>
              <p className="mt-1 text-xs text-emerald-700/80 dark:text-emerald-300/80">
                {isBn
                  ? 'নির্দিষ্ট গতি ঠিক করতে উপরের "নির্দিষ্ট স্পিড" বাটনে ট্যাপ করুন।'
                  : 'Tap "Specific Speed" above to configure a custom cap.'}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Download Limit Section */}
              <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-900/60">
                <div className="flex items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">
                    <ArrowDown className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
                    {isBn ? 'ডাউনলোড স্পিড' : 'Download Speed'}
                  </label>
                  <div className="inline-flex rounded-lg bg-slate-200/80 p-0.5 dark:bg-slate-800">
                    <button
                      type="button"
                      onClick={() => handleDownUnitSwitch('kbps')}
                      className={`rounded-md px-2.5 py-0.5 text-[11px] font-bold ${
                        downUnit === 'kbps'
                          ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      Kbps
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownUnitSwitch('mbps')}
                      className={`rounded-md px-2.5 py-0.5 text-[11px] font-bold ${
                        downUnit === 'mbps'
                          ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      Mbps
                    </button>
                  </div>
                </div>

                {/* Custom Numeric Input with - / + steppers */}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => stepDown(-1)}
                    aria-label="Decrease speed"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <div className="relative flex-1">
                    <input
                      type="number"
                      step={downUnit === 'kbps' ? '1' : '0.1'}
                      min={downUnit === 'kbps' ? '64' : '0.064'}
                      max={downUnit === 'kbps' ? '1000000' : '1000'}
                      value={downInput}
                      onChange={(e) => {
                        setDownInput(e.target.value);
                        setError('');
                      }}
                      className="h-10 w-full rounded-xl border border-slate-300 bg-white pl-3 pr-14 font-mono text-sm font-bold text-slate-900 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                    <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-500">
                      {downUnit === 'kbps' ? 'Kbps' : 'Mbps'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => stepDown(1)}
                    aria-label="Increase speed"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>

                {/* Range slider */}
                <div className="pt-1">
                  <input
                    type="range"
                    min={0.1}
                    max={isGlobal ? 100 : 50}
                    step={0.1}
                    value={Math.min(isGlobal ? 100 : 50, Math.max(0.1, currentDownMbps || 0.1))}
                    onChange={(e) => {
                      const mbps = Number(e.target.value);
                      if (mbps < 1) {
                        setDownUnit('kbps');
                        setDownInput(String(Math.round(mbps * 1000)));
                      } else {
                        setDownUnit('mbps');
                        setDownInput(String(Number(mbps.toFixed(1))));
                      }
                      setError('');
                    }}
                    className="h-2 w-full cursor-pointer accent-teal-600"
                  />
                  <div className="mt-1 flex justify-between font-mono text-[10px] text-slate-500 dark:text-slate-400">
                    <span>100 Kbps</span>
                    <span className="font-semibold text-teal-700 dark:text-teal-300">
                      {currentDownMbps > 0 ? formatMbpsNumber(currentDownMbps) : '—'}
                    </span>
                    <span>{isGlobal ? '100 Mbps' : '50 Mbps'}</span>
                  </div>
                </div>

                {/* Quick Presets */}
                <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-6">
                  {presets.map((mbps) => {
                    const isSelected = Math.abs(currentDownMbps - mbps) < 0.01;
                    return (
                      <button
                        key={mbps}
                        type="button"
                        onClick={() => handleSelectPreset(mbps)}
                        className={`rounded-lg border px-1.5 py-1.5 text-[11px] font-semibold transition-colors ${
                          isSelected
                            ? 'border-teal-600 bg-teal-600 text-white'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-teal-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                        }`}
                      >
                        {mbps < 1 ? `${Math.round(mbps * 1000)}K` : `${mbps}M`}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Upload Limit Section */}
              <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-900/60">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">
                    <ArrowUp className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                    {isBn ? 'আপলোড স্পিড' : 'Upload Speed'}
                  </label>
                  <div className="inline-flex rounded-lg bg-slate-200/80 p-0.5 dark:bg-slate-800">
                    {([
                      { id: 'unlimited', label: isBn ? 'আনলিমিটেড' : 'Unlimited' },
                      { id: 'same', label: isBn ? 'সমান' : 'Same' },
                      { id: 'custom', label: isBn ? 'নির্দিষ্ট' : 'Custom' },
                    ] as Array<{ id: UploadMode; label: string }>).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setUploadMode(opt.id)}
                        className={`rounded-md px-2.5 py-0.5 text-[11px] font-bold ${
                          uploadMode === opt.id
                            ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {uploadMode === 'custom' && (
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <input
                        type="number"
                        step={upUnit === 'kbps' ? '1' : '0.1'}
                        min={upUnit === 'kbps' ? '64' : '0.064'}
                        max={upUnit === 'kbps' ? '1000000' : '1000'}
                        value={upInput}
                        onChange={(e) => {
                          setUpInput(e.target.value);
                          setError('');
                        }}
                        className="h-9 w-full rounded-xl border border-slate-300 bg-white pl-3 pr-14 font-mono text-sm font-bold text-slate-900 focus:border-indigo-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                      />
                      <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-500">
                        {upUnit === 'kbps' ? 'Kbps' : 'Mbps'}
                      </span>
                    </div>
                    <div className="inline-flex rounded-lg bg-slate-200/80 p-0.5 dark:bg-slate-800">
                      <button
                        type="button"
                        onClick={() => handleUpUnitSwitch('kbps')}
                        className={`rounded-md px-2.5 py-1.5 text-[11px] font-bold ${
                          upUnit === 'kbps'
                            ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        Kbps
                      </button>
                      <button
                        type="button"
                        onClick={() => handleUpUnitSwitch('mbps')}
                        className={`rounded-md px-2.5 py-1.5 text-[11px] font-bold ${
                          upUnit === 'mbps'
                            ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        Mbps
                      </button>
                    </div>
                  </div>
                )}

                {uploadMode === 'same' && currentDownMbps > 0 && (
                  <p className="text-[11px] text-slate-600 dark:text-slate-400">
                    {isBn
                      ? `আপলোড স্পিডও ${formatMbpsNumber(Number(canonicalizeMbps(currentDownMbps)))} হবে।`
                      : `Upload speed will match ${formatMbpsNumber(Number(canonicalizeMbps(currentDownMbps)))}.`}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Global apply-to-all checkbox */}
          {isGlobal && (
            <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-slate-700 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-200">
              <input
                type="checkbox"
                checked={applyToAll}
                onChange={(e) => setApplyToAll(e.target.checked)}
                className="h-4 w-4 rounded accent-teal-600"
              />
              {isBn
                ? 'বর্তমানে যুক্ত সব ডিভাইসেও একই স্পিড লিমিট প্রয়োগ করুন'
                : 'Also apply this same limit to all connected devices'}
            </label>
          )}

          {qosSupport === 'unsupported' && (
            <div className="flex items-start gap-2 rounded-xl border border-amber-300/80 bg-amber-50 px-3.5 py-2.5 text-[11px] font-medium text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                {isBn
                  ? 'এই রাউটারের ফার্মওয়্যার সরাসরি প্রতি-ইউজার স্পিড লিমিট (QoS) কমান্ড সমর্থন করে না। এখানে সেভ করলে তা অ্যাপে সংরক্ষিত থাকবে; পুরোপুরি নিয়ন্ত্রণের জন্য ডিভাইসটিকে ব্ল্যাকলিস্ট করতে পারেন।'
                  : 'This router firmware does not expose native per-user QoS throttling. Values are saved in the app; use Blacklist for hard blocking.'}
              </span>
            </div>
          )}

          {error && (
            <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
              {error}
            </p>
          )}

          {/* Actions */}
          <div className="flex gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-xl border border-slate-300 bg-white py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              {isBn ? 'বাতিল' : 'Cancel'}
            </button>
            <button
              type="submit"
              className="inline-flex flex-[1.5] items-center justify-center gap-1.5 rounded-xl bg-teal-600 py-2.5 text-xs font-bold text-white hover:bg-teal-700"
            >
              <Check className="h-4 w-4" />
              {isBn ? 'সেভ ও প্রয়োগ করুন' : 'Save & Apply'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
