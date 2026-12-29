import { useState } from 'react';
import {
  Ban,
  Check,
  Laptop,
  Pencil,
  Search,
  ShieldCheck,
  Smartphone,
  Tablet,
  Tv,
  Wifi,
  X,
} from 'lucide-react';
import {
  ConnectedDevice,
  MacFilterMode,
  RouterState,
  SpeedLimitOption,
} from '../types';
import { formatDurationMinutes, formatMbOrGb } from '../utils/formatters';

interface DevicesViewProps {
  state: RouterState;
  onToggleBlock: (deviceId: string) => void;
  onRenameDevice: (deviceId: string, nickname: string) => void;
  onSetSpeedLimit: (deviceId: string, limit: SpeedLimitOption) => void;
  onSetMacFilterMode: (mode: MacFilterMode) => void;
  onAddManualMac: (nickname: string, mac: string) => void;
}

type DeviceFilter = 'all' | 'active' | 'blocked' | '2.4ghz' | '5.8ghz';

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
  onSetMacFilterMode,
  onAddManualMac,
}: DevicesViewProps) {
  const isBn = state.language === 'bn';
  const [filter, setFilter] = useState<DeviceFilter>('all');
  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');
  const [showAddMac, setShowAddMac] = useState(false);
  const [newNick, setNewNick] = useState('');
  const [newMac, setNewMac] = useState('');
  const [macError, setMacError] = useState('');

  const filteredDevices = state.devices.filter((d) => {
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      d.nickname.toLowerCase().includes(q) ||
      d.hostname.toLowerCase().includes(q) ||
      d.ip.includes(q) ||
      d.mac.toLowerCase().includes(q);
    if (!matchesSearch) return false;
    if (filter === 'active') return !d.blocked;
    if (filter === 'blocked') return d.blocked;
    if (filter === '2.4ghz') return d.band === '2.4ghz';
    if (filter === '5.8ghz') return d.band === '5.8ghz';
    return true;
  });

  const activeCount = state.devices.filter((d) => !d.blocked).length;
  const blockedCount = state.devices.filter((d) => d.blocked).length;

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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
            {isBn ? 'কানেক্টেড ডিভাইস' : 'Connected Devices'}
          </h2>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            {isBn
              ? `সক্রিয় ${activeCount}টি · ব্লক করা ${blockedCount}টি · সর্বোচ্চ ধারণক্ষমতা ১৬টি`
              : `${activeCount} active · ${blockedCount} blocked · max 16 devices`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAddMac((v) => !v)}
            className="whitespace-nowrap rounded-lg border border-[#0d7279]/30 bg-white px-3 py-1.5 text-xs font-semibold text-[#0b5c63] hover:bg-teal-50 dark:border-teal-500/30 dark:bg-slate-900 dark:text-teal-300"
          >
            {isBn ? '+ ম্যানুয়াল MAC ব্লক' : '+ Block MAC'}
          </button>
          <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {isBn ? 'MAC ফিল্টার:' : 'MAC Filter:'}
          </label>
          <select
            value={state.macFilterMode}
            onChange={(e) => onSetMacFilterMode(e.target.value as MacFilterMode)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <option value="off">{isBn ? 'বন্ধ' : 'Off'}</option>
            <option value="blacklist">{isBn ? 'ব্ল্যাকলিস্ট' : 'Blacklist'}</option>
            <option value="whitelist">{isBn ? 'হোয়াইটলিস্ট' : 'Whitelist'}</option>
          </select>
        </div>
      </div>

      {state.connection.mode !== 'live' && (
        <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs font-medium text-[#0b5c63] dark:border-teal-800/60 dark:bg-teal-950/40 dark:text-teal-200">
          {isBn
            ? 'ডেমো তালিকা দেখানো হচ্ছে (উদাহরণ নাম)। আসল রাউটারের যুক্ত ডিভাইস দেখতে Termux-এ সার্ভার চালু করে http://localhost:3000 খুলুন।'
            : 'Showing demo sample devices. Open http://localhost:3000 with the local Termux server running to view real connected phones.'}
        </div>
      )}

      {state.globalSpeedLimit !== 'full' && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          {isBn
            ? `গ্লোবাল ইন্টারনেট স্পিড লিমিট বর্তমানে ${state.globalSpeedLimit} Mbps সেট করা আছে।`
            : `Global internet speed limit is currently capped at ${state.globalSpeedLimit} Mbps.`}
        </div>
      )}

      {showAddMac && (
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
            setMacError('');
            onAddManualMac(newNick.trim() || 'Blocked Device', cleaned.replace(/-/g, ':'));
            setNewNick('');
            setNewMac('');
            setShowAddMac(false);
          }}
          className="grid grid-cols-1 gap-3 rounded-xl border border-[#0d7279]/20 bg-white p-4 dark:border-teal-500/20 dark:bg-[#0f1f24] sm:grid-cols-3"
        >
          <input
            type="text"
            value={newNick}
            onChange={(e) => setNewNick(e.target.value)}
            placeholder={isBn ? 'ডিভাইসের নাম (ঐচ্ছিক)' : 'Device nickname (optional)'}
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
              className="flex-1 rounded-lg bg-[#0d7279] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0b5c63]"
            >
              {isBn ? 'ব্লক তালিকায় যোগ' : 'Add & Block'}
            </button>
            <button
              type="button"
              onClick={() => setShowAddMac(false)}
              className="rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-600 dark:border-slate-700 dark:text-slate-300"
            >
              {isBn ? 'বাতিল' : 'Cancel'}
            </button>
          </div>
        </form>
      )}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111827]">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800/80">
            {([
              { id: 'all', label: isBn ? 'সব' : 'All' },
              { id: 'active', label: isBn ? 'সক্রিয়' : 'Active' },
              { id: 'blocked', label: isBn ? 'ব্লক' : 'Blocked' },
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
                              d.blocked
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
                        {d.blocked && (
                          <span className="ml-1 font-medium text-rose-600 dark:text-rose-400">
                            · {isBn ? 'ব্লক করা' : 'Blocked'}
                          </span>
                        )}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleBlock(d.id)}
                    className={`inline-flex shrink-0 items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                      d.blocked
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-400'
                        : 'border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                    }`}
                  >
                    {d.blocked ? (
                      <>
                        <ShieldCheck className="h-3.5 w-3.5" />
                        {isBn ? 'আনব্লক' : 'Unblock'}
                      </>
                    ) : (
                      <>
                        <Ban className="h-3.5 w-3.5" />
                        {isBn ? 'ব্লক' : 'Block'}
                      </>
                    )}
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
                    <select
                      value={d.speedLimitMbps}
                      disabled={d.blocked}
                      onChange={(e) =>
                        onSetSpeedLimit(d.id, e.target.value as SpeedLimitOption)
                      }
                      className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] text-slate-700 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                    >
                      <option value="unlimited">{isBn ? 'আনলিমিটেড' : 'Unlimited'}</option>
                      <option value="10">10 Mbps</option>
                      <option value="5">5 Mbps</option>
                      <option value="2">2 Mbps</option>
                    </select>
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
                                  d.blocked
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
                            {d.blocked && (
                              <span className="ml-1.5 font-medium text-rose-600 dark:text-rose-400">
                                · {isBn ? 'ব্লক করা' : 'Blocked'}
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
                      <select
                        value={d.speedLimitMbps}
                        disabled={d.blocked}
                        onChange={(e) =>
                          onSetSpeedLimit(d.id, e.target.value as SpeedLimitOption)
                        }
                        className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                      >
                        <option value="unlimited">{isBn ? 'আনলিমিটেড' : 'Unlimited'}</option>
                        <option value="10">10 Mbps</option>
                        <option value="5">5 Mbps</option>
                        <option value="2">2 Mbps</option>
                      </select>
                    </td>

                    <td className="px-4 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => onToggleBlock(d.id)}
                        className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                          d.blocked
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-400'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-rose-900 dark:hover:bg-rose-950/40 dark:hover:text-rose-400'
                        }`}
                      >
                        {d.blocked ? (
                          <>
                            <ShieldCheck className="h-3.5 w-3.5" />
                            {isBn ? 'আনব্লক' : 'Unblock'}
                          </>
                        ) : (
                          <>
                            <Ban className="h-3.5 w-3.5" />
                            {isBn ? 'ব্লক' : 'Block'}
                          </>
                        )}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
