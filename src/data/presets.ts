import { RouterState } from '../types';

export const ROUTER_IMAGE_PATH = '/src/assets/images/olax_m100_router_1798477964496.jpg';

export interface LteBandMeta {
  id: string;
  freq: string;
  mode: 'FDD' | 'TDD';
  bdCarriers: string;
  noteBn: string;
  noteEn: string;
}

export const OLAX_M100_BANDS: LteBandMeta[] = [
  {
    id: 'B1',
    freq: '2100 MHz',
    mode: 'FDD',
    bdCarriers: 'GP · Robi · BL · TT',
    noteBn: 'শহর ও ইনডোর স্পিডের জন্য ভালো',
    noteEn: 'Balanced urban and indoor speed',
  },
  {
    id: 'B3',
    freq: '1800 MHz',
    mode: 'FDD',
    bdCarriers: 'GP · Robi · BL · TT',
    noteBn: 'সর্বাধিক ব্যবহৃত প্রাইমারি 4G ব্যান্ড',
    noteEn: 'Primary nationwide 4G band',
  },
  {
    id: 'B5',
    freq: '850 MHz',
    mode: 'FDD',
    bdCarriers: 'Banglalink · GP',
    noteBn: 'দীর্ঘ দূরত্ব ও ঘরের ভেতর স্থির সিগন্যাল',
    noteEn: 'Strong range and wall penetration',
  },
  {
    id: 'B7',
    freq: '2600 MHz',
    mode: 'FDD',
    bdCarriers: 'GP · Robi',
    noteBn: 'হাই-ক্যাপাসিটি শহর এলাকা',
    noteEn: 'High capacity dense urban zones',
  },
  {
    id: 'B20',
    freq: '800 MHz',
    mode: 'FDD',
    bdCarriers: 'Roaming / Rural',
    noteBn: 'দূরবর্তী গ্রামাঞ্চলের জন্য কভারেজ',
    noteEn: 'Extended rural coverage band',
  },
  {
    id: 'B28',
    freq: '700 MHz',
    mode: 'FDD',
    bdCarriers: 'GP · Robi · BL',
    noteBn: 'সর্বোচ্চ কভারেজ ও বেজমেন্ট সিগন্যাল',
    noteEn: 'Deep indoor & basement coverage',
  },
  {
    id: 'B38',
    freq: '2600 MHz',
    mode: 'TDD',
    bdCarriers: 'TDD Carrier',
    noteBn: 'উচ্চ ডাউনলোড স্পিড (TDD)',
    noteEn: 'High downlink capacity (TDD)',
  },
  {
    id: 'B40',
    freq: '2300 MHz',
    mode: 'TDD',
    bdCarriers: 'GP · Robi · BL',
    noteBn: 'বাংলাদেশে দ্রুতগতির জনপ্রিয় TDD ব্যান্ড',
    noteEn: 'Fast popular TDD band in BD',
  },
  {
    id: 'B41',
    freq: '2500 MHz',
    mode: 'TDD',
    bdCarriers: 'GP · Robi · TT',
    noteBn: 'পিক আওয়ারে সর্বোচ্চ থ্রুপুট',
    noteEn: 'Peak throughput urban TDD band',
  },
];

