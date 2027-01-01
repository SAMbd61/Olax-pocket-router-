import { useRef, useState } from 'react';
import {
  Download,
  Gauge,
  Globe,
  LayoutGrid,
  Moon,
  Network,
  Radio,
  Sun,
  Upload,
} from 'lucide-react';
import { RouterState, SpeedTestRecord } from '../types';
import { downloadJsonFile } from '../utils/formatters';
import { TealActionRow } from '../components/TealActionRow';
import { ToggleSwitch } from '../components/Controls';
import { ActionModal } from '../components/ActionModal';
import { LiveSpeedTestCard } from '../components/LiveSpeedTestCard';

interface ToolsViewProps {
  state: RouterState;
  onToggleSmartTower: (next: boolean) => void;
  onToggleShortcuts: (next: boolean) => void;
  onSetLanguage: (lang: RouterState['language']) => void;
  onSetTheme: (theme: RouterState['theme']) => void;
  onSaveGatewayIp: (ip: string, applyToRouter: boolean) => Promise<boolean>;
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
  onSaveGatewayIp,
  onSaveSpeedTest,
  onImportBackup,
  onNotify,
}: ToolsViewProps) {
  const isBn = state.language === 'bn';
  const fileRef = useRef<HTMLInputElement | null>(null);

  const [showSpeedPanel, setShowSpeedPanel] = useState(false);
  const [showIpModal, setShowIpModal] = useState(false);
  const [ipDraft, setIpDraft] = useState(state.connection.gatewayIp);
  const [applyIpToRouter, setApplyIpToRouter] = useState(true);
  const [savingIp, setSavingIp] = useState(false);
  const [ipError, setIpError] = useState('');
  const latestDown = state.speedTestHistory[0]?.downMbps ?? state.speed.downMbps;

  const ipParts = ipDraft.trim().split('.');
  const isDraftValidPrivate =
    /^(192\.168|10\.|172\.(1[6-9]|2\d|3[01]))\.\d{1,3}\.\d{1,3}$/.test(ipDraft.trim()) &&
    ipParts.length === 4 &&
    Number(ipParts[3]) >= 1 &&
    Number(ipParts[3]) <= 254;
  const previewPrefix = isDraftValidPrivate ? `${ipParts[0]}.${ipParts[1]}.${ipParts[2]}` : '';
  const previewStart = previewPrefix ? `${previewPrefix}.${Number(ipParts[3]) === 100 ? 101 : 100}` : '';
  const previewEnd = previewPrefix ? `${previewPrefix}.200` : '';

  const handleSaveIpModal = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanIp = ipDraft.trim();
    const parts = cleanIp.split('.').map(Number);
    const ipOk =
      /^(192\.168|10\.|172\.(1[6-9]|2\d|3[01]))\.\d{1,3}\.\d{1,3}$/.test(cleanIp) &&
      parts[3] >= 1 &&
      parts[3] <= 254;
    if (!ipOk) {
      setIpError(
        isBn
          ? 'সঠিক প্রাইভেট রাউটার IP দিন (যেমন 192.168.0.1 বা 192.168.8.1)।'
          : 'Enter a valid private router IP (e.g. 192.168.0.1).'
      );
      return;
    }
    setIpError('');
    setSavingIp(true);
    try {
      const ok = await onSaveGatewayIp(cleanIp, applyIpToRouter);
      if (ok) {
        setShowIpModal(false);
      }
    } finally {
      setSavingIp(false);
    }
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

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
        <TealActionRow
          title={isBn ? 'রাউটার IP Address *' : 'Router IP Address *'}
          subtitle={isBn ? 'নতুন IP বসিয়ে Save করলে সাথে সাথে চালু হবে' : 'Enter a new IP and save to switch'}
          valueLabel={state.connection.gatewayIp}
          icon={<Network className="h-6 w-6" />}
          onClick={() => {
            setIpDraft(state.connection.gatewayIp);
            setIpError('');
            setShowIpModal(true);
          }}
          showChevron
        />

        <TealActionRow
          title={isBn ? 'ইন্টারনেট স্পিড টেস্ট' : 'Internet Speed Test'}
          subtitle={isBn ? 'ডাউনলোড, আপলোড ও পিং পরীক্ষা করুন' : 'Measure download, upload & ping'}
          valueLabel={latestDown > 0 ? `${latestDown.toFixed(1)} Mbps` : '—'}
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

      {/* Router IP Address * Modal */}
      <ActionModal
        open={showIpModal}
        title={isBn ? 'রাউটার IP পরিবর্তন করুন' : 'Change Router IP Address'}
        subtitle={isBn ? 'যেমন: 192.168.0.1 বা 192.168.8.1' : 'e.g. 192.168.0.1 or 192.168.8.1'}
        onClose={() => {
          if (!savingIp) setShowIpModal(false);
        }}
      >
        <form onSubmit={(e) => void handleSaveIpModal(e)} className="space-y-4">
          <div>
            <label
              htmlFor="tools-gateway-ip"
              className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              IP Address <span className="text-rose-500">*</span>
            </label>
            <input
              id="tools-gateway-ip"
              type="text"
              inputMode="decimal"
              value={ipDraft}
              onChange={(e) => {
                setIpDraft(e.target.value);
                if (ipError) setIpError('');
              }}
              placeholder="192.168.0.1"
              autoFocus
              disabled={savingIp}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-sm font-semibold text-slate-900 focus:border-[#0d7279] focus:outline-none disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
            {isDraftValidPrivate && applyIpToRouter && (
              <p className="mt-1.5 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                DHCP: {previewStart} – {previewEnd}
              </p>
            )}
            {ipError && (
              <p className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">
                {ipError}
              </p>
            )}
          </div>
          <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-200">
            <input
              type="checkbox"
              checked={applyIpToRouter}
              onChange={(e) => setApplyIpToRouter(e.target.checked)}
              disabled={savingIp}
              className="h-4 w-4 rounded accent-[#0d7279]"
            />
            <span>
              {isBn
                ? 'রাউটারের আসল Gateway IP পরিবর্তন করুন (DHCP সহ)'
                : 'Apply to router Gateway IP (with DHCP range)'}
            </span>
          </label>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              disabled={savingIp}
              onClick={() => setShowIpModal(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {isBn ? 'বাতিল' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={savingIp}
              className="rounded-xl bg-[#0d7279] px-5 py-2 text-xs font-bold text-white hover:bg-[#0b5e64] disabled:opacity-60"
            >
              {savingIp
                ? isBn
                  ? 'পরিবর্তন হচ্ছে...'
                  : 'Applying...'
                : isBn
                  ? 'Save করুন'
                  : 'Save'}
            </button>
          </div>
        </form>
      </ActionModal>

      {/* Interactive Live Speed Test Modal */}
      <ActionModal
        open={showSpeedPanel}
        title={isBn ? 'ইন্টারনেট স্পিড টেস্ট' : 'Internet Speed Test'}
        subtitle={
          [state.carrier, state.activeBands.join('+')].filter(Boolean).join(' · ') || 'OLAX M100'
        }
        onClose={() => setShowSpeedPanel(false)}
      >
        <LiveSpeedTestCard
          compact
          state={state}
          onSaveSpeedTest={onSaveSpeedTest}
          onNotify={onNotify}
        />
      </ActionModal>
    </div>
  );
}
