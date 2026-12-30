export type Language = 'bn' | 'en';
export type ThemeMode = 'light' | 'dark';
export type NavTab =
  | 'home'
  | 'network_manager'
  | 'wifi'
  | 'controls'
  | 'info'
  | 'sms'
  | 'tools'
  | 'network'
  | 'devices'
  | 'data';

export type ConnectionMode = 'live';
export type NetworkMode = 'auto' | '4g_only' | '3g_only';
export type WifiBandKey = '2.4ghz' | '5.8ghz';
export type SecurityMode = 'WPA2-PSK' | 'WPA/WPA2-PSK' | 'WPA3/WPA2-Mixed';
export type MacFilterMode = 'off' | 'blacklist' | 'whitelist';
export interface MacFilterEntry {
  mac: string;
  label: string;
}
export type SpeedLimitOption = 'unlimited' | string;
export type GlobalSpeedLimit = 'full' | string;
export type QosSupportStatus = 'unknown' | 'supported' | 'unsupported';
export type SleepTimerOption = 'never' | '10' | '15' | '30' | '60';
export type WifiPowerMode = 'high' | 'medium' | 'eco';

export interface WifiBandConfig {
  enabled: boolean;
  ssid: string;
  password: string;
  hidden: boolean;
  security: SecurityMode;
  channel: string;
  bandwidth: 'auto' | '20' | '40' | '80';
  maxUsers: number;
}

export interface ApnProfile {
  id: string;
  name: string;
  apn: string;
  username: string;
  password: string;
  authType: 'none' | 'pap' | 'chap';
  ipType: 'IPv4' | 'IPv6' | 'IPv4v6';
  isActive: boolean;
}

export interface ConnectedDevice {
  id: string;
  hostname: string;
  nickname: string;
  deviceType: 'phone' | 'laptop' | 'tablet' | 'tv' | 'iot';
  ip: string;
  mac: string;
  band: WifiBandKey;
  connectedSinceMinutes: number;
  signalRssi: number;
  currentDownMbps: number;
  currentUpMbps: number;
  usedMb: number;
  blocked: boolean;
  speedLimitMbps: SpeedLimitOption;
  uploadLimitMbps?: SpeedLimitOption;
  speedLimitApplied?: 'router' | 'local';
}

export interface SmsMessage {
  id: string;
  folder: 'inbox' | 'sent';
  sender: string;
  body: string;
  timestamp: string;
  read: boolean;
}

export interface DailyUsagePoint {
  dateLabel: string;
  downloadGb: number;
  uploadGb: number;
}

export interface SpeedTestRecord {
  id: string;
  timestamp: string;
  pingMs: number;
  downMbps: number;
  upMbps: number;
}

export interface RouterConnectionConfig {
  mode: ConnectionMode;
  gatewayIp: string;
  adminUsername: string;
  adminPassword: string;
  lastProbeStatus: 'idle' | 'ok' | 'error';
  lastProbeMessage: string;
}

export interface RouterState {
  language: Language;
  theme: ThemeMode;
  connection: RouterConnectionConfig;
  mobileDataEnabled: boolean;
  roamingEnabled: boolean;
  carrier: string;
  simPhoneNumber: string;
  networkType: '4G+' | '4G LTE' | '3G' | 'No Signal';
  networkMode: NetworkMode;
  globalSpeedLimit: GlobalSpeedLimit;
  globalUploadLimit?: GlobalSpeedLimit;
  qosSupport?: QosSupportStatus;
  smartTowerEnabled: boolean;
  statusBarShortcuts: boolean;
  showWifiPassword: boolean;
  showWifiBarcode: boolean;
  showSimNumber: boolean;
  activeBands: string[];
  lockedBands: string[];
  autoBandSelection: boolean;
  signal: {
    bars: number;
    rsrp: number;
    rsrq: number;
    rssi: number;
    sinr: number;
    cellId: string;
    pci: string;
    earfcn: string;
  };
  speed: {
    downMbps: number;
    upMbps: number;
    pingMs: number;
    historyDown: number[];
    historyUp: number[];
  };
  speedTestHistory: SpeedTestRecord[];
  battery: {
    percent: number;
    capacityMah: number;
    isCharging: boolean;
    reverseCharging: boolean;
    tempCelsius: number;
    estimatedHoursLeft: number;
    sleepTimer: SleepTimerOption;
    wifiPowerMode: WifiPowerMode;
  };
  dataPlan: {
    monthlyLimitGb: number;
    warningPercent: number;
    autoDisconnectOnLimit: boolean;
    billingDay: number;
    todayUsedGb: number;
    monthUsedGb: number;
    daily7: DailyUsagePoint[];
    daily30: DailyUsagePoint[];
  };
  wifi: {
    '2.4ghz': WifiBandConfig;
    '5.8ghz': WifiBandConfig;
  };
  macFilterMode: MacFilterMode;
  macBlacklist: MacFilterEntry[];
  macWhitelist: MacFilterEntry[];
  apns: ApnProfile[];
  devices: ConnectedDevice[];
  sms: SmsMessage[];
  uptimeSeconds: number;
  deviceInfo: {
    model: string;
    chipset: string;
    firmware: string;
    hardware: string;
    imei: string;
    iccid: string;
    wanIp: string;
  };
}
