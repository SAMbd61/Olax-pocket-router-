import { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  LogOut,
  Moon,
  RefreshCw,
  RotateCw,
  Sun,
  Wifi,
} from 'lucide-react';
import {
  ApnProfile,
  GlobalSpeedLimit,
  MacFilterEntry,
  MacFilterMode,
  NavTab,
  RouterState,
  SpeedLimitOption,
  SpeedTestRecord,
  WifiBandConfig,
  WifiBandKey,
} from './types';
import {
  BD_CARRIER_PRESETS,
  INITIAL_ROUTER_STATE,
} from './data/presets';
import {
  checkRouterSession,
  probeRouter,
  RawRouterStation,
  routerGetCommand,
  routerSetCommand,
  syncRouterStatus,
} from './utils/routerApi';
import {
  computeLteBandHexMask,
  encodeWifiPasswordBase64,
} from './utils/lteBands';
import {
  formatSpeedPair,
  isUnlimitedSpeed,
  speedToKbps,
} from './utils/speedLimit';
import { HomeHubView } from './views/HomeHubView';
import { RouterLoginGate } from './components/RouterLoginGate';
import { NetworkManagerView } from './views/NetworkManagerView';
import { WifiView } from './views/WifiView';
import { ControlsView } from './views/ControlsView';
import { DeviceInfoView } from './views/DeviceInfoView';
import { SmsUssdView } from './views/SmsUssdView';
import { ToolsView } from './views/ToolsView';
import { NetworkView } from './views/NetworkView';
import { DevicesView } from './views/DevicesView';
import { DataView } from './views/DataView';
import { MatrixBackground } from './components/MatrixBackground';

const STORAGE_KEY = 'olax_m100_controller_state_v3';
const SPEED_CYCLE: GlobalSpeedLimit[] = ['full', '50', '30', '20', '10', '5', '2', '1'];
const MAC_CYCLE: MacFilterMode[] = ['off', 'blacklist', 'whitelist'];

function loadInitialState(): RouterState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      // Carry over only non-demo user preferences (gateway IP, language, theme) from v2 if present
      const legacyRaw = localStorage.getItem('olax_m100_controller_state_v2');
      if (legacyRaw) {
        const legacy = JSON.parse(legacyRaw) as Partial<RouterState>;
        return {
          ...INITIAL_ROUTER_STATE,
          language: legacy.language === 'en' ? 'en' : 'bn',
          theme: legacy.theme === 'dark' ? 'dark' : 'light',
          connection: {
            ...INITIAL_ROUTER_STATE.connection,
            gatewayIp: legacy.connection?.gatewayIp || INITIAL_ROUTER_STATE.connection.gatewayIp,
          },
        };
      }
      return INITIAL_ROUTER_STATE;
    }
    const parsed = JSON.parse(raw) as Partial<RouterState>;
    return {
      ...INITIAL_ROUTER_STATE,
      ...parsed,
      connection: {
        ...INITIAL_ROUTER_STATE.connection,
        ...(parsed.connection ?? {}),
        mode: 'live',
      },
      signal: {
        ...INITIAL_ROUTER_STATE.signal,
        ...(parsed.signal ?? {}),
      },
      speed: {
        ...INITIAL_ROUTER_STATE.speed,
        ...(parsed.speed ?? {}),
        historyDown:
          Array.isArray(parsed.speed?.historyDown) && parsed.speed.historyDown.length >= 2
            ? parsed.speed.historyDown
            : INITIAL_ROUTER_STATE.speed.historyDown,
        historyUp:
          Array.isArray(parsed.speed?.historyUp) && parsed.speed.historyUp.length >= 2
            ? parsed.speed.historyUp
            : INITIAL_ROUTER_STATE.speed.historyUp,
      },
      battery: {
        ...INITIAL_ROUTER_STATE.battery,
        ...(parsed.battery ?? {}),
      },
      dataPlan: {
        ...INITIAL_ROUTER_STATE.dataPlan,
        ...(parsed.dataPlan ?? {}),
        daily7:
          Array.isArray(parsed.dataPlan?.daily7) && parsed.dataPlan.daily7.length > 0
            ? parsed.dataPlan.daily7
            : INITIAL_ROUTER_STATE.dataPlan.daily7,
        daily30:
          Array.isArray(parsed.dataPlan?.daily30) && parsed.dataPlan.daily30.length > 0
            ? parsed.dataPlan.daily30
            : INITIAL_ROUTER_STATE.dataPlan.daily30,
      },
      wifi: {
        '2.4ghz': {
          ...INITIAL_ROUTER_STATE.wifi['2.4ghz'],
          ...(parsed.wifi?.['2.4ghz'] ?? {}),
        },
        '5.8ghz': {
          ...INITIAL_ROUTER_STATE.wifi['5.8ghz'],
          ...(parsed.wifi?.['5.8ghz'] ?? {}),
        },
      },
      deviceInfo: {
        ...INITIAL_ROUTER_STATE.deviceInfo,
        ...(parsed.deviceInfo ?? {}),
      },
      macBlacklist: Array.isArray(parsed.macBlacklist)
        ? parsed.macBlacklist
        : Array.isArray(parsed.devices)
          ? parsed.devices
              .filter((d) => d.blocked)
              .map((d) => ({ mac: d.mac.toUpperCase(), label: d.nickname || d.hostname }))
          : [],
      macWhitelist: Array.isArray(parsed.macWhitelist) ? parsed.macWhitelist : [],
      globalUploadLimit: parsed.globalUploadLimit ?? 'full',
      qosSupport:
        parsed.qosSupport === 'supported' || parsed.qosSupport === 'unsupported'
          ? parsed.qosSupport
          : 'unknown',
      apns:
        Array.isArray(parsed.apns) && parsed.apns.length > 0
          ? parsed.apns
          : INITIAL_ROUTER_STATE.apns,
      devices: Array.isArray(parsed.devices)
        ? parsed.devices
        : INITIAL_ROUTER_STATE.devices,
      sms: Array.isArray(parsed.sms) ? parsed.sms : INITIAL_ROUTER_STATE.sms,
      speedTestHistory: Array.isArray(parsed.speedTestHistory)
        ? parsed.speedTestHistory
        : INITIAL_ROUTER_STATE.speedTestHistory,
      lockedBands:
        Array.isArray(parsed.lockedBands) && parsed.lockedBands.length > 0
          ? parsed.lockedBands
          : INITIAL_ROUTER_STATE.lockedBands,
      activeBands:
        Array.isArray(parsed.activeBands) && parsed.activeBands.length > 0
          ? parsed.activeBands
          : INITIAL_ROUTER_STATE.activeBands,
    };
  } catch {
    return INITIAL_ROUTER_STATE;
  }
}

function getParentTab(tab: NavTab): NavTab {
  if (tab === 'network' || tab === 'devices' || tab === 'data') return 'controls';
  return 'home';
}

function mapRouterBatteryPercent(
  batteryValue?: string,
  batteryPers?: string,
  batteryVolPercent?: string
): number | null {
  const direct = Number(batteryValue);
  if (batteryValue && !Number.isNaN(direct) && direct > 0) {
    return Math.min(100, Math.round(direct));
  }
  const volPct = Number(batteryVolPercent);
  if (batteryVolPercent && !Number.isNaN(volPct) && volPct > 0) {
    return Math.min(100, Math.round(volPct));
  }
  const pers = Number(batteryPers);
  if (batteryPers !== undefined && batteryPers !== '' && !Number.isNaN(pers)) {
    if (pers <= 4) {
      const table = [5, 25, 50, 75, 100];
      return table[Math.max(0, Math.min(4, Math.round(pers)))];
    }
    return Math.min(100, Math.max(0, Math.round(pers)));
  }
  return null;
}

function mapRouterAuthMode(mode?: string): WifiBandConfig['security'] | null {
  if (!mode) return null;
  const upper = mode.toUpperCase();
  if (upper.includes('WPA3')) return 'WPA3/WPA2-Mixed';
  if (upper === 'WPAPSKWPA2PSK' || upper === 'WPA/WPA2-PSK') return 'WPA/WPA2-PSK';
  if (upper.includes('WPA2')) return 'WPA2-PSK';
  return null;
}

function mapRouterCoverage(cov?: string): RouterState['battery']['wifiPowerMode'] | null {
  if (cov === 'long_mode') return 'high';
  if (cov === 'medium_mode') return 'medium';
  if (cov === 'short_mode') return 'eco';
  return null;
}

function decodeRouterPassword(plain?: string, encoded?: string): string | null {
  const cleanPlain = (plain ?? '').trim();
  if (cleanPlain && !/^\*+$/.test(cleanPlain)) {
    return cleanPlain;
  }
  const cleanEncoded = (encoded ?? '').trim();
  if (cleanEncoded) {
    try {
      const binary = atob(cleanEncoded);
      const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
      const decoded = new TextDecoder().decode(bytes).trim();
      if (decoded) return decoded;
    } catch {
      // Fallback if router stored value unencoded
      if (cleanEncoded.length >= 8) return cleanEncoded;
    }
  }
  return null;
}

function inferDeviceType(name: string): RouterState['devices'][number]['deviceType'] {
  const lower = name.toLowerCase();
  if (lower.includes('mac') || lower.includes('pc') || lower.includes('laptop') || lower.includes('desktop') || lower.includes('win')) return 'laptop';
  if (lower.includes('tab') || lower.includes('ipad')) return 'tablet';
  if (lower.includes('tv') || lower.includes('roku') || lower.includes('chromecast')) return 'tv';
  if (lower.includes('esp') || lower.includes('cam') || lower.includes('iot') || lower.includes('watch')) return 'iot';
  return 'phone';
}