export const BD_CARRIER_PRESETS: Array<{
  name: string;
  apn: string;
  ussdQuick: Array<{ code: string; labelBn: string; labelEn: string }>;
}> = [
  {
    name: 'Grameenphone',
    apn: 'gpinternet',
    ussdQuick: [
      { code: '*121#', labelBn: 'মেইন মেনু', labelEn: 'Main Menu' },
      { code: '*566#', labelBn: 'ব্যালেন্স চেক', labelEn: 'Balance' },
      { code: '*121*1*2#', labelBn: 'ডেটা প্যাক ব্যালেন্স', labelEn: 'Data Balance' },
      { code: '*2#', labelBn: 'সিম নম্বর', labelEn: 'My Number' },
    ],
  },
  {
    name: 'Robi',
    apn: 'internet',
    ussdQuick: [
      { code: '*222#', labelBn: 'ব্যালেন্স চেক', labelEn: 'Balance' },
      { code: '*3#', labelBn: 'ইন্টারনেট ব্যালেন্স', labelEn: 'Data Balance' },
      { code: '*140#', labelBn: 'মেইন মেনু', labelEn: 'Main Menu' },
      { code: '*2#', labelBn: 'সিম নম্বর', labelEn: 'My Number' },
    ],
  },
  {
    name: 'Banglalink',
    apn: 'blweb',
    ussdQuick: [
      { code: '*124#', labelBn: 'ব্যালেন্স চেক', labelEn: 'Balance' },
      { code: '*5000*500#', labelBn: 'ডেটা ব্যালেন্স', labelEn: 'Data Balance' },
      { code: '*121#', labelBn: 'মেইন মেনু', labelEn: 'Main Menu' },
      { code: '*511#', labelBn: 'সিম নম্বর', labelEn: 'My Number' },
    ],
  },
  {
    name: 'Airtel',
    apn: 'internet',
    ussdQuick: [
      { code: '*778#', labelBn: 'ব্যালেন্স চেক', labelEn: 'Balance' },
      { code: '*3#', labelBn: 'ডেটা ব্যালেন্স', labelEn: 'Data Balance' },
      { code: '*121#', labelBn: 'মেইন মেনু', labelEn: 'Main Menu' },
      { code: '*2#', labelBn: 'সিম নম্বর', labelEn: 'My Number' },
    ],
  },
  {
    name: 'Teletalk',
    apn: 'gprs',
    ussdQuick: [
      { code: '*152#', labelBn: 'ব্যালেন্স ও ডেটা', labelEn: 'Balance & Data' },
      { code: '*111#', labelBn: 'অফার মেনু', labelEn: 'Offers Menu' },
      { code: '*551#', labelBn: 'সিম নম্বর', labelEn: 'My Number' },
    ],
  },
];

function generate30Days(): Array<{ dateLabel: string; downloadGb: number; uploadGb: number }> {
  const arr = [];
  const baseValues = [
    1.8, 2.4, 1.2, 3.1, 2.7, 4.2, 3.6, 2.1, 1.5, 2.9,
    3.4, 2.2, 1.9, 4.6, 3.8, 2.5, 1.7, 2.8, 3.2, 4.1,
    2.6, 1.4, 2.3, 3.9, 4.4, 2.9, 3.5, 2.4, 3.1, 1.84,
  ];
  for (let i = 0; i < 30; i++) {
    const d = 30 - i;
    const dl = baseValues[i];
    const ul = Number((dl * 0.22).toFixed(2));
    arr.push({
      dateLabel: `${d} দিন`,
      downloadGb: dl,
      uploadGb: ul,
    });
  }
  return arr;
}

