import { Check, Copy } from 'lucide-react';
import { useState } from 'react';
import { RouterState } from '../types';
import { formatUptime, getRsrpQuality, getSinrQuality } from '../utils/formatters';

interface DeviceInfoViewProps {
  state: RouterState;
  onNotify: (msg: string) => void;
}

export function DeviceInfoView({ state, onNotify }: DeviceInfoViewProps) {
  const isBn = state.language === 'bn';
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const rsrpQ = getRsrpQuality(state.signal.rsrp, state.language);
  const sinrQ = getSinrQuality(state.signal.sinr, state.language);

  const copyText = (key: string, val: string) => {
    navigator.clipboard?.writeText(val).catch(() => {});
    setCopiedKey(key);
    onNotify(isBn ? `${key} কপি করা হয়েছে` : `${key} copied`);
    setTimeout(() => setCopiedKey(null), 1500);
  };

  const rows: Array<{ key: string; label: string; value: string; copyable?: boolean }> = [
    { key: 'Model', label: isBn ? 'ডিভাইস মডেল' : 'Device Model', value: state.deviceInfo.model || '—' },
    { key: 'Chipset', label: isBn ? 'চিপসেট' : 'Chipset', value: state.deviceInfo.chipset || '—' },
    { key: 'Firmware', label: isBn ? 'ফার্মওয়্যার ভার্সন' : 'Firmware Version', value: state.deviceInfo.firmware || '—' },
    { key: 'Hardware', label: isBn ? 'হার্ডওয়্যার ভার্সন' : 'Hardware Version', value: state.deviceInfo.hardware || '—' },
    { key: 'IMEI', label: 'IMEI', value: state.deviceInfo.imei || '—', copyable: true },
    { key: 'ICCID', label: 'SIM ICCID', value: state.deviceInfo.iccid || '—', copyable: true },
    { key: 'WAN IP', label: 'WAN IP', value: state.mobileDataEnabled && state.deviceInfo.wanIp ? state.deviceInfo.wanIp : '—', copyable: true },
    { key: 'Gateway', label: isBn ? 'গেটওয়ে IP' : 'Gateway IP', value: state.connection.gatewayIp, copyable: true },
    { key: 'Battery', label: isBn ? 'ব্যাটারি ক্ষমতা' : 'Battery Capacity', value: `${state.battery.percent}% (${state.battery.capacityMah.toLocaleString()} mAh)` },
    { key: 'Uptime', label: isBn ? 'সিস্টেম আপটাইম' : 'System Uptime', value: formatUptime(state.uptimeSeconds, state.language) },
  ];

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      <section className="rounded-3xl border border-[#0d7279]/15 bg-white p-6 shadow-xs dark:border-teal-500/20 dark:bg-[#0f1f24] lg:col-span-7">
        <h2 className="mb-4 text-base font-bold text-[#0b5c63] dark:text-teal-300">
          {isBn ? 'হার্ডওয়্যার ও সফটওয়্যার তথ্য' : 'Hardware & Software Details'}
        </h2>
        <dl className="divide-y divide-slate-100 text-sm dark:divide-slate-800">
          {rows.map((r) => (
            <div key={r.key} className="flex items-center justify-between gap-3 py-3">
              <dt className="text-slate-500 dark:text-slate-400">{r.label}</dt>
              <dd className="flex items-center gap-2 font-mono text-xs font-medium tabular-nums text-slate-900 dark:text-slate-100 sm:text-sm">
                <span className="truncate">{r.value}</span>
                {r.copyable && r.value !== '—' && (
                  <button
                    type="button"
                    onClick={() => copyText(r.key, r.value)}
                    aria-label={`Copy ${r.key}`}
                    className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-[#0d7279] dark:hover:bg-slate-800"
                  >
                    {copiedKey === r.key ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </button>
                )}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="rounded-3xl border border-[#0d7279]/15 bg-white p-6 shadow-xs dark:border-teal-500/20 dark:bg-[#0f1f24] lg:col-span-5">
        <h2 className="mb-4 text-base font-bold text-[#0b5c63] dark:text-teal-300">
          {isBn ? 'নেটওয়ার্ক ও সিগন্যাল তথ্য' : 'Radio & Signal Status'}
        </h2>
        <dl className="divide-y divide-slate-100 text-sm dark:divide-slate-800">
          <div className="flex justify-between py-3">
            <dt className="text-slate-500 dark:text-slate-400">{isBn ? 'অপারেটর' : 'Carrier'}</dt>
            <dd className="font-semibold text-slate-900 dark:text-slate-100">{state.carrier || '—'}</dd>
          </div>
          <div className="flex justify-between py-3">
            <dt className="text-slate-500 dark:text-slate-400">{isBn ? 'সক্রিয় ব্যান্ড' : 'Active Bands'}</dt>
            <dd className="font-mono font-semibold text-[#0d7279] dark:text-teal-400">
              {state.activeBands.length > 0 ? state.activeBands.join(' + ') : '—'}
            </dd>
          </div>
          <div className="flex justify-between py-3">
            <dt className="text-slate-500 dark:text-slate-400">RSRP</dt>
            <dd className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {state.signal.rsrp !== 0 ? (
                <>
                  {state.signal.rsrp} dBm ·{' '}
                  <span className={`font-sans text-xs font-medium ${rsrpQ.toneClass}`}>{rsrpQ.label}</span>
                </>
              ) : (
                '—'
              )}
            </dd>
          </div>
          <div className="flex justify-between py-3">
            <dt className="text-slate-500 dark:text-slate-400">RSRQ</dt>
            <dd className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {state.signal.rsrq !== 0 ? `${state.signal.rsrq} dB` : '—'}
            </dd>
          </div>
          <div className="flex justify-between py-3">
            <dt className="text-slate-500 dark:text-slate-400">SINR</dt>
            <dd className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {state.signal.sinr !== 0 ? (
                <>
                  {state.signal.sinr} dB ·{' '}
                  <span className={`font-sans text-xs font-medium ${sinrQ.toneClass}`}>{sinrQ.label}</span>
                </>
              ) : (
                '—'
              )}
            </dd>
          </div>
          <div className="flex justify-between py-3">
            <dt className="text-slate-500 dark:text-slate-400">Cell ID</dt>
            <dd className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {state.signal.cellId || '—'}
            </dd>
          </div>
          <div className="flex justify-between py-3">
            <dt className="text-slate-500 dark:text-slate-400">PCI / EARFCN</dt>
            <dd className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {state.signal.pci || '—'} / {state.signal.earfcn || '—'}
            </dd>
          </div>
        </dl>
      </section>
    </div>
  );
}