function mapRouterStations(
  rawStations: RawRouterStation[],
  existingDevices: RouterState['devices']
): RouterState['devices'] {
  const prevByMac = new Map(existingDevices.map((d) => [d.mac.toUpperCase(), d]));
  return rawStations
    .filter((s) => Boolean(s.mac_addr))
    .map((s, idx) => {
      const mac = String(s.mac_addr ?? '').toUpperCase();
      const prev = prevByMac.get(mac);
      const hostname = (s.hostname || `Device-${idx + 1}`).trim();
      return {
        id: prev?.id ?? `live-${mac.replace(/:/g, '')}`,
        hostname,
        nickname: prev?.nickname ?? hostname,
        deviceType: prev?.deviceType ?? inferDeviceType(hostname),
        ip: s.ip_addr || prev?.ip || '—',
        mac,
        band: prev?.band ?? '2.4ghz',
        connectedSinceMinutes: prev?.connectedSinceMinutes ?? 0,
        signalRssi: prev?.signalRssi ?? -62,
        currentDownMbps: prev?.currentDownMbps ?? 0,
        currentUpMbps: prev?.currentUpMbps ?? 0,
        usedMb: prev?.usedMb ?? 0,
        blocked: prev?.blocked ?? false,
        speedLimitMbps: prev?.speedLimitMbps ?? 'unlimited',
        uploadLimitMbps: prev?.uploadLimitMbps ?? 'unlimited',
        speedLimitApplied: prev?.speedLimitApplied,
      };
    });
}

