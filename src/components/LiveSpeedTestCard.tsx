import { useState } from 'react';
import { ArrowDown, ArrowUp, Gauge, Play, RotateCw } from 'lucide-react';
import { RouterState, SpeedTestRecord } from '../types';

interface LiveSpeedTestCardProps {
  state: RouterState;
  onSaveSpeedTest: (record: SpeedTestRecord) => void;
  onNotify: (msg: string) => void;
  compact?: boolean;
}

export function LiveSpeedTestCard({
  state,
  onSaveSpeedTest,
  onNotify,
  compact = false,
}: LiveSpeedTestCardProps) {
  const isBn = state.language === 'bn';
  const [phase, setPhase] = useState<'idle' | 'ping' | 'down' | 'up' | 'done' | 'error'>('idle');
  const [gaugeMbps, setGaugeMbps] = useState(0);
  const [pingMs, setPingMs] = useState<number | null>(
    state.speedTestHistory[0]?.pingMs ?? null
  );
  const [downMbps, setDownMbps] = useState<number | null>(
    state.speedTestHistory[0]?.downMbps ?? null
  );
  const [upMbps, setUpMbps] = useState<number | null>(
    state.speedTestHistory[0]?.upMbps ?? null
  );
  const [errorMsg, setErrorMsg] = useState('');

  const runLiveSpeedTest = async () => {
    setErrorMsg('');
    setPhase('ping');
    setGaugeMbps(0);

    try {
      // 1. Real latency (Ping) measurement
      const pingSamples: number[] = [];
      for (let i = 0; i < 3; i++) {
        const t0 = performance.now();
        await fetch(`https://speed.cloudflare.com/__down?bytes=0&_t=${Date.now()}_${i}`, {
          cache: 'no-store',
        });
        pingSamples.push(performance.now() - t0);
      }
      const measuredPing = Math.max(1, Math.round(Math.min(...pingSamples)));
      setPingMs(measuredPing);

      // 2. Real download throughput measurement (streams real bytes)
      setPhase('down');
      const downBytes = 4_000_000;
      const dlStart = performance.now();
      const dlRes = await fetch(
        `https://speed.cloudflare.com/__down?bytes=${downBytes}&_t=${Date.now()}`,
        { cache: 'no-store' }
      );
      if (!dlRes.ok) throw new Error(`HTTP ${dlRes.status}`);

      let received = 0;
      if (dlRes.body && typeof dlRes.body.getReader === 'function') {
        const reader = dlRes.body.getReader();
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value) {
            received += value.byteLength;
            const elapsedSec = Math.max(0.05, (performance.now() - dlStart) / 1000);
            const liveMbps = Number(((received * 8) / elapsedSec / 1_000_000).toFixed(1));
            setGaugeMbps(liveMbps);
            setDownMbps(liveMbps);
          }
        }
      } else {
        const buf = await dlRes.arrayBuffer();
        received = buf.byteLength;
      }

      const dlElapsedSec = Math.max(0.05, (performance.now() - dlStart) / 1000);
      const finalDown = Number(((received * 8) / dlElapsedSec / 1_000_000).toFixed(1));
      setDownMbps(finalDown);
      setGaugeMbps(finalDown);

      // 3. Real upload throughput measurement
      setPhase('up');
      let finalUp = 0;
      try {
        const upBytes = 1_000_000;
        const payload = new Uint8Array(upBytes);
        const ulStart = performance.now();
        const ulRes = await fetch('https://speed.cloudflare.com/__up', {
          method: 'POST',
          body: payload,
          cache: 'no-store',
        });
        if (ulRes.ok) {
          const ulElapsedSec = Math.max(0.05, (performance.now() - ulStart) / 1000);
          finalUp = Number(((upBytes * 8) / ulElapsedSec / 1_000_000).toFixed(1));
          setUpMbps(finalUp);
          setGaugeMbps(finalUp);
        }
      } catch {
        // Upload endpoint may be blocked on some mobile proxies; keep measured download & ping
        finalUp = 0;
        setUpMbps(0);
      }

      setPhase('done');
      setGaugeMbps(finalDown);
      const timeLabel = new Date().toLocaleTimeString(isBn ? 'bn-BD' : 'en-US', {
        hour: '2-digit',
        minute: '2-digit',
      });
      onSaveSpeedTest({
        id: `st-${Date.now()}`,
        timestamp: timeLabel,
        pingMs: measuredPing,
        downMbps: finalDown,
        upMbps: finalUp,
      });
      onNotify(
        isBn
          ? `লাইভ স্পিড টেস্ট সম্পন্ন: ↓${finalDown} Mbps · ↑${finalUp} Mbps · ${measuredPing} ms`
          : `Speed test done: ↓${finalDown} Mbps · ↑${finalUp} Mbps · ${measuredPing} ms`
      );
    } catch {
      setPhase('error');
      const msg = isBn
        ? 'ইন্টারনেট স্পিড টেস্ট করা যায়নি। ডেটা সংযোগ চালু আছে কি না যাচাই করুন।'
        : 'Could not reach speed test server. Verify your internet connection.';
      setErrorMsg(msg);
      onNotify(msg);
    }
  };

  const isRunning = phase === 'ping' || phase === 'down' || phase === 'up';
  const activeDisplay = isRunning ? gaugeMbps : (downMbps ?? state.speed.downMbps);
  const gaugeMax = 100;
  const gaugePct = Math.min(1, Math.max(0, activeDisplay / gaugeMax));
  const arcLength = 251.2;
  const dashOffset = arcLength * (1 - gaugePct);

  const phaseLabel =
    phase === 'ping'
      ? isBn
        ? 'পিং মাপা হচ্ছে...'
        : 'Measuring Ping...'
      : phase === 'down'
        ? isBn
          ? 'ডাউনলোড টেস্ট...'
          : 'Testing Download...'
        : phase === 'up'
          ? isBn
            ? 'আপলোড টেস্ট...'
            : 'Testing Upload...'
          : phase === 'done'
            ? isBn
              ? 'সর্বশেষ ফলাফল'
              : 'Latest Result'
            : isBn
              ? 'রিয়েল-টাইম স্পিড'
              : 'Live Throughput';

  return (
    <section className="olax-rgb-surface rounded-3xl p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="olax-rgb-tile olax-rgb-3 flex h-10 w-10 items-center justify-center rounded-xl text-white">
            <Gauge className="olax-anim-pop-tilt h-5 w-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white sm:text-base">
              {isBn ? 'লাইভ স্পিড টেস্ট' : 'Live Speed Test'}
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {phaseLabel}
              {state.carrier ? ` · ${state.carrier}` : ''}
              {state.activeBands.length > 0 ? ` · ${state.activeBands.join('+')}` : ''}
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={isRunning}
          onClick={() => void runLiveSpeedTest()}
          className="olax-rgb-btn inline-flex items-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-xs font-semibold text-white transition-transform duration-200 hover:-translate-y-0.5 hover:scale-105 hover:rotate-1 active:scale-95 disabled:opacity-60 sm:px-5 sm:text-sm"
        >
          {isRunning ? (
            <RotateCw className="h-4 w-4 animate-spin" />
          ) : (
            <Play className="h-4 w-4" />
          )}
          {isRunning
            ? isBn
              ? 'চলছে...'
              : 'Testing...'
            : isBn
              ? 'টেস্ট শুরু করুন'
              : 'Start Test'}
        </button>
      </div>

      <div className={`mt-4 grid grid-cols-1 items-center gap-4 ${compact ? '' : 'sm:grid-cols-12'}`}>
        <div className={`flex flex-col items-center ${compact ? '' : 'sm:col-span-5'}`}>
          <svg viewBox="0 0 200 116" className="h-32 w-52 sm:h-36 sm:w-56">
            <defs>
              <linearGradient id="olaxRgbGauge" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#ec4899" />
                <stop offset="50%" stopColor="#8b5cf6" />
                <stop offset="100%" stopColor="#06b6d4" />
              </linearGradient>
            </defs>
            <path
              d="M 20 100 A 80 80 0 0 1 180 100"
              fill="none"
              stroke="currentColor"
              className="text-slate-900/12 dark:text-white/15"
              strokeWidth="15"
              strokeLinecap="round"
            />
            <path
              d="M 20 100 A 80 80 0 0 1 180 100"
              fill="none"
              stroke="url(#olaxRgbGauge)"
              className="transition-all duration-150"
              strokeWidth="15"
              strokeLinecap="round"
              strokeDasharray={arcLength}
              strokeDashoffset={dashOffset}
            />
            <text
              x="100"
              y="80"
              textAnchor="middle"
              className="fill-slate-900 font-mono text-3xl font-bold tabular-nums dark:fill-white"
            >
              {activeDisplay.toFixed(1)}
            </text>
            <text
              x="100"
              y="99"
              textAnchor="middle"
              className="fill-slate-600 text-xs font-medium dark:fill-slate-300"
            >
              Mbps
            </text>
          </svg>
        </div>

        <div className={`space-y-3 ${compact ? '' : 'sm:col-span-7'}`}>
          <div className="grid grid-cols-3 divide-x divide-slate-900/12 rounded-2xl border border-white/55 bg-white/22 py-3 text-center backdrop-blur-[2.5px] dark:divide-white/12 dark:border-white/15 dark:bg-slate-950/24">
            <div>
              <p className="text-[11px] font-medium text-slate-700 dark:text-slate-200">Ping</p>
              <p className="mt-0.5 font-mono text-base font-bold tabular-nums text-slate-900 dark:text-white">
                {pingMs !== null ? `${pingMs} ms` : '—'}
              </p>
            </div>
            <div>
              <p className="inline-flex items-center gap-0.5 text-[11px] font-medium text-slate-700 dark:text-slate-200">
                <ArrowDown className="h-3 w-3 text-pink-500 dark:text-pink-400" />
                {isBn ? 'ডাউনলোড' : 'Down'}
              </p>
              <p className="mt-0.5 font-mono text-base font-bold tabular-nums text-indigo-800 dark:text-cyan-300">
                {downMbps !== null ? `${downMbps.toFixed(1)}` : '—'}
              </p>
            </div>
            <div>
              <p className="inline-flex items-center gap-0.5 text-[11px] font-medium text-slate-700 dark:text-slate-200">
                <ArrowUp className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                {isBn ? 'আপলোড' : 'Up'}
              </p>
              <p className="mt-0.5 font-mono text-base font-bold tabular-nums text-slate-900 dark:text-white">
                {upMbps !== null ? `${upMbps.toFixed(1)}` : '—'}
              </p>
            </div>
          </div>

          {errorMsg && (
            <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
              {errorMsg}
            </p>
          )}

          {state.speedTestHistory.length > 0 && (
            <div className="divide-y divide-slate-900/12 rounded-2xl border border-white/50 bg-white/20 px-3 text-xs backdrop-blur-[2.5px] dark:divide-white/12 dark:border-white/15 dark:bg-slate-950/24">
              {state.speedTestHistory.slice(0, 3).map((rec) => (
                <div key={rec.id} className="flex items-center justify-between py-2">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">{rec.timestamp}</span>
                  <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                    {rec.pingMs}ms · ↓{rec.downMbps} · ↑{rec.upMbps} Mbps
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
