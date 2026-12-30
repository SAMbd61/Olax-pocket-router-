import { RouterState } from '../types';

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

export const INITIAL_ROUTER_STATE: RouterState = {
  language: 'bn',
  theme: 'light',
  connection: {
    mode: 'live',
    gatewayIp: '192.168.0.1',
    adminUsername: 'admin',
    adminPassword: '',
    lastProbeStatus: 'idle',
    lastProbeMessage: '',
  },
  mobileDataEnabled: false,
  roamingEnabled: false,
  carrier: '',
  simPhoneNumber: '',
  networkType: 'No Signal',
  networkMode: 'auto',
  globalSpeedLimit: 'full',
  globalUploadLimit: 'full',
  qosSupport: 'unknown',
  smartTowerEnabled: true,
  statusBarShortcuts: false,
  showWifiPassword: false,
  showWifiBarcode: false,
  showSimNumber: false,
  activeBands: [],
  lockedBands: ['B1', 'B3', 'B5', 'B7', 'B20', 'B28', 'B38', 'B40', 'B41'],
  autoBandSelection: true,
  signal: {
    bars: 0,
    rsrp: 0,
    rsrq: 0,
    rssi: 0,
    sinr: 0,
    cellId: '',
    pci: '',
    earfcn: '',
  },
  speed: {
    downMbps: 0,
    upMbps: 0,
    pingMs: 0,
    historyDown: [0, 0],
    historyUp: [0, 0],
  },
  speedTestHistory: [],
  battery: {
    percent: 0,
    capacityMah: 10000,
    isCharging: false,
    reverseCharging: false,
    tempCelsius: 0,
    estimatedHoursLeft: 0,
    sleepTimer: '30',
    wifiPowerMode: 'medium',
  },
  dataPlan: {
    monthlyLimitGb: 100,
    warningPercent: 80,
    autoDisconnectOnLimit: false,
    billingDay: 1,
    todayUsedGb: 0,
    monthUsedGb: 0,
    daily7: [],
    daily30: [],
  },
  wifi: {
    '2.4ghz': {
      enabled: true,
      ssid: '',
      password: '',
      hidden: false,
      security: 'WPA2-PSK',
      channel: 'auto',
      bandwidth: 'auto',
      maxUsers: 10,
    },
    '5.8ghz': {
      enabled: true,
      ssid: '',
      password: '',
      hidden: false,
      security: 'WPA2-PSK',
      channel: 'auto',
      bandwidth: 'auto',
      maxUsers: 10,
    },
  },
  macFilterMode: 'off',
  macBlacklist: [],
  macWhitelist: [],
  apns: [],
  devices: [],
  sms: [],
  uptimeSeconds: 0,
  deviceInfo: {
    model: 'Olax Router',
    chipset: '',
    firmware: '',
    hardware: '',
    imei: '',
    iccid: '',
    wanIp: '',
  },
};
