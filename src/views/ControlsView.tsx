import {
  BarChart3,
  PieChart,
  Radio,
  Shield,
  Users,
} from 'lucide-react';
import { MacFilterMode, NavTab, RouterState } from '../types';
import { TealActionRow } from '../components/TealActionRow';

interface ControlsViewProps {
  state: RouterState;
  onNavigate: (tab: NavTab) => void;
  onCycleMacFilter: () => void;
}

const MAC_LABELS: Record<MacFilterMode, { bn: string; en: string }> = {
  off: { bn: 'বন্ধ', en: 'Off' },
  blacklist: { bn: 'ব্ল্যাকলিস্ট', en: 'Blacklist' },
  whitelist: { bn: 'হোয়াইটলিস্ট', en: 'Whitelist' },
};

export function ControlsView({
  state,
  onNavigate,
  onCycleMacFilter,
}: ControlsViewProps) {
  const isBn = state.language === 'bn';
  const activeCount = state.devices.filter((d) => !d.blocked).length;
  const blockedCount = state.devices.filter((d) => d.blocked).length;

  return (
    <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
      <TealActionRow
        title={isBn ? 'ইউজার ম্যানেজমেন্ট' : 'User Management'}
        subtitle={
          isBn
            ? `সক্রিয় ${activeCount}টি · ব্লক ${blockedCount}টি`
            : `${activeCount} active · ${blockedCount} blocked`
        }
        icon={<Users className="h-6 w-6" />}
        onClick={() => onNavigate('devices')}
        showChevron
      />

      <TealActionRow
        title={isBn ? 'ডেটা লিমিট সেটিংস' : 'Usage Limit Per User'}
        subtitle={`${state.dataPlan.monthUsedGb.toFixed(1)} / ${state.dataPlan.monthlyLimitGb} GB`}
        icon={<PieChart className="h-6 w-6" />}
        onClick={() => onNavigate('data')}
        showChevron
      />

      <TealActionRow
        title={isBn ? 'নেটওয়ার্ক টাওয়ার ও ব্যান্ড লক' : 'Network Towers'}
        subtitle={`${state.activeBands.join(' + ')} · ${state.signal.rsrp} dBm`}
        icon={<Radio className="h-6 w-6" />}
        onClick={() => onNavigate('network')}
        showChevron
      />

      <TealActionRow
        title={isBn ? 'কন্ট্রোল ও MAC ফিল্টার' : 'Controls'}
        subtitle={
          isBn
            ? `ব্ল্যাকলিস্ট ${state.macBlacklist.length} · হোয়াইটলিস্ট ${state.macWhitelist.length} (ট্যাপ করুন)`
            : `Blacklist ${state.macBlacklist.length} · Whitelist ${state.macWhitelist.length} (tap to cycle)`
        }
        valueLabel={
          isBn
            ? MAC_LABELS[state.macFilterMode].bn
            : MAC_LABELS[state.macFilterMode].en
        }
        icon={<Shield className="h-6 w-6" />}
        onClick={onCycleMacFilter}
      />

      <TealActionRow
        title={isBn ? 'ডেটা ব্যবহারের হিসাব' : 'Usage'}
        subtitle={isBn ? '৭ ও ৩০ দিনের বিস্তারিত গ্রাফ' : '7 & 30 day consumption charts'}
        valueLabel={`${state.dataPlan.todayUsedGb.toFixed(2)} GB`}
        icon={<BarChart3 className="h-6 w-6" />}
        onClick={() => onNavigate('data')}
        showChevron
      />
    </div>
  );
}
