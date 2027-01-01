import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  Lock,
  QrCode,
  Save,
  Smartphone,
  Users,
  Wifi,
} from 'lucide-react';
import { RouterState, SecurityMode, WifiBandConfig, WifiBandKey } from '../types';
import { generateStrongPassword } from '../utils/formatters';
import { TealActionRow } from '../components/TealActionRow';
import { ToggleSwitch } from '../components/Controls';
import { WifiQrCode } from '../components/WifiQrCode';
import { ActionModal } from '../components/ActionModal';

interface WifiViewProps {
  state: RouterState;
  onToggleData: (next: boolean) => void;
  onSaveBand: (band: WifiBandKey, next: WifiBandConfig) => void;
  onUpdateMaxUsers: (band: WifiBandKey, maxUsers: number) => void;
  onUpdateFlags: (
    patch: Partial<
      Pick<RouterState, 'showWifiPassword' | 'showWifiBarcode' | 'showSimNumber' | 'simPhoneNumber'>
    >
  ) => void;
  onNotify: (msg: string) => void;
}

const CHANNELS_24 = ['auto', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11'];
const CHANNELS_58 = ['auto', '36', '40', '44', '48', '149', '153', '157', '161'];

export function WifiView({
  state,
  onToggleData,
  onSaveBand,
  onUpdateMaxUsers,
  onUpdateFlags,
  onNotify,
}: WifiViewProps) {
  const isBn = state.language === 'bn';
  const [selectedBand, setSelectedBand] = useState<WifiBandKey>('2.4ghz');
  const [editingPanel, setEditingPanel] = useState<'none' | 'ssid' | 'password' | 'users' | 'sim' | 'qr'>('none');
  const [draft, setDraft] = useState<WifiBandConfig>(state.wifi['2.4ghz']);
  const [simDraft, setSimDraft] = useState(state.simPhoneNumber);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (editingPanel === 'none') {
      setDraft(state.wifi[selectedBand]);
    }
  }, [state.wifi, selectedBand, editingPanel]);

  useEffect(() => {
    if (editingPanel !== 'sim') {
      setSimDraft(state.simPhoneNumber);
    }
  }, [state.simPhoneNumber, editingPanel]);

  const switchBand = (band: WifiBandKey) => {
    setSelectedBand(band);
    setDraft(state.wifi[band]);
  };

  const currentSaved = state.wifi[selectedBand];

  const handleOpenPanel = (panel: 'ssid' | 'password' | 'users' | 'sim' | 'qr') => {
    setDraft(state.wifi[selectedBand]);
    setSimDraft(state.simPhoneNumber);
    setEditingPanel(panel);
  };

  const handleSaveDraft = () => {
    const cleanSsid = draft.ssid.trim();
    if (!cleanSsid || cleanSsid.length > 32) {
      onNotify(isBn ? 'সঠিক Wi-Fi নাম লিখুন (১–৩২ অক্ষর)' : 'Enter a valid Wi-Fi name (1–32 chars)');
      return;
    }
    if (!/^[\x20-\x7E]+$/.test(cleanSsid) || /["'\\;]/.test(cleanSsid)) {
      onNotify(
        isBn
          ? 'Wi-Fi নামে শুধু ইংরেজি অক্ষর ও সংখ্যা ব্যবহার করুন (ইমোজি বা " \' \\ ; বাদে)'
          : 'Use standard ASCII chars only in Wi-Fi name (no emojis or quotes)'
      );
      return;
    }
    if (draft.password.length < 8 || draft.password.length > 63) {
      onNotify(isBn ? 'পাসওয়ার্ড ৮–৬৩ অক্ষরের হতে হবে' : 'Password must be 8–63 chars');
      return;
    }
    if (!/^[\x20-\x7E]+$/.test(draft.password) || /["'\\;]/.test(draft.password)) {
      onNotify(
        isBn
          ? 'পাসওয়ার্ডে শুধু ইংরেজি অক্ষর, সংখ্যা বা সাধারণ চিহ্ন ব্যবহার করুন'
          : 'Use standard ASCII chars only in Wi-Fi password'
      );
      return;
    }
    onSaveBand(selectedBand, { ...draft, ssid: cleanSsid });
    setEditingPanel('none');
  };

  const copyPassword = () => {
    navigator.clipboard?.writeText(draft.password).catch(() => {});
    setCopied(true);
    onNotify(isBn ? 'পাসওয়ার্ড কপি করা হয়েছে' : 'Password copied');
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="space-y-4">
      {/* Dual Band Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-full bg-white p-1 shadow-xs ring-1 ring-[#0d7279]/15 dark:bg-[#0f1f24] dark:ring-teal-500/20">
          {(['2.4ghz', '5.8ghz'] as WifiBandKey[]).map((band) => (
            <button
              key={band}
              type="button"
              onClick={() => switchBand(band)}
              className={`whitespace-nowrap rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                selectedBand === band
                  ? 'bg-[#0d7279] text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
              }`}
            >
              {band === '2.4ghz' ? '2.4 GHz' : '5.8 GHz'}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 rounded-full bg-white px-3 py-1.5 text-xs font-medium text-slate-700 ring-1 ring-[#0d7279]/15 dark:bg-[#0f1f24] dark:text-slate-200 dark:ring-teal-500/20">
          <span>
            {selectedBand === '2.4ghz' ? '2.4G' : '5.8G'} {isBn ? 'রেডিও' : 'Radio'}
          </span>
          <ToggleSwitch
            checked={currentSaved.enabled}
            onChange={(next) =>
              onSaveBand(selectedBand, { ...currentSaved, enabled: next })
            }
            label={`Toggle ${selectedBand}`}
          />
        </div>
      </div>

      {/* Tactile Deep-Teal Rows */}
      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
        <TealActionRow
          title={isBn ? 'ইন্টারনেট সংযোগ' : 'Internet'}
          subtitle={isBn ? 'ট্যাপ করে চালু বা বন্ধ করুন' : 'Tap to connect or pause'}
          valueLabel={
            state.mobileDataEnabled
              ? isBn
                ? 'সংযুক্ত'
                : 'Connected'
              : isBn
                ? 'বন্ধ'
                : 'Paused'
          }
          icon={<Globe className="h-6 w-6" />}
          onClick={() => onToggleData(!state.mobileDataEnabled)}
        />

        <TealActionRow
          title={isBn ? 'ওয়াই-ফাই নাম (SSID)' : 'Wi-Fi Name'}
          valueLabel={currentSaved.ssid || '—'}
          icon={<Wifi className="h-6 w-6" />}
          onClick={() => handleOpenPanel('ssid')}
        />

        <TealActionRow
          title={isBn ? 'Wi-Fi পাসওয়ার্ড পরিবর্তন' : 'Edit Wi-Fi Password'}
          valueLabel={state.showWifiPassword ? (currentSaved.password || '—') : '••••••••'}
          icon={<Lock className="h-6 w-6" />}
          onClick={() => handleOpenPanel('password')}
        />

        <TealActionRow
          title={isBn ? 'Wi-Fi QR কোড' : 'Wi-Fi QR Code'}
          subtitle={isBn ? 'স্ক্যান করে সরাসরি যুক্ত হোন' : 'Scan to join without typing'}
          icon={<QrCode className="h-6 w-6" />}
          onClick={() => handleOpenPanel('qr')}
          showChevron
        />

        <TealActionRow
          title={isBn ? 'সর্বোচ্চ ব্যবহারকারী' : 'Maximum Users'}
          valueLabel={
            isBn ? `${currentSaved.maxUsers} ডিভাইস` : `${currentSaved.maxUsers} Devices`
          }
          icon={<Users className="h-6 w-6" />}
          onClick={() => handleOpenPanel('users')}
        />

        <TealActionRow
          title={isBn ? '4G সিম নম্বর দেখুন / পরিবর্তন' : 'Show/Edit 4G Number'}
          subtitle={isBn ? 'নম্বর এডিট করতে ট্যাপ করুন' : 'Tap to reveal or edit SIM number'}
          valueLabel={state.showSimNumber ? (state.simPhoneNumber || '—') : '•••••••••••'}
          icon={<Smartphone className="h-6 w-6" />}
          onClick={() => handleOpenPanel('sim')}
        />

        <TealActionRow
          title={isBn ? 'Wi-Fi পাসওয়ার্ড দেখুন / লুকান' : 'Show/Hide Wi-Fi Password'}
          valueLabel={
            state.showWifiPassword
              ? isBn
                ? 'দৃশ্যমান'
                : 'Visible'
              : isBn
                ? 'লুকানো'
                : 'Hidden'
          }
          icon={state.showWifiPassword ? <EyeOff className="h-6 w-6" /> : <Eye className="h-6 w-6" />}
          onClick={() => onUpdateFlags({ showWifiPassword: !state.showWifiPassword })}
        />

        <TealActionRow
          title={isBn ? 'বারকোড / QR দেখুন বা লুকান' : 'Show/Hide Barcode'}
          valueLabel={
            state.showWifiBarcode
              ? isBn
                ? 'চালু'
                : 'Shown'
              : isBn
                ? 'বন্ধ'
                : 'Hidden'
          }
          icon={<QrCode className="h-6 w-6" />}
          onClick={() => onUpdateFlags({ showWifiBarcode: !state.showWifiBarcode })}
        />
      </div>

      {/* Inline QR preview when "Show/Hide Barcode" toggle is turned on */}
      {state.showWifiBarcode && (
        <section className="flex flex-col items-center rounded-3xl border border-[#0d7279]/20 bg-white p-6 text-center shadow-sm dark:border-teal-500/20 dark:bg-[#0f1f24]">
          <h3 className="text-base font-bold text-[#0b5c63] dark:text-teal-300">
            {isBn ? 'স্ক্যান করে Wi-Fi এ যুক্ত হোন' : 'Scan to Join Wi-Fi'}
          </h3>
          <p className="mt-1 font-mono text-xs text-slate-500 dark:text-slate-400">
            {currentSaved.ssid} · {selectedBand === '2.4ghz' ? '2.4 GHz' : '5.8 GHz'}
          </p>
          <div className="mt-4">
            <WifiQrCode
              ssid={currentSaved.ssid}
              password={currentSaved.password}
              hidden={currentSaved.hidden}
              size={180}
            />
          </div>
        </section>
      )}

      {/* SSID & Radio Settings Modal */}
      <ActionModal
        open={editingPanel === 'ssid'}
        title={isBn ? 'Wi-Fi নাম ও নিরাপত্তা' : 'Wi-Fi Name & Radio'}
        subtitle={selectedBand === '2.4ghz' ? '2.4 GHz' : '5.8 GHz'}
        onClose={() => setEditingPanel('none')}
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-medium text-slate-500">SSID</label>
            <input
              type="text"
              maxLength={32}
              value={draft.ssid}
              onChange={(e) => setDraft((p) => ({ ...p, ssid: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-medium text-slate-500">
              {isBn ? 'সিকিউরিটি মোড' : 'Security Mode'}
            </label>
            <select
              value={draft.security}
              onChange={(e) =>
                setDraft((p) => ({ ...p, security: e.target.value as SecurityMode }))
              }
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              <option value="WPA2-PSK">WPA2-PSK</option>
              <option value="WPA/WPA2-PSK">WPA/WPA2-PSK</option>
              <option value="WPA3/WPA2-Mixed">WPA3/WPA2 Mixed</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">
              {isBn ? 'ওয়াই-ফাই চ্যানেল' : 'Channel'}
            </label>
            <select
              value={draft.channel}
              onChange={(e) => setDraft((p) => ({ ...p, channel: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              {(selectedBand === '2.4ghz' ? CHANNELS_24 : CHANNELS_58).map((ch) => (
                <option key={ch} value={ch}>
                  {ch === 'auto' ? (isBn ? 'অটো (Auto)' : 'Auto') : `Channel ${ch}`}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">
              {isBn ? 'চ্যানেল ব্যান্ডউইথ' : 'Bandwidth'}
            </label>
            <select
              value={draft.bandwidth}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  bandwidth: e.target.value as WifiBandConfig['bandwidth'],
                }))
              }
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              <option value="auto">{isBn ? 'অটো (Auto)' : 'Auto'}</option>
              <option value="20">20 MHz</option>
              <option value="40">40 MHz</option>
              {selectedBand === '5.8ghz' && <option value="80">80 MHz</option>}
            </select>
          </div>
          <div className="flex items-center justify-between sm:col-span-2">
            <span className="text-sm text-slate-700 dark:text-slate-300">
              {isBn ? 'নেটওয়ার্ক নাম লুকিয়ে রাখুন (Hidden SSID)' : 'Hide SSID from scans'}
            </span>
            <ToggleSwitch
              checked={draft.hidden}
              onChange={(hidden) => setDraft((p) => ({ ...p, hidden }))}
              label="Hide SSID"
            />
          </div>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => setEditingPanel('none')}
            className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300"
          >
            {isBn ? 'বাতিল' : 'Cancel'}
          </button>
          <button
            type="button"
            onClick={handleSaveDraft}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0d7279] px-5 py-2 text-xs font-semibold text-white hover:bg-[#0b5c63]"
          >
            <Save className="h-3.5 w-3.5" />
            {isBn ? 'সেভ করুন' : 'Save'}
          </button>
        </div>
      </ActionModal>

      {/* Edit Password Modal */}
      <ActionModal
        open={editingPanel === 'password'}
        title={isBn ? 'Wi-Fi পাসওয়ার্ড পরিবর্তন' : 'Edit Wi-Fi Password'}
        subtitle={currentSaved.ssid}
        onClose={() => setEditingPanel('none')}
      >
        <div className="mb-2 flex items-center justify-end gap-4 text-xs">
          <button
            type="button"
            onClick={() => setDraft((p) => ({ ...p, password: generateStrongPassword(12) }))}
            className="inline-flex items-center gap-1 font-semibold text-[#0d7279] hover:underline dark:text-teal-400"
          >
            <KeyRound className="h-3.5 w-3.5" />
            {isBn ? 'নতুন তৈরি' : 'Generate'}
          </button>
          <button
            type="button"
            onClick={copyPassword}
            className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-900 dark:text-slate-300"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
            {isBn ? 'কপি' : 'Copy'}
          </button>
        </div>
        <input
          type="text"
          maxLength={63}
          value={draft.password}
          onChange={(e) => setDraft((p) => ({ ...p, password: e.target.value }))}
          className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
        />
        {draft.password.length < 8 && (
          <p className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">
            {isBn
              ? 'নিরাপত্তার জন্য পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে।'
              : 'Password must be at least 8 characters long.'}
          </p>
        )}
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => setEditingPanel('none')}
            className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300"
          >
            {isBn ? 'বাতিল' : 'Cancel'}
          </button>
          <button
            type="button"
            onClick={handleSaveDraft}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0d7279] px-5 py-2 text-xs font-semibold text-white hover:bg-[#0b5c63]"
          >
            <Save className="h-3.5 w-3.5" />
            {isBn ? 'পাসওয়ার্ড সেভ করুন' : 'Save Password'}
          </button>
        </div>
      </ActionModal>

      {/* Max Users Modal */}
      <ActionModal
        open={editingPanel === 'users'}
        title={isBn ? 'সর্বোচ্চ ডিভাইস সীমা' : 'Maximum Users'}
        subtitle={
          isBn
            ? 'এই রাউটারটি সর্বোচ্চ ১০টি ডিভাইস সমর্থন করে'
            : 'Up to 10 simultaneous devices'
        }
        onClose={() => setEditingPanel('none')}
      >
        <div className="mb-3 flex items-center justify-between">
          <span className="text-sm text-slate-600 dark:text-slate-300">
            {isBn ? 'নির্বাচিত সীমা' : 'Selected Limit'}
          </span>
          <span className="font-mono text-xl font-bold tabular-nums text-[#0d7279] dark:text-teal-400">
            {Math.min(10, Math.max(1, draft.maxUsers))} / 10
          </span>
        </div>
        <input
          type="range"
          min={1}
          max={10}
          value={Math.min(10, Math.max(1, draft.maxUsers))}
          onChange={(e) => setDraft((p) => ({ ...p, maxUsers: Number(e.target.value) }))}
          className="studio-slider w-full bg-slate-200 dark:bg-slate-700"
        />
        <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
          {isBn
            ? 'এখানে শুধু ডিভাইস সীমা বদলাবে — Wi-Fi নাম ও পাসওয়ার্ড পরিবর্তন হবে না।'
            : 'Updates only the device limit without touching SSID or password.'}
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => setEditingPanel('none')}
            className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300"
          >
            {isBn ? 'বাতিল' : 'Cancel'}
          </button>
          <button
            type="button"
            onClick={() => {
              onUpdateMaxUsers(selectedBand, Math.min(10, Math.max(1, draft.maxUsers)));
              setEditingPanel('none');
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0d7279] px-5 py-2 text-xs font-semibold text-white hover:bg-[#0b5c63]"
          >
            <Save className="h-3.5 w-3.5" />
            {isBn ? 'সেভ করুন' : 'Save'}
          </button>
        </div>
      </ActionModal>

      {/* SIM Number Modal */}
      <ActionModal
        open={editingPanel === 'sim'}
        title={isBn ? '4G সিম নম্বর সেটিংস' : '4G SIM Phone Number'}
        onClose={() => setEditingPanel('none')}
      >
        <div className="mb-3 flex items-center justify-between text-sm text-slate-700 dark:text-slate-300">
          <span>{isBn ? 'তালিকায় নম্বর দেখান' : 'Show number on row'}</span>
          <ToggleSwitch
            checked={state.showSimNumber}
            onChange={(next) => onUpdateFlags({ showSimNumber: next })}
            label="Show SIM number"
          />
        </div>
        <input
          type="tel"
          value={simDraft}
          onChange={(e) => setSimDraft(e.target.value)}
          placeholder="+880 17XX-XXXXXX"
          className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
        />
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => setEditingPanel('none')}
            className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300"
          >
            {isBn ? 'বাতিল' : 'Cancel'}
          </button>
          <button
            type="button"
            onClick={() => {
              onUpdateFlags({
                simPhoneNumber: simDraft.trim() || state.simPhoneNumber,
                showSimNumber: true,
              });
              onNotify(isBn ? 'সিম নম্বর সেভ হয়েছে' : 'SIM number saved');
              setEditingPanel('none');
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0d7279] px-5 py-2 text-xs font-semibold text-white hover:bg-[#0b5c63]"
          >
            <Save className="h-3.5 w-3.5" />
            {isBn ? 'সেভ করুন' : 'Save'}
          </button>
        </div>
      </ActionModal>

      {/* QR Code Modal */}
      <ActionModal
        open={editingPanel === 'qr'}
        title={isBn ? 'Wi-Fi QR কোড' : 'Wi-Fi QR Code'}
        subtitle={`${currentSaved.ssid} · ${selectedBand === '2.4ghz' ? '2.4 GHz' : '5.8 GHz'}`}
        onClose={() => setEditingPanel('none')}
      >
        <div className="flex flex-col items-center py-2 text-center">
          <WifiQrCode
            ssid={currentSaved.ssid}
            password={currentSaved.password}
            hidden={currentSaved.hidden}
            size={200}
          />
          <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
            {isBn
              ? 'যেকোনো ফোনের ক্যামেরা দিয়ে স্ক্যান করলে পাসওয়ার্ড ছাড়াই Wi-Fi যুক্ত হবে।'
              : 'Scan with any phone camera to join without typing the password.'}
          </p>
        </div>
      </ActionModal>
    </div>
  );
}
