interface ToggleSwitchProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  label?: string;
  disabled?: boolean;
}

export function ToggleSwitch({ checked, onChange, label, disabled = false }: ToggleSwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 dark:focus-visible:ring-offset-slate-900 ${
        checked ? 'bg-teal-600 dark:bg-teal-500' : 'bg-slate-300 dark:bg-slate-700'
      }`}
    >
      <span
        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform duration-150 ${
          checked ? 'translate-x-6' : 'translate-x-1'
        }`}
      />
    </button>
  );
}

interface SignalBarsProps {
  bars: number;
  active?: boolean;
}

export function SignalBars({ bars, active = true }: SignalBarsProps) {
  const heights = [6, 10, 14, 18, 22];
  return (
    <div className="inline-flex items-end gap-[3px]" aria-label={`Signal ${bars} of 5`}>
      {heights.map((h, i) => {
        const filled = active && i < bars;
        return (
          <span
            key={h}
            style={{ height: h }}
            className={`w-[4px] rounded-[1.5px] transition-colors ${
              filled
                ? 'bg-teal-600 dark:bg-teal-400'
                : 'bg-slate-200 dark:bg-slate-700'
            }`}
          />
        );
      })}
    </div>
  );
}