export const INITIAL_ROUTER_STATE: RouterState = {
  language: 'bn',
  theme: 'light',
  connection: {
    mode: 'demo',
    gatewayIp: '192.168.0.1',
    adminUsername: 'admin',
    adminPassword: '',
    lastProbeStatus: 'idle',
    lastProbeMessage: '',
  },
  mobileDataEnabled: true,
  roamingEnabled: false,
  carrier: 'Grameenphone',
  simPhoneNumber: '+880 1712-489021',
  networkType: '4G+',
  networkMode: '4g_only',
  globalSpeedLimit: 'full',
  smartTowerEnabled: true,
  statusBarShortcuts: false,
  showWifiPassword: false,
  showWifiBarcode: false,
  showSimNumber: false,
  activeBands: ['B3', 'B40'],
  lockedBands: ['B1', 'B3', 'B40', 'B41'],
  autoBandSelection: true,
  signal: {
    bars: 4,
    rsrp: -84,
    rsrq: -9,
    rssi: -58,
    sinr: 18,
    cellId: '40821412',
    pci: '214',
    earfcn: '1650',
  },
  speed: {
    downMbps: 34.8,
    upMbps: 11.4,
    pingMs: 32,
    historyDown: [22.4, 26.1, 29.8, 25.0, 31.6, 38.2, 33.4, 36.1, 29.5, 34.2, 37.9, 34.8],
    historyUp: [7.2, 8.5, 9.1, 7.8, 10.4, 12.6, 11.0, 10.8, 9.6, 11.2, 12.1, 11.4],
  },
  speedTestHistory: [
    { id: 'st-1', timestamp: 'আজ, ১০:১৫ AM', pingMs: 31, downMbps: 38.4, upMbps: 12.1 },
    { id: 'st-2', timestamp: 'গতকাল, ০৮:৪০ PM', pingMs: 35, downMbps: 29.6, upMbps: 9.4 },
  ],
  battery: {
    percent: 78,
    capacityMah: 10000,
    isCharging: false,
    reverseCharging: true,
    tempCelsius: 33,
    estimatedHoursLeft: 14.5,
    sleepTimer: '30',
    wifiPowerMode: 'high',
  },
  dataPlan: {
    monthlyLimitGb: 100,
    warningPercent: 80,
    autoDisconnectOnLimit: false,
    billingDay: 1,
    todayUsedGb: 1.84,
    monthUsedGb: 46.7,
    daily7: [
      { dateLabel: 'শনি', downloadGb: 3.1, uploadGb: 0.7 },
      { dateLabel: 'রবি', downloadGb: 2.4, uploadGb: 0.5 },
      { dateLabel: 'সোম', downloadGb: 4.2, uploadGb: 0.9 },
      { dateLabel: 'মঙ্গল', downloadGb: 2.9, uploadGb: 0.6 },
      { dateLabel: 'বুধ', downloadGb: 3.6, uploadGb: 0.8 },
      { dateLabel: 'বৃহ', downloadGb: 2.8, uploadGb: 0.6 },
      { dateLabel: 'আজ', downloadGb: 1.48, uploadGb: 0.36 },
    ],
    daily30: generate30Days(),
  },
  wifi: {
    '2.4ghz': {
      enabled: true,
      ssid: 'OLAX_M100_2.4G',
      password: 'M100@Home2026',
      hidden: false,
      security: 'WPA2-PSK',
      channel: '6',
      bandwidth: '20',
      maxUsers: 16,
    },
    '5.8ghz': {
      enabled: true,
      ssid: 'OLAX_M100_5G',
      password: 'M100@Fast2026',
      hidden: false,
      security: 'WPA2-PSK',
      channel: '149',
      bandwidth: '40',
      maxUsers: 16,
    },
  },
  macFilterMode: 'off',
  apns: [
    {
      id: 'apn-gp',
      name: 'Grameenphone Internet',
      apn: 'gpinternet',
      username: '',
      password: '',
      authType: 'none',
      ipType: 'IPv4v6',
      isActive: true,
    },
    {
      id: 'apn-robi',
      name: 'Robi Internet',
      apn: 'internet',
      username: '',
      password: '',
      authType: 'none',
      ipType: 'IPv4',
      isActive: false,
    },
    {
      id: 'apn-bl',
      name: 'Banglalink Web',
      apn: 'blweb',
      username: '',
      password: '',
      authType: 'none',
      ipType: 'IPv4',
      isActive: false,
    },
  ],
  devices: [
    {
      id: 'dev-1',
      hostname: 'Pixel-8-Pro',
      nickname: 'আমার ফোন',
      deviceType: 'phone',
      ip: '192.168.0.102',
      mac: 'A4:5E:60:C1:82:1F',
      band: '5.8ghz',
      connectedSinceMinutes: 142,
      signalRssi: -46,
      currentDownMbps: 14.2,
      currentUpMbps: 3.1,
      usedMb: 1248,
      blocked: false,
      speedLimitMbps: 'unlimited',
    },
    {
      id: 'dev-2',
      hostname: 'ThinkPad-X1',
      nickname: 'অফিস ল্যাপটপ',
      deviceType: 'laptop',
      ip: '192.168.0.105',
      mac: '3C:22:FB:90:44:B2',
      band: '5.8ghz',
      connectedSinceMinutes: 265,
      signalRssi: -52,
      currentDownMbps: 16.4,
      currentUpMbps: 6.8,
      usedMb: 3420,
      blocked: false,
      speedLimitMbps: 'unlimited',
    },
    {
      id: 'dev-3',
      hostname: 'iPad-Air',
      nickname: 'ট্যাবলেট',
      deviceType: 'tablet',
      ip: '192.168.0.108',
      mac: 'DC:A9:04:1B:77:93',
      band: '2.4ghz',
      connectedSinceMinutes: 84,
      signalRssi: -58,
      currentDownMbps: 3.1,
      currentUpMbps: 0.9,
      usedMb: 684,
      blocked: false,
      speedLimitMbps: '10',
    },
    {
      id: 'dev-4',
      hostname: 'Samsung-SmartTV',
      nickname: 'লিভিং রুম টিভি',
      deviceType: 'tv',
      ip: '192.168.0.112',
      mac: '88:75:56:E4:11:0A',
      band: '2.4ghz',
      connectedSinceMinutes: 51,
      signalRssi: -63,
      currentDownMbps: 1.1,
      currentUpMbps: 0.6,
      usedMb: 912,
      blocked: false,
      speedLimitMbps: 'unlimited',
    },
    {
      id: 'dev-5',
      hostname: 'Redmi-Note-12',
      nickname: 'অতিথির ফোন',
      deviceType: 'phone',
      ip: '192.168.0.119',
      mac: '64:A2:F9:33:C0:7E',
      band: '2.4ghz',
      connectedSinceMinutes: 18,
      signalRssi: -71,
      currentDownMbps: 0,
      currentUpMbps: 0,
      usedMb: 194,
      blocked: true,
      speedLimitMbps: '5',
    },
  ],
  sms: [
    {
      id: 'sms-1',
      folder: 'inbox',
      sender: 'GP-INFO',
      body: 'আপনার বর্তমান ইন্টারনেট ব্যালেন্স ৫৩.৩ GB। মেয়াদ শেষ হবে ১৪ দিন পর। ব্যালেন্স জানতে ডায়াল করুন *121*1*2#।',
      timestamp: 'আজ, ১০:২৪ AM',
      read: false,
    },
    {
      id: 'sms-2',
      folder: 'inbox',
      sender: '121',
      body: 'আপনার Olax M100 নম্বরে ৫০ GB ৩০ দিনের প্যাক সফলভাবে চালু হয়েছে। চার্জ ৬৯৮ টাকা।',
      timestamp: 'গতকাল, ০৬:১৫ PM',
      read: true,
    },
    {
      id: 'sms-3',
      folder: 'inbox',
      sender: 'GP-ALERT',
      body: 'মাসিক ডেটা ব্যবহার ৪৫ GB অতিক্রম করেছে। অতিরিক্ত চার্জ এড়াতে আপনার ডেটা লিমিট চেক করুন।',
      timestamp: '২ দিন আগে',
      read: true,
    },
    {
      id: 'sms-4',
      folder: 'sent',
      sender: '21213',
      body: 'STATUS',
      timestamp: '৩ দিন আগে',
      read: true,
    },
  ],
  uptimeSeconds: 51842,
  deviceInfo: {
    model: 'OLAX M100',
    chipset: 'ZX297520V3E',
    firmware: 'OLAX_M100_V1.4.2_BD',
    hardware: 'M100_HW_R3',
    imei: '864912058391042',
    iccid: '89880172940018294012',
    wanIp: '100.84.219.47',
  },
};

