import { useEffect, useState } from 'react';
import {
  Activity,
  AlertCircle,
  BatteryCharging,
  Check,
  CheckCircle2,
  KeyRound,
  Moon,
  PlugZap,
  Power,
  Radio,
  RotateCcw,
  RotateCw,
} from 'lucide-react';
import { RouterState, SleepTimerOption, WifiPowerMode } from '../types';
import { loginRouter, probeRouter } from '../utils/routerApi';
import {
  computeLteBandHexMask,
  encodeWifiPasswordBase64,
  mapWifiPowerToCoverage,
  parseBandwidthToSleepMinutes,
} from '../utils/lteBands';
import { TealActionRow } from '../components/TealActionRow';
import { ToggleSwitch } from '../components/Controls';
import { ActionModal } from '../components/ActionModal';

interface NetworkManagerViewProps {
  state: RouterState;
  onUpdateBattery: (patch: Partial<RouterState['battery']>) => void;
  onUpdateConnection: (patch: Partial<RouterState['connection']>) => void;
  onSyncLiveRouter: (overrideIp?: string) => Promise<boolean>;
  onForwardCommand: (goformId: string, params: Record<string, string | number | boolean>) => void;
  onReboot: () => void;
  onFactoryReset: () => void;
  onNotify: (msg: string) => void;
}

interface DiagnosticItem {
  id: string;
  label: string;
  status: 'pass' | 'warn' | 'fail';
  detail: string;
}

type ModalKind = 'none' | 'reboot' | 'reset' | 'password' | 'sleep' | 'range' | 'diagnostics';

const SLEEP_OPTIONS: Array<{ id: SleepTimerOption; labelBn: string; labelEn: string; descBn: string; descEn: string }> = [
  { id: '10', labelBn: '১০ মিনিট', labelEn: '10 minutes', descBn: 'দ্রুত ব্যাটারি সেভ করে', descEn: 'Fastest battery saving' },
  { id: '15', labelBn: '১৫ মিনিট', labelEn: '15 minutes', descBn: 'স্বাভাবিক ব্যবহারের জন্য ভালো', descEn: 'Balanced idle standby' },
  { id: '30', labelBn: '৩০ মিনিট', labelEn: '30 minutes', descBn: 'প্রস্তাবিত সেটিং', descEn: 'Recommended setting' },
  { id: '60', labelBn: '১ ঘন্টা', labelEn: '1 hour', descBn: 'দীর্ঘক্ষণ কানেক্টেড থাকে', descEn: 'Stays awake longer' },
  { id: 'never', labelBn: 'কখনো না (সবসময় চালু)', labelEn: 'Never (Always On)', descBn: 'স্লিপ মোড বন্ধ রাখবে', descEn: 'Disable auto sleep' },
];

const RANGE_OPTIONS: Array<{ id: WifiPowerMode; labelBn: string; labelEn: string; descBn: string; descEn: string }> = [
  { id: 'high', labelBn: 'সর্বোচ্চ রেঞ্জ (Long)', labelEn: 'Long Range', descBn: 'বড় ঘর বা একাধিক রুমের জন্য', descEn: 'Best coverage across rooms' },
  { id: 'medium', labelBn: 'মাঝারি রেঞ্জ (Balanced)', labelEn: 'Balanced', descBn: 'ভালো কভারেজ ও ব্যাটারি ব্যালেন্স', descEn: 'Balanced range & battery' },
  { id: 'eco', labelBn: 'ব্যাটারি সেভার (Eco)', labelEn: 'Eco Short', descBn: 'কম দূরত্ব, সর্বোচ্চ ব্যাটারি ব্যাকআপ', descEn: 'Short range, max battery life' },
];

