import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BatteryCharging,
  Info,
  MessageSquareText,
  Power,
  Radio,
  Router,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Users,
  Wifi,
  WifiOff,
  Zap,
} from 'lucide-react';
import { NavTab, RouterState } from '../types';
import { ROUTER_IMAGE_PATH } from '../data/presets';
import { SignalBars } from '../components/Controls';

interface HomeHubViewProps {
  state: RouterState;
  onNavigate: (tab: NavTab) => void;
  onToggleData: (next: boolean) => void;
  onToggleReverseCharging: (next: boolean) => void;
  onConnectLive?: () => void;
}

export function HomeHubView({
  state,
  onNavigate,
  onToggleData,
  onToggleReverseCharging,
  onConnectLive,
}: HomeHubViewProps) {
  const isBn = state.language === 'bn';
  const [imgFailed, setImgFailed] = useState(false);

  const activeDevicesCount = state.devices.filter((d) => !d.blocked).length;
  const unreadSmsCount = state.sms.filter((m) => m.folder === 'inbox' && !m.read).length;

  const serviceTiles: Array<{
    id: NavTab;
    labelBn: string;
    labelEn: string;
    subBn: string;
    subEn: string;
    icon: typeof Router;
    badge?: string;
  }> = [
    {
      id: 'network_manager',
      labelBn: 'নেটওয়ার্ক ম্যানেজার',
      labelEn: 'Network Manager',
      subBn: 'রিস্টার্ট, রেঞ্জ ও স্লিপ',
      subEn: 'Restart, range & sleep',
      icon: Router,
    },
    {
      id: 'wifi',
      labelBn: 'ওয়াই-ফাই সেটিংস',
      labelEn: 'Wi-Fi Settings',
      subBn: 'নাম, পাসওয়ার্ড ও QR',
      subEn: 'Name, password & QR',
      icon: Wifi,
    },
    {
      id: 'controls',
      labelBn: 'কন্ট্রোল ও লিমিট',
      labelEn: 'Controls & Limits',
      subBn: `${activeDevicesCount}/16 ডিভাইস যুক্ত`,
      subEn: `${activeDevicesCount}/16 connected`,
      icon: SlidersHorizontal,
    },
    {
      id: 'info',
      labelBn: 'ডিভাইস তথ্য',
      labelEn: 'Information',
      subBn: state.deviceInfo.model,
      subEn: state.deviceInfo.model,
      icon: Info,
    },
    {
      id: 'sms',
      labelBn: 'ব্যালেন্স ও SMS',
      labelEn: 'Balance & SMS',
      subBn: 'USSD ও ইনবক্স',
      subEn: 'USSD & inbox',
      icon: MessageSquareText,
      badge: unreadSmsCount > 0 ? String(unreadSmsCount) : undefined,
    },
    {
      id: 'tools',
      labelBn: 'টুলস ও স্পিড টেস্ট',
      labelEn: 'Tools',
      subBn: 'স্পিড টেস্ট ও টাওয়ার',
      subEn: 'Speed test & tower',
      icon: Settings,
    },
  ];

  return (
    <div className="space-y-5">
      {/* Compact Live Hardware Status Strip (matches screenshot 5 top bar) */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#0d7279]/15 bg-white/85 px-4 py-3 shadow-xs backdrop-blur-sm dark:border-teal-500/15 dark:bg-[#0f1f24]/90">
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
            {state.activeBands.join('+')}
          </button>

          <button
            type="button"
            onClick={() => onNavigate('sms')}
            className="rounded-full border border-[#0d7279]/35 bg-white px-3.5 py-1 text-xs font-semibold text-[#0b5e64] transition-colors hover:bg-teal-50 dark:border-teal-500/40 dark:bg-[#0b181c] dark:text-teal-200"
          >
            {state.carrier}
          </button>
        </div>
      </section>

      {/* Hero Hardware Card with generated Olax M100 photo */}
      <section className="olax-teal-card relative overflow-hidden rounded-3xl text-white">
        <div className="grid grid-cols-1 items-stretch md:grid-cols-12">
          <div className="flex flex-col justify-between gap-5 p-6 md:col-span-7 md:p-7">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-xs font-medium text-teal-100/90">
                  {state.networkType} · {state.connection.mode === 'live' ? (isBn ? 'লাইভ সংযোগ' : 'Live LAN') : (isBn ? 'ডেমো মোড' : 'Demo Mode')} · {state.connection.gatewayIp}
                </p>
                {state.connection.mode !== 'live' && onConnectLive && (
                  <button
                    type="button"
                    onClick={onConnectLive}
                    className="rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-semibold text-white transition-colors hover:bg-white/30"
                  >
                    {isBn ? 'লাইভ সংযোগ করুন' : 'Connect Live'}
                  </button>
                )}
              </div>
              <h2 className="mt-1.5 text-balance font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
                {state.mobileDataEnabled
                  ? isBn
                    ? 'OLAX M100 চালু ও সংযুক্ত আছে'
                    : 'OLAX M100 is Online & Connected'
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
                onClick={() => onToggleData(!state.mobileDataEnabled)}
                className="ml-auto inline-flex items-center gap-2 whitespace-nowrap rounded-full bg-white px-4 py-2 text-xs font-bold text-[#0b5c63] shadow-sm transition-transform hover:brightness-95 active:scale-[0.98] sm:text-sm"
              >
                <Power className="h-4 w-4" />
                {state.mobileDataEnabled
                  ? isBn
                    ? 'ডেটা বন্ধ করুন'
                    : 'Disconnect'
                  : isBn
                    ? 'ডেটা চালু করুন'
                    : 'Connect'}
              </button>
            </div>
          </div>

          <div className="relative min-h-[190px] overflow-hidden md:col-span-5">
            {!imgFailed ? (
              <img
                src={ROUTER_IMAGE_PATH}
                alt="OLAX M100 Pocket Router"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-black/15">
                <Router className="h-14 w-14 text-white/80" />
              </div>
            )}
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#094f55]/55 via-transparent to-transparent md:bg-gradient-to-r md:from-[#0c7a81]/55 md:via-transparent md:to-transparent" />
          </div>
        </div>
      </section>

      {/* Rounded Teal Section Pill Bar ("Our Services") */}
      <div className="olax-teal-card mx-auto flex h-12 max-w-2xl items-center justify-center rounded-full px-6 text-center text-sm font-semibold tracking-wide text-white sm:text-base">
        {isBn ? 'আমাদের সেবাসমূহ' : 'Our Services'}
      </div>

      {/* 3x2 Large Rounded Deep-Teal Service Tiles (matching screenshot 5!) */}
      <section className="grid grid-cols-2 gap-4 sm:gap-5 md:grid-cols-3">
        {serviceTiles.map((tile) => {
          const Icon = tile.icon;
          return (
            <button
              key={tile.id}
              type="button"
              onClick={() => onNavigate(tile.id)}
              className="group flex flex-col items-center text-center focus-visible:outline-none"
            >
              <div className="olax-teal-card relative flex aspect-square w-full max-w-[220px] flex-col items-center justify-center rounded-[26px] border-2 border-white/60 p-4 text-white transition-all duration-150 group-hover:-translate-y-0.5 group-hover:brightness-105 group-active:scale-[0.97] dark:border-teal-300/25">
                {tile.badge && (
                  <span className="absolute right-3 top-3 flex h-6 min-w-[24px] items-center justify-center rounded-full bg-white px-1.5 font-mono text-xs font-bold text-[#0b5c63] shadow-sm">
                    {tile.badge}
                  </span>
                )}
                <Icon className="h-12 w-12 stroke-[1.75] text-white sm:h-14 sm:w-14" />
              </div>
              <span className="mt-2.5 text-sm font-semibold text-[#0b4d52] dark:text-teal-100 sm:text-[15px]">
                {isBn ? tile.labelBn : tile.labelEn}
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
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
          className="flex items-center justify-between rounded-2xl border border-[#0d7279]/15 bg-white/85 px-4 py-3 text-left transition-colors hover:bg-white dark:border-teal-500/20 dark:bg-[#0f1f24] dark:hover:bg-[#132930]"
        >
          <span className="flex items-center gap-3">
            <Users className="h-5 w-5 text-[#0d7279] dark:text-teal-400" />
            <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">
              {isBn ? 'সংযুক্ত ডিভাইস তালিকা' : 'Connected Devices'}
            </span>
          </span>
          <span className="font-mono text-xs font-bold tabular-nums text-[#0d7279] dark:text-teal-400">
            {activeDevicesCount} / 16
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('network')}
          className="flex items-center justify-between rounded-2xl border border-[#0d7279]/15 bg-white/85 px-4 py-3 text-left transition-colors hover:bg-white dark:border-teal-500/20 dark:bg-[#0f1f24] dark:hover:bg-[#132930]"
        >
          <span className="flex items-center gap-3">
            <ShieldCheck className="h-5 w-5 text-[#0d7279] dark:text-teal-400" />
            <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">
              {isBn ? 'LTE ব্যান্ড লক ও APN' : 'LTE Band Lock & APN'}
            </span>
          </span>
          <span className="font-mono text-xs font-bold tabular-nums text-[#0d7279] dark:text-teal-400">
            {state.activeBands.join(' + ')}
          </span>
        </button>
      </div>
    </div>
  );
}
