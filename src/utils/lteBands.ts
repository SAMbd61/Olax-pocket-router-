/**
 * Converts LTE band IDs (e.g. ['B1', 'B3', 'B40']) into the exact 64-bit hex
 * bitmask expected by ZTE ZX297520V3E firmware (BAND_SELECT / SET_NETWORK_BAND_LOCK).
 * Bit position = bandNumber - 1.
 */
export function computeLteBandHexMask(bands: string[], autoAll = false): string {
  const target = autoAll
    ? ['B1', 'B3', 'B5', 'B7', 'B20', 'B28', 'B38', 'B40', 'B41']
    : bands;

  let mask = BigInt(0);
  for (const band of target) {
    const num = Number(band.replace(/[^0-9]/g, ''));
    if (Number.isInteger(num) && num >= 1 && num <= 64) {
      mask |= BigInt(1) << BigInt(num - 1);
    }
  }
  return `0x${mask.toString(16)}`;
}

export function encodeWifiPasswordBase64(password: string): string {
  try {
    return btoa(unescape(encodeURIComponent(password)));
  } catch {
    return password;
  }
}

export function parseBandwidthToSleepMinutes(val: 'never' | '5' | '10' | '20' | '30' | '60' | '120'): number {
  if (val === 'never') return 0;
  return Number(val);
}

export function mapWifiPowerToCoverage(mode: 'high' | 'medium' | 'eco'): 'long_mode' | 'medium_mode' | 'short_mode' {
  if (mode === 'high') return 'long_mode';
  if (mode === 'medium') return 'medium_mode';
  return 'short_mode';
}