export default function App() {
  const [state, setState] = useState<RouterState>(loadInitialState);
  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [toast, setToast] = useState<string | null>(null);
  const [rebooting, setRebooting] = useState(false);
  const [rebootProgress, setRebootProgress] = useState(0);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem('olax_session_auth') === '1';
    } catch {
      return false;
    }
  });
  const lastWifiSaveAtRef = useRef<number>(0);
  const isSyncingRef = useRef<boolean>(false);
  const isCommandInFlightRef = useRef<boolean>(false);
  const consecutiveSyncFailRef = useRef<number>(0);
  const lastAutoProbeAtRef = useRef<number>(0);

  const isLocalOrLanHost = () => {
    const h = window.location.hostname;
    return (
      h === 'localhost' ||
      h === '127.0.0.1' ||
      h === '::1' ||
      h === '[::1]' ||
      /^192\.168\.\d{1,3}\.\d{1,3}$/.test(h) ||
      /^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(h) ||
      /^172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}$/.test(h)
    );
  };

  const isBn = state.language === 'bn';
  const notify = (msg: string) => setToast(msg);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }, [state]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', state.theme === 'dark');
    document.documentElement.lang = state.language;
  }, [state.theme, state.language]);

  // Real 5s live polling from Olax router (only when authenticated & running locally / on LAN)
  useEffect(() => {
    if (!isAuthenticated || rebooting || !isLocalOrLanHost()) return;
    const liveTimer = window.setInterval(() => {
      if (isSyncingRef.current || isCommandInFlightRef.current) return;
      void syncFromLiveRouter();
    }, 5000);
    return () => window.clearInterval(liveTimer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, rebooting, state.connection.gatewayIp]);

  // Auto-detect real Olax M100 when running locally (e.g. Termux / PC on router Wi-Fi)
  const connectLiveNow = async (showFeedback: boolean) => {
    if (isSyncingRef.current && !showFeedback) return;
    const targetIp = state.connection.gatewayIp;
    const localRuntime = isLocalOrLanHost();
    let probe: Awaited<ReturnType<typeof probeRouter>>;

    lastAutoProbeAtRef.current = Date.now();
    isSyncingRef.current = true;
    try {
      probe = await probeRouter(targetIp);
    } finally {
      isSyncingRef.current = false;
    }

    if (!probe.ok) {
      const reason = probe.detail || probe.error || 'UNREACHABLE';
      const isTimeout = reason.startsWith('TIMEOUT_');
      const probeMsgBn = !localRuntime
        ? 'এটি ক্লাউড লিংক — আসল রাউটার কানেক্ট করতে Olax M100 Wi-Fi-এ যুক্ত থেকে Termux-এ চালিয়ে http://localhost:3000 খুলুন।'
        : isTimeout
          ? `${targetIp} সহ কমন রাউটার IP-গুলোতে সাড়া মেলেনি (${reason}) — Olax M100 Wi-Fi সংযোগ যাচাই করুন।`
          : `${targetIp} রাউটারে পৌঁছানো যায়নি (${reason})`;
      const probeMsgEn = !localRuntime
        ? 'Cloud preview cannot reach local router — open http://localhost:3000 from Termux on Olax M100 Wi-Fi.'
        : `Cannot reach ${targetIp} (${reason})`;

      setState((prev) => ({
        ...prev,
        connection: {
          ...prev.connection,
          lastProbeStatus: 'error',
          lastProbeMessage: isBn ? probeMsgBn : probeMsgEn,
        },
      }));
      if (showFeedback) {
        notify(
          !localRuntime
            ? isBn
              ? 'ক্লাউড লিংক থেকে রাউটারে পৌঁছানো যায় না। Termux-এ http://localhost:3000 খুলুন।'
              : 'Cloud preview cannot reach 192.168.0.1. Open http://localhost:3000 in Termux.'
            : isBn
              ? `রাউটার সংযোগ ব্যর্থ: ${reason}`
              : `Router connect failed: ${reason}`
        );
      }
      return;
    }

    const activeIp = probe.ip ?? targetIp;
    const switchedIp = activeIp !== targetIp;
    const detectedModel = probe.model || state.deviceInfo.model || 'Olax Router';
    consecutiveSyncFailRef.current = 0;

    // If Chrome kept sessionStorage auth across a Termux server restart, prompt login cleanly
    if (isAuthenticated && localRuntime) {
      const sess = await checkRouterSession(activeIp);
      if (sess.ok && !sess.hasSession) {
        try {
          sessionStorage.removeItem('olax_session_auth');
        } catch {
          // Ignore storage errors
        }
        setIsAuthenticated(false);
      }
    }

    setState((prev) => ({
      ...prev,
      deviceInfo: {
        ...prev.deviceInfo,
        model: probe.model || prev.deviceInfo.model,
        firmware: probe.firmware || prev.deviceInfo.firmware,
      },
      connection: {
        ...prev.connection,
        gatewayIp: activeIp,
        mode: 'live',
        lastProbeStatus: 'ok',
        lastProbeMessage:
          prev.language === 'bn'
            ? `${activeIp} (${detectedModel}) সরাসরি সংযুক্ত${switchedIp ? ' · অটো-ডিটেক্ট ও সেভ' : ''} (${probe.protocol ?? 'reqproc'}${probe.firmware ? ` · ${probe.firmware}` : ''})।`
            : `Connected directly to ${activeIp} (${detectedModel})${switchedIp ? ' · auto-detected' : ''} (${probe.protocol ?? 'reqproc'}).`,
      },
    }));
    const synced = await syncFromLiveRouter(activeIp, true);
    if (showFeedback) {
      notify(
        synced
          ? isBn
            ? switchedIp
              ? `অটো-ডিটেক্ট: ${detectedModel} (${activeIp}) সংযুক্ত ও সিঙ্ক হয়েছে!`
              : `${detectedModel}-এর লাইভ তথ্য সিঙ্ক হয়েছে!`
            : switchedIp
              ? `Auto-detected & synced ${detectedModel} (${activeIp})!`
              : `Synced live ${detectedModel} data!`
          : isBn
            ? 'রাউটার পাওয়া গেছে, কিন্তু ডাটা সিঙ্ক হতে পারেনি।'
            : 'Router found, sync failed.'
      );
    }
  };

  useEffect(() => {
    if (!isLocalOrLanHost()) return;
    // Pre-detect router IP & model silently; dashboard still stays locked until password login
    void connectLiveNow(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const forwardIfLive = async (
    goformId: string,
    params: Record<string, string | number | boolean>,
    silentError = false
  ): Promise<{
    ok: boolean;
    error?: string;
    detail?: string;
    sessionMissing?: boolean;
    data?: Record<string, unknown>;
  }> => {
    if (state.connection.mode !== 'live') return { ok: true };
    const res = await routerSetCommand(state.connection.gatewayIp, goformId, params);
    if (!res.ok && !silentError) {
      if (res.error === 'AUTH_OR_REJECTED' || res.error === 'ROUTER_REJECTED') {
        const rawCode = res.data?.result !== undefined ? String(res.data.result) : res.error;
        notify(
          isBn
            ? `রাউটার কমান্ড প্রত্যাখ্যান করেছে (${rawCode}) — লগআউট করে সঠিক অ্যাডমিন পাসওয়ার্ড দিয়ে আবার লগইন করুন।`
            : `Router rejected command (${rawCode}) — log out and sign in again with the correct admin password.`
        );
      } else {
        const reason = res.detail || res.error || 'UNREACHABLE';
        notify(
          isBn
            ? `রাউটারে কমান্ড পাঠানো যায়নি (${reason})`
            : `Could not reach live router (${reason})`
        );
      }
    }
    return res;
  };

  const syncFromLiveRouter = async (overrideIp?: string, force = false): Promise<boolean> => {
    if ((isSyncingRef.current || isCommandInFlightRef.current) && !force) return false;
    isSyncingRef.current = true;
    let res: Awaited<ReturnType<typeof syncRouterStatus>>;
    try {
      res = await syncRouterStatus(overrideIp ?? state.connection.gatewayIp);
    } finally {
      isSyncingRef.current = false;
    }
    if (res.error === 'BUSY') {
      return false;
    }
    if (!res.ok || !res.data) {
      if (!overrideIp && isLocalOrLanHost() && !rebooting) {
        consecutiveSyncFailRef.current += 1;
        if (
          consecutiveSyncFailRef.current >= 2 &&
          Date.now() - lastAutoProbeAtRef.current > 15000
        ) {
          consecutiveSyncFailRef.current = 0;
          void connectLiveNow(false);
        }
      }
      return false;
    }
    consecutiveSyncFailRef.current = 0;
    const d = res.data;
    const liveStations = Array.isArray(res.stations) ? res.stations : null;

    setState((prev) => {
      const rsrpVal = Number(d.lte_rsrp || d.rsrp);
      const rssiVal = Number(d.rssi);
      const rsrqVal = Number(d.lte_rsrq || d.rsrq);
      const sinrVal = Number(d.lte_snr || d.sinr);
      const battPct = mapRouterBatteryPercent(
        d.battery_value,
        d.battery_pers,
        d.battery_vol_percent
      );
      const signalBars = Number(d.signalbar);
      const rxThrpt = Number(d.realtime_rx_thrpt);
      const txThrpt = Number(d.realtime_tx_thrpt);
      const hasRxThrpt = d.realtime_rx_thrpt !== undefined && d.realtime_rx_thrpt !== '' && !Number.isNaN(rxThrpt) && rxThrpt >= 0;
      const hasTxThrpt = d.realtime_tx_thrpt !== undefined && d.realtime_tx_thrpt !== '' && !Number.isNaN(txThrpt) && txThrpt >= 0;
      const nextDown = hasRxThrpt ? Number(((rxThrpt * 8) / 1_000_000).toFixed(1)) : prev.speed.downMbps;
      const nextUp = hasTxThrpt ? Number(((txThrpt * 8) / 1_000_000).toFixed(1)) : prev.speed.upMbps;

      const monthlyRx = Number(d.monthly_rx_bytes);
      const monthlyTx = Number(d.monthly_tx_bytes);
      const hasMonthly =
        !Number.isNaN(monthlyRx) &&
        !Number.isNaN(monthlyTx) &&
        (monthlyRx > 0 || monthlyTx > 0);
      const monthUsedGb = hasMonthly
        ? Number(((monthlyRx + monthlyTx) / 1_073_741_824).toFixed(2))
        : prev.dataPlan.monthUsedGb;

      const realtimeTime = Number(d.realtime_time);
      const caBands = [d.lte_ca_pcell_band, d.lte_ca_scell_band]
        .filter((v): v is string => Boolean(v && v.trim()))
        .join(',');
      const activeBandStr = d.wan_active_band || d.lte_band || caBands || '';
      const activeBands = activeBandStr
        ? activeBandStr
            .split(/[,+\s]+/)
            .filter(Boolean)
            .map((b) => (b.startsWith('B') ? b : `B${b.replace(/[^0-9]/g, '')}`))
        : prev.activeBands;

      const mappedAuth = mapRouterAuthMode(d.AuthMode);
      const mappedCov = mapRouterCoverage(d.wifi_coverage);
      const rawSim = (d.sim_iccid || '').trim();
      const simLooksLikePhone = /^0?\d{10,14}$/.test(rawSim);
      const nextNetType =
        d.network_type === 'LTE_CA'
          ? '4G+'
          : d.network_type === 'LTE'
            ? '4G LTE'
            : d.network_type === 'WCDMA' || d.network_type === 'HSPA+' || d.network_type === '3G'
              ? '3G'
              : d.network_type === 'NO_SERVICE'
                ? 'No Signal'
                : prev.networkType;
      const nextNetMode =
        d.net_select === 'Only_LTE'
          ? '4g_only'
          : d.net_select === 'Only_WCDMA'
            ? '3g_only'
            : d.net_select === 'NETWORK_auto'
              ? 'auto'
              : prev.networkMode;

      const withinWifiGrace = Date.now() - lastWifiSaveAtRef.current < 20000;
      const livePass24 = decodeRouterPassword(d.WPAPSK1 || d.passphrase || d.passPhrase, d.WPAPSK1_encode);
      const livePass58 = decodeRouterPassword(d.m_WPAPSK1, d.m_WPAPSK1_encode);
      const mappedAuth58 = mapRouterAuthMode(d.m_AuthMode);

      return {
        ...prev,
        connection:
          prev.connection.lastProbeStatus === 'ok'
            ? prev.connection
            : {
                ...prev.connection,
                lastProbeStatus: 'ok',
                lastProbeMessage:
                  prev.language === 'bn'
                    ? `${overrideIp ?? prev.connection.gatewayIp} রাউটার সরাসরি সংযুক্ত।`
                    : `Connected directly to ${overrideIp ?? prev.connection.gatewayIp}.`,
              },
        carrier: d.network_provider || prev.carrier,
        simPhoneNumber: simLooksLikePhone ? rawSim : prev.simPhoneNumber,
        networkType: nextNetType,
        networkMode: nextNetMode,
        roamingEnabled:
          d.roam_setting_option === 'on'
            ? true
            : d.roam_setting_option === 'off'
              ? false
              : prev.roamingEnabled,
        mobileDataEnabled: d.ppp_status
          ? d.ppp_status.includes('connected')
          : prev.mobileDataEnabled,
        uptimeSeconds:
          !Number.isNaN(realtimeTime) && realtimeTime > 0
            ? Math.round(realtimeTime)
            : prev.uptimeSeconds,
        activeBands: activeBands.length > 0 ? activeBands : prev.activeBands,
        signal: {
          ...prev.signal,
          bars: !Number.isNaN(signalBars) && signalBars > 0 ? signalBars : prev.signal.bars,
          rsrp: !Number.isNaN(rsrpVal) && rsrpVal !== 0 ? rsrpVal : prev.signal.rsrp,
          rssi: !Number.isNaN(rssiVal) && rssiVal !== 0 ? rssiVal : prev.signal.rssi,
          rsrq: !Number.isNaN(rsrqVal) && rsrqVal !== 0 ? rsrqVal : prev.signal.rsrq,
          sinr: !Number.isNaN(sinrVal) && sinrVal !== 0 ? sinrVal : prev.signal.sinr,
          cellId: d.cell_id || prev.signal.cellId,
          pci: d.lte_pci || prev.signal.pci,
        },
        battery: {
          ...prev.battery,
          percent: battPct !== null ? battPct : prev.battery.percent,
          isCharging: d.battery_charging === '1',
          wifiPowerMode: mappedCov ?? prev.battery.wifiPowerMode,
        },
        dataPlan: {
          ...prev.dataPlan,
          monthUsedGb,
        },
        speed: {
          ...prev.speed,
          downMbps: nextDown,
          upMbps: nextUp,
          historyDown: hasRxThrpt
            ? [...prev.speed.historyDown.slice(1), nextDown]
            : prev.speed.historyDown,
          historyUp: hasTxThrpt
            ? [...prev.speed.historyUp.slice(1), nextUp]
            : prev.speed.historyUp,
        },
        wifi: withinWifiGrace
          ? prev.wifi
          : {
              ...prev.wifi,
              '2.4ghz': {
                ...prev.wifi['2.4ghz'],
                ssid: d.SSID1 || prev.wifi['2.4ghz'].ssid,
                password: livePass24 ?? prev.wifi['2.4ghz'].password,
                hidden: d.HideSSID ? d.HideSSID === '1' : prev.wifi['2.4ghz'].hidden,
                security: mappedAuth ?? prev.wifi['2.4ghz'].security,
                maxUsers: Number(d.MAX_Access_num) || prev.wifi['2.4ghz'].maxUsers,
                channel:
                  d.Channel === '0'
                    ? 'auto'
                    : d.Channel || prev.wifi['2.4ghz'].channel,
              },
              '5.8ghz': {
                ...prev.wifi['5.8ghz'],
                ssid: d.m_SSID || prev.wifi['5.8ghz'].ssid,
                password: livePass58 ?? prev.wifi['5.8ghz'].password,
                hidden: d.m_HideSSID ? d.m_HideSSID === '1' : prev.wifi['5.8ghz'].hidden,
                security: mappedAuth58 ?? prev.wifi['5.8ghz'].security,
                maxUsers: Number(d.m_MAX_Access_num) || prev.wifi['5.8ghz'].maxUsers,
              },
            },
        devices: liveStations
          ? mapRouterStations(liveStations, prev.devices)
          : prev.devices,
        deviceInfo: {
          ...prev.deviceInfo,
          model: res.model || d.model_name || d.device_name || d.product_type || prev.deviceInfo.model,
          imei: d.imei || prev.deviceInfo.imei,
          iccid: d.iccid || rawSim || prev.deviceInfo.iccid,
          firmware: d.cr_version || d.wa_inner_version || prev.deviceInfo.firmware,
          hardware: d.hardware_version || prev.deviceInfo.hardware,
          wanIp: d.wan_ipaddr || prev.deviceInfo.wanIp,
        },
      };
    });
    return true;
  };

  const handleToggleData = (next: boolean) => {
    setState((prev) => ({
      ...prev,
      mobileDataEnabled: next,
      speed: next ? prev.speed : { ...prev.speed, downMbps: 0, upMbps: 0 },
    }));
    void forwardIfLive(next ? 'CONNECT_NETWORK' : 'DISCONNECT_NETWORK', {});
    notify(
      next
        ? isBn
          ? 'মোবাইল ডেটা চালু হয়েছে'
          : 'Mobile data connected'
        : isBn
          ? 'মোবাইল ডেটা বন্ধ হয়েছে'
          : 'Mobile data disconnected'
    );
  };

  const handleRefreshSignal = async () => {
    const ok = await syncFromLiveRouter();
    if (ok) {
      notify(isBn ? 'লাইভ রাউটার থেকে তথ্য সিঙ্ক হয়েছে!' : 'Synced live data from router!');
    } else {
      notify(
        isBn
          ? 'রাউটারে পৌঁছানো যায়নি। Olax M100 Wi-Fi সংযোগ যাচাই করুন।'
          : 'Could not reach router. Check Olax M100 Wi-Fi connection.'
      );
    }
  };

  const handleReboot = () => {
    void (async () => {
      const res = await forwardIfLive('REBOOT_DEVICE', {}, true);
      if (!res.ok && res.error === 'ROUTER_REJECTED') {
        await forwardIfLive('REBOOT', {}, true);
      }
    })();
    setRebooting(true);
    setRebootProgress(12);
    const activeModel = state.deviceInfo.model || 'Olax Router';
    let step = 12;
    const interval = window.setInterval(() => {
      step += 22;
      if (step >= 100) {
        window.clearInterval(interval);
        setRebootProgress(100);
        window.setTimeout(() => {
          setRebooting(false);
          setRebootProgress(0);
          setState((prev) => ({ ...prev, uptimeSeconds: 5 }));
          notify(isBn ? `${activeModel} সফলভাবে রিস্টার্ট হয়েছে` : `${activeModel} rebooted`);
        }, 350);
      } else {
        setRebootProgress(step);
      }
    }, 600);
  };

  const handleFactoryReset = () => {
    void (async () => {
      const res = await forwardIfLive('RESTORE_FACTORY_SETTINGS', {}, true);
      if (!res.ok && res.error === 'ROUTER_REJECTED') {
        await forwardIfLive('RESTORE_FACTORY', {}, true);
      }
    })();
    localStorage.removeItem(STORAGE_KEY);
    setState(INITIAL_ROUTER_STATE);
    setActiveTab('home');
    notify(isBn ? 'ফ্যাক্টরি রিসেট সম্পন্ন হয়েছে' : 'Factory reset complete');
  };

  const handlePowerOff = () => {
    void (async () => {
      let res = await forwardIfLive('SHUTDOWN_DEVICE', {}, true);
      if (!res.ok && res.error === 'ROUTER_REJECTED') {
        res = await forwardIfLive('POWER_OFF', {}, true);
      }
      if (!res.ok && res.error === 'ROUTER_REJECTED') {
        res = await forwardIfLive('SET_POWER_OFF', {}, true);
      }
      if (res.ok) {
        notify(
          isBn
            ? 'রাউটারে Power off কমান্ড পাঠানো হয়েছে।'
            : 'Power off command sent to router.'
        );
      } else {
        const rawCode =
          res.data?.result !== undefined
            ? String(res.data.result)
            : res.detail || res.error || 'error';
        notify(
          isBn
            ? `রাউটার Power off কমান্ড গ্রহণ করেনি (${rawCode})। প্রয়োজনে অ্যাডমিন লগইন বা ফিজিক্যাল বাটন ব্যবহার করুন।`
            : `Router did not accept Power off (${rawCode}). Check admin login or use the physical button.`
        );
      }
    })();
  };

  const handleSaveWifiBand = (band: WifiBandKey, next: WifiBandConfig) => {
    if (next.password.length < 8) {
      notify(
        isBn
          ? 'পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে। আসল Wi-Fi পাসওয়ার্ড লিখে তারপর সেভ করুন।'
          : 'Password must be at least 8 characters before saving to the live router.'
      );
      return;
    }

    const prevBandState = state.wifi[band];
    // Exact Olax M100 / multi-model ZTE Demo-Webs field mapping
    const encodedPass = encodeWifiPasswordBase64(next.password);
    const authMode =
      next.security === 'WPA3/WPA2-Mixed'
        ? 'WPA2WPA3'
        : next.security === 'WPA/WPA2-PSK'
          ? 'WPAPSKWPA2PSK'
          : 'WPA2PSK';
    const defaultCipher = authMode === 'WPAPSKWPA2PSK' ? 'TKIPAES' : 'CCMP';

    const buildBandPayload = (
      mode: string,
      cipherVal: string,
      encodePass: boolean,
      extra?: Record<string, string>
    ): Record<string, string | number | boolean> => {
      const passVal = encodePass ? encodedPass : next.password;
      if (band === '5.8ghz') {
        return {
          m_SSID: next.ssid,
          m_HideSSID: next.hidden ? '1' : '0',
          m_MAX_Access_num: String(next.maxUsers),
          m_AuthMode: mode,
          cipher: cipherVal,
          security_shared_mode: cipherVal,
          m_NoForwarding: '0',
          m_show_qrcode_flag: '1',
          m_passphrase: passVal,
          m_WPAPSK1_encode: encodedPass,
          ...(extra ?? {}),
        };
      }
      return {
        ssid: next.ssid,
        broadcastSsidEnabled: next.hidden ? '1' : '0',
        MAX_Access_num: String(next.maxUsers),
        AuthMode: mode,
        security_mode: mode,
        cipher: cipherVal,
        security_shared_mode: cipherVal,
        NoForwarding: '0',
        show_qrcode_flag: '1',
        passphrase: passVal,
        WPAPSK1_encode: encodedPass,
        ...(extra ?? {}),
      };
    };

    const pause = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));

    void (async () => {
      if (isCommandInFlightRef.current) return;
      isCommandInFlightRef.current = true;
      let res: {
        ok: boolean;
        error?: string;
        detail?: string;
        sessionMissing?: boolean;
        data?: Record<string, unknown>;
      } = { ok: false };
      try {
        // Lock polling grace period immediately so stale reads cannot overwrite the new draft
        lastWifiSaveAtRef.current = Date.now();
        setState((prev) => ({
          ...prev,
          wifi: { ...prev.wifi, [band]: next },
        }));

        const primaryGoform =
          band === '5.8ghz' ? 'SET_WIFI_SSID2_SETTINGS' : 'SET_WIFI_SSID1_SETTINGS';
        const altCipher = defaultCipher === 'CCMP' ? 'TKIPAES' : 'CCMP';
        const effectiveAuth = authMode === 'WPA2WPA3' ? 'WPA2PSK' : authMode;

        // Keep requests gentle (max 2 attempts) so single-threaded Demo-Webs never crashes/reboots
        const attempts: Array<{ cmd: string; payload: Record<string, string | number | boolean> }> = [
          { cmd: primaryGoform, payload: buildBandPayload(effectiveAuth, defaultCipher, true) },
          { cmd: primaryGoform, payload: buildBandPayload(effectiveAuth, altCipher, true) },
        ];

        for (const attempt of attempts) {
          res = await forwardIfLive(attempt.cmd, attempt.payload, true);
          if (res.ok) break;
          // Stop immediately unless router explicitly returned ROUTER_REJECTED
          if (res.sessionMissing || res.error !== 'ROUTER_REJECTED') {
            break;
          }
          await pause(500);
        }

        if (res.ok) {
          // Wait gently, then send one SET_WIFI_INFO update without spamming reload goforms
          await pause(600);
          if (band === '2.4ghz') {
            await forwardIfLive(
              'SET_WIFI_INFO',
              {
                wifiEnabled: next.enabled ? '1' : '0',
                MAX_Access_num: String(next.maxUsers),
                selectedChannel: next.channel === 'auto' ? '0' : next.channel,
              },
              true
            );
          } else {
            await forwardIfLive(
              'SET_WIFI_INFO',
              {
                wifiEnabled: '1',
                m_ssid_enable: next.enabled ? '1' : '0',
                m_MAX_Access_num: String(next.maxUsers),
              },
              true
            );
          }

          // Verify real state directly from the router
          await pause(600);
          const readCmd =
            band === '5.8ghz'
              ? 'm_SSID,m_WPAPSK1,m_WPAPSK1_encode,m_AuthMode'
              : 'SSID1,WPAPSK1,WPAPSK1_encode,AuthMode';
          const readback =
            state.connection.mode === 'live'
              ? await routerGetCommand(state.connection.gatewayIp, readCmd)
              : { ok: false, data: undefined };

          const rd = readback.data;
          const liveSsid = rd ? (band === '5.8ghz' ? rd.m_SSID : rd.SSID1) : undefined;
          const livePass = rd
            ? band === '5.8ghz'
              ? decodeRouterPassword(rd.m_WPAPSK1, rd.m_WPAPSK1_encode)
              : decodeRouterPassword(rd.WPAPSK1, rd.WPAPSK1_encode)
            : null;
          const ssidMatched = liveSsid === undefined || liveSsid === next.ssid;
          const passMatched = livePass === null || livePass === next.password;

          if (readback.ok && (!ssidMatched || !passMatched)) {
            lastWifiSaveAtRef.current = 0;
            setState((prev) => ({
              ...prev,
              wifi: { ...prev.wifi, [band]: prevBandState },
            }));
            notify(
              isBn
                ? `রাউটার নতুন Wi-Fi নাম/পাসওয়ার্ড সংরক্ষণ করেনি (বর্তমান: ${liveSsid || '—'})। Termux লগ দেখুন।`
                : `Router did not persist the new Wi-Fi settings (current: ${liveSsid || '—'}). Check Termux logs.`
            );
            return;
          }

          lastWifiSaveAtRef.current = Date.now();
          notify(
            isBn
              ? `${band === '2.4ghz' ? '2.4 GHz' : '5.8 GHz'} Wi-Fi সেটিংস সেভ হয়েছে।`
              : `${band === '2.4ghz' ? '2.4 GHz' : '5.8 GHz'} Wi-Fi settings saved.`
          );
          return;
        }
      } finally {
        isCommandInFlightRef.current = false;
      }

      // Revert optimistic UI state so the user always sees the true router configuration
      lastWifiSaveAtRef.current = 0;
      setState((prev) => ({
        ...prev,
        wifi: { ...prev.wifi, [band]: prevBandState },
      }));

      if (res.sessionMissing) {
        try {
          sessionStorage.removeItem('olax_session_auth');
        } catch {
          // Ignore storage errors
        }
        setIsAuthenticated(false);
        notify(
          isBn
            ? 'রাউটার সেশন শেষ হয়ে গেছে — অনুগ্রহ করে অ্যাডমিন পাসওয়ার্ড দিয়ে আবার লগইন করুন।'
            : 'Router session expired — please sign in again with your admin password.'
        );
        return;
      }

      const rawCode =
        res.data?.result !== undefined
          ? `result=${String(res.data.result)}`
          : res.detail || res.error || 'error';
      notify(
        isBn
          ? `Wi-Fi পরিবর্তন ব্যর্থ (${rawCode})।`
          : `Wi-Fi update failed (${rawCode}).`
      );
    })();
  };

  const handleUpdateNetwork = (patch: Partial<RouterState>) => {
    setState((prev) => {
      let nextApns = prev.apns;
      if (patch.carrier && patch.carrier !== prev.carrier) {
        const preset = BD_CARRIER_PRESETS.find((c) => c.name === patch.carrier);
        if (preset) {
          const exists = prev.apns.some((a) => a.apn === preset.apn);
          nextApns = exists
            ? prev.apns.map((a) => ({ ...a, isActive: a.apn === preset.apn }))
            : [
                ...prev.apns.map((a) => ({ ...a, isActive: false })),
                {
                  id: `apn-${Date.now()}`,
                  name: `${preset.name} Internet`,
                  apn: preset.apn,
                  username: '',
                  password: '',
                  authType: 'none',
                  ipType: 'IPv4v6',
                  isActive: true,
                },
              ];
        }
      }
      return { ...prev, ...patch, apns: nextApns };
    });
    if (patch.networkMode) {
      const pref =
        patch.networkMode === '4g_only'
          ? 'Only_LTE'
          : patch.networkMode === '3g_only'
            ? 'Only_WCDMA'
            : 'NETWORK_auto';
      void forwardIfLive('SET_BEARER_PREFERENCE', { BearerPreference: pref });
    }
    if (typeof patch.roamingEnabled === 'boolean') {
      void forwardIfLive('SET_DATA_ROAM', {
        roam_setting_option: patch.roamingEnabled ? 'on' : 'off',
      });
    }
    notify(isBn ? 'নেটওয়ার্ক সেটিংস আপডেট হয়েছে' : 'Network settings updated');
  };

  const handleApplyBandLock = (auto: boolean, bands: string[]) => {
    const active = auto ? ['B3', 'B40'] : bands.slice(0, 2);
    const hexMask = computeLteBandHexMask(bands, auto);
    setState((prev) => ({
      ...prev,
      autoBandSelection: auto,
      lockedBands: bands,
      activeBands: active,
      smartTowerEnabled: auto,
      signal: {
        ...prev.signal,
        rsrp: bands.includes('B28') || bands.includes('B5') ? -79 : -84,
      },
    }));
    const numericBands = bands
      .map((b) => b.replace(/[^0-9]/g, ''))
      .filter(Boolean)
      .join(',');
    void (async () => {
      const freqRes = await forwardIfLive(
        'SET_FREQ_BAND',
        {
          work_lte_band: auto ? '' : numericBands,
          ping_google: '0',
        },
        true
      );
      if (!freqRes.ok && freqRes.error !== 'UNREACHABLE') {
        await forwardIfLive('BAND_SELECT', {
          is_gw_band: '0',
          gw_band_mask: '0',
          is_lte_band: '1',
          lte_band_mask: hexMask,
        });
      }
    })();
    notify(
      auto
        ? isBn
          ? `অটো LTE ব্যান্ড চালু (${hexMask})`
          : `Auto LTE band enabled (${hexMask})`
        : isBn
          ? `ব্যান্ড লক প্রয়োগ: ${bands.join(', ')} (${hexMask})`
          : `Band lock applied: ${bands.join(', ')} (${hexMask})`
    );
  };

  const pushQosToRouter = async (
    nextDevices: RouterState['devices'],
    nextGlobalDown: GlobalSpeedLimit,
    nextGlobalUp: GlobalSpeedLimit,
    updatedLabel: string
  ) => {
    if (state.connection.mode !== 'live' || !isLocalOrLanHost()) {
      notify(
        isBn
          ? `${updatedLabel} — লোকাল সেভ হয়েছে`
          : `${updatedLabel} — saved locally`
      );
      return;
    }

    if (isCommandInFlightRef.current) {
      notify(
        isBn
          ? `${updatedLabel} — আগের কমান্ড শেষ হলে আবার চেষ্টা করুন`
          : `${updatedLabel} — busy, please retry in a moment`
      );
      return;
    }

    const globalDownKbps = speedToKbps(nextGlobalDown);
    const globalUpKbps = speedToKbps(nextGlobalUp);
    const ruleEntries = nextDevices
      .filter(
        (d) =>
          !isUnlimitedSpeed(d.speedLimitMbps) || !isUnlimitedSpeed(d.uploadLimitMbps)
      )
      .map((d) => `${d.mac.toUpperCase()},${speedToKbps(d.speedLimitMbps)},${speedToKbps(d.uploadLimitMbps)}`);
    const hasAnyCap = globalDownKbps > 0 || globalUpKbps > 0 || ruleEntries.length > 0;

    isCommandInFlightRef.current = true;
    let res: {
      ok: boolean;
      error?: string;
      sessionMissing?: boolean;
    } = { ok: false };

    try {
      // Strictly 1 gentle SET_QOS call to avoid crashing embedded Demo-Webs
      res = await forwardIfLive(
        'SET_QOS',
        {
          qos_enable: hasAnyCap ? '1' : '0',
          download_limit_kbps: String(globalDownKbps),
          upload_limit_kbps: String(globalUpKbps),
          speed_limit_list: ruleEntries.join(';'),
        },
        true
      );
    } finally {
      isCommandInFlightRef.current = false;
    }

    if (res.sessionMissing) {
      try {
        sessionStorage.removeItem('olax_session_auth');
      } catch {
        // Ignore storage errors
      }
      setIsAuthenticated(false);
      notify(
        isBn
          ? 'রাউটার সেশন শেষ হয়ে গেছে — অ্যাডমিন পাসওয়ার্ড দিয়ে আবার লগইন করুন।'
          : 'Router session expired — please sign in again.'
      );
      return;
    }

    if (res.ok) {
      setState((p) => ({
        ...p,
        qosSupport: 'supported',
        devices: p.devices.map((d) => ({
          ...d,
          speedLimitApplied:
            !isUnlimitedSpeed(d.speedLimitMbps) || !isUnlimitedSpeed(d.uploadLimitMbps)
              ? 'router'
              : undefined,
        })),
      }));
      notify(
        isBn
          ? `${updatedLabel} — রাউটারে প্রয়োগ হয়েছে`
          : `${updatedLabel} — applied on router`
      );
      return;
    }

    setState((p) => ({
      ...p,
      qosSupport: res.error === 'ROUTER_REJECTED' ? 'unsupported' : p.qosSupport,
      devices: p.devices.map((d) => ({
        ...d,
        speedLimitApplied:
          !isUnlimitedSpeed(d.speedLimitMbps) || !isUnlimitedSpeed(d.uploadLimitMbps)
            ? 'local'
            : undefined,
      })),
    }));

    if (res.error === 'ROUTER_REJECTED' || res.error === 'AUTH_OR_REJECTED') {
      notify(
        isBn
          ? `${updatedLabel} (শুধু অ্যাপে সেভ) — এই রাউটারের ফার্মওয়্যার স্পিড লিমিট (QoS) কমান্ড সমর্থন করে না`
          : `${updatedLabel} (saved locally) — router firmware rejected QoS command`
      );
      return;
    }

    notify(
      isBn
        ? `${updatedLabel} — শুধু অ্যাপে সেভ হয়েছে`
        : `${updatedLabel} — saved locally`
    );
  };

  const handleCheckQosSupport = async () => {
    if (!isLocalOrLanHost()) {
      notify(
        isBn
          ? 'রাউটার যাচাই করতে Termux-এ http://localhost:3000 থেকে খুলুন।'
          : 'Open http://localhost:3000 from Termux to probe router QoS.'
      );
      return;
    }
    if (isCommandInFlightRef.current) return;

    isCommandInFlightRef.current = true;
    try {
      const res = await routerGetCommand(
        state.connection.gatewayIp,
        'qos_enable,speed_limit_enable,qos_rule_list'
      );
      if (!res.ok || !res.data) {
        notify(
          isBn
            ? 'রাউটার থেকে QoS তথ্য পাওয়া যায়নি — সংযোগ যাচাই করুন।'
            : 'Could not read QoS info from router — check connection.'
        );
        return;
      }
      const d = res.data;
      const supported =
        (typeof d.qos_enable === 'string' && d.qos_enable.trim() !== '') ||
        (typeof d.speed_limit_enable === 'string' && d.speed_limit_enable.trim() !== '') ||
        (typeof d.qos_rule_list === 'string' && d.qos_rule_list.trim() !== '');

      setState((p) => ({
        ...p,
        qosSupport: supported ? 'supported' : 'unsupported',
      }));
      notify(
        supported
          ? isBn
            ? 'এই রাউটারে QoS স্পিড লিমিট সাপোর্ট পাওয়া গেছে!'
            : 'Native QoS speed limiting is supported on this router!'
          : isBn
            ? 'এই রাউটারের ফার্মওয়্যারে নেটিভ স্পিড লিমিট (QoS) পাওয়া যায়নি — শুধু ব্ল্যাকলিস্ট হার্ড ব্লক করবে।'
            : 'No native QoS speed limiting found on this firmware — use Blacklist for hard blocking.'
      );
    } finally {
      isCommandInFlightRef.current = false;
    }
  };

  const handleSetGlobalSpeedLimit = (
    downLimit: GlobalSpeedLimit,
    upLimit: GlobalSpeedLimit,
    applyToAll = false
  ) => {
    const nextDevices = applyToAll
      ? state.devices.map((d) => ({
          ...d,
          speedLimitMbps: downLimit === 'full' ? 'unlimited' : downLimit,
          uploadLimitMbps: upLimit === 'full' ? 'unlimited' : upLimit,
        }))
      : state.devices;
    setState((prev) => ({
      ...prev,
      globalSpeedLimit: downLimit,
      globalUploadLimit: upLimit,
      devices: nextDevices,
    }));
    const label = isBn
      ? `গ্লোবাল স্পিড: ${formatSpeedPair(downLimit, upLimit, state.language)}${applyToAll ? ' (সব ডিভাইসে)' : ''}`
      : `Global speed: ${formatSpeedPair(downLimit, upLimit, state.language)}${applyToAll ? ' (all devices)' : ''}`;
    void pushQosToRouter(nextDevices, downLimit, upLimit, label);
  };

  const handleCycleSpeedLimit = () => {
    const idx = SPEED_CYCLE.indexOf(state.globalSpeedLimit);
    const next = SPEED_CYCLE[(idx + 1) % SPEED_CYCLE.length];
    handleSetGlobalSpeedLimit(next, state.globalUploadLimit ?? 'full', false);
  };

  const pushMacFilter = (
    mode: MacFilterMode,
    blacklist: MacFilterEntry[],
    whitelist: MacFilterEntry[]
  ) => {
    if (state.connection.mode !== 'live' || isCommandInFlightRef.current) return;
    const modeCode = mode === 'off' ? '0' : mode === 'blacklist' ? '1' : '2';
    const blackMacsComma = blacklist.map((e) => e.mac).join(',');
    const whiteMacsComma = whitelist.map((e) => e.mac).join(',');
    const blackMacsSemi = blacklist.map((e) => e.mac).join(';');
    const whiteMacsSemi = whitelist.map((e) => e.mac).join(';');

    // Keep to max 2 gentle requests so Demo-Webs never crashes or triggers lockouts
    const attempts: Array<{ cmd: string; payload: Record<string, string | number | boolean> }> = [
      {
        cmd: 'WIFI_MAC_FILTER',
        payload: {
          ACL_mode: modeCode,
          wifi_mac_black_list: blackMacsComma,
          wifi_mac_white_list: whiteMacsComma,
        },
      },
      {
        cmd: 'WIFI_MAC_FILTER',
        payload: {
          ACL_mode: modeCode,
          wifi_mac_black_list: blackMacsSemi,
          wifi_mac_white_list: whiteMacsSemi,
        },
      },
    ];

    void (async () => {
      isCommandInFlightRef.current = true;
      let lastRes: {
        ok: boolean;
        error?: string;
        detail?: string;
        sessionMissing?: boolean;
        data?: Record<string, unknown>;
      } = { ok: false };

      try {
        for (const attempt of attempts) {
          lastRes = await forwardIfLive(attempt.cmd, attempt.payload, true);
          if (lastRes.ok) return;
          if (lastRes.sessionMissing || lastRes.error !== 'ROUTER_REJECTED') {
            break;
          }
          await new Promise((r) => window.setTimeout(r, 400));
        }
      } finally {
        isCommandInFlightRef.current = false;
      }

      if (lastRes.sessionMissing) {
        try {
          sessionStorage.removeItem('olax_session_auth');
        } catch {
          // Ignore storage errors
        }
        setIsAuthenticated(false);
        notify(
          isBn
            ? 'রাউটার সেশন শেষ হয়ে গেছে — অ্যাডমিন পাসওয়ার্ড দিয়ে আবার লগইন করুন।'
            : 'Router session expired — please sign in again.'
        );
        return;
      }

      if (lastRes.error === 'ROUTER_REJECTED' || lastRes.error === 'AUTH_OR_REJECTED') {
        const rawCode =
          lastRes.data?.result !== undefined
            ? `result=${String(lastRes.data.result)}`
            : lastRes.detail || lastRes.error;
        notify(
          isBn
            ? `রাউটার MAC ফিল্টার কমান্ড গ্রহণ করেনি (${rawCode})।`
            : `Router rejected MAC filter command (${rawCode}).`
        );
      } else {
        const reason = lastRes.detail || lastRes.error || 'UNREACHABLE';
        notify(
          isBn
            ? `রাউটারে MAC ফিল্টার পাঠানো যায়নি (${reason})`
            : `Could not send MAC filter to router (${reason})`
        );
      }
    })();
  };

  const handleCycleMacFilter = () => {
    const idx = MAC_CYCLE.indexOf(state.macFilterMode);
    const next = MAC_CYCLE[(idx + 1) % MAC_CYCLE.length];
    setState((prev) => ({ ...prev, macFilterMode: next }));
    pushMacFilter(next, state.macBlacklist, state.macWhitelist);
    notify(
      isBn
        ? `MAC ফিল্টার: ${next === 'off' ? 'বন্ধ' : next === 'blacklist' ? 'ব্ল্যাকলিস্ট' : 'হোয়াইটলিস্ট'}`
        : `MAC Filter: ${next}`
    );
  };

  const pageTitles: Record<NavTab, { bn: string; en: string }> = {
    home: { bn: 'Olax', en: 'Olax' },
    network_manager: { bn: 'নেটওয়ার্ক ম্যানেজার', en: 'Network Manager' },
    wifi: { bn: 'ওয়াই-ফাই সেটিংস', en: 'Wi-Fi Settings' },
    controls: { bn: 'কন্ট্রোল ও লিমিট', en: 'Controls and Restrictions' },
    info: { bn: 'ডিভাইস তথ্য', en: 'Information' },
    sms: { bn: 'ব্যালেন্স ও SMS', en: 'Balance Inquiry & SMS' },
    tools: { bn: 'টুলস', en: 'Tools' },
    network: { bn: 'নেটওয়ার্ক টাওয়ার ও ব্যান্ড লক', en: 'Network Towers & Band Lock' },
    devices: { bn: 'ইউজার ম্যানেজমেন্ট', en: 'User Management' },
    data: { bn: 'ডেটা ব্যবহার ও লিমিট', en: 'Usage & Limits' },
  };

  const handleLogout = () => {
    void routerSetCommand(state.connection.gatewayIp, 'LOGOUT', {});
    try {
      sessionStorage.removeItem('olax_session_auth');
    } catch {
      // Ignore storage errors
    }
    setIsAuthenticated(false);
    setActiveTab('home');
    notify(isBn ? 'লগআউট হয়েছে' : 'Logged out');
  };

  if (!isAuthenticated) {
    return (
      <div className="olax-canvas relative min-h-screen text-slate-900 dark:text-slate-100">
        <MatrixBackground theme={state.theme} />
        <RouterLoginGate
          gatewayIp={state.connection.gatewayIp}
          language={state.language}
          theme={state.theme}
          isLocalHost={isLocalOrLanHost()}
          onToggleLanguage={() =>
            setState((p) => ({ ...p, language: p.language === 'bn' ? 'en' : 'bn' }))
          }
          onToggleTheme={() =>
            setState((p) => ({ ...p, theme: p.theme === 'dark' ? 'light' : 'dark' }))
          }
          onAuthenticated={({ ip, model, protocol, firmware, password }) => {
            try {
              sessionStorage.setItem('olax_session_auth', '1');
            } catch {
              // Ignore storage errors
            }
            setState((prev) => ({
              ...prev,
              deviceInfo: {
                ...prev.deviceInfo,
                model: model || prev.deviceInfo.model,
                firmware: firmware || prev.deviceInfo.firmware,
              },
              connection: {
                ...prev.connection,
                gatewayIp: ip,
                adminPassword: password,
                mode: 'live',
                lastProbeStatus: 'ok',
                lastProbeMessage:
                  prev.language === 'bn'
                    ? `${ip} (${model || prev.deviceInfo.model}) লগইন সফল (${protocol ?? 'reqproc'})।`
                    : `Authenticated to ${ip} (${model || prev.deviceInfo.model}).`,
              },
            }));
            setIsAuthenticated(true);
            void syncFromLiveRouter(ip, true);
            notify(
              isBn
                ? `${model || 'Olax রাউটার'}-এ সফলভাবে লগইন হয়েছে!`
                : `Logged in to ${model || 'Olax Router'}!`
            );
          }}
        />
      </div>
    );
  }

  return (
    <div className="olax-canvas relative min-h-screen text-slate-900 dark:text-slate-100">
      <MatrixBackground theme={state.theme} />
      {/* Rounded RGB Top Header */}
      <header className="olax-teal-header sticky top-0 z-30 rounded-b-[26px] text-white shadow-md">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            {activeTab !== 'home' ? (
              <button
                type="button"
                onClick={() => setActiveTab(getParentTab(activeTab))}
                aria-label={isBn ? 'ফিরে যান' : 'Back'}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
            ) : (
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/20 text-white ring-1 ring-white/25">
                <Wifi className="olax-anim-pop-tilt h-5 w-5" />
              </div>
            )}
            <h1 className="truncate font-display text-lg font-bold tracking-tight text-white sm:text-xl">
              {isBn ? pageTitles[activeTab].bn : pageTitles[activeTab].en}
            </h1>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setState((p) => ({ ...p, language: p.language === 'bn' ? 'en' : 'bn' }))
              }
              className="flex h-9 items-center justify-center whitespace-nowrap rounded-full bg-white/15 px-3 text-xs font-semibold text-white transition-colors hover:bg-white/25"
            >
              {isBn ? 'EN' : 'বাংলা'}
            </button>
            <button
              type="button"
              onClick={() =>
                setState((p) => ({ ...p, theme: p.theme === 'dark' ? 'light' : 'dark' }))
              }
              aria-label={isBn ? 'থিম পরিবর্তন' : 'Toggle theme'}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25"
            >
              {state.theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => void handleRefreshSignal()}
              aria-label={isBn ? 'রিফ্রেশ' : 'Refresh'}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleLogout}
              aria-label={isBn ? 'লগআউট' : 'Logout'}
              title={isBn ? 'লগআউট' : 'Logout'}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-rose-500/40"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Optional compact shortcut bar toggled in Tools */}
      {state.statusBarShortcuts && (
        <div className="relative z-10 mx-auto mt-3 max-w-5xl px-4 sm:px-6">
          <div className="olax-rgb-surface flex flex-wrap items-center justify-between gap-2 rounded-2xl px-4 py-2 text-xs">
            <span className="font-mono tabular-nums text-indigo-800 dark:text-cyan-300">
              {state.battery.percent}% · {state.activeBands.length > 0 ? state.activeBands.join('+') : '—'} · ↓{state.speed.downMbps.toFixed(1)} Mbps
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleToggleData(!state.mobileDataEnabled)}
                className="olax-rgb-btn rounded-full px-3 py-1 font-semibold text-white transition-transform hover:scale-105"
              >
                {state.mobileDataEnabled ? (isBn ? 'ডেটা বন্ধ' : 'Data Off') : (isBn ? 'ডেটা চালু' : 'Data On')}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('tools')}
                className="rounded-full border border-indigo-300 px-3 py-1 font-semibold text-indigo-700 dark:border-violet-500/40 dark:text-violet-300"
              >
                {isBn ? 'স্পিড টেস্ট' : 'Speed Test'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Container */}
      <main className="relative z-10 mx-auto max-w-5xl px-4 pb-12 pt-5 sm:px-6 sm:pt-6">
        {activeTab === 'home' && (
          <HomeHubView
            state={state}
            onNavigate={setActiveTab}
            onToggleData={handleToggleData}
            onConnectLive={() => void connectLiveNow(true)}
            onReboot={handleReboot}
            onFactoryReset={handleFactoryReset}
            onPowerOff={handlePowerOff}
            onSaveSpeedTest={(record: SpeedTestRecord) =>
              setState((p) => ({
                ...p,
                speedTestHistory: [record, ...p.speedTestHistory].slice(0, 6),
              }))
            }
            onNotify={notify}
            onToggleReverseCharging={(next) => {
              setState((prev) => ({
                ...prev,
                battery: { ...prev.battery, reverseCharging: next },
              }));
              notify(
                next
                  ? isBn
                    ? 'USB-A পাওয়ার ব্যাংক আউটপুট চালু'
                    : 'USB-A reverse charging enabled'
                  : isBn
                    ? 'USB-A পাওয়ার ব্যাংক আউটপুট বন্ধ'
                    : 'USB-A reverse charging disabled'
              );
            }}
          />
        )}

        {activeTab === 'network_manager' && (
          <NetworkManagerView
            state={state}
            onUpdateBattery={(patch) =>
              setState((p) => ({ ...p, battery: { ...p.battery, ...patch } }))
            }
            onUpdateConnection={(patch) =>
              setState((p) => ({ ...p, connection: { ...p.connection, ...patch } }))
            }
            onSyncLiveRouter={(overrideIp) => syncFromLiveRouter(overrideIp, true)}
            onForwardCommand={(goformId, params) => void forwardIfLive(goformId, params)}
            onReboot={handleReboot}
            onFactoryReset={handleFactoryReset}
            onNotify={notify}
          />
        )}

        {activeTab === 'wifi' && (
          <WifiView
            state={state}
            onToggleData={handleToggleData}
            onSaveBand={handleSaveWifiBand}
            onUpdateFlags={(patch) => setState((p) => ({ ...p, ...patch }))}
            onNotify={notify}
          />
        )}

        {activeTab === 'controls' && (
          <ControlsView
            state={state}
            onNavigate={setActiveTab}
            onCycleSpeedLimit={handleCycleSpeedLimit}
            onCycleMacFilter={handleCycleMacFilter}
          />
        )}

        {activeTab === 'info' && <DeviceInfoView state={state} onNotify={notify} />}

        {activeTab === 'tools' && (
          <ToolsView
            state={state}
            onToggleSmartTower={(next) => {
              setState((p) => ({
                ...p,
                smartTowerEnabled: next,
                autoBandSelection: next,
                activeBands: next ? ['B3', 'B40'] : p.activeBands,
              }));
              void forwardIfLive('SET_FREQ_BAND', {
                work_lte_band: next
                  ? ''
                  : state.lockedBands
                      .map((b) => b.replace(/[^0-9]/g, ''))
                      .filter(Boolean)
                      .join(','),
                ping_google: '0',
              });
              notify(
                next
                  ? isBn
                    ? 'স্মার্ট টাওয়ার চালু হয়েছে'
                    : 'Smart Tower enabled'
                  : isBn
                    ? 'স্মার্ট টাওয়ার বন্ধ হয়েছে'
                    : 'Smart Tower disabled'
              );
            }}
            onToggleShortcuts={(next) => {
              setState((p) => ({ ...p, statusBarShortcuts: next }));
              notify(
                next
                  ? isBn
                    ? 'শর্টকাট বার চালু করা হয়েছে'
                    : 'Shortcut bar shown'
                  : isBn
                    ? 'শর্টকাট বার লুকানো হয়েছে'
                    : 'Shortcut bar hidden'
              );
            }}
            onSetLanguage={(lang) => setState((p) => ({ ...p, language: lang }))}
            onSetTheme={(theme) => setState((p) => ({ ...p, theme }))}
            onSaveSpeedTest={(record: SpeedTestRecord) =>
              setState((p) => ({
                ...p,
                speedTestHistory: [record, ...p.speedTestHistory].slice(0, 6),
              }))
            }
            onImportBackup={(data) =>
              setState((p) => ({
                ...p,
                wifi: data.wifi ?? p.wifi,
                apns: Array.isArray(data.apns) && data.apns.length > 0 ? data.apns : p.apns,
                lockedBands: Array.isArray(data.lockedBands) ? data.lockedBands : p.lockedBands,
                autoBandSelection: data.autoBandSelection ?? p.autoBandSelection,
                simPhoneNumber: data.simPhoneNumber ?? p.simPhoneNumber,
                globalSpeedLimit: data.globalSpeedLimit ?? p.globalSpeedLimit,
                smartTowerEnabled: data.smartTowerEnabled ?? p.smartTowerEnabled,
                statusBarShortcuts: data.statusBarShortcuts ?? p.statusBarShortcuts,
                dataPlan: data.dataPlan ? { ...p.dataPlan, ...data.dataPlan } : p.dataPlan,
                battery: data.battery ? { ...p.battery, ...data.battery } : p.battery,
              }))
            }
            onNotify={notify}
          />
        )}

        {activeTab === 'sms' && (
          <SmsUssdView
            state={state}
            onSendSms={(recipient, body) => {
              setState((p) => ({
                ...p,
                sms: [
                  {
                    id: `sms-${Date.now()}`,
                    folder: 'sent',
                    sender: recipient,
                    body,
                    timestamp: isBn ? 'এইমাত্র' : 'Just now',
                    read: true,
                  },
                  ...p.sms,
                ],
              }));
              void forwardIfLive('SEND_SMS', { Number: recipient, MessageBody: body });
              notify(isBn ? 'SMS পাঠানো হয়েছে' : 'SMS sent');
            }}
            onMarkRead={(id) => {
              setState((p) => ({
                ...p,
                sms: p.sms.map((m) => (m.id === id ? { ...m, read: true } : m)),
              }));
              void forwardIfLive('SET_MSG_READ', { msg_id: id, tag: '0' });
            }}
            onDeleteSms={(id) => {
              setState((p) => ({ ...p, sms: p.sms.filter((m) => m.id !== id) }));
              void forwardIfLive('DELETE_SMS', { msg_id: id });
              notify(isBn ? 'মেসেজ মুছে ফেলা হয়েছে' : 'Message deleted');
            }}
            onRunUssd={(code) => {
              void forwardIfLive('USSD_PROCESS', {
                USSD_operator: 'ussd_send',
                USSD_send_number: code,
              });
              notify(isBn ? `USSD ${code} রাউটারে পাঠানো হয়েছে` : `USSD ${code} sent to router`);
              return isBn
                ? `${code} কোডটি লাইভ রাউটারে পাঠানো হয়েছে। অপারেটরের উত্তর রাউটারের SMS/USSD প্যানেলে আসবে।`
                : `Sent ${code} to the live router. Carrier response will arrive from the router.`;
            }}
          />
        )}

        {activeTab === 'network' && (
          <NetworkView
            state={state}
            onUpdateNetwork={handleUpdateNetwork}
            onApplyBandLock={handleApplyBandLock}
            onSetActiveApn={(apnId) => {
              const target = state.apns.find((a) => a.id === apnId);
              setState((p) => ({
                ...p,
                apns: p.apns.map((a) => ({ ...a, isActive: a.id === apnId })),
              }));
              if (target) {
                void forwardIfLive('APN_PROC_EX', {
                  apn_action: 'set_default',
                  profile_name: target.name,
                  wan_apn: target.apn,
                  ppp_auth_mode: target.authType,
                  ppp_username: target.username,
                  ppp_passwd: target.password,
                  pdp_type: target.ipType,
                });
              }
              notify(isBn ? 'APN সক্রিয় করা হয়েছে' : 'APN activated');
            }}
            onAddApn={(apn: Omit<ApnProfile, 'id' | 'isActive'>) => {
              setState((p) => ({
                ...p,
                apns: [
                  ...p.apns.map((a) => ({ ...a, isActive: false })),
                  { ...apn, id: `apn-${Date.now()}`, isActive: true },
                ],
              }));
              void forwardIfLive('APN_PROC_EX', {
                apn_action: 'save',
                profile_name: apn.name,
                wan_apn: apn.apn,
                ppp_auth_mode: apn.authType,
                ppp_username: apn.username,
                ppp_passwd: apn.password,
                pdp_type: apn.ipType,
              });
              notify(isBn ? 'নতুন APN যোগ করা হয়েছে' : 'New APN added');
            }}
            onDeleteApn={(apnId) => {
              setState((p) => ({ ...p, apns: p.apns.filter((a) => a.id !== apnId) }));
              notify(isBn ? 'APN মুছে ফেলা হয়েছে' : 'APN removed');
            }}
          />
        )}

        {activeTab === 'devices' && (
          <DevicesView
            state={state}
            onToggleBlock={(deviceId) => {
              const target = state.devices.find((d) => d.id === deviceId);
              if (!target) return;
              const mac = target.mac.toUpperCase();
              const isBlacklisted = state.macBlacklist.some((e) => e.mac.toUpperCase() === mac);
              const nextBlacklist = isBlacklisted
                ? state.macBlacklist.filter((e) => e.mac.toUpperCase() !== mac)
                : [{ mac, label: target.nickname || target.hostname }, ...state.macBlacklist];
              const nextWhitelist = isBlacklisted
                ? state.macWhitelist
                : state.macWhitelist.filter((e) => e.mac.toUpperCase() !== mac);
              const nextMode: MacFilterMode = isBlacklisted
                ? state.macFilterMode
                : state.macFilterMode === 'off'
                  ? 'blacklist'
                  : state.macFilterMode;
              setState((p) => ({
                ...p,
                devices: p.devices.map((d) =>
                  d.mac.toUpperCase() === mac
                    ? {
                        ...d,
                        blocked: !isBlacklisted,
                        currentDownMbps: !isBlacklisted ? 0 : d.currentDownMbps,
                        currentUpMbps: !isBlacklisted ? 0 : d.currentUpMbps,
                      }
                    : d
                ),
                macBlacklist: nextBlacklist,
                macWhitelist: nextWhitelist,
                macFilterMode: nextMode,
              }));
              pushMacFilter(nextMode, nextBlacklist, nextWhitelist);
              notify(
                isBlacklisted
                  ? isBn
                    ? `${target.nickname} ব্ল্যাকলিস্ট থেকে সরানো হয়েছে`
                    : `${target.nickname} removed from blacklist`
                  : isBn
                    ? `${target.nickname} ব্ল্যাকলিস্টে যোগ হয়েছে`
                    : `${target.nickname} added to blacklist`
              );
            }}
            onRenameDevice={(deviceId, nickname) => {
              setState((p) => ({
                ...p,
                devices: p.devices.map((d) => (d.id === deviceId ? { ...d, nickname } : d)),
              }));
              notify(isBn ? 'ডিভাইসের নাম পরিবর্তন হয়েছে' : 'Device renamed');
            }}
            onSetSpeedLimit={(
              deviceId,
              downLimit: SpeedLimitOption,
              upLimit: SpeedLimitOption = 'unlimited'
            ) => {
              const target = state.devices.find((d) => d.id === deviceId);
              const nextDevices = state.devices.map((d) =>
                d.id === deviceId
                  ? { ...d, speedLimitMbps: downLimit, uploadLimitMbps: upLimit }
                  : d
              );
              setState((p) => ({ ...p, devices: nextDevices }));
              const label = isBn
                ? `${target?.nickname || 'ডিভাইস'}: ${formatSpeedPair(downLimit, upLimit, state.language)}`
                : `${target?.nickname || 'Device'}: ${formatSpeedPair(downLimit, upLimit, state.language)}`;
              void pushQosToRouter(
                nextDevices,
                state.globalSpeedLimit,
                state.globalUploadLimit ?? 'full',
                label
              );
            }}
            onSetGlobalSpeedLimit={handleSetGlobalSpeedLimit}
            onCheckQosSupport={handleCheckQosSupport}
            onSetMacFilterMode={(mode) => {
              setState((p) => ({ ...p, macFilterMode: mode }));
              pushMacFilter(mode, state.macBlacklist, state.macWhitelist);
              notify(
                isBn
                  ? `MAC ফিল্টার: ${mode === 'off' ? 'বন্ধ' : mode === 'blacklist' ? 'ব্ল্যাকলিস্ট' : 'হোয়াইটলিস্ট'}`
                  : `MAC filter set to ${mode}`
              );
            }}
            onAddToBlacklist={(label, rawMac) => {
              const mac = rawMac.trim().toUpperCase().replace(/-/g, ':');
              if (state.macBlacklist.some((e) => e.mac.toUpperCase() === mac)) {
                notify(
                  isBn
                    ? 'এই MAC ঠিকানাটি আগেই ব্ল্যাকলিস্টে আছে।'
                    : 'This MAC is already in the blacklist.'
                );
                return;
              }
              const nextBlacklist: MacFilterEntry[] = [
                { mac, label: label.trim() || 'Blocked Device' },
                ...state.macBlacklist,
              ];
              const nextWhitelist = state.macWhitelist.filter((e) => e.mac.toUpperCase() !== mac);
              const nextMode: MacFilterMode =
                state.macFilterMode === 'off' ? 'blacklist' : state.macFilterMode;
              setState((p) => ({
                ...p,
                devices: p.devices.map((d) =>
                  d.mac.toUpperCase() === mac
                    ? { ...d, blocked: true, currentDownMbps: 0, currentUpMbps: 0 }
                    : d
                ),
                macBlacklist: nextBlacklist,
                macWhitelist: nextWhitelist,
                macFilterMode: nextMode,
              }));
              pushMacFilter(nextMode, nextBlacklist, nextWhitelist);
              notify(isBn ? `${mac} ব্ল্যাকলিস্টে যোগ হয়েছে` : `${mac} added to blacklist`);
            }}
            onRemoveFromBlacklist={(rawMac) => {
              const mac = rawMac.trim().toUpperCase();
              const nextBlacklist = state.macBlacklist.filter((e) => e.mac.toUpperCase() !== mac);
              setState((p) => ({
                ...p,
                devices: p.devices.map((d) =>
                  d.mac.toUpperCase() === mac ? { ...d, blocked: false } : d
                ),
                macBlacklist: nextBlacklist,
              }));
              if (state.macFilterMode === 'blacklist') {
                pushMacFilter('blacklist', nextBlacklist, state.macWhitelist);
              }
              notify(
                isBn ? `${mac} ব্ল্যাকলিস্ট থেকে সরানো হয়েছে` : `${mac} removed from blacklist`
              );
            }}
            onAddToWhitelist={(label, rawMac) => {
              const mac = rawMac.trim().toUpperCase().replace(/-/g, ':');
              if (state.macWhitelist.some((e) => e.mac.toUpperCase() === mac)) {
                notify(
                  isBn
                    ? 'এই MAC ঠিকানাটি আগেই হোয়াইটলিস্টে আছে।'
                    : 'This MAC is already in the whitelist.'
                );
                return;
              }
              const nextWhitelist: MacFilterEntry[] = [
                { mac, label: label.trim() || 'Allowed Device' },
                ...state.macWhitelist,
              ];
              const nextBlacklist = state.macBlacklist.filter((e) => e.mac.toUpperCase() !== mac);
              const nextMode: MacFilterMode =
                state.macFilterMode === 'off' ? 'whitelist' : state.macFilterMode;
              setState((p) => ({
                ...p,
                devices: p.devices.map((d) =>
                  d.mac.toUpperCase() === mac ? { ...d, blocked: false } : d
                ),
                macBlacklist: nextBlacklist,
                macWhitelist: nextWhitelist,
                macFilterMode: nextMode,
              }));
              pushMacFilter(nextMode, nextBlacklist, nextWhitelist);
              notify(isBn ? `${mac} হোয়াইটলিস্টে যোগ হয়েছে` : `${mac} added to whitelist`);
            }}
            onRemoveFromWhitelist={(rawMac) => {
              const mac = rawMac.trim().toUpperCase();
              const nextWhitelist = state.macWhitelist.filter((e) => e.mac.toUpperCase() !== mac);
              setState((p) => ({
                ...p,
                macWhitelist: nextWhitelist,
              }));
              if (state.macFilterMode === 'whitelist') {
                pushMacFilter('whitelist', state.macBlacklist, nextWhitelist);
              }
              notify(
                isBn ? `${mac} হোয়াইটলিস্ট থেকে সরানো হয়েছে` : `${mac} removed from whitelist`
              );
            }}
          />
        )}

        {activeTab === 'data' && (
          <DataView
            state={state}
            onUpdatePlan={(patch) => {
              setState((p) => ({ ...p, dataPlan: { ...p.dataPlan, ...patch } }));
              notify(isBn ? 'ডেটা লিমিট সেভ হয়েছে' : 'Data limit saved');
            }}
            onResetCounter={() => {
              setState((p) => ({
                ...p,
                dataPlan: {
                  ...p.dataPlan,
                  todayUsedGb: 0,
                  monthUsedGb: 0,
                  daily7: p.dataPlan.daily7.map((d, i) =>
                    i === p.dataPlan.daily7.length - 1 ? { ...d, downloadGb: 0, uploadGb: 0 } : d
                  ),
                },
              }));
              void forwardIfLive('CLEAR_DATA_STATISTICS', {});
              notify(isBn ? 'ডেটা কাউন্টার রিসেট হয়েছে' : 'Data counter reset');
            }}
          />
        )}
      </main>

      {/* Reboot Progress Overlay */}
      {rebooting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-3xl border border-teal-500/20 bg-white p-6 text-center shadow-xl dark:bg-[#0f1f24]">
            <RotateCw className="mx-auto h-9 w-9 animate-spin text-[#0d7279] dark:text-teal-400" />
            <h3 className="mt-4 text-base font-bold text-slate-900 dark:text-slate-100">
              {isBn ? 'OLAX M100 রিস্টার্ট হচ্ছে...' : 'Rebooting OLAX M100...'}
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {isBn ? 'কয়েক সেকেন্ড অপেক্ষা করুন' : 'Please wait a few seconds'}
            </p>
            <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div
                className="h-full rounded-full bg-[#0d7279] transition-all duration-300 dark:bg-teal-400"
                style={{ width: `${rebootProgress}%` }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Clean RGB Toast Feedback */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="olax-teal-card fixed bottom-5 left-1/2 z-50 w-max max-w-[92vw] -translate-x-1/2 rounded-2xl px-5 py-2.5 text-center text-sm font-medium leading-snug text-white shadow-xl ring-1 ring-white/30"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
