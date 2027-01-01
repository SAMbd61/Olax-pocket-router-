import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BatteryCharging,
  ChevronDown,
  Info,
  MessageSquareText,
  Power,
  PowerOff,
  Radio,
  RotateCcw,
  RotateCw,
  Router,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Users,
  Wifi,
  WifiOff,
  Zap,
} from 'lucide-react';
import { NavTab, RouterState, SpeedTestRecord } from '../types';
import { SignalBars } from '../components/Controls';
import { LiveSpeedTestCard } from '../components/LiveSpeedTestCard';
import { ActionModal } from '../components/ActionModal';

interface HomeHubViewProps {
  state: RouterState;
  onNavigate: (tab: NavTab) => void;
  onToggleData: (next: boolean) => void;
  onToggleReverseCharging: (next: boolean) => void;
  onSaveSpeedTest: (record: SpeedTestRecord) => void;
  onNotify: (msg: string) => void;
  onReboot: () => void;
  onFactoryReset: () => void;
  onPowerOff: () => void;
  onConnectLive?: () => void;
}

export function HomeHubView({
  state,
  onNavigate,
  onToggleData,
  onToggleReverseCharging,
  onSaveSpeedTest,
  onNotify,
  onReboot,
  onFactoryReset,
  onPowerOff,
  onConnectLive,
}: HomeHubViewProps) {
  const isBn = state.language === 'bn';
  const [powerModalOpen, setPowerModalOpen] = useState(false);
  const [confirmAction, setConfirmAction] = useState<'none' | 'reboot' | 'reset' | 'poweroff'>('none');

  const activeDevicesCount = state.devices.filter((d) => !d.blocked).length;
  const unreadSmsCount = state.sms.filter((m) => m.folder === 'inbox' && !m.read).length;

  const serviceTiles: Array<{
    id: NavTab;
    labelBn: string;
    labelEn: string;
    subBn: string;
    subEn: string;
    icon: typeof Router;
    animClass: string;
    rgbClass: string;
    hasRipple?: boolean;
    badge?: string;
  }> = [
    {
      id: 'network_manager',
      labelBn: 'নেটওয়ার্ক ম্যানেজার',
      labelEn: 'Network Manager',
      subBn: 'রেঞ্জ ও স্লিপ',
      subEn: 'Range & sleep',
      icon: Router,
      animClass: 'olax-anim-pop-tilt',
      rgbClass: 'olax-rgb-1',
    },
    {
      id: 'wifi',
      labelBn: 'ওয়াই-ফাই সেটিংস',
      labelEn: 'Wi-Fi Settings',
      subBn: 'নাম ও QR',
      subEn: 'Name & QR',
      icon: Wifi,
      animClass: 'olax-anim-pop-tilt-slow',
      rgbClass: 'olax-rgb-2',
      hasRipple: true,
    },
    {
      id: 'controls',
      labelBn: 'কন্ট্রোল ও লিমিট',
      labelEn: 'Controls',
      subBn: `${activeDevicesCount}/${Math.min(10, state.wifi['2.4ghz'].maxUsers || 10)} যুক্ত`,
      subEn: `${activeDevicesCount}/${Math.min(10, state.wifi['2.4ghz'].maxUsers || 10)} linked`,
      icon: SlidersHorizontal,
      animClass: 'olax-anim-pop-tilt',
      rgbClass: 'olax-rgb-3',
    },
    {
      id: 'info',
      labelBn: 'ডিভাইস তথ্য',
      labelEn: 'Information',
      subBn: state.deviceInfo.model,
      subEn: state.deviceInfo.model,
      icon: Info,
      animClass: 'olax-anim-pop-tilt-slow',
      rgbClass: 'olax-rgb-4',
    },
    {
      id: 'sms',
      labelBn: 'ব্যালেন্স ও SMS',
      labelEn: 'SMS & USSD',
      subBn: 'ইনবক্স',
      subEn: 'Inbox',
      icon: MessageSquareText,
      animClass: 'olax-anim-pop-tilt',
      rgbClass: 'olax-rgb-5',
      badge: unreadSmsCount > 0 ? String(unreadSmsCount) : undefined,
    },
    {
      id: 'tools',
      labelBn: 'টুলস',
      labelEn: 'Tools',
      subBn: 'থিম ও ব্যাকআপ',
      subEn: 'Theme & backup',
      icon: Settings,
      animClass: 'olax-anim-pop-tilt-slow',
      rgbClass: 'olax-rgb-6',
    },
  ];

  return (
    <div className="space-y-5">
      {/* Compact Live Hardware Status Strip */}
      <section className="olax-rgb-surface flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3">
        <div className="flex items-center gap-3">
          {/* Battery pill indicator */}
          <button
            type="button"
            onClick={() => onToggleReverseCharging(!state.battery.reverseCharging)}
            title={
              isBn
                ? 'পাওয়ার ব্যাংক রিভার্স চার্জিং চালু/বন্ধ করতে ট্যাপ করুন'
                : 'Tap to toggle USB-A reverse charging'
            }
            className="flex items-center gap-2 rounded-xl px-2 py-1 transition-colors hover:bg-teal-50 dark:hover:bg-teal-950/50"
          >
            <span className="font-mono text-sm font-bold tabular-nums text-[#0b5e64] dark:text-teal-300">
              {state.battery.percent}%
            </span>
            <div className="relative flex h-5 w-10 items-center rounded-md border-2 border-[#0b5e64] p-0.5 dark:border-teal-400">
              <div
                className={`h-full rounded-[2px] transition-all ${
                  state.battery.percent <= 20
                    ? 'bg-rose-500'
                    : 'bg-[#0d7279] dark:bg-teal-400'
                }`}
                style={{ width: `${Math.max(6, state.battery.percent)}%` }}
              />
              <span className="absolute -right-1.5 h-2.5 w-1 rounded-r-sm bg-[#0b5e64] dark:bg-teal-400" />
            </div>
            {state.battery.reverseCharging ? (
              <Zap className="h-4 w-4 text-amber-500" />
            ) : (
              <BatteryCharging className="h-4 w-4 text-slate-400" />
            )}
          </button>

          {/* Data mute / active indicator */}
          <button
            type="button"
            onClick={() => onToggleData(!state.mobileDataEnabled)}
            aria-label={isBn ? 'মোবাইল ডেটা চালু বা বন্ধ' : 'Toggle mobile data'}
            className={`flex h-9 w-9 items-center justify-center rounded-full border transition-colors ${
              state.mobileDataEnabled
                ? 'border-teal-200 bg-teal-50 text-[#0b6d74] dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-300'
                : 'border-rose-200 bg-rose-50 text-rose-600 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-400'
            }`}
          >
            {state.mobileDataEnabled ? (
              <Wifi className="h-4 w-4" />
            ) : (
              <WifiOff className="h-4 w-4" />
            )}
          </button>

          <SignalBars bars={state.signal.bars} active={state.mobileDataEnabled} />
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('network')}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#0d7279]/35 bg-teal-50 px-3 py-1 font-mono text-xs font-semibold text-[#0b5e64] transition-colors hover:bg-teal-100 dark:border-teal-500/40 dark:bg-teal-950/60 dark:text-teal-300"
          >
            <Radio className="h-3.5 w-3.5" />
            {state.activeBands.length > 0 ? state.activeBands.join('+') : '—'}
          </button>

          <button
            type="button"
            onClick={() => onNavigate('sms')}
            className="rounded-full border border-[#0d7279]/35 bg-white px-3.5 py-1 text-xs font-semibold text-[#0b5e64] transition-colors hover:bg-teal-50 dark:border-teal-500/40 dark:bg-[#0b181c] dark:text-teal-200"
          >
            {state.carrier || '—'}
          </button>
        </div>
      </section>

      {/* Compact Hero Status Card (no router image) */}
      <section className="olax-teal-card relative overflow-hidden rounded-3xl text-white">
        <div className="flex flex-col justify-between gap-5 p-6 sm:p-7">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-xs font-medium text-teal-100/90">
                {state.networkType} ·{' '}
                {state.connection.lastProbeStatus === 'ok'
                  ? isBn
                    ? 'লাইভ সংযোগ'
                    : 'Live Connected'
                  : isBn
                    ? 'সংযোগ হয়নি'
                    : 'Not Connected'}{' '}
                · {state.connection.gatewayIp}
              </p>
              {state.connection.lastProbeStatus !== 'ok' && onConnectLive && (
                <button
                  type="button"
                  onClick={onConnectLive}
                  className="rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-semibold text-white transition-colors hover:bg-white/30"
                >
                  {isBn ? 'পুনরায় সংযোগ' : 'Retry Connect'}
                </button>
              )}
            </div>
            <h2 className="mt-1.5 text-balance font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
              {state.connection.lastProbeStatus !== 'ok'
                ? isBn
                  ? `${state.deviceInfo.model || 'Olax Router'} সংযোগের অপেক্ষায়`
                  : `Waiting for ${state.deviceInfo.model || 'Olax Router'}`
                : state.mobileDataEnabled
                  ? isBn
                    ? `${state.deviceInfo.model || 'Olax Router'} চালু ও সংযুক্ত আছে`
                    : `${state.deviceInfo.model || 'Olax Router'} is Online & Connected`
                  : isBn
                    ? 'মোবাইল ডেটা সাময়িক বন্ধ'
                    : 'Mobile Data is Paused'}
            </h2>
            <p className="mt-1.5 text-sm text-teal-50/90">
              {state.dataPlan.monthUsedGb > state.dataPlan.monthlyLimitGb
                ? isBn
                  ? `মোট ব্যবহৃত ${state.dataPlan.monthUsedGb.toFixed(1)} GB · ${activeDevicesCount}টি ডিভাইস সক্রিয়`
                  : `${state.dataPlan.monthUsedGb.toFixed(1)} GB used · ${activeDevicesCount} active devices`
                : isBn
                  ? `বাকি ডেটা ${(Math.max(0, state.dataPlan.monthlyLimitGb - state.dataPlan.monthUsedGb)).toFixed(1)} GB · ${activeDevicesCount}টি ডিভাইস সক্রিয়`
                  : `${(Math.max(0, state.dataPlan.monthlyLimitGb - state.dataPlan.monthUsedGb)).toFixed(1)} GB remaining · ${activeDevicesCount} active devices`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 border-t border-white/15 pt-4">
            <div className="flex items-center gap-2">
              <ArrowDown className="h-4 w-4 text-teal-200" />
              <span className="font-mono text-lg font-bold tabular-nums">
                {state.mobileDataEnabled ? state.speed.downMbps.toFixed(1) : '0.0'}
              </span>
              <span className="text-xs text-teal-100">Mbps</span>
            </div>
            <div className="flex items-center gap-2">
              <ArrowUp className="h-4 w-4 text-teal-200" />
              <span className="font-mono text-lg font-bold tabular-nums">
                {state.mobileDataEnabled ? state.speed.upMbps.toFixed(1) : '0.0'}
              </span>
              <span className="text-xs text-teal-100">Mbps</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setConfirmAction('none');
                setPowerModalOpen(true);
              }}
              className="ml-auto inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-white px-4 py-2 text-xs font-bold text-indigo-800 shadow-sm transition-transform duration-200 hover:-translate-y-0.5 hover:scale-105 hover:rotate-1 active:scale-95 sm:text-sm"
            >
              <Power className="olax-anim-pop-tilt h-4 w-4 text-pink-600" />
              <span>{isBn ? 'পাওয়ার' : 'Power'}</span>
              <ChevronDown className="h-4 w-4 opacity-70" />
            </button>
          </div>
        </div>
      </section>

      {/* Always-visible Real Live Speed Test on the 1st / Home Page */}
      <LiveSpeedTestCard
        state={state}
        onSaveSpeedTest={onSaveSpeedTest}
        onNotify={onNotify}
      />

      {/* Compact Animated Icon Service Grid (3x2 mobile, 6x1 desktop) */}
      <section className="olax-rgb-surface grid grid-cols-3 gap-x-2.5 gap-y-4 rounded-3xl px-3 py-4 sm:gap-4 sm:px-5 sm:py-5 md:grid-cols-6">
        {serviceTiles.map((tile, idx) => {
          const Icon = tile.icon;
          return (
            <button
              key={tile.id}
              type="button"
              onClick={() => onNavigate(tile.id)}
              className="group flex flex-col items-center text-center focus-visible:outline-none"
            >
              <div
                className={`olax-rgb-tile ${tile.rgbClass} relative flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl border border-white/55 text-white transition-transform duration-200 group-hover:-translate-y-1 group-hover:scale-110 group-hover:rotate-3 group-active:scale-95 sm:h-[72px] sm:w-[72px]`}
              >
                {tile.hasRipple && (
                  <span className="olax-wifi-ripple pointer-events-none absolute h-10 w-10 rounded-full border border-white/60" />
                )}
                {tile.badge && (
                  <span className="absolute right-1.5 top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-white px-1 font-mono text-[10px] font-bold leading-none text-indigo-800 shadow-sm">
                    {tile.badge}
                  </span>
                )}
                <Icon
                  className={`relative z-10 h-7 w-7 stroke-[1.9] text-white sm:h-8 sm:w-8 ${tile.animClass}`}
                  style={{ animationDelay: `${idx * -0.45}s` }}
                />
              </div>
              <span className="mt-2 line-clamp-1 text-xs font-semibold leading-tight text-slate-800 dark:text-slate-100">
                {isBn ? tile.labelBn : tile.labelEn}
              </span>
              <span className="mt-0.5 line-clamp-1 text-[10px] leading-tight text-slate-500 dark:text-slate-400">
                {isBn ? tile.subBn : tile.subEn}
              </span>
            </button>
          );
        })}
      </section>

      {/* Subtle quick jump row on wide viewports */}
      <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => onNavigate('devices')}
          className="olax-rgb-surface group flex items-center justify-between rounded-2xl px-4 py-3 text-left transition-transform duration-200 hover:-translate-y-0.5 hover:scale-[1.01] hover:rotate-[0.4deg] active:scale-[0.98]"
        >
          <span className="flex items-center gap-3">
            <Users className="olax-anim-pop-tilt h-5 w-5 text-pink-600 dark:text-pink-400" />
            <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">
              {isBn ? 'সংযুক্ত ডিভাইস তালিকা' : 'Connected Devices'}
            </span>
          </span>
          <span className="font-mono text-xs font-bold tabular-nums text-indigo-700 dark:text-cyan-300">
            {activeDevicesCount} / {Math.min(10, state.wifi['2.4ghz'].maxUsers || 10)}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('network')}
          className="olax-rgb-surface group flex items-center justify-between rounded-2xl px-4 py-3 text-left transition-transform duration-200 hover:-translate-y-0.5 hover:scale-[1.01] hover:-rotate-[0.4deg] active:scale-[0.98]"
        >
          <span className="flex items-center gap-3">
            <ShieldCheck className="olax-anim-pop-tilt-slow h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">
              {isBn ? 'LTE ব্যান্ড লক ও APN' : 'LTE Band Lock & APN'}
            </span>
          </span>
          <span className="font-mono text-xs font-bold tabular-nums text-indigo-700 dark:text-cyan-300">
            {state.activeBands.length > 0 ? state.activeBands.join(' + ') : '—'}
          </span>
        </button>
      </div>

      {/* Single Power Menu Modal: Reboot, Reset, Power off */}
      <ActionModal
        open={powerModalOpen}
        title={
          confirmAction === 'reboot'
            ? isBn
              ? 'রাউটার Reboot করবেন?'
              : 'Reboot Router?'
            : confirmAction === 'reset'
              ? isBn
                ? 'ফ্যাক্টরি Reset করবেন?'
                : 'Factory Reset Router?'
              : confirmAction === 'poweroff'
                ? isBn
                  ? 'রাউটার Power off করবেন?'
                  : 'Power Off Router?'
                : isBn
                  ? 'পাওয়ার অপশন'
                  : 'Power Options'
        }
        subtitle={state.deviceInfo.model || 'Olax Router'}
        onClose={() => {
          setPowerModalOpen(false);
          setConfirmAction('none');
        }}
      >
        {confirmAction === 'none' ? (
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => setConfirmAction('reboot')}
              className="flex w-full items-center gap-3.5 rounded-2xl border border-slate-200 bg-white px-4 py-3.5 text-left transition-colors hover:border-[#0d7279] hover:bg-teal-50/50 dark:border-slate-700 dark:bg-slate-900/50 dark:hover:border-teal-500 dark:hover:bg-teal-950/30"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400">
                <RotateCw className="h-5 w-5" />
              </span>
              <div>
                <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Reboot
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {isBn ? 'রাউটার পুনরায় চালু করুন' : 'Restart the router'}
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setConfirmAction('reset')}
              className="flex w-full items-center gap-3.5 rounded-2xl border border-slate-200 bg-white px-4 py-3.5 text-left transition-colors hover:border-rose-400 hover:bg-rose-50/50 dark:border-slate-700 dark:bg-slate-900/50 dark:hover:border-rose-500 dark:hover:bg-rose-950/30"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400">
                <RotateCcw className="h-5 w-5" />
              </span>
              <div>
                <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Reset
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {isBn ? 'ফ্যাক্টরি সেটিংসে ফিরিয়ে আনুন' : 'Restore factory defaults'}
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setConfirmAction('poweroff')}
              className="flex w-full items-center gap-3.5 rounded-2xl border border-slate-200 bg-white px-4 py-3.5 text-left transition-colors hover:border-slate-400 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900/50 dark:hover:border-slate-500 dark:hover:bg-slate-800/60"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-200">
                <PowerOff className="h-5 w-5" />
              </span>
              <div>
                <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Power off
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {isBn ? 'রাউটার সম্পূর্ণ বন্ধ করুন' : 'Shut down the router'}
                </p>
              </div>
            </button>
          </div>
        ) : (
          <div>
            <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              {confirmAction === 'reboot'
                ? isBn
                  ? 'রাউটার রিস্টার্ট চলাকালে কয়েক সেকেন্ড ইন্টারনেট ও Wi-Fi বন্ধ থাকবে।'
                  : 'Internet and Wi-Fi will pause for a few seconds while rebooting.'
                : confirmAction === 'reset'
                  ? isBn
                    ? 'সতর্কতা: ফ্যাক্টরি Reset করলে সব Wi-Fi নাম, পাসওয়ার্ড ও সেটিংস মুছে ডিফল্ট হয়ে যাবে!'
                    : 'Warning: Factory reset erases your Wi-Fi name, password, and saved settings.'
                  : isBn
                    ? 'পাওয়ার অফ করলে রাউটার বন্ধ হয়ে যাবে। পুনরায় চালু করতে রাউটারের পাওয়ার বাটন চাপতে হবে।'
                    : 'Turning off the router will shut it down completely. Press the physical power button to turn it back on.'}
            </p>
            <div className="mt-5 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmAction('none')}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                {isBn ? 'ফিরে যান' : 'Back'}
              </button>
              <button
                type="button"
                onClick={() => {
                  const chosen = confirmAction;
                  setPowerModalOpen(false);
                  setConfirmAction('none');
                  if (chosen === 'reboot') onReboot();
                  else if (chosen === 'reset') onFactoryReset();
                  else if (chosen === 'poweroff') onPowerOff();
                }}
                className={`inline-flex items-center gap-2 rounded-xl px-5 py-2 text-sm font-semibold text-white ${
                  confirmAction === 'reboot'
                    ? 'bg-amber-600 hover:bg-amber-700'
                    : confirmAction === 'reset'
                      ? 'bg-rose-600 hover:bg-rose-700'
                      : 'bg-slate-800 hover:bg-slate-900 dark:bg-slate-700 dark:hover:bg-slate-600'
                }`}
              >
                {confirmAction === 'reboot' && (
                  <>
                    <RotateCw className="h-4 w-4" />
                    Reboot
                  </>
                )}
                {confirmAction === 'reset' && (
                  <>
                    <RotateCcw className="h-4 w-4" />
                    Reset
                  </>
                )}
                {confirmAction === 'poweroff' && (
                  <>
                    <PowerOff className="h-4 w-4" />
                    Power off
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </ActionModal>
    </div>
  );
}
