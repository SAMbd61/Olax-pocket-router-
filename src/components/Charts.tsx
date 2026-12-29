import { DailyUsagePoint, Language } from '../types';

interface SpeedChartProps {
  historyDown: number[];
  historyUp: number[];
  lang: Language;
}

export function SpeedChart({ historyDown, historyUp, lang }: SpeedChartProps) {
  const width = 620;
  const height = 160;
  const padX = 8;
  const padTop = 14;
  const padBottom = 18;
  const plotW = width - padX * 2;
  const plotH = height - padTop - padBottom;

  const maxVal = Math.max(10, ...historyDown, ...historyUp) * 1.18;
  const count = Math.max(2, historyDown.length);

  const buildPath = (series: number[]) =>
    series
      .map((val, idx) => {
        const x = padX + (idx / (count - 1)) * plotW;
        const y = padTop + plotH - (val / maxVal) * plotH;
        return `${idx === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(' ');

  const downLine = buildPath(historyDown);
  const upLine = buildPath(historyUp);
  const downArea = `${downLine} L ${(padX + plotW).toFixed(1)} ${(padTop + plotH).toFixed(
    1
  )} L ${padX} ${(padTop + plotH).toFixed(1)} Z`;

  const gridLines = [0, 0.5, 1];

  return (
    <div className="w-full">
      <div className="mb-2 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-teal-600 dark:bg-teal-400" />
            {lang === 'bn' ? 'ডাউনলোড (Mbps)' : 'Download (Mbps)'}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-slate-400 dark:bg-slate-500" />
            {lang === 'bn' ? 'আপলোড (Mbps)' : 'Upload (Mbps)'}
          </span>
        </div>
        <span className="font-mono tabular-nums text-[11px]">
          Max {Math.round(maxVal)} Mbps
        </span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-40 w-full overflow-visible"
        role="img"
        aria-label={lang === 'bn' ? 'লাইভ ইন্টারনেট স্পিড চার্ট' : 'Live internet speed chart'}
      >
        <defs>
          <linearGradient id="dlAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0f766e" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#0f766e" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {gridLines.map((ratio) => {
          const y = padTop + plotH * (1 - ratio);
          return (
            <line
              key={ratio}
              x1={padX}
              x2={width - padX}
              y1={y}
              y2={y}
              stroke="currentColor"
              className="text-slate-200 dark:text-slate-800"
              strokeWidth="1"
              strokeDasharray={ratio === 0 ? undefined : '3 3'}
            />
          );
        })}

        <path d={downArea} fill="url(#dlAreaGrad)" />
        <path
          d={downLine}
          fill="none"
          stroke="#0f766e"
          className="dark:stroke-teal-400"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d={upLine}
          fill="none"
          stroke="#64748b"
          className="dark:stroke-slate-400"
          strokeWidth="1.6"
          strokeDasharray="4 3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

interface UsageBarChartProps {
  points: DailyUsagePoint[];
  lang: Language;
}

export function UsageBarChart({ points, lang }: UsageBarChartProps) {
  if (points.length === 0) {
    return (
      <div className="flex h-44 items-center justify-center rounded-xl border border-dashed border-slate-200 px-4 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
        {lang === 'bn'
          ? 'রাউটার থেকে দৈনিক ডেটা ইতিহাস এখনো পাওয়া যায়নি।'
          : 'No daily usage history from the router yet.'}
      </div>
    );
  }
  const maxTotal = Math.max(1, ...points.map((p) => p.downloadGb + p.uploadGb));

  return (
    <div className="w-full">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-teal-600 dark:bg-teal-500" />
            {lang === 'bn' ? 'ডাউনলোড (GB)' : 'Download (GB)'}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-slate-300 dark:bg-slate-600" />
            {lang === 'bn' ? 'আপলোড (GB)' : 'Upload (GB)'}
          </span>
        </div>
        <span className="font-mono tabular-nums text-[11px]">
          {lang === 'bn' ? `সর্বোচ্চ: ${maxTotal.toFixed(1)} GB` : `Peak: ${maxTotal.toFixed(1)} GB`}
        </span>
      </div>

      <div className="flex h-52 items-end gap-1.5 border-b border-slate-200 pb-2 dark:border-slate-800 sm:gap-2">
        {points.map((point, index) => {
          const total = point.downloadGb + point.uploadGb;
          const totalPct = Math.max(4, (total / maxTotal) * 100);
          const upPct = total > 0 ? (point.uploadGb / total) * 100 : 0;
          const dlPct = 100 - upPct;
          const showLabel = points.length <= 10 || index % 5 === 0 || index === points.length - 1;

          return (
            <div key={`${point.dateLabel}-${index}`} className="group relative flex h-full flex-1 flex-col items-center justify-end">
              <div
                className="flex w-full max-w-[36px] flex-col justify-end overflow-hidden rounded-t-sm transition-opacity group-hover:opacity-85"
                style={{ height: `${totalPct}%` }}
                title={`${point.dateLabel}: ${total.toFixed(2)} GB (DL ${point.downloadGb.toFixed(
                  2
                )} / UL ${point.uploadGb.toFixed(2)})`}
              >
                <div
                  className="w-full bg-slate-300 dark:bg-slate-600"
                  style={{ height: `${upPct}%` }}
                />
                <div
                  className="w-full bg-teal-600 dark:bg-teal-500"
                  style={{ height: `${dlPct}%` }}
                />
              </div>
              <span className="mt-2 h-4 truncate text-[10px] font-medium text-slate-500 dark:text-slate-400">
                {showLabel ? point.dateLabel : ''}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
