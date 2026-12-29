import { useEffect, useState } from 'react';
import { Check, Plus, Trash2 } from 'lucide-react';
import { ApnProfile, NetworkMode, RouterState } from '../types';
import { BD_CARRIER_PRESETS, OLAX_M100_BANDS } from '../data/presets';
import { getRsrpQuality, getSinrQuality } from '../utils/formatters';
import { computeLteBandHexMask } from '../utils/lteBands';
import { ToggleSwitch } from '../components/Controls';

interface NetworkViewProps {
  state: RouterState;
  onUpdateNetwork: (patch: Partial<RouterState>) => void;
  onApplyBandLock: (auto: boolean, bands: string[]) => void;
  onSetActiveApn: (apnId: string) => void;
  onAddApn: (apn: Omit<ApnProfile, 'id' | 'isActive'>) => void;
  onDeleteApn: (apnId: string) => void;
}

export function NetworkView({
  state,
  onUpdateNetwork,
  onApplyBandLock,
  onSetActiveApn,
  onAddApn,
  onDeleteApn,
}: NetworkViewProps) {
  const isBn = state.language === 'bn';
  const [selectedBands, setSelectedBands] = useState<string[]>(state.lockedBands);
  const [autoMode, setAutoMode] = useState(state.autoBandSelection);

  useEffect(() => {
    setSelectedBands(state.lockedBands);
    setAutoMode(state.autoBandSelection);
  }, [state.lockedBands, state.autoBandSelection]);

  const [showAddApn, setShowAddApn] = useState(false);
  const [apnName, setApnName] = useState('');
  const [apnValue, setApnValue] = useState('');
  const [apnUser, setApnUser] = useState('');
  const [apnPass, setApnPass] = useState('');
  const [apnIpType, setApnIpType] = useState<ApnProfile['ipType']>('IPv4v6');

  const rsrpQuality = getRsrpQuality(state.signal.rsrp, state.language);
  const sinrQuality = getSinrQuality(state.signal.sinr, state.language);

  const toggleBand = (bandId: string) => {
    setAutoMode(false);
    setSelectedBands((prev) =>
      prev.includes(bandId)
        ? prev.length > 1
          ? prev.filter((b) => b !== bandId)
          : prev
        : [...prev, bandId]
    );
  };

  const applyPreset = (preset: 'auto' | 'speed' | 'coverage') => {
    if (preset === 'auto') {
      setAutoMode(true);
      const all = OLAX_M100_BANDS.map((b) => b.id);
      setSelectedBands(all);
      onApplyBandLock(true, all);
    } else if (preset === 'speed') {
      setAutoMode(false);
      const fast = ['B3', 'B40', 'B41'];
      setSelectedBands(fast);
      onApplyBandLock(false, fast);
    } else {
      setAutoMode(false);
      const cov = ['B1', 'B3', 'B5', 'B28'];
      setSelectedBands(cov);
      onApplyBandLock(false, cov);
    }
  };

  const handleAddApnSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!apnName.trim() || !apnValue.trim()) return;
    onAddApn({
      name: apnName.trim(),
      apn: apnValue.trim(),
      username: apnUser.trim(),
      password: apnPass.trim(),
      authType: 'none',
      ipType: apnIpType,
    });
    setApnName('');
    setApnValue('');
    setApnUser('');
    setApnPass('');
    setShowAddApn(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
            {isBn ? 'নেটওয়ার্ক, ব্যান্ড লক ও APN' : 'Network, Band Lock & APN'}
          </h2>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            {isBn
              ? 'ভালো স্পিড ও স্থির সিগন্যালের জন্য পছন্দের LTE ব্যান্ড লক করুন'
              : 'Lock preferred LTE bands for stronger speed and stability'}
          </p>
        </div>

        <div className="inline-flex items-center gap-1 rounded-lg bg-slate-200/70 p-1 dark:bg-slate-800">
          {([
            { id: 'auto', label: 'Auto 4G/3G' },
            { id: '4g_only', label: '4G Only' },
            { id: '3g_only', label: '3G Only' },
          ] as Array<{ id: NetworkMode; label: string }>).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => onUpdateNetwork({ networkMode: m.id })}
              className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                state.networkMode === m.id
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {/* Band Lock Matrix */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111827]">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {isBn
                ? `LTE ব্যান্ড লক (${state.deviceInfo.model || 'Olax Router'})`
                : `LTE Band Lock (${state.deviceInfo.model || 'Olax Router'})`}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isBn ? 'বর্তমান সক্রিয় ব্যান্ড:' : 'Currently active:'}{' '}
              <span className="font-mono font-semibold text-teal-700 dark:text-teal-400">
                {state.activeBands.join(' + ')}
              </span>
              {' · '}
              {autoMode
                ? isBn
                  ? 'অটো নির্বাচন চালু'
                  : 'Auto selection enabled'
                : isBn
                  ? `${selectedBands.length}টি ব্যান্ড নির্বাচিত`
                  : `${selectedBands.length} bands selected`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => applyPreset('auto')}
              className="whitespace-nowrap rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {isBn ? 'সব ব্যান্ড (Auto)' : 'All Bands (Auto)'}
            </button>
            <button
              type="button"
              onClick={() => applyPreset('speed')}
              className="whitespace-nowrap rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {isBn ? 'সর্বোচ্চ স্পিড (B3+B40+B41)' : 'Fastest (B3+B40+B41)'}
            </button>
            <button
              type="button"
              onClick={() => applyPreset('coverage')}
              className="whitespace-nowrap rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {isBn ? 'ভালো সিগন্যাল (B1+B3+B28)' : 'Best Signal (B1+B3+B28)'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {OLAX_M100_BANDS.map((band) => {
            const isSelected = autoMode || selectedBands.includes(band.id);
            const isLive = state.activeBands.includes(band.id);
            return (
              <button
                key={band.id}
                type="button"
                onClick={() => toggleBand(band.id)}
                className={`flex items-start justify-between rounded-lg border p-3.5 text-left transition-colors ${
                  isSelected
                    ? 'border-teal-600 bg-teal-50/50 dark:border-teal-500 dark:bg-teal-950/25'
                    : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900/40 dark:hover:border-slate-700'
                }`}
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {band.id}
                    </span>
                    <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                      {band.freq} · {band.mode}
                    </span>
                    {isLive && (
                      <span className="text-[11px] font-medium text-teal-700 dark:text-teal-400">
                        · {isBn ? 'সক্রিয়' : 'Active'}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                    {isBn ? band.noteBn : band.noteEn}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-400">{band.bdCarriers}</p>
                </div>
                <span
                  className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border ${
                    isSelected
                      ? 'border-teal-600 bg-teal-600 text-white dark:border-teal-500 dark:bg-teal-500'
                      : 'border-slate-300 dark:border-slate-600'
                  }`}
                >
                  {isSelected && <Check className="h-3.5 w-3.5" />}
                </span>
              </button>
            );
          })}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <ToggleSwitch
              checked={state.roamingEnabled}
              onChange={(next) => onUpdateNetwork({ roamingEnabled: next })}
              label={isBn ? 'ডেটা রোমিং' : 'Data roaming'}
            />
            <span className="text-sm text-slate-700 dark:text-slate-300">
              {isBn ? 'ডেটা রোমিং চালু রাখুন' : 'Enable data roaming'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
              Mask: <strong className="text-slate-800 dark:text-slate-200">{computeLteBandHexMask(selectedBands, autoMode)}</strong>
            </span>
            <button
              type="button"
              onClick={() => onApplyBandLock(autoMode, selectedBands)}
              className="whitespace-nowrap rounded-lg bg-[#0d7279] px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-[#0b5c63]"
            >
              {isBn ? 'ব্যান্ড লক প্রয়োগ করুন' : 'Apply Band Lock'}
            </button>
          </div>
        </div>
      </section>

      {/* Signal Telemetry + Carrier Selector */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111827] lg:col-span-5">
          <h3 className="mb-4 text-base font-semibold text-slate-900 dark:text-slate-100">
            {isBn ? 'রেডিও সিগন্যাল তথ্য' : 'Radio Signal Metrics'}
          </h3>
          <dl className="divide-y divide-slate-100 text-sm dark:divide-slate-800">
            <div className="flex justify-between py-2.5">
              <dt className="text-slate-500 dark:text-slate-400">RSRP</dt>
              <dd className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {state.signal.rsrp} dBm{' '}
                <span className={`font-sans text-xs font-medium ${rsrpQuality.toneClass}`}>
                  ({rsrpQuality.label})
                </span>
              </dd>
            </div>
            <div className="flex justify-between py-2.5">
              <dt className="text-slate-500 dark:text-slate-400">RSRQ</dt>
              <dd className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {state.signal.rsrq} dB
              </dd>
            </div>
            <div className="flex justify-between py-2.5">
              <dt className="text-slate-500 dark:text-slate-400">RSSI</dt>
              <dd className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {state.signal.rssi} dBm
              </dd>
            </div>
            <div className="flex justify-between py-2.5">
              <dt className="text-slate-500 dark:text-slate-400">SINR</dt>
              <dd className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {state.signal.sinr} dB{' '}
                <span className={`font-sans text-xs font-medium ${sinrQuality.toneClass}`}>
                  ({sinrQuality.label})
                </span>
              </dd>
            </div>
            <div className="flex justify-between py-2.5">
              <dt className="text-slate-500 dark:text-slate-400">Cell ID</dt>
              <dd className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {state.signal.cellId}
              </dd>
            </div>
            <div className="flex justify-between py-2.5">
              <dt className="text-slate-500 dark:text-slate-400">PCI / EARFCN</dt>
              <dd className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {state.signal.pci} / {state.signal.earfcn}
              </dd>
            </div>
          </dl>

          <div className="mt-5 border-t border-slate-100 pt-4 dark:border-slate-800">
            <label className="mb-1.5 block text-xs font-medium text-slate-500 dark:text-slate-400">
              {isBn ? 'অপারেটর / সিম প্রোফাইল' : 'Carrier / SIM Profile'}
            </label>
            <select
              value={state.carrier}
              onChange={(e) => onUpdateNetwork({ carrier: e.target.value })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              {BD_CARRIER_PRESETS.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name} (APN: {c.apn})
                </option>
              ))}
            </select>
          </div>
        </section>

        {/* APN Manager */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111827] lg:col-span-7">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {isBn ? 'APN প্রোফাইল ব্যবস্থাপনা' : 'APN Profiles'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isBn
                  ? 'সিম অনুযায়ী সঠিক Access Point Name সক্রিয় করুন'
                  : 'Activate or create Access Point Names for your SIM'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAddApn((v) => !v)}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Plus className="h-3.5 w-3.5" />
              {isBn ? 'নতুন APN' : 'Add APN'}
            </button>
          </div>

          {showAddApn && (
            <form
              onSubmit={handleAddApnSubmit}
              className="mb-5 grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-900 sm:grid-cols-2"
            >
              <input
                type="text"
                required
                placeholder={isBn ? 'প্রোফাইল নাম (যেমন: Teletalk)' : 'Profile Name'}
                value={apnName}
                onChange={(e) => setApnName(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
              <input
                type="text"
                required
                placeholder={isBn ? 'APN (যেমন: gprs)' : 'APN (e.g. gprs)'}
                value={apnValue}
                onChange={(e) => setApnValue(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
              <input
                type="text"
                placeholder={isBn ? 'ইউজারনেম (ঐচ্ছিক)' : 'Username (optional)'}
                value={apnUser}
                onChange={(e) => setApnUser(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
              <div className="flex gap-2">
                <input
                  type="password"
                  placeholder={isBn ? 'পাসওয়ার্ড (ঐচ্ছিক)' : 'Password (optional)'}
                  value={apnPass}
                  onChange={(e) => setApnPass(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
                <select
                  value={apnIpType}
                  onChange={(e) => setApnIpType(e.target.value as ApnProfile['ipType'])}
                  className="rounded-lg border border-slate-300 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  <option value="IPv4v6">IPv4v6</option>
                  <option value="IPv4">IPv4</option>
                  <option value="IPv6">IPv6</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 sm:col-span-2">
                <button
                  type="button"
                  onClick={() => setShowAddApn(false)}
                  className="rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-200 dark:text-slate-400 dark:hover:bg-slate-800"
                >
                  {isBn ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-teal-700 px-4 py-1.5 text-xs font-medium text-white hover:bg-teal-800 dark:bg-teal-600"
                >
                  {isBn ? 'যোগ করুন' : 'Save APN'}
                </button>
              </div>
            </form>
          )}

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {state.apns.map((profile) => (
              <div
                key={profile.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3.5"
              >
                <div>
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    {profile.name}
                    {profile.isActive && (
                      <span className="ml-2 text-xs font-medium text-teal-700 dark:text-teal-400">
                        · {isBn ? 'সক্রিয়' : 'Active'}
                      </span>
                    )}
                  </p>
                  <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
                    {profile.apn} · {profile.ipType}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {!profile.isActive && (
                    <button
                      type="button"
                      onClick={() => onSetActiveApn(profile.id)}
                      className="whitespace-nowrap rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-teal-600 hover:text-teal-700 dark:border-slate-700 dark:text-slate-300 dark:hover:border-teal-500 dark:hover:text-teal-400"
                    >
                      {isBn ? 'সক্রিয় করুন' : 'Activate'}
                    </button>
                  )}
                  {state.apns.length > 1 && !profile.isActive && (
                    <button
                      type="button"
                      onClick={() => onDeleteApn(profile.id)}
                      aria-label={`Delete ${profile.name}`}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