export function simulateUssdResponse(code: string, carrier: string, monthUsedGb: number, limitGb: number): string {
  const remaining = Math.max(0, limitGb - monthUsedGb).toFixed(2);
  const c = code.trim();
  if (c === '*566#' || c === '*222#' || c === '*124#' || c === '*778#' || c === '*152#') {
    return `${carrier}: মূল ব্যালেন্স ১৪২.৫০ টাকা। মেয়াদ: ২৮ মার্চ ২০২৭।`;
  }
  if (c === '*121*1*2#' || c === '*3#' || c === '*5000*500#') {
    return `${carrier} ডেটা প্যাক: অবশিষ্ট ${remaining} GB (মোট ${limitGb} GB)। মেয়াদ ১৪ দিন।`;
  }
  if (c === '*2#' || c === '*511#' || c === '*551#') {
    return `${carrier} নম্বর: +880 17XX-XXXXXX`;
  }
  if (c === '*121#' || c === '*140#' || c === '*111#') {
    return `${carrier} মেনু:\n1. ব্যালেন্স ও প্যাক\n2. ইন্টারনেট অফার\n3. মিনিট বান্ডেল\n4. কাস্টমার কেয়ার`;
  }
  return `${carrier} (${c}): অনুরোধ সম্পন্ন হয়েছে (ডেমো রেসপন্স)।`;
}
