import { useState } from 'react';
import {
  AlertTriangle,
  Ban,
  Check,
  Gauge,
  Infinity as InfinityIcon,
  Laptop,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Tablet,
  Trash2,
  Tv,
  Wifi,
  X,
} from 'lucide-react';
import {
  ConnectedDevice,
  GlobalSpeedLimit,
  MacFilterMode,
  RouterState,
  SpeedLimitOption,
} from '../types';
import { formatDurationMinutes, formatMbOrGb } from '../utils/formatters';
import { SpeedLimitModal } from '../components/SpeedLimitModal';
import { formatSpeedPair, isUnlimitedSpeed } from '../utils/speedLimit';

interface DevicesViewProps {
  state: RouterState;
  onToggleBlock: (deviceId: string) => void;
  onRenameDevice: (deviceId: string, nickname: string) => void;
  onSetSpeedLimit: (
    deviceId: string,
    downLimit: SpeedLimitOption,
    upLimit?: SpeedLimitOption
  ) => void;
  onSetGlobalSpeedLimit: (
    downLimit: GlobalSpeedLimit,
    upLimit: GlobalSpeedLimit,
    applyToAll?: boolean
  ) => void;
  onCheckQosSupport: () => Promise<void>;
  onSetMacFilterMode: (mode: MacFilterMode) => void;
  onAddToBlacklist: (nickname: string, mac: string) => void;
  onRemoveFromBlacklist: (mac: string) => void;
  onAddToWhitelist: (nickname: string, mac: string) => void;
  onRemoveFromWhitelist: (mac: string) => void;
}

type DeviceFilter = 'all' | 'active' | 'blocked' | 'whitelist' | '2.4ghz' | '5.8ghz';

function DeviceIcon({ type }: { type: ConnectedDevice['deviceType'] }) {
  const cls = 'h-4 w-4 text-slate-500 dark:text-slate-400';
  if (type === 'laptop') return <Laptop className={cls} />;
  if (type === 'tablet') return <Tablet className={cls} />;
  if (type === 'tv') return <Tv className={cls} />;
  if (type === 'iot') return <Wifi className={cls} />;
  return <Smartphone className={cls} />;
}

