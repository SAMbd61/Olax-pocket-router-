import { Language } from '../types';

export function formatUptime(totalSeconds: number, lang: Language): string {
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);

  if (lang === 'bn') {
    if (days > 0) return `${days} দিন ${hours} ঘন্টা ${minutes} মি.`;
    return `${hours} ঘন্টা ${minutes} মিনিট`;
  }
  if (days > 0) return `${days}d ${hours}h ${minutes}m`;
  return `${hours}h ${minutes}m`;
}

export function formatDurationMinutes(minutes: number, lang: Language): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (lang === 'bn') {
    if (h > 0) return `${h} ঘ. ${m} মি.`;
    return `${m} মি.`;
  }
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

export function formatMbOrGb(mb: number): string {
  if (mb >= 1024) {
    return `${(mb / 1024).toFixed(2)} GB`;
  }
  return `${Math.round(mb)} MB`;
}

export function getRsrpQuality(
  rsrp: number,
  lang: Language
): { label: string; toneClass: string } {
  if (rsrp >= -80) {
    return {
      label: lang === 'bn' ? 'চমৎকার' : 'Excellent',
      toneClass: 'text-emerald-700 dark:text-emerald-400',
    };
  }
  if (rsrp >= -90) {
    return {
      label: lang === 'bn' ? 'ভালো' : 'Good',
      toneClass: 'text-teal-700 dark:text-teal-400',
    };
  }
  if (rsrp >= -100) {
    return {
      label: lang === 'bn' ? 'মাঝারি' : 'Fair',
      toneClass: 'text-amber-700 dark:text-amber-400',
    };
  }
  return {
    label: lang === 'bn' ? 'দুর্বল' : 'Weak',
    toneClass: 'text-rose-700 dark:text-rose-400',
  };
}

export function getSinrQuality(
  sinr: number,
  lang: Language
): { label: string; toneClass: string } {
  if (sinr >= 20) {
    return {
      label: lang === 'bn' ? 'খুব পরিষ্কার' : 'Excellent',
      toneClass: 'text-emerald-700 dark:text-emerald-400',
    };
  }
  if (sinr >= 13) {
    return {
      label: lang === 'bn' ? 'ভালো' : 'Good',
      toneClass: 'text-teal-700 dark:text-teal-400',
    };
  }
  if (sinr >= 0) {
    return {
      label: lang === 'bn' ? 'মাঝারি' : 'Moderate',
      toneClass: 'text-amber-700 dark:text-amber-400',
    };
  }
  return {
    label: lang === 'bn' ? 'নয়েজ বেশি' : 'Poor',
    toneClass: 'text-rose-700 dark:text-rose-400',
  };
}

export function generateStrongPassword(length = 12): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789@#$';
  const cryptoObj = typeof window !== 'undefined' ? window.crypto : null;
  let result = '';
  for (let i = 0; i < length; i++) {
    if (cryptoObj && cryptoObj.getRandomValues) {
      const arr = new Uint32Array(1);
      cryptoObj.getRandomValues(arr);
      result += chars[arr[0] % chars.length];
    } else {
      result += chars[Math.floor(Math.random() * chars.length)];
    }
  }
  return result;
}

export function downloadJsonFile(filename: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
