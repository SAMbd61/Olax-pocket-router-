import { GlobalSpeedLimit, Language, SpeedLimitOption } from '../types';

export type SpeedUnit = 'mbps' | 'kbps';

export const DEVICE_SPEED_PRESETS_MBPS: number[] = [
  0.25, 0.5, 1, 2, 3, 5, 8, 10, 15, 20, 30, 50,
];

export const GLOBAL_SPEED_PRESETS_MBPS: number[] = [
  1, 2, 5, 8, 10, 15, 20, 30, 50, 100,
];

export function isUnlimitedSpeed(val: SpeedLimitOption | GlobalSpeedLimit | undefined): boolean {
  if (!val || val === 'unlimited' || val === 'full') return true;
  const num = Number(val);
  return !Number.isFinite(num) || num <= 0;
}

export function formatMbpsNumber(mbps: number): string {
  if (!Number.isFinite(mbps) || mbps <= 0) return '0';
  if (mbps < 1) {
    const kbps = Math.round(mbps * 1000);
    return `${kbps} Kbps`;
  }
  const rounded = Number(mbps.toFixed(2));
  return `${rounded} Mbps`;
}

export function formatSpeedLimit(
  val: SpeedLimitOption | GlobalSpeedLimit | undefined,
  lang: Language,
  isGlobal = false
): string {
  if (isUnlimitedSpeed(val)) {
    if (isGlobal) return lang === 'bn' ? 'আনলিমিটেড (ফুল)' : 'Unlimited (Full)';
    return lang === 'bn' ? 'আনলিমিটেড' : 'Unlimited';
  }
  return formatMbpsNumber(Number(val));
}

export function formatSpeedPair(
  down: SpeedLimitOption | GlobalSpeedLimit | undefined,
  up: SpeedLimitOption | GlobalSpeedLimit | undefined,
  lang: Language
): string {
  const downUnlim = isUnlimitedSpeed(down);
  const upUnlim = isUnlimitedSpeed(up);
  if (downUnlim && upUnlim) {
    return lang === 'bn' ? 'আনলিমিটেড' : 'Unlimited';
  }
  if (!downUnlim && upUnlim) {
    return `↓ ${formatMbpsNumber(Number(down))}`;
  }
  if (downUnlim && !upUnlim) {
    return `↑ ${formatMbpsNumber(Number(up))}`;
  }
  return `↓ ${formatMbpsNumber(Number(down))} · ↑ ${formatMbpsNumber(Number(up))}`;
}

export function speedToKbps(val: SpeedLimitOption | GlobalSpeedLimit | undefined): number {
  if (isUnlimitedSpeed(val)) return 0;
  const mbps = Number(val);
  if (!Number.isFinite(mbps) || mbps <= 0) return 0;
  return Math.max(64, Math.round(mbps * 1000));
}

export function canonicalizeMbps(mbps: number): string {
  const clamped = Math.min(1000, Math.max(0.064, mbps));
  const rounded = Math.round(clamped * 1000) / 1000;
  return String(Number(rounded.toFixed(3)));
}

export function parseCustomSpeedToMbps(raw: string, unit: SpeedUnit): string | null {
  const num = Number(raw.trim());
  if (!Number.isFinite(num) || num <= 0) return null;
  const mbps = unit === 'kbps' ? num / 1000 : num;
  if (mbps < 0.064 || mbps > 1000) return null;
  return canonicalizeMbps(mbps);
}
