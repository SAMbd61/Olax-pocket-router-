import { useRef, useState } from 'react';
import {
  Download,
  Gauge,
  Globe,
  LayoutGrid,
  Moon,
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

  const [showSpeedPanel, setShowSpeedPanel] = useState(false);
  const latestDown = state.speedTestHistory[0]?.downMbps ?? state.speed.downMbps;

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
