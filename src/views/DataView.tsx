import { useEffect, useState } from 'react';
import { RotateCcw, Save } from 'lucide-react';
import { RouterState } from '../types';
import { UsageBarChart } from '../components/Charts';
import { ToggleSwitch } from '../components/Controls';

interface DataViewProps {
  state: RouterState;
  onUpdatePlan: (patch: Partial<RouterState['dataPlan']>) => void;
  onResetCounter: () => void;
}

export function DataView({ state, onUpdatePlan, onResetCounter }: DataViewProps) {
  const isBn = state.language === 'bn';
  const [range, setRange] = useState<'7' | '30'>('7');
  const [limitInput, setLimitInput] = useState(String(state.dataPlan.monthlyLimitGb));
  const [warningPct, setWarningPct] = useState(state.dataPlan.warningPercent);
  const [billingDay, setBillingDay] = useState(state.dataPlan.billingDay);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    setLimitInput(String(state.dataPlan.monthlyLimitGb));
    setWarningPct(state.dataPlan.warningPercent);
    setBillingDay(state.dataPlan.billingDay);
  }, [state.dataPlan.monthlyLimitGb, state.dataPlan.warningPercent, state.dataPlan.billingDay]);

  const usedPct = Math.min(
    100,
    Math.round((state.dataPlan.monthUsedGb / Math.max(1, state.dataPlan.monthlyLimitGb)) * 100)
  );
  const remainingGb = Math.max(0, state.dataPlan.monthlyLimitGb - state.dataPlan.monthUsedGb);
  const isNearLimit = usedPct >= state.dataPlan.warningPercent;

  const points = range === '7' ? state.dataPlan.daily7 : state.dataPlan.daily30;

  const handleSavePlan = () => {
    const parsed = Math.max(1, Math.min(5000, Number(limitInput) || 100));
    onUpdatePlan({
      monthlyLimitGb: parsed,
      warningPercent: warningPct,
      billingDay,
    });
    setLimitInput(String(parsed));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
            {isBn ? 'ডেটা ব্যবহার ও প্ল্যান লিমিট' : 'Data Usage & Plan Limits'}
          </h2>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            {isBn
              ? `মাসিক বিলিং চক্র প্রতি মাসের ${state.dataPlan.billingDay} তারিখে শুরু হয়`
              : `Billing cycle resets on day ${state.dataPlan.billingDay} of each month`}
          </p>
        </div>

        {!confirmReset ? (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <RotateCcw className="h-4 w-4" />
            {isBn ? 'কাউন্টার রিসেট' : 'Reset Counter'}
          </button>
        ) : (
          <div className="inline-flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-sm dark:border-rose-900 dark:bg-rose-950/40">
            <span className="text-rose-800 dark:text-rose-300">
              {isBn ? 'সব ডেটা হিসাব ০ হবে?' : 'Reset usage to 0?'}
            </span>
            <button
              type="button"
              onClick={() => {
                setConfirmReset(false);
                onResetCounter();
              }}
              className="rounded bg-rose-600 px-2.5 py-0.5 text-xs font-medium text-white hover:bg-rose-700"
            >
              {isBn ? 'নিশ্চিত' : 'Reset'}
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="text-xs font-medium text-slate-600 dark:text-slate-300"
            >
              {isBn ? 'বাতিল' : 'Cancel'}
            </button>
          </div>
        )}
      </div>

      {/* Summary Strip */}
      <section className="grid grid-cols-1 divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-[#111827] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <div className="p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {isBn ? 'আজ ব্যবহৃত' : 'Used Today'}
          </p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {state.dataPlan.todayUsedGb.toFixed(2)}{' '}
            <span className="text-sm font-normal text-slate-500">GB</span>
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {isBn ? 'চলতি মাসে ব্যবহৃত' : 'Used This Month'}
          </p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {state.dataPlan.monthUsedGb.toFixed(2)}{' '}
            <span className="text-sm font-normal text-slate-500">
              / {state.dataPlan.monthlyLimitGb} GB
            </span>
          </p>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              className={`h-full rounded-full ${
                isNearLimit ? 'bg-amber-500' : 'bg-teal-600 dark:bg-teal-500'
              }`}
              style={{ width: `${usedPct}%` }}
            />
          </div>
        </div>
        <div className="p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {isBn ? 'অবশিষ্ট ডেটা' : 'Remaining Data'}
          </p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {remainingGb.toFixed(2)}{' '}
            <span className="text-sm font-normal text-slate-500">GB</span>
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {isNearLimit
              ? isBn
                ? 'সতর্কতা: সীমার কাছাকাছি'
                : 'Warning: approaching limit'
              : isBn
                ? `${100 - usedPct}% অবশিষ্ট আছে`
                : `${100 - usedPct}% available`}
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111827] lg:col-span-8">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {isBn ? 'দৈনিক ব্যবহারের গ্রাফ' : 'Daily Usage History'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isBn
                  ? 'প্রতিদিনের ডাউনলোড ও আপলোড ডেটার হিসাব'
                  : 'Download and upload consumption breakdown'}
              </p>
            </div>
            <div className="inline-flex rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
              {(['7', '30'] as const).map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setRange(val)}
                  className={`whitespace-nowrap rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                    range === val
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {isBn ? `${val} দিন` : `${val} Days`}
                </button>
              ))}
            </div>
          </div>
          <UsageBarChart points={points} lang={state.language} />
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111827] lg:col-span-4">
          <h3 className="mb-4 text-base font-semibold text-slate-900 dark:text-slate-100">
            {isBn ? 'লিমিট ও সতর্কতা সেটিংস' : 'Plan Limit Settings'}
          </h3>

          <div className="space-y-5">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                {isBn ? 'মাসিক ডেটা লিমিট (GB)' : 'Monthly Data Limit (GB)'}
              </label>
              <input
                type="number"
                min={1}
                max={5000}
                value={limitInput}
                onChange={(e) => setLimitInput(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 font-mono text-sm tabular-nums text-slate-900 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between text-sm">
                <label className="font-medium text-slate-700 dark:text-slate-300">
                  {isBn ? 'সতর্কতার সীমা' : 'Warning Threshold'}
                </label>
                <span className="font-mono font-semibold tabular-nums text-teal-700 dark:text-teal-400">
                  {warningPct}%
                </span>
              </div>
              <input
                type="range"
                min={50}
                max={95}
                step={5}
                value={warningPct}
                onChange={(e) => setWarningPct(Number(e.target.value))}
                className="studio-slider w-full bg-slate-200 dark:bg-slate-700"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                {isBn ? 'মাসিক রিসেট দিন' : 'Billing Cycle Start Day'}
              </label>
              <select
                value={billingDay}
                onChange={(e) => setBillingDay(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                {[1, 5, 10, 15, 20, 25, 28].map((day) => (
                  <option key={day} value={day}>
                    {isBn ? `প্রতি মাসের ${day} তারিখ` : `Day ${day} of month`}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center justify-between border-t border-slate-100 pt-4 dark:border-slate-800">
              <div>
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  {isBn ? 'লিমিট শেষে ডেটা বন্ধ' : 'Auto-stop at limit'}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {isBn
                    ? '১০০% পূরণ হলে স্বয়ংক্রিয়ভাবে সংযোগ বন্ধ'
                    : 'Disconnect cellular when 100% reached'}
                </p>
              </div>
              <ToggleSwitch
                checked={state.dataPlan.autoDisconnectOnLimit}
                onChange={(next) => onUpdatePlan({ autoDisconnectOnLimit: next })}
                label="Auto stop on limit"
              />
            </div>

            <button
              type="button"
              onClick={handleSavePlan}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500"
            >
              <Save className="h-4 w-4" />
              {isBn ? 'লিমিট সেভ করুন' : 'Save Plan Settings'}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