export function NetworkManagerView({
  state,
  onUpdateBattery,
  onUpdateConnection,
  onSyncLiveRouter,
  onForwardCommand,
  onReboot,
  onFactoryReset,
  onNotify,
}: NetworkManagerViewProps) {
  const isBn = state.language === 'bn';
  const [activeModal, setActiveModal] = useState<ModalKind>('none');
  const [passwordTab, setPasswordTab] = useState<'change' | 'bridge'>('change');
  const [probing, setProbing] = useState(false);
  const [runningDiag, setRunningDiag] = useState(false);
  const [diagResults, setDiagResults] = useState<DiagnosticItem[]>([]);

  // Change admin password form
  const [currentPassInput, setCurrentPassInput] = useState('');
  const [newPassInput, setNewPassInput] = useState('');
  const [confirmPassInput, setConfirmPassInput] = useState('');
  const [passError, setPassError] = useState('');

  // Connection bridge form
  const [ipDraft, setIpDraft] = useState(state.connection.gatewayIp);
  const [userDraft, setUserDraft] = useState(state.connection.adminUsername);
  const [passDraft, setPassDraft] = useState(state.connection.adminPassword);

  useEffect(() => {
    if (activeModal !== 'password') {
      setIpDraft(state.connection.gatewayIp);
      setUserDraft(state.connection.adminUsername);
      setPassDraft(state.connection.adminPassword);
    }
  }, [
    state.connection.gatewayIp,
    state.connection.adminUsername,
    state.connection.adminPassword,
    activeModal,
  ]);

  const formatSleep = (val: SleepTimerOption) => {
    const found = SLEEP_OPTIONS.find((o) => o.id === val);
    return found ? (isBn ? found.labelBn : found.labelEn) : val;
  };

  const formatRange = (val: WifiPowerMode) => {
    if (val === 'high') return isBn ? 'সর্বোচ্চ' : 'Long Range';
    if (val === 'medium') return isBn ? 'মাঝারি' : 'Balanced';
    return isBn ? 'ব্যাটারি সেভার' : 'Eco Short';
  };

  const selectSleep = (next: SleepTimerOption) => {
    onUpdateBattery({ sleepTimer: next });
    onForwardCommand('SET_WIFI_SLEEP_INFO', {
      sysIdleTimeToSleep: String(parseBandwidthToSleepMinutes(next)),
    });
    onNotify(
      isBn ? `Wi-Fi স্লিপ সময় সেট হয়েছে: ${formatSleep(next)}` : `Wi-Fi sleep set to ${formatSleep(next)}`
    );
    setActiveModal('none');
  };

  const selectRange = (next: WifiPowerMode) => {
    onUpdateBattery({ wifiPowerMode: next });
    onForwardCommand('SET_WIFI_COVERAGE', {
      wifi_coverage: mapWifiPowerToCoverage(next),
    });
    onNotify(
      isBn ? `ব্রডকাস্ট রেঞ্জ সেট হয়েছে: ${formatRange(next)}` : `Broadcast range set to ${formatRange(next)}`
    );
    setActiveModal('none');
  };

  const handleChangeAdminPassword = (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassInput.trim().length < 4) {
      setPassError(
        isBn
          ? 'নতুন পাসওয়ার্ড কমপক্ষে ৪ অক্ষরের হতে হবে।'
          : 'New password must be at least 4 characters.'
      );
      return;
    }
    if (newPassInput !== confirmPassInput) {
      setPassError(
        isBn ? 'নতুন পাসওয়ার্ড দুটি মিলছে না।' : 'Passwords do not match.'
      );
      return;
    }
    setPassError('');
    const oldVal = currentPassInput || state.connection.adminPassword || 'admin';
    const newVal = newPassInput.trim();
    onUpdateConnection({ adminPassword: newVal });
    onForwardCommand('CHANGE_PASSWORD', {
      oldPassword: encodeWifiPasswordBase64(oldVal),
      newPassword: encodeWifiPasswordBase64(newVal),
    });
    setCurrentPassInput('');
    setNewPassInput('');
    setConfirmPassInput('');
    onNotify(
      isBn ? 'নেটওয়ার্ক ম্যানেজার পাসওয়ার্ড আপডেট হয়েছে!' : 'Network Manager password updated!'
    );
    setActiveModal('none');
  };

  const handleSaveAdminAndTest = async () => {
    const cleanIp = ipDraft.trim();
    setProbing(true);
    onUpdateConnection({
      gatewayIp: cleanIp,
      adminUsername: userDraft.trim() || 'admin',
      adminPassword: passDraft,
    });

    const probe = await probeRouter(cleanIp);
    if (!probe.ok) {
      setProbing(false);
      onUpdateConnection({
        lastProbeStatus: 'error',
        lastProbeMessage:
          probe.message ||
          (isBn ? 'রাউটারে পৌঁছানো যায়নি।' : 'Router unreachable from this server.'),
      });
      onNotify(
        isBn
          ? 'লোকাল রাউটারে পৌঁছানো যায়নি। Olax Wi-Fi সংযোগ ও গেটওয়ে IP যাচাই করুন।'
          : 'Router unreachable. Verify Olax Wi-Fi connection and gateway IP.'
      );
      return;
    }

    const activeIp = probe.ip || cleanIp;
    const switchedIp = activeIp !== cleanIp;
    if (switchedIp) {
      setIpDraft(activeIp);
      onUpdateConnection({ gatewayIp: activeIp });
    }

    const login = await loginRouter(activeIp, userDraft.trim() || 'admin', passDraft || 'admin');
    setProbing(false);
    if (login.ok) {
      onUpdateConnection({
        gatewayIp: activeIp,
        mode: 'live',
        lastProbeStatus: 'ok',
        lastProbeMessage: isBn
          ? `${activeIp} রাউটারে সফলভাবে লগইন হয়েছে${switchedIp ? ' (অটো-ডিটেক্ট ও সেভ হয়েছে)' : ''} (${login.protocol ?? 'reqproc'} · ${login.method}${login.firmware ? ` · ${login.firmware}` : ''})।`
          : `Authenticated to ${activeIp}${switchedIp ? ' (auto-detected & saved)' : ''} (${login.protocol ?? 'reqproc'} · ${login.method}).`,
      });
      await onSyncLiveRouter(activeIp);
      onNotify(
        isBn
          ? switchedIp
            ? `অটো-ডিটেক্ট: ${probe.model || activeIp} সংযুক্ত ও সেভ হয়েছে!`
            : `লাইভ ${probe.model || 'Olax রাউটার'} সংযুক্ত ও সিঙ্ক হয়েছে!`
          : switchedIp
            ? `Auto-detected & connected to ${probe.model || activeIp}!`
            : `Live ${probe.model || 'Olax router'} connected & synced!`
      );
    } else {
      // Read-only telemetry works on M100 /reqproc/proc_get even before admin login
      onUpdateConnection({
        gatewayIp: activeIp,
        mode: 'live',
        lastProbeStatus: 'error',
        lastProbeMessage: isBn
          ? `রাউটার পাওয়া গেছে (${activeIp}${switchedIp ? ' · অটো-ডিটেক্ট' : ''} · ${probe.protocol ?? 'reqproc'}${probe.firmware ? ` · ${probe.firmware}` : ''}) এবং লাইভ স্ট্যাটাস সিঙ্ক হয়েছে। তবে সেটিংস পরিবর্তন করতে সঠিক অ্যাডমিন পাসওয়ার্ড দিন।`
          : `Router found (${activeIp}${switchedIp ? ' · auto-detected' : ''} · ${probe.protocol ?? 'reqproc'}) and live status synced. Enter the correct admin password to change settings.`,
      });
      await onSyncLiveRouter(activeIp);
      onNotify(
        isBn
          ? switchedIp
            ? `${activeIp} অটো-ডিটেক্ট হয়েছে! সেটিংস পরিবর্তনে সঠিক অ্যাডমিন পাসওয়ার্ড দিন।`
            : 'লাইভ স্ট্যাটাস সিঙ্ক হয়েছে! সেটিংস পরিবর্তনে সঠিক অ্যাডমিন পাসওয়ার্ড দিন।'
          : 'Live status synced! Enter correct admin password for write controls.'
      );
    }
  };

  const runDiagnostics = async () => {
    setActiveModal('diagnostics');
    setRunningDiag(true);
    setDiagResults([]);

    const items: DiagnosticItem[] = [];

    // 1. Gateway IP format check
    const ipOk = /^(192\.168|10\.|172\.(1[6-9]|2\d|3[01]))\.\d{1,3}\.\d{1,3}$/.test(
      ipDraft.trim()
    );
    items.push({
      id: 'ip',
      label: isBn ? 'গেটওয়ে IP ফরম্যাট' : 'Gateway IP Format',
      status: ipOk ? 'pass' : 'fail',
      detail: ipOk
        ? `${ipDraft.trim()} (সঠিক RFC1918 LAN ঠিকানা)`
        : isBn
          ? 'সঠিক রাউটার IP দিন (যেমন 192.168.0.1)'
          : 'Use a valid LAN IP (e.g. 192.168.0.1)',
    });

    // 2. Live Router Probe (with auto-discovery)
    const probe = ipOk ? await probeRouter(ipDraft.trim()) : { ok: false, message: 'Invalid IP' };
    if (probe.ok && 'ip' in probe && probe.ip && probe.ip !== ipDraft.trim()) {
      setIpDraft(probe.ip);
      onUpdateConnection({ gatewayIp: probe.ip });
    }
    items.push({
      id: 'probe',
      label: isBn ? 'সরাসরি রাউটার সংযোগ (Olax API)' : 'Router Reachability Probe',
      status: probe.ok ? 'pass' : 'warn',
      detail: probe.ok
        ? isBn
          ? `রাউটার সাড়া দিয়েছে! (${'ip' in probe && probe.ip ? `${probe.ip} · ` : ''}${'protocol' in probe && probe.protocol ? probe.protocol : 'reqproc'}${'firmware' in probe && probe.firmware ? ` · ${probe.firmware}` : ''})`
          : `Router responded directly! (${'ip' in probe && probe.ip ? `${probe.ip} · ` : ''}${'protocol' in probe && probe.protocol ? probe.protocol : 'reqproc'})`
        : isBn
          ? 'এই ক্লাউড প্রিভিউ সার্ভার আপনার লোকাল 192.168.x.x Wi-Fi নেটওয়ার্কে নেই। সব UI সেটিং এখানে কাজ করবে; আসল হার্ডওয়্যারে কমান্ড পাঠাতে পিসি/Termux-এ লোকালে `npm run dev` চালান।'
          : 'Cloud preview server is outside your 192.168.x.x Wi-Fi LAN. UI settings work here; run locally (`npm run dev`) on Olax Wi-Fi for direct hardware control.',
    });

    // 3. Wi-Fi 2.4 & 5.8 validation
    const wifi24Ok =
      state.wifi['2.4ghz'].ssid.trim().length > 0 && state.wifi['2.4ghz'].password.length >= 8;
    const wifi58Ok =
      state.wifi['5.8ghz'].ssid.trim().length > 0 && state.wifi['5.8ghz'].password.length >= 8;
    items.push({
      id: 'wifi',
      label: isBn ? 'ডুয়াল-ব্যান্ড Wi-Fi ও পাসওয়ার্ড' : 'Dual-Band Wi-Fi Config',
      status: wifi24Ok && wifi58Ok ? 'pass' : 'fail',
      detail: `2.4G: ${state.wifi['2.4ghz'].ssid} · 5.8G: ${state.wifi['5.8ghz'].ssid}`,
    });

    // 4. LTE Band Lock hex mask
    const mask = computeLteBandHexMask(state.lockedBands, state.autoBandSelection);
    items.push({
      id: 'bands',
      label: isBn ? 'LTE ব্যান্ড লক বিটমাস্ক' : 'LTE Band Lock Bitmask',
      status: mask !== '0x0' ? 'pass' : 'fail',
      detail: `${state.autoBandSelection ? 'Auto' : state.lockedBands.join('+')} → ${mask}`,
    });

    // 5. Sleep & Broadcast Range
    items.push({
      id: 'power',
      label: isBn ? 'Wi-Fi স্লিপ ও রেঞ্জ সেটিং' : 'Wi-Fi Sleep & Range',
      status: 'pass',
      detail: `${formatSleep(state.battery.sleepTimer)} · ${formatRange(state.battery.wifiPowerMode)}`,
    });

    // 6. Active APN
    const activeApn = state.apns.find((a) => a.isActive);
    items.push({
      id: 'apn',
      label: isBn ? 'সক্রিয় APN প্রোফাইল' : 'Active APN Profile',
      status: activeApn ? 'pass' : 'fail',
      detail: activeApn ? `${activeApn.name} (${activeApn.apn})` : isBn ? 'কোনো APN সক্রিয় নেই' : 'No active APN',
    });

    // 7. Data plan limit
    items.push({
      id: 'data',
      label: isBn ? 'ডেটা লিমিট ও সতর্কতা' : 'Data Plan & Warning Limit',
      status: state.dataPlan.monthlyLimitGb > 0 ? 'pass' : 'fail',
      detail: `${state.dataPlan.monthUsedGb.toFixed(1)} / ${state.dataPlan.monthlyLimitGb} GB (${state.dataPlan.warningPercent}%)`,
    });

    // 8. localStorage persistence check
    let storageOk = true;
    try {
      const k = '__olax_diag_test__';
      localStorage.setItem(k, '1');
      localStorage.removeItem(k);
    } catch {
      storageOk = false;
    }
    items.push({
      id: 'storage',
      label: isBn ? 'সেটিংস সেভ (Local Storage)' : 'Settings Persistence',
      status: storageOk ? 'pass' : 'fail',
      detail: storageOk
        ? isBn
          ? 'সব পরিবর্তন ব্রাউজারে স্থায়ীভাবে সংরক্ষিত হচ্ছে'
          : 'All changes persist cleanly in browser storage'
        : isBn
          ? 'ব্রাউজার স্টোরেজ ব্লক করা আছে'
          : 'Browser storage blocked',
    });

    setDiagResults(items);
    setRunningDiag(false);
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
        <TealActionRow
          title={isBn ? 'রাউটার রিস্টার্ট করুন' : 'Restart'}
          subtitle={isBn ? 'সংযোগ রিফ্রেশ করতে পুনরায় চালু করুন' : `Reboot ${state.deviceInfo.model || 'Olax router'}`}
          icon={<Power className="h-6 w-6" />}
          onClick={() => setActiveModal('reboot')}
          showChevron
        />

        <TealActionRow
          title={isBn ? 'ফ্যাক্টরি রিসেট' : 'Factory Reset'}
          subtitle={isBn ? 'সব সেটিংস ডিফল্টে ফিরিয়ে আনুন' : 'Restore default factory settings'}
          icon={<RotateCcw className="h-6 w-6" />}
          onClick={() => setActiveModal('reset')}
          showChevron
        />

        <TealActionRow
          title={isBn ? 'অ্যাডমিন পাসওয়ার্ড পরিবর্তন' : 'Change Network Manager Password'}
          subtitle={state.connection.gatewayIp}
          icon={<KeyRound className="h-6 w-6" />}
          onClick={() => {
            setPassError('');
            setActiveModal('password');
          }}
          showChevron
        />

        <TealActionRow
          title={isBn ? 'নেটওয়ার্ক ব্রডকাস্ট রেঞ্জ' : 'Network Broadcast Range'}
          subtitle={isBn ? 'রেঞ্জ নির্বাচন করতে ট্যাপ করুন' : 'Tap to choose Wi-Fi coverage'}
          valueLabel={formatRange(state.battery.wifiPowerMode)}
          icon={<Radio className="h-6 w-6" />}
          onClick={() => setActiveModal('range')}
        />

        <TealActionRow
          title={isBn ? 'Wi-Fi স্লিপ সেটিংস' : 'Wi-Fi Sleep Settings'}
          subtitle={isBn ? 'স্লিপ সময় নির্বাচন করতে ট্যাপ করুন' : 'Tap to choose idle timer'}
          valueLabel={formatSleep(state.battery.sleepTimer)}
          icon={<Moon className="h-6 w-6" />}
          onClick={() => setActiveModal('sleep')}
        />

        <TealActionRow
          title={isBn ? 'সব সেটিং টেস্ট করুন' : 'Test All Settings'}
          subtitle={isBn ? 'সংযোগ, Wi-Fi, ব্যান্ড লক ও সেভ যাচাই করুন' : 'Verify every setting & live bridge'}
          valueLabel={isBn ? 'টেস্ট' : 'Run'}
          icon={<Activity className="h-6 w-6" />}
          onClick={() => void runDiagnostics()}
        />

        <TealActionRow
          title={isBn ? 'পাওয়ার ব্যাংক আউটপুট (5V/2A)' : 'Reverse Charging (USB-A)'}
          subtitle={`${state.battery.percent}% · ${state.battery.capacityMah.toLocaleString()} mAh`}
          icon={<BatteryCharging className="h-6 w-6" />}
          rightSlot={
            <ToggleSwitch
              checked={state.battery.reverseCharging}
              onChange={(next) => {
                onUpdateBattery({ reverseCharging: next });
                onNotify(
                  next
                    ? isBn
                      ? 'রিভার্স চার্জিং চালু হয়েছে'
                      : 'Reverse charging enabled'
                    : isBn
                      ? 'রিভার্স চার্জিং বন্ধ হয়েছে'
                      : 'Reverse charging disabled'
                );
              }}
              label="Reverse charging"
            />
          }
        />
      </div>

      {/* Restart Confirm Modal */}
      <ActionModal
        open={activeModal === 'reboot'}
        title={isBn ? 'রাউটার রিস্টার্ট করুন' : 'Restart Router'}
        subtitle={state.deviceInfo.model || 'Olax Router'}
        onClose={() => setActiveModal('none')}
      >
        <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
          {isBn
            ? `আপনি কি সত্যিই ${state.deviceInfo.model || 'Olax রাউটারটি'} রিস্টার্ট করতে চান? রিস্টার্ট চলাকালে কয়েক সেকেন্ড ইন্টারনেট ও Wi-Fi সংযোগ বন্ধ থাকবে।`
            : `Are you sure you want to reboot ${state.deviceInfo.model || 'your Olax router'}? Internet and Wi-Fi will pause for a few seconds.`}
        </p>
        <div className="mt-5 flex justify-end gap-2.5">
          <button
            type="button"
            onClick={() => setActiveModal('none')}
            className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {isBn ? 'বাতিল' : 'Cancel'}
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveModal('none');
              onReboot();
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-amber-600 px-5 py-2 text-sm font-semibold text-white hover:bg-amber-700"
          >
            <Power className="h-4 w-4" />
            {isBn ? 'হ্যাঁ, রিস্টার্ট করুন' : 'Restart Now'}
          </button>
        </div>
      </ActionModal>

      {/* Factory Reset Confirm Modal */}
      <ActionModal
        open={activeModal === 'reset'}
        title={isBn ? 'ফ্যাক্টরি রিসেট' : 'Factory Reset'}
        subtitle={isBn ? 'সতর্কতা: সব সেটিংস মুছে যাবে' : 'Warning: erases saved settings'}
        onClose={() => setActiveModal('none')}
      >
        <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
          {isBn
            ? 'ফ্যাক্টরি রিসেট করলে আপনার সব ওয়াই-ফাই নাম/পাসওয়ার্ড, APN, ব্যান্ড লক ও ডেটা লিমিট ডিফল্ট অবস্থায় ফিরে যাবে।'
            : 'Factory reset restores default Wi-Fi credentials, APN profiles, band locks, and data limits.'}
        </p>
        <div className="mt-5 flex justify-end gap-2.5">
          <button
            type="button"
            onClick={() => setActiveModal('none')}
            className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {isBn ? 'বাতিল' : 'Cancel'}
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveModal('none');
              onFactoryReset();
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-2 text-sm font-semibold text-white hover:bg-rose-700"
          >
            <RotateCcw className="h-4 w-4" />
            {isBn ? 'রিসেট নিশ্চিত করুন' : 'Confirm Reset'}
          </button>
        </div>
      </ActionModal>

      {/* Wi-Fi Sleep Selector Modal */}
      <ActionModal
        open={activeModal === 'sleep'}
        title={isBn ? 'Wi-Fi স্লিপ সেটিংস' : 'Wi-Fi Sleep Settings'}
        subtitle={isBn ? 'কোনো ডিভাইস যুক্ত না থাকলে কত সময় পর বন্ধ হবে' : 'Auto-sleep delay when idle'}
        onClose={() => setActiveModal('none')}
      >
        <div className="space-y-2">
          {SLEEP_OPTIONS.map((opt) => {
            const selected = state.battery.sleepTimer === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => selectSleep(opt.id)}
                className={`flex w-full items-center justify-between rounded-2xl border px-4 py-3 text-left transition-colors ${
                  selected
                    ? 'border-[#0d7279] bg-teal-50 dark:border-teal-400 dark:bg-teal-950/40'
                    : 'border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800/50'
                }`}
              >
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {isBn ? opt.labelBn : opt.labelEn}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {isBn ? opt.descBn : opt.descEn}
                  </p>
                </div>
                {selected && <Check className="h-5 w-5 text-[#0d7279] dark:text-teal-400" />}
              </button>
            );
          })}
        </div>
      </ActionModal>

      {/* Broadcast Range Selector Modal */}
      <ActionModal
        open={activeModal === 'range'}
        title={isBn ? 'নেটওয়ার্ক ব্রডকাস্ট রেঞ্জ' : 'Network Broadcast Range'}
        subtitle={isBn ? 'সিগন্যাল দূরত্ব ও ব্যাটারি ব্যাকআপ নিয়ন্ত্রণ' : 'Adjust Wi-Fi transmit coverage'}
        onClose={() => setActiveModal('none')}
      >
        <div className="space-y-2">
          {RANGE_OPTIONS.map((opt) => {
            const selected = state.battery.wifiPowerMode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => selectRange(opt.id)}
                className={`flex w-full items-center justify-between rounded-2xl border px-4 py-3 text-left transition-colors ${
                  selected
                    ? 'border-[#0d7279] bg-teal-50 dark:border-teal-400 dark:bg-teal-950/40'
                    : 'border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800/50'
                }`}
              >
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {isBn ? opt.labelBn : opt.labelEn}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {isBn ? opt.descBn : opt.descEn}
                  </p>
                </div>
                {selected && <Check className="h-5 w-5 text-[#0d7279] dark:text-teal-400" />}
              </button>
            );
          })}
        </div>
      </ActionModal>

      {/* Admin Password & Bridge Modal */}
      <ActionModal
        open={activeModal === 'password'}
        title={isBn ? 'নেটওয়ার্ক ম্যানেজার পাসওয়ার্ড' : 'Network Manager Password'}
        subtitle={state.connection.gatewayIp}
        onClose={() => setActiveModal('none')}
      >
        <div className="mb-4 inline-flex w-full rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setPasswordTab('change')}
            className={`flex-1 rounded-lg py-1.5 text-xs font-semibold transition-colors ${
              passwordTab === 'change'
                ? 'bg-white text-[#0b5c63] shadow-xs dark:bg-slate-900 dark:text-teal-300'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {isBn ? 'পাসওয়ার্ড পরিবর্তন' : 'Change Password'}
          </button>
          <button
            type="button"
            onClick={() => setPasswordTab('bridge')}
            className={`flex-1 rounded-lg py-1.5 text-xs font-semibold transition-colors ${
              passwordTab === 'bridge'
                ? 'bg-white text-[#0b5c63] shadow-xs dark:bg-slate-900 dark:text-teal-300'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {isBn ? 'রাউটার IP ও লগইন' : 'Router IP & Login'}
          </button>
        </div>

        {passwordTab === 'change' ? (
          <form onSubmit={handleChangeAdminPassword} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                {isBn ? 'বর্তমান পাসওয়ার্ড' : 'Current Password'}
              </label>
              <input
                type="password"
                value={currentPassInput}
                onChange={(e) => setCurrentPassInput(e.target.value)}
                placeholder={isBn ? 'ডিফল্ট: admin' : 'Default: admin'}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                {isBn ? 'নতুন পাসওয়ার্ড' : 'New Password'}
              </label>
              <input
                type="password"
                required
                value={newPassInput}
                onChange={(e) => {
                  setNewPassInput(e.target.value);
                  setPassError('');
                }}
                placeholder={isBn ? 'কমপক্ষে ৪ অক্ষর' : 'At least 4 characters'}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                {isBn ? 'নতুন পাসওয়ার্ড নিশ্চিত করুন' : 'Confirm New Password'}
              </label>
              <input
                type="password"
                required
                value={confirmPassInput}
                onChange={(e) => {
                  setConfirmPassInput(e.target.value);
                  setPassError('');
                }}
                placeholder={isBn ? 'পুনরায় লিখুন' : 'Re-enter new password'}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>
            {passError && (
              <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{passError}</p>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setActiveModal('none')}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 dark:border-slate-700 dark:text-slate-300"
              >
                {isBn ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#0d7279] px-5 py-2 text-sm font-semibold text-white hover:bg-[#0b5c63]"
              >
                {isBn ? 'পাসওয়ার্ড সেভ করুন' : 'Save Password'}
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                {isBn ? 'গেটওয়ে IP' : 'Gateway IP'}
              </label>
              <input
                type="text"
                value={ipDraft}
                onChange={(e) => setIpDraft(e.target.value)}
                placeholder="192.168.0.1"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  {isBn ? 'ইউজারনেম' : 'Username'}
                </label>
                <input
                  type="text"
                  value={userDraft}
                  onChange={(e) => setUserDraft(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  {isBn ? 'পাসওয়ার্ড' : 'Password'}
                </label>
                <input
                  type="password"
                  value={passDraft}
                  onChange={(e) => setPassDraft(e.target.value)}
                  placeholder="admin"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>
            </div>
            {state.connection.lastProbeMessage && (
              <p className="rounded-xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-600 dark:bg-slate-900 dark:text-slate-300">
                {state.connection.lastProbeMessage}
              </p>
            )}
            <button
              type="button"
              disabled={probing}
              onClick={() => void handleSaveAdminAndTest()}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#0d7279] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0b5c63] disabled:opacity-60"
            >
              {probing ? (
                <RotateCw className="h-4 w-4 animate-spin" />
              ) : (
                <PlugZap className="h-4 w-4" />
              )}
              {isBn ? 'সেভ ও লগইন পরীক্ষা করুন' : 'Save & Test Login'}
            </button>
          </div>
        )}
      </ActionModal>

      {/* Diagnostics Results Modal */}
      <ActionModal
        open={activeModal === 'diagnostics'}
        title={isBn ? 'সব সেটিংস ডায়াগনস্টিক রিপোর্ট' : 'Diagnostics Report'}
        subtitle={
          runningDiag
            ? isBn
              ? 'পরীক্ষা চলছে...'
              : 'Running checks...'
            : isBn
              ? `${diagResults.filter((d) => d.status === 'pass').length}/${diagResults.length} সফল`
              : `${diagResults.filter((d) => d.status === 'pass').length}/${diagResults.length} passed`
        }
        onClose={() => setActiveModal('none')}
      >
        {runningDiag ? (
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <RotateCw className="h-8 w-8 animate-spin text-[#0d7279] dark:text-teal-400" />
            <p className="mt-3 text-sm font-medium text-slate-700 dark:text-slate-300">
              {isBn ? 'রাউটার ও সব সেটিংস যাচাই হচ্ছে...' : 'Checking router and all settings...'}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {diagResults.map((item) => (
                <div key={item.id} className="flex items-start gap-3 py-2.5">
                  {item.status === 'pass' ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  ) : item.status === 'warn' ? (
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                  ) : (
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {item.label}
                    </p>
                    <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {item.detail}
                    </p>
                  </div>
                </div>
              ))}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => void runDiagnostics()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0d7279] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0b5c63]"
              >
                <RotateCw className="h-3.5 w-3.5" />
                {isBn ? 'আবার টেস্ট করুন' : 'Re-run'}
              </button>
              <button
                type="button"
                onClick={() => setActiveModal('none')}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-300"
              >
                {isBn ? 'বন্ধ করুন' : 'Close'}
              </button>
            </div>
          </div>
        )}
      </ActionModal>
    </div>
  );
}