export function DevicesView({
  state,
  onToggleBlock,
  onRenameDevice,
  onSetSpeedLimit,
  onSetGlobalSpeedLimit,
  onCheckQosSupport,
  onSetMacFilterMode,
  onAddToBlacklist,
  onRemoveFromBlacklist,
  onAddToWhitelist,
  onRemoveFromWhitelist,
}: DevicesViewProps) {
  const isBn = state.language === 'bn';
  const [filter, setFilter] = useState<DeviceFilter>('all');
  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');
  const [addListTarget, setAddListTarget] = useState<'none' | 'blacklist' | 'whitelist'>('none');
  const [newNick, setNewNick] = useState('');
  const [newMac, setNewMac] = useState('');
  const [macError, setMacError] = useState('');
  const [speedModal, setSpeedModal] = useState<{
    mode: 'global' | 'device';
    device?: ConnectedDevice;
  } | null>(null);
  const [checkingQos, setCheckingQos] = useState(false);

  const qosSupport = state.qosSupport ?? 'unknown';
  const limitedDevicesCount = state.devices.filter(
    (d) => !isUnlimitedSpeed(d.speedLimitMbps) || !isUnlimitedSpeed(d.uploadLimitMbps)
  ).length;
  const globalSpeedLabel = formatSpeedPair(
    state.globalSpeedLimit,
    state.globalUploadLimit,
    state.language
  );
  const isGlobalUnlimited =
    isUnlimitedSpeed(state.globalSpeedLimit) && isUnlimitedSpeed(state.globalUploadLimit);

  const blacklistSet = new Set(state.macBlacklist.map((e) => e.mac.toUpperCase()));
  const whitelistSet = new Set(state.macWhitelist.map((e) => e.mac.toUpperCase()));

  const isInBlacklist = (d: ConnectedDevice) =>
    d.blocked || blacklistSet.has(d.mac.toUpperCase());
  const isInWhitelist = (d: ConnectedDevice) => whitelistSet.has(d.mac.toUpperCase());

  const filteredDevices = state.devices.filter((d) => {
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      d.nickname.toLowerCase().includes(q) ||
      d.hostname.toLowerCase().includes(q) ||
      d.ip.includes(q) ||
      d.mac.toLowerCase().includes(q);
    if (!matchesSearch) return false;
    if (filter === 'active') return !isInBlacklist(d);
    if (filter === 'blocked') return isInBlacklist(d);
    if (filter === 'whitelist') return isInWhitelist(d);
    if (filter === '2.4ghz') return d.band === '2.4ghz';
    if (filter === '5.8ghz') return d.band === '5.8ghz';
    return true;
  });

  const activeCount = state.devices.filter((d) => !isInBlacklist(d)).length;
  const blockedCount = state.macBlacklist.length;
  const whitelistCount = state.macWhitelist.length;

  const startEdit = (d: ConnectedDevice) => {
    setEditingId(d.id);
    setDraftName(d.nickname || d.hostname);
  };

  const commitEdit = (id: string) => {
    if (draftName.trim()) {
      onRenameDevice(id, draftName.trim());
    }
    setEditingId(null);
  };

  const openAddForm = (target: 'blacklist' | 'whitelist') => {
    setMacError('');
    setAddListTarget((prev) => (prev === target ? 'none' : target));
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
            {isBn ? 'কানেক্টেড ডিভাইস' : 'Connected Devices'}
          </h2>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            {isBn
              ? `সক্রিয় ${activeCount}টি · ব্ল্যাকলিস্ট ${blockedCount}টি · হোয়াইটলিস্ট ${whitelistCount}টি`
              : `${activeCount} active · ${blockedCount} blacklisted · ${whitelistCount} whitelisted`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => openAddForm('blacklist')}
            className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-300"
          >
            <Plus className="h-3.5 w-3.5" />
            {isBn ? 'ব্ল্যাকলিস্টে যোগ' : 'Add Blacklist'}
          </button>
          <button
            type="button"
            onClick={() => openAddForm('whitelist')}
            className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"
          >
            <Plus className="h-3.5 w-3.5" />
            {isBn ? 'হোয়াইটলিস্টে যোগ' : 'Add Whitelist'}
          </button>
          <div className="flex items-center gap-1.5">
            <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {isBn ? 'MAC ফিল্টার:' : 'Filter:'}
            </label>
            <select
              value={state.macFilterMode}
              onChange={(e) => onSetMacFilterMode(e.target.value as MacFilterMode)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <option value="off">{isBn ? 'বন্ধ' : 'Off'}</option>
              <option value="blacklist">{isBn ? 'ব্ল্যাকলিস্ট' : 'Blacklist'}</option>
              <option value="whitelist">{isBn ? 'হোয়াইটলিস্ট' : 'Whitelist'}</option>
            </select>
          </div>
        </div>
      </div>

      {/* Global Internet Speed Control Panel */}
      <section className="rounded-xl border border-teal-200/80 bg-white p-4 dark:border-teal-900/60 dark:bg-[#111827]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-100 text-teal-700 dark:bg-teal-950/70 dark:text-teal-300">
              <Gauge className="h-5 w-5" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {isBn ? 'ইন্টারনেট স্পিড নিয়ন্ত্রণ' : 'Internet Speed Control'}
                </h3>
                <span
                  className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                    qosSupport === 'supported'
                      ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                      : qosSupport === 'unsupported'
                        ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                        : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {qosSupport === 'supported'
                    ? isBn
                      ? 'রাউটার QoS সক্রিয়'
                      : 'Router QoS Supported'
                    : qosSupport === 'unsupported'
                      ? isBn
                        ? 'ফার্মওয়্যারে QoS নেই (লোকাল)'
                        : 'No Firmware QoS (Local)'
                      : isBn
                        ? 'সাপোর্ট যাচাই হয়নি'
                        : 'Not Checked'}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {isBn
                  ? `গ্লোবাল: ${globalSpeedLabel} · সীমাবদ্ধ ডিভাইস: ${limitedDevicesCount}টি`
                  : `Global: ${globalSpeedLabel} · Limited devices: ${limitedDevicesCount}`}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={checkingQos}
              onClick={async () => {
                setCheckingQos(true);
                try {
                  await onCheckQosSupport();
                } finally {
                  setCheckingQos(false);
                }
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${checkingQos ? 'animate-spin' : ''}`} />
              {isBn ? 'সাপোর্ট যাচাই' : 'Check Support'}
            </button>
            <button
              type="button"
              onClick={() => onSetGlobalSpeedLimit('full', 'full', false)}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                isGlobalUnlimited
                  ? 'bg-emerald-600 text-white'
                  : 'border border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
              }`}
            >
              <InfinityIcon className="h-3.5 w-3.5" />
              {isBn ? 'আনলিমিটেড' : 'Unlimited'}
            </button>
            <button
              type="button"
              onClick={() => setSpeedModal({ mode: 'global' })}
              className="inline-flex items-center gap-1 rounded-lg bg-teal-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-teal-700"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              {isBn ? 'নির্দিষ্ট স্পিড সেট' : 'Set Custom Speed'}
            </button>
          </div>
        </div>

        {qosSupport === 'unsupported' && (
          <div className="mt-3 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-medium text-amber-900 dark:border-amber-900/70 dark:bg-amber-950/40 dark:text-amber-200">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>
              {isBn
                ? 'এই Olax রাউটারের ফার্মওয়্যার প্রতি-ইউজার Kbps/Mbps স্পিড লিমিট (QoS) কমান্ড দেয় না। তাই সেট করা স্পিড শুধু অ্যাপে সেভ থাকবে; কাউকে পুরোপুরি বন্ধ করতে ব্ল্যাকলিস্ট ব্যবহার করুন।'
                : 'This Olax firmware does not expose native per-user QoS throttling commands. Limits are saved locally; use Blacklist for hard blocking.'}
            </span>
          </div>
        )}
      </section>

      {/* Manual MAC Entry Form (targeted to either Blacklist or Whitelist) */}
      {addListTarget !== 'none' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const cleaned = newMac.trim().toUpperCase();
            if (!/^([0-9A-F]{2}[:-]){5}[0-9A-F]{2}$/.test(cleaned)) {
              setMacError(
                isBn
                  ? 'সঠিক MAC ঠিকানা দিন (যেমন: AA:BB:CC:11:22:33)'
                  : 'Enter a valid MAC (e.g. AA:BB:CC:11:22:33)'
              );
              return;
            }
            const normalized = cleaned.replace(/-/g, ':');
            setMacError('');
            if (addListTarget === 'blacklist') {
              onAddToBlacklist(newNick.trim() || 'Blocked Device', normalized);
            } else {
              onAddToWhitelist(newNick.trim() || 'Allowed Device', normalized);
            }
            setNewNick('');
            setNewMac('');
            setAddListTarget('none');
          }}
          className={`space-y-3 rounded-xl border bg-white p-4 dark:bg-[#0f1f24] ${
            addListTarget === 'blacklist'
              ? 'border-rose-300 dark:border-rose-800/70'
              : 'border-emerald-300 dark:border-emerald-800/70'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
              {addListTarget === 'blacklist'
                ? isBn
                  ? 'ব্ল্যাকলিস্টে ম্যানুয়াল MAC যোগ করুন'
                  : 'Add MAC to Blacklist'
                : isBn
                  ? 'হোয়াইটলিস্টে ম্যানুয়াল MAC যোগ করুন'
                  : 'Add MAC to Whitelist'}
            </span>
            <div className="inline-flex rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setAddListTarget('blacklist')}
                className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  addListTarget === 'blacklist'
                    ? 'bg-rose-600 text-white'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {isBn ? 'ব্ল্যাকলিস্ট' : 'Blacklist'}
              </button>
              <button
                type="button"
                onClick={() => setAddListTarget('whitelist')}
                className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  addListTarget === 'whitelist'
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {isBn ? 'হোয়াইটলিস্ট' : 'Whitelist'}
              </button>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <input
              type="text"
              value={newNick}
              onChange={(e) => setNewNick(e.target.value)}
              placeholder={isBn ? 'ডিভাইসের নাম (ঐচ্ছিক)' : 'Device name (optional)'}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
            <div>
              <input
                type="text"
                required
                value={newMac}
                onChange={(e) => {
                  setNewMac(e.target.value);
                  setMacError('');
                }}
                placeholder="AA:BB:CC:11:22:33"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
              {macError && <p className="mt-1 text-xs text-rose-600">{macError}</p>}
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                className={`flex-1 rounded-lg px-4 py-2 text-xs font-semibold text-white ${
                  addListTarget === 'blacklist'
                    ? 'bg-rose-600 hover:bg-rose-700'
                    : 'bg-emerald-600 hover:bg-emerald-700'
                }`}
              >
                {addListTarget === 'blacklist'
                  ? isBn
                    ? 'ব্ল্যাকলিস্টে যোগ'
                    : 'Add to Blacklist'
                  : isBn
                    ? 'হোয়াইটলিস্টে যোগ'
                    : 'Add to Whitelist'}
              </button>
              <button
                type="button"
                onClick={() => setAddListTarget('none')}
                className="rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-600 dark:border-slate-700 dark:text-slate-300"
              >
                {isBn ? 'বাতিল' : 'Cancel'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Separate Blacklist & Whitelist Cards */}
      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
        {/* Blacklist Card */}
        <section className="rounded-xl border border-rose-200/80 bg-white p-4 dark:border-rose-900/60 dark:bg-[#111827]">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
                <Ban className="h-4 w-4" />
              </span>
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {isBn ? `ব্ল্যাকলিস্ট (${blockedCount})` : `Blacklist (${blockedCount})`}
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isBn ? 'এই ডিভাইসগুলো ব্লক থাকবে' : 'Blocked devices'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onSetMacFilterMode(state.macFilterMode === 'blacklist' ? 'off' : 'blacklist')}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  state.macFilterMode === 'blacklist'
                    ? 'bg-rose-600 text-white'
                    : 'border border-rose-200 text-rose-700 hover:bg-rose-50 dark:border-rose-800 dark:text-rose-300'
                }`}
              >
                {state.macFilterMode === 'blacklist'
                  ? isBn
                    ? 'চালু'
                    : 'Active'
                  : isBn
                    ? 'চালু করুন'
                    : 'Enable'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMacError('');
                  setAddListTarget('blacklist');
                }}
                className="inline-flex items-center gap-0.5 rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-700"
              >
                <Plus className="h-3 w-3" />
                {isBn ? 'যোগ' : 'Add'}
              </button>
            </div>
          </div>

          {state.macBlacklist.length === 0 ? (
            <p className="rounded-lg bg-slate-50 px-3 py-3 text-center text-xs text-slate-500 dark:bg-slate-900/60 dark:text-slate-400">
              {isBn ? 'ব্ল্যাকলিস্ট খালি আছে।' : 'Blacklist is empty.'}
            </p>
          ) : (
            <ul className="space-y-1.5">
              {state.macBlacklist.map((entry) => (
                <li
                  key={entry.mac}
                  className="flex items-center justify-between gap-2 rounded-lg bg-rose-50/70 px-3 py-2 text-xs dark:bg-rose-950/30"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-slate-900 dark:text-slate-100">
                      {entry.label}
                    </p>
                    <p className="font-mono text-[11px] text-rose-700 dark:text-rose-300">
                      {entry.mac}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemoveFromBlacklist(entry.mac)}
                    aria-label={isBn ? 'ব্ল্যাকলিস্ট থেকে সরান' : 'Remove from blacklist'}
                    className="rounded-md p-1 text-rose-600 hover:bg-rose-100 dark:text-rose-400 dark:hover:bg-rose-900/40"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Whitelist Card */}
        <section className="rounded-xl border border-emerald-200/80 bg-white p-4 dark:border-emerald-900/60 dark:bg-[#111827]">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-100 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
                <ShieldCheck className="h-4 w-4" />
              </span>
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {isBn ? `হোয়াইটলিস্ট (${whitelistCount})` : `Whitelist (${whitelistCount})`}
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isBn ? 'শুধু এই ডিভাইসগুলো যুক্ত হতে পারবে' : 'Allowed devices only'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onSetMacFilterMode(state.macFilterMode === 'whitelist' ? 'off' : 'whitelist')}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  state.macFilterMode === 'whitelist'
                    ? 'bg-emerald-600 text-white'
                    : 'border border-emerald-200 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-800 dark:text-emerald-300'
                }`}
              >
                {state.macFilterMode === 'whitelist'
                  ? isBn
                    ? 'চালু'
                    : 'Active'
                  : isBn
                    ? 'চালু করুন'
                    : 'Enable'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMacError('');
                  setAddListTarget('whitelist');
                }}
                className="inline-flex items-center gap-0.5 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
              >
                <Plus className="h-3 w-3" />
                {isBn ? 'যোগ' : 'Add'}
              </button>
            </div>
          </div>

          {state.macWhitelist.length === 0 ? (
            <p className="rounded-lg bg-slate-50 px-3 py-3 text-center text-xs text-slate-500 dark:bg-slate-900/60 dark:text-slate-400">
              {isBn ? 'হোয়াইটলিস্ট খালি আছে।' : 'Whitelist is empty.'}
            </p>
          ) : (
            <ul className="space-y-1.5">
              {state.macWhitelist.map((entry) => (
                <li
                  key={entry.mac}
                  className="flex items-center justify-between gap-2 rounded-lg bg-emerald-50/70 px-3 py-2 text-xs dark:bg-emerald-950/30"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-slate-900 dark:text-slate-100">
                      {entry.label}
                    </p>
                    <p className="font-mono text-[11px] text-emerald-700 dark:text-emerald-300">
                      {entry.mac}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemoveFromWhitelist(entry.mac)}
                    aria-label={isBn ? 'হোয়াইটলিস্ট থেকে সরান' : 'Remove from whitelist'}
                    className="rounded-md p-1 text-emerald-600 hover:bg-emerald-100 dark:text-emerald-400 dark:hover:bg-emerald-900/40"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111827]">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800/80">
            {([
              { id: 'all', label: isBn ? 'সব' : 'All' },
              { id: 'active', label: isBn ? 'সক্রিয়' : 'Active' },
              { id: 'blocked', label: isBn ? 'ব্ল্যাকলিস্ট' : 'Blacklist' },
              { id: 'whitelist', label: isBn ? 'হোয়াইটলিস্ট' : 'Whitelist' },
              { id: '5.8ghz', label: '5.8 GHz' },
              { id: '2.4ghz', label: '2.4 GHz' },
            ] as Array<{ id: DeviceFilter; label: string }>).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  filter === tab.id
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={isBn ? 'নাম, IP বা MAC খুঁজুন...' : 'Search name, IP or MAC...'}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-9 pr-3 text-sm text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>
        </div>

        {/* Mobile Card List (no horizontal clipping on phones) */}
        <div className="divide-y divide-slate-100 md:hidden dark:divide-slate-800">
          {filteredDevices.length === 0 ? (
            <p className="px-4 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              {isBn
                ? 'এই ফিল্টারে কোনো ডিভাইস পাওয়া যায়নি।'
                : 'No devices match the current filter.'}
            </p>
          ) : (
            filteredDevices.map((d) => (
              <div key={d.id} className="space-y-3 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800">
                      <DeviceIcon type={d.deviceType} />
                    </div>
                    <div className="min-w-0">
                      {editingId === d.id ? (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={draftName}
                            onChange={(e) => setDraftName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') commitEdit(d.id);
                              if (e.key === 'Escape') setEditingId(null);
                            }}
                            autoFocus
                            className="w-36 rounded border border-teal-600 bg-white px-2 py-0.5 text-sm dark:bg-slate-900 dark:text-slate-100"
                          />
                          <button
                            type="button"
                            onClick={() => commitEdit(d.id)}
                            className="rounded p-1 text-emerald-600"
                            aria-label="Save name"
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="rounded p-1 text-slate-400"
                            aria-label="Cancel edit"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`truncate text-sm font-semibold ${
                              isInBlacklist(d)
                                ? 'text-slate-400 line-through dark:text-slate-500'
                                : 'text-slate-900 dark:text-slate-100'
                            }`}
                          >
                            {d.nickname}
                          </span>
                          <button
                            type="button"
                            onClick={() => startEdit(d)}
                            aria-label={`Rename ${d.nickname}`}
                            className="rounded p-0.5 text-slate-400"
                          >
                            <Pencil className="h-3 w-3" />
                          </button>
                        </div>
                      )}
                      <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                        {d.hostname}
                        {isInBlacklist(d) && (
                          <span className="ml-1 font-medium text-rose-600 dark:text-rose-400">
                            · {isBn ? 'ব্ল্যাকলিস্টে' : 'Blacklisted'}
                          </span>
                        )}
                        {isInWhitelist(d) && (
                          <span className="ml-1 font-medium text-emerald-600 dark:text-emerald-400">
                            · {isBn ? 'হোয়াইটলিস্টে' : 'Whitelisted'}
                          </span>
                        )}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onToggleBlock(d.id)}
                    className={`inline-flex flex-1 items-center justify-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                      isInBlacklist(d)
                        ? 'border-rose-300 bg-rose-600 text-white'
                        : 'border-rose-200 bg-rose-50/70 text-rose-700 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-300'
                    }`}
                  >
                    <Ban className="h-3.5 w-3.5" />
                    {isInBlacklist(d)
                      ? isBn
                        ? 'ব্ল্যাকলিস্ট থেকে সরান'
                        : 'Remove Blacklist'
                      : isBn
                        ? 'ব্ল্যাকলিস্টে যোগ'
                        : 'Blacklist'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      isInWhitelist(d)
                        ? onRemoveFromWhitelist(d.mac)
                        : onAddToWhitelist(d.nickname || d.hostname, d.mac)
                    }
                    className={`inline-flex flex-1 items-center justify-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                      isInWhitelist(d)
                        ? 'border-emerald-300 bg-emerald-600 text-white'
                        : 'border-emerald-200 bg-emerald-50/70 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-300'
                    }`}
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    {isInWhitelist(d)
                      ? isBn
                        ? 'হোয়াইটলিস্ট থেকে সরান'
                        : 'Remove Whitelist'
                      : isBn
                        ? 'হোয়াইটলিস্টে যোগ'
                        : 'Whitelist'}
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-[11px] dark:bg-slate-900/60">
                  <div className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
                    <span>{d.ip}</span>
                    <span className="mx-1.5 text-slate-400">·</span>
                    <span className="text-slate-500 dark:text-slate-400">{d.mac}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-slate-500 dark:text-slate-400">
                      {d.band === '5.8ghz' ? '5.8G' : '2.4G'}
                    </span>
                    <button
                      type="button"
                      disabled={d.blocked}
                      onClick={() => setSpeedModal({ mode: 'device', device: d })}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors disabled:opacity-50 ${
                        isUnlimitedSpeed(d.speedLimitMbps) && isUnlimitedSpeed(d.uploadLimitMbps)
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                          : 'border-teal-300 bg-teal-600 text-white'
                      }`}
                    >
                      <Gauge className="h-3 w-3" />
                      {formatSpeedPair(d.speedLimitMbps, d.uploadLimitMbps, state.language)}
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Desktop Table */}
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-400">
                <th className="px-4 py-3">{isBn ? 'ডিভাইস' : 'Device'}</th>
                <th className="px-4 py-3">IP / MAC</th>
                <th className="px-4 py-3">{isBn ? 'ব্যান্ড ও সময়' : 'Band & Time'}</th>
                <th className="px-4 py-3 text-right">{isBn ? 'ব্যবহৃত ডেটা' : 'Data Used'}</th>
                <th className="px-4 py-3">{isBn ? 'স্পিড লিমিট' : 'Speed Limit'}</th>
                <th className="px-4 py-3 text-right">{isBn ? 'নিয়ন্ত্রণ' : 'Action'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredDevices.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-10 text-center text-sm text-slate-500 dark:text-slate-400"
                  >
                    {isBn
                      ? 'এই ফিল্টারে কোনো ডিভাইস পাওয়া যায়নি।'
                      : 'No devices match the current filter.'}
                  </td>
                </tr>
              ) : (
                filteredDevices.map((d) => (
                  <tr
                    key={d.id}
                    className="transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/30"
                  >
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-3">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800">
                          <DeviceIcon type={d.deviceType} />
                        </div>
                        <div className="min-w-0">
                          {editingId === d.id ? (
                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                value={draftName}
                                onChange={(e) => setDraftName(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') commitEdit(d.id);
                                  if (e.key === 'Escape') setEditingId(null);
                                }}
                                autoFocus
                                className="w-36 rounded border border-teal-600 bg-white px-2 py-0.5 text-sm dark:bg-slate-900 dark:text-slate-100"
                              />
                              <button
                                type="button"
                                onClick={() => commitEdit(d.id)}
                                className="rounded p-1 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                                aria-label="Save name"
                              >
                                <Check className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingId(null)}
                                className="rounded p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                                aria-label="Cancel edit"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`truncate font-medium ${
                                  isInBlacklist(d)
                                    ? 'text-slate-400 line-through dark:text-slate-500'
                                    : 'text-slate-900 dark:text-slate-100'
                                }`}
                              >
                                {d.nickname}
                              </span>
                              <button
                                type="button"
                                onClick={() => startEdit(d)}
                                aria-label={`Rename ${d.nickname}`}
                                className="rounded p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                              >
                                <Pencil className="h-3 w-3" />
                              </button>
                            </div>
                          )}
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {d.hostname}
                            {isInBlacklist(d) && (
                              <span className="ml-1.5 font-medium text-rose-600 dark:text-rose-400">
                                · {isBn ? 'ব্ল্যাকলিস্টে' : 'Blacklisted'}
                              </span>
                            )}
                            {isInWhitelist(d) && (
                              <span className="ml-1.5 font-medium text-emerald-600 dark:text-emerald-400">
                                · {isBn ? 'হোয়াইটলিস্টে' : 'Whitelisted'}
                              </span>
                            )}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-3.5">
                      <p className="font-mono text-xs tabular-nums text-slate-900 dark:text-slate-100">
                        {d.ip}
                      </p>
                      <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                        {d.mac}
                      </p>
                    </td>

                    <td className="px-4 py-3.5">
                      <p className="font-mono text-xs text-slate-900 dark:text-slate-100">
                        {d.band === '5.8ghz' ? '5.8 GHz' : '2.4 GHz'} · {d.signalRssi} dBm
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {formatDurationMinutes(d.connectedSinceMinutes, state.language)}
                      </p>
                    </td>

                    <td className="px-4 py-3.5 text-right font-mono tabular-nums">
                      <p className="text-xs font-medium text-slate-900 dark:text-slate-100">
                        {formatMbOrGb(d.usedMb)}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {d.blocked ? '—' : `${d.currentDownMbps.toFixed(1)} Mbps`}
                      </p>
                    </td>

                    <td className="px-4 py-3.5">
                      <button
                        type="button"
                        disabled={d.blocked}
                        onClick={() => setSpeedModal({ mode: 'device', device: d })}
                        className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50 ${
                          isUnlimitedSpeed(d.speedLimitMbps) && isUnlimitedSpeed(d.uploadLimitMbps)
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                            : 'border-teal-300 bg-teal-600 text-white hover:bg-teal-700'
                        }`}
                      >
                        <Gauge className="h-3.5 w-3.5" />
                        <span>
                          {formatSpeedPair(d.speedLimitMbps, d.uploadLimitMbps, state.language)}
                        </span>
                      </button>
                      {d.speedLimitApplied === 'router' && (
                        <p className="mt-0.5 text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
                          {isBn ? 'রাউটারে সক্রিয়' : 'On router'}
                        </p>
                      )}
                      {d.speedLimitApplied === 'local' &&
                        (!isUnlimitedSpeed(d.speedLimitMbps) ||
                          !isUnlimitedSpeed(d.uploadLimitMbps)) && (
                          <p className="mt-0.5 text-[10px] font-medium text-amber-600 dark:text-amber-400">
                            {isBn ? 'লোকাল সেভ' : 'Local only'}
                          </p>
                        )}
                    </td>

                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onToggleBlock(d.id)}
                          className={`inline-flex items-center gap-1 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                            isInBlacklist(d)
                              ? 'border-rose-300 bg-rose-600 text-white hover:bg-rose-700'
                              : 'border-rose-200 bg-white text-rose-700 hover:bg-rose-50 dark:border-rose-900 dark:bg-slate-900 dark:text-rose-300 dark:hover:bg-rose-950/40'
                          }`}
                        >
                          <Ban className="h-3.5 w-3.5" />
                          {isInBlacklist(d)
                            ? isBn
                              ? 'ব্ল্যাক সরান'
                              : 'Unblock'
                            : isBn
                              ? 'ব্ল্যাকলিস্ট'
                              : 'Blacklist'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            isInWhitelist(d)
                              ? onRemoveFromWhitelist(d.mac)
                              : onAddToWhitelist(d.nickname || d.hostname, d.mac)
                          }
                          className={`inline-flex items-center gap-1 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                            isInWhitelist(d)
                              ? 'border-emerald-300 bg-emerald-600 text-white hover:bg-emerald-700'
                              : 'border-emerald-200 bg-white text-emerald-700 hover:bg-emerald-50 dark:border-emerald-900 dark:bg-slate-900 dark:text-emerald-300 dark:hover:bg-emerald-950/40'
                          }`}
                        >
                          <ShieldCheck className="h-3.5 w-3.5" />
                          {isInWhitelist(d)
                            ? isBn
                              ? 'হোয়াইট সরান'
                              : 'Remove'
                            : isBn
                              ? 'হোয়াইটলিস্ট'
                              : 'Whitelist'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <SpeedLimitModal
        open={speedModal !== null}
        mode={speedModal?.mode ?? 'global'}
        targetName={
          speedModal?.mode === 'device' && speedModal.device
            ? speedModal.device.nickname || speedModal.device.hostname
            : isBn
              ? 'গ্লোবাল ইন্টারনেট স্পিড লিমিট'
              : 'Global Internet Speed Limit'
        }
        targetSubtitle={
          speedModal?.mode === 'device' && speedModal.device
            ? `${speedModal.device.ip} · ${speedModal.device.mac}`
            : undefined
        }
        initialDown={
          speedModal?.mode === 'device' && speedModal.device
            ? speedModal.device.speedLimitMbps
            : state.globalSpeedLimit
        }
        initialUp={
          speedModal?.mode === 'device' && speedModal.device
            ? speedModal.device.uploadLimitMbps ?? 'unlimited'
            : state.globalUploadLimit ?? 'full'
        }
        language={state.language}
        qosSupport={qosSupport}
        onClose={() => setSpeedModal(null)}
        onSave={(downValue, upValue, applyToAll) => {
          if (speedModal?.mode === 'device' && speedModal.device) {
            onSetSpeedLimit(speedModal.device.id, downValue, upValue);
          } else {
            onSetGlobalSpeedLimit(downValue, upValue, applyToAll);
          }
        }}
      />
    </div>
  );
}
