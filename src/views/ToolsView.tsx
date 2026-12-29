import { useEffect, useRef, useState } from 'react';
import {
  Download,
  Gauge,
  Globe,
  LayoutGrid,
  Moon,
  Play,
  Radio,
  Sun,
  Upload,
} from 'lucide-react';
import { RouterState, SpeedTestRecord } from '../types';
import { downloadJsonFile } from '../utils/formatters';
import { TealActionRow } from '../components/TealActionRow';
import { ToggleSwitch } from '../components/Controls';
import { ActionModal } from '../components/ActionModal';

interface ToolsViewProps {
  state: RouterState;
  onToggleSmartTower: (next: boolean) => void;
  onToggleShortcuts: (next: boolean) => void;
  onSetLanguage: (lang: RouterState['language']) => void;
  onSetTheme: (theme: RouterState['theme']) => void;
  onSaveSpeedTest: (record: SpeedTestRecord) => void;
  onImportBackup: (data: Partial<RouterState>) => void;
  onNotify: (msg: string) => void;
}

export function ToolsView({
  state,
  onToggleSmartTower,
  onToggleShortcuts,
  onSetLanguage,
  onSetTheme,
  onSaveSpeedTest,
  onImportBackup,
  onNotify,
}: ToolsViewProps) {
  const isBn = state.language === 'bn';
  const fileRef = useRef<HTMLInputElement | null>(null);

  const [testingPhase, setTestingPhase] = useState<'idle' | 'ping' | 'down' | 'up' | 'done'>('idle');
  const [liveGauge, setLiveGauge] = useState(0);
  const [testPing, setTestPing] = useState(state.speed.pingMs);
  const [testDown, setTestDown] = useState(state.speed.downMbps);
  const [testUp, setTestUp] = useState(state.speed.upMbps);
  const [showSpeedPanel, setShowSpeedPanel] = useState(false);

  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, []);

  const startSpeedTest = () => {
    if (!state.mobileDataEnabled) {
      onNotify(
        isBn ? 'স্পিড টেস্টের আগে মোবাইল ডেটা চালু করুন।' : 'Enable mobile data before testing.'
      );
      return;
    }
    setShowSpeedPanel(true);
    setTestingPhase('ping');
    setLiveGauge(0);

    const capMbps =
      state.globalSpeedLimit === 'full' ? 72 : Number(state.globalSpeedLimit);
    const targetDown = Number(
      Math.min(capMbps, Math.max(12, state.speed.downMbps * (0.95 + Math.random() * 0.25))).toFixed(1)
    );
    const targetUp = Number(
      Math.min(capMbps * 0.5, Math.max(4, state.speed.upMbps * (0.9 + Math.random() * 0.25))).toFixed(1)
    );
    const targetPing = Math.max(18, Math.round(state.speed.pingMs + (Math.random() - 0.5) * 8));

    let tick = 0;
    if (timerRef.current) window.clearInterval(timerRef.current);
    timerRef.current = window.setInterval(() => {
      tick += 1;
      if (tick <= 4) {
        setTestingPhase('ping');
        setTestPing(Math.max(14, targetPing + Math.round((Math.random() - 0.5) * 10)));
      } else if (tick <= 14) {
        setTestingPhase('down');
        const ratio = (tick - 4) / 10;
        const val = Number((targetDown * (0.35 + ratio * 0.65) + (Math.random() - 0.5) * 3).toFixed(1));
        setLiveGauge(Math.max(0, val));
        setTestDown(Math.max(0, val));
      } else if (tick <= 22) {
        setTestingPhase('up');
        const ratio = (tick - 14) / 8;
        const val = Number((targetUp * (0.3 + ratio * 0.7) + (Math.random() - 0.5) * 1.5).toFixed(1));
        setLiveGauge(Math.max(0, val));
        setTestUp(Math.max(0, val));
      } else {
        if (timerRef.current) window.clearInterval(timerRef.current);
        setTestingPhase('done');
        setTestPing(targetPing);
        setTestDown(targetDown);
        setTestUp(targetUp);
        setLiveGauge(targetDown);
        onSaveSpeedTest({
          id: `st-${Date.now()}`,
          timestamp: isBn ? 'এইমাত্র' : 'Just now',
          pingMs: targetPing,
          downMbps: targetDown,
          upMbps: targetUp,
        });
        onNotify(
          isBn
            ? `স্পিড টেস্ট সম্পন্ন: ${targetDown} Mbps ডাউনলোড`
            : `Speed test complete: ${targetDown} Mbps down`
        );
      }
    }, 180);
  };

  const handleExport = () => {
    downloadJsonFile('olax-m100-backup.json', {
      exportedAt: new Date().toISOString(),
      wifi: state.wifi,
      apns: state.apns,
      lockedBands: state.lockedBands,
      dataPlan: {
        monthlyLimitGb: state.dataPlan.monthlyLimitGb,
        warningPercent: state.dataPlan.warningPercent,
        billingDay: state.dataPlan.billingDay,
      },
      battery: {
        sleepTimer: state.battery.sleepTimer,
        wifiPowerMode: state.battery.wifiPowerMode,
        reverseCharging: state.battery.reverseCharging,
      },
    });
    onNotify(isBn ? 'ব্যাকআপ ফাইল ডাউনলোড হয়েছে' : 'Backup downloaded');
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (parsed && typeof parsed === 'object') {
          onImportBackup(parsed);
          onNotify(isBn ? 'ব্যাকআপ রিস্টোর হয়েছে' : 'Backup restored');
        }
      } catch {
        onNotify(isBn ? 'অবৈধ ব্যাকআপ ফাইল' : 'Invalid backup file');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const gaugeMax = 80;
  const gaugePct = Math.min(1, liveGauge / gaugeMax);
  const arcLength = 251.2; // semi-circle r=80
  const dashOffset = arcLength * (1 - gaugePct);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
        <TealActionRow
          title={isBn ? 'ইন্টারনেট স্পিড টেস্ট' : 'Internet Speed Test'}
          subtitle={isBn ? 'ডাউনলোড, আপলোড ও পিং পরীক্ষা করুন' : 'Measure download, upload & ping'}
          valueLabel={
            testingPhase === 'idle' || testingPhase === 'done'
              ? `${testDown.toFixed(1)} Mbps`
              : isBn
                ? 'চলছে...'
                : 'Testing...'
          }
          icon={<Gauge className="h-6 w-6" />}
          onClick={() => setShowSpeedPanel((v) => !v)}
          active={showSpeedPanel}
        />

        <TealActionRow
          title={isBn ? 'স্মার্ট টাওয়ার' : 'Smart Tower'}
          subtitle={
            state.smartTowerEnabled
              ? isBn
                ? 'সবচেয়ে ভালো সিগন্যালের ব্যান্ড অটো নির্বাচিত'
                : 'Auto-locks strongest LTE band'
              : isBn
                ? 'ম্যানুয়াল ব্যান্ড সিলেকশন'
                : 'Manual band selection'
          }
          icon={<Radio className="h-6 w-6" />}
          rightSlot={
            <ToggleSwitch
              checked={state.smartTowerEnabled}
              onChange={onToggleSmartTower}
              label="Smart Tower"
            />
          }
        />

        <TealActionRow
          title={isBn ? 'স্ট্যাটাস বারে শর্টকাট দেখান' : 'Show shortcuts in status bar'}
          subtitle={
            isBn
              ? 'উপরে দ্রুত ডেটা ও ব্যাটারি কন্ট্রোল পিন করুন'
              : 'Pin compact quick actions strip'
          }
          icon={<LayoutGrid className="h-6 w-6" />}
          rightSlot={
            <ToggleSwitch
              checked={state.statusBarShortcuts}
              onChange={onToggleShortcuts}
              label="Show shortcuts"
            />
          }
        />

        <TealActionRow
          title={isBn ? 'ভাষা (Language)' : 'Language'}
          valueLabel={state.language === 'bn' ? 'বাংলা' : 'English'}
          icon={<Globe className="h-6 w-6" />}
          onClick={() => onSetLanguage(state.language === 'bn' ? 'en' : 'bn')}
        />

        <TealActionRow
          title={isBn ? 'অ্যাপের থিম' : 'Appearance'}
          valueLabel={
            state.theme === 'dark'
              ? isBn
                ? 'ডার্ক মোড'
                : 'Dark'
              : isBn
                ? 'লাইট মোড'
                : 'Light'
          }
          icon={state.theme === 'dark' ? <Moon className="h-6 w-6" /> : <Sun className="h-6 w-6" />}
          onClick={() => onSetTheme(state.theme === 'dark' ? 'light' : 'dark')}
        />

        <TealActionRow
          title={isBn ? 'ব্যাকআপ ডাউনলোড' : 'Export Backup'}
          subtitle={isBn ? 'সব সেটিংস JSON ফাইলে সংরক্ষণ' : 'Save settings as JSON'}
          icon={<Download className="h-6 w-6" />}
          onClick={handleExport}
          showChevron
        />
      </div>

      {/* Restore Backup Row */}
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="inline-flex items-center gap-2 rounded-xl border border-[#0d7279]/25 bg-white px-4 py-2 text-xs font-semibold text-[#0b5c63] hover:bg-teal-50 dark:border-teal-500/30 dark:bg-[#0f1f24] dark:text-teal-300"
        >
          <Upload className="h-3.5 w-3.5" />
          {isBn ? 'ব্যাকআপ রিস্টোর করুন' : 'Restore Backup File'}
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json"
          onChange={handleImport}
          className="hidden"
        />
      </div>

      {/* Interactive Speed Test Gauge Modal */}
      <ActionModal
        open={showSpeedPanel}
        title={isBn ? 'ইন্টারনেট স্পিড টেস্ট' : 'Internet Speed Test'}
        subtitle={
          testingPhase === 'idle' || testingPhase === 'done'
            ? `${state.carrier} · ${state.activeBands.join('+')}`
            : isBn
              ? 'পরীক্ষা চলছে...'
              : 'Testing...'
        }
        onClose={() => {
          if (timerRef.current) window.clearInterval(timerRef.current);
          setTestingPhase('idle');
          setShowSpeedPanel(false);
        }}
      >
        <div className="flex flex-col items-center text-center">
            <svg viewBox="0 0 200 120" className="h-44 w-64">
              <path
                d="M 20 102 A 80 80 0 0 1 180 102"
                fill="none"
                stroke="currentColor"
                className="text-slate-200 dark:text-slate-800"
                strokeWidth="16"
                strokeLinecap="round"
              />
              <path
                d="M 20 102 A 80 80 0 0 1 180 102"
                fill="none"
                stroke="#0d7279"
                className="transition-all duration-150 dark:stroke-teal-400"
                strokeWidth="16"
                strokeLinecap="round"
                strokeDasharray={arcLength}
                strokeDashoffset={dashOffset}
              />
              <text
                x="100"
                y="84"
                textAnchor="middle"
                className="fill-slate-900 font-mono text-3xl font-bold tabular-nums dark:fill-white"
              >
                {liveGauge.toFixed(1)}
              </text>
              <text
                x="100"
                y="104"
                textAnchor="middle"
                className="fill-slate-500 text-xs font-medium dark:fill-slate-400"
              >
                Mbps · {testingPhase === 'up' ? (isBn ? 'আপলোড' : 'Upload') : testingPhase === 'ping' ? 'Ping' : (isBn ? 'ডাউনলোড' : 'Download')}
              </text>
            </svg>

            <div className="mt-2 grid w-full max-w-md grid-cols-3 divide-x divide-slate-200 rounded-2xl bg-slate-50 py-3 dark:divide-slate-700 dark:bg-slate-900/60">
              <div>
                <p className="text-[11px] text-slate-500">Ping</p>
                <p className="font-mono text-base font-bold tabular-nums text-slate-900 dark:text-slate-100">
                  {testPing} ms
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">{isBn ? 'ডাউনলোড' : 'Download'}</p>
                <p className="font-mono text-base font-bold tabular-nums text-[#0d7279] dark:text-teal-400">
                  {testDown.toFixed(1)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">{isBn ? 'আপলোড' : 'Upload'}</p>
                <p className="font-mono text-base font-bold tabular-nums text-slate-900 dark:text-slate-100">
                  {testUp.toFixed(1)}
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={testingPhase === 'ping' || testingPhase === 'down' || testingPhase === 'up'}
              onClick={startSpeedTest}
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#0d7279] px-7 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#0b5c63] disabled:opacity-60"
            >
              <Play className="h-4 w-4" />
              {testingPhase === 'idle' || testingPhase === 'done'
                ? isBn
                  ? 'স্পিড টেস্ট শুরু করুন'
                  : 'Start Speed Test'
                : isBn
                  ? 'পরীক্ষা চলছে...'
                  : 'Testing...'}
            </button>

            {state.speedTestHistory.length > 0 && (
              <div className="mt-6 w-full max-w-md border-t border-slate-100 pt-4 text-left dark:border-slate-800">
                <p className="mb-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
                  {isBn ? 'সর্বশেষ ফলাফল' : 'Recent Results'}
                </p>
                <div className="divide-y divide-slate-100 text-xs dark:divide-slate-800">
                  {state.speedTestHistory.slice(0, 4).map((rec) => (
                    <div key={rec.id} className="flex items-center justify-between py-2">
                      <span className="text-slate-500 dark:text-slate-400">{rec.timestamp}</span>
                      <span className="font-mono tabular-nums text-slate-800 dark:text-slate-200">
                        {rec.pingMs}ms · ↓{rec.downMbps} · ↑{rec.upMbps} Mbps
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
      </ActionModal>
    </div>
  );
}
