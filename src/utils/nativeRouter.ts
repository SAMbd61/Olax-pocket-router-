import type { LoginResponse, ProbeResponse, RawRouterStation } from './routerApi';

interface CapacitorHttpResponse {
  status: number;
  data: unknown;
  headers?: Record<string, string>;
}

interface CapacitorHttpPlugin {
  request: (options: {
    method: 'GET' | 'POST';
    url: string;
    headers?: Record<string, string>;
    data?: string;
    connectTimeout?: number;
    readTimeout?: number;
    responseType?: 'text' | 'json';
  }) => Promise<CapacitorHttpResponse>;
}

interface CapacitorGlobal {
  isNativePlatform?: () => boolean;
  Plugins?: {
    CapacitorHttp?: CapacitorHttpPlugin;
  };
}

export function isNativeCapacitor(): boolean {
  if (typeof window === 'undefined') return false;
  const cap = (window as unknown as { Capacitor?: CapacitorGlobal }).Capacitor;
  return Boolean(cap?.isNativePlatform?.() && cap?.Plugins?.CapacitorHttp);
}

function getHttpPlugin(): CapacitorHttpPlugin {
  const cap = (window as unknown as { Capacitor?: CapacitorGlobal }).Capacitor;
  if (!cap?.Plugins?.CapacitorHttp) {
    throw new Error('CapacitorHttp plugin unavailable');
  }
  return cap.Plugins.CapacitorHttp;
}

const PROBE_CANDIDATES = [
  '192.168.0.1',
  '192.168.8.1',
  '192.168.1.1',
  '192.168.100.1',
  '192.168.2.1',
];

const FULL_SYNC_CMDS = [
  'network_type',
  'network_provider',
  'signalbar',
  'rssi',
  'rsrp',
  'rsrq',
  'sinr',
  'lte_rsrp',
  'lte_rsrq',
  'lte_snr',
  'cell_id',
  'lte_pci',
  'wan_active_band',
  'lte_band',
  'lte_band_lock',
  'battery_value',
  'battery_vol_percent',
  'battery_pers',
  'battery_charging',
  'ppp_status',
  'wan_ipaddr',
  'lan_ipaddr',
  'realtime_rx_thrpt',
  'realtime_tx_thrpt',
  'monthly_rx_bytes',
  'monthly_tx_bytes',
  'realtime_time',
  'sta_count',
  'SSID1',
  'AuthMode',
  'HideSSID',
  'MAX_Access_num',
  'WPAPSK1',
  'WPAPSK1_encode',
  'passphrase',
  'm_SSID',
  'm_HideSSID',
  'm_AuthMode',
  'm_MAX_Access_num',
  'm_WPAPSK1',
  'm_WPAPSK1_encode',
  'Channel',
  'wifi_coverage',
  'wifi_sleep_time',
  'Sleep_interval',
  'sms_unread_num',
  'imei',
  'iccid',
  'sim_iccid',
  'cr_version',
  'wa_inner_version',
  'hardware_version',
  'board_version',
  'device_name',
  'model_name',
  'product_type',
  'lte_ca_pcell_band',
  'lte_ca_scell_band',
  'sub_network_type',
  'net_select',
  'roam_setting_option',
  'ACL_mode',
  'wifi_mac_black_list',
  'wifi_mac_white_list',
  'loginfo',
].join(',');

const routerProtocol = new Map<string, 'reqproc' | 'goform'>();
const routerCookies = new Map<string, string>();
const routerAuthenticatedAt = new Map<string, number>();
const routerLastWifiWriteAt = new Map<string, number>();
const routerWriteInFlight = new Set<string>();
const AUTH_METHOD_KEY = 'olax_native_auth_methods';

function loadAuthMethods(): Record<string, string> {
  try {
    const raw = localStorage.getItem(AUTH_METHOD_KEY);
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}

function saveAuthMethod(ip: string, method: string): void {
  try {
    const all = loadAuthMethods();
    all[ip] = method;
    localStorage.setItem(AUTH_METHOD_KEY, JSON.stringify(all));
  } catch {
    // Ignore storage errors
  }
}

function isValidPrivateIp(ip: string): boolean {
  const m = ip.trim().match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!m) return false;
  const o = m.slice(1).map(Number);
  if (o.some((n) => Number.isNaN(n) || n < 0 || n > 255)) return false;
  return (
    (o[0] === 192 && o[1] === 168) ||
    o[0] === 10 ||
    (o[0] === 172 && o[1] >= 16 && o[1] <= 31)
  );
}

function detectModel(data: Record<string, unknown>): string {
  const direct = String(data.model_name ?? data.device_name ?? data.product_type ?? '').trim();
  if (direct && !/^unknown$/i.test(direct)) {
    return /^olax/i.test(direct) ? direct : `OLAX ${direct}`;
  }
  const haystack = [data.wa_inner_version, data.cr_version, data.hardware_version, data.board_version]
    .map((v) => String(v ?? ''))
    .join(' ');
  const match = haystack.match(
    /\b(M100|M80|M60|M50|M40|U90|U80|U60|MF981|MF982|MF980|MF971|F90|MT30|MT20|MT10|WD680|AX1800|AX3000|MC801A|MC888|X9|Z10)\b/i
  );
  if (match) return `OLAX ${match[1].toUpperCase()}`;
  const hw = String(data.hardware_version ?? '').trim();
  if (hw && hw.length <= 24) return /^olax/i.test(hw) ? hw : `OLAX ${hw}`;
  return 'Olax Router';
}

function encodeBase64Utf8(str: string): string {
  try {
    return btoa(unescape(encodeURIComponent(str)));
  } catch {
    return btoa(str);
  }
}

async function sha256HexUpper(input: string): Promise<string | null> {
  try {
    if (!globalThis.crypto?.subtle) return null;
    const data = new TextEncoder().encode(input);
    const hash = await globalThis.crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(hash))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase();
  } catch {
    return null;
  }
}

function captureCookies(ip: string, headers?: Record<string, string>): void {
  if (!headers) return;
  const key = Object.keys(headers).find((k) => k.toLowerCase() === 'set-cookie');
  if (!key) return;
  const raw = headers[key];
  if (!raw) return;
  const parts = raw.split(/,(?=[^;]+=[^;]+)/);
  const jar = new Map<string, string>();
  for (const prev of (routerCookies.get(ip) ?? '').split(';')) {
    const trimmed = prev.trim();
    const eq = trimmed.indexOf('=');
    if (eq > 0) jar.set(trimmed.slice(0, eq), trimmed.slice(eq + 1));
  }
  for (const p of parts) {
    const first = p.split(';')[0]?.trim() ?? '';
    const eq = first.indexOf('=');
    if (eq > 0) jar.set(first.slice(0, eq), first.slice(eq + 1));
  }
  const merged = Array.from(jar.entries())
    .map(([k, v]) => `${k}=${v}`)
    .join('; ');
  if (merged) routerCookies.set(ip, merged);
}

function parseJsonBody(raw: unknown): Record<string, unknown> {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    return raw as Record<string, unknown>;
  }
  const cleaned = String(raw ?? '').replace(/^\uFEFF/, '').trim();
  if (!cleaned || cleaned.startsWith('<')) {
    throw new Error('HTML_OR_EMPTY');
  }
  return JSON.parse(cleaned) as Record<string, unknown>;
}

async function nativeGet(
  ip: string,
  pathWithQs: string,
  timeoutMs = 4500
): Promise<{ status: number; data: unknown }> {
  const http = getHttpPlugin();
  const headers: Record<string, string> = {
    Referer: `http://${ip}/index.html`,
    'X-Requested-With': 'XMLHttpRequest',
    Accept: 'application/json, text/javascript, */*; q=0.01',
  };
  const cookie = routerCookies.get(ip);
  if (cookie) headers.Cookie = cookie;

  const res = await http.request({
    method: 'GET',
    url: `http://${ip}${pathWithQs}`,
    headers,
    connectTimeout: timeoutMs,
    readTimeout: timeoutMs,
    responseType: 'text',
  });
  captureCookies(ip, res.headers);
  return { status: res.status, data: res.data };
}

async function nativeFetchCmd(
  ip: string,
  cmd: string,
  timeoutMs = 4500,
  multiData = true
): Promise<Record<string, unknown>> {
  const preferred = routerProtocol.get(ip);
  const candidates: Array<{ proto: 'reqproc' | 'goform'; path: string }> =
    preferred === 'goform'
      ? [
          { proto: 'goform', path: '/goform/goform_get_cmd_process' },
          { proto: 'reqproc', path: '/reqproc/proc_get' },
        ]
      : [
          { proto: 'reqproc', path: '/reqproc/proc_get' },
          { proto: 'goform', path: '/goform/goform_get_cmd_process' },
        ];
  const qs = multiData
    ? `isTest=false&cmd=${encodeURIComponent(cmd)}&multi_data=1`
    : `isTest=false&cmd=${encodeURIComponent(cmd)}`;

  let lastErr: unknown;
  for (const cand of candidates) {
    try {
      const res = await nativeGet(ip, `${cand.path}?${qs}`, timeoutMs);
      if (res.status < 200 || res.status >= 300) throw new Error(`HTTP ${res.status}`);
      const json = parseJsonBody(res.data);
      routerProtocol.set(ip, cand.proto);
      return json;
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error('Router GET failed');
}

async function nativePostSet(
  ip: string,
  goformId: string,
  params: Record<string, string | number | boolean>,
  timeoutMs = 8000
): Promise<Record<string, unknown>> {
  const http = getHttpPlugin();
  const preferred = routerProtocol.get(ip);
  const candidates: Array<{ proto: 'reqproc' | 'goform'; path: string }> =
    preferred === 'goform'
      ? [
          { proto: 'goform', path: '/goform/goform_set_cmd_process' },
          { proto: 'reqproc', path: '/reqproc/proc_post' },
        ]
      : [
          { proto: 'reqproc', path: '/reqproc/proc_post' },
          { proto: 'goform', path: '/goform/goform_set_cmd_process' },
        ];

  const body = new URLSearchParams();
  body.set('isTest', 'false');
  body.set('goformId', goformId);
  for (const [k, v] of Object.entries(params)) {
    body.set(k, String(v));
  }

  const isWifiWrite =
    goformId.includes('WIFI') || goformId.includes('SSID') || goformId === 'APPLY_WIFI';

  let lastErr: unknown;
  for (const cand of candidates) {
    try {
      const headers: Record<string, string> = {
        Referer: `http://${ip}/index.html`,
        Origin: `http://${ip}`,
        'X-Requested-With': 'XMLHttpRequest',
        'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
        Accept: 'application/json, text/javascript, */*; q=0.01',
      };
      const cookie = routerCookies.get(ip);
      if (cookie) headers.Cookie = cookie;

      const res = await http.request({
        method: 'POST',
        url: `http://${ip}${cand.path}`,
        headers,
        data: body.toString(),
        connectTimeout: timeoutMs,
        readTimeout: timeoutMs,
        responseType: 'text',
      });
      captureCookies(ip, res.headers);
      if (res.status === 404) throw new Error('HTTP 404');
      routerProtocol.set(ip, cand.proto);
      try {
        return parseJsonBody(res.data);
      } catch {
        return {
          result: res.status >= 200 && res.status < 300 ? 'success' : 'failure',
          raw: String(res.data ?? '').slice(0, 120),
        };
      }
    } catch (err) {
      lastErr = err;
      const msg = err instanceof Error ? err.message : '';
      if (isWifiWrite && !msg.includes('HTTP 404')) break;
      if (!isWifiWrite) break;
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error('Router POST failed');
}

function decodeUcs2Hex(raw: unknown): string {
  const str = String(raw ?? '').trim();
  if (!str) return '';
  if (/^[0-9a-fA-F]+$/.test(str) && str.length >= 4 && str.length % 4 === 0) {
    try {
      const units: number[] = [];
      let hasControl = false;
      let hasRealUcs2Prefix = false;
      for (let i = 0; i < str.length; i += 4) {
        const chunk = str.slice(i, i + 4).toUpperCase();
        const code = parseInt(chunk, 16);
        if (
          (code < 0x20 && code !== 0x09 && code !== 0x0a && code !== 0x0d && code !== 0x00) ||
          (code >= 0xd800 && code <= 0xdfff && str.length <= 8)
        ) {
          hasControl = true;
          break;
        }
        if (
          chunk.startsWith('00') ||
          chunk.startsWith('09') ||
          chunk.startsWith('06') ||
          chunk.startsWith('20') ||
          chunk.startsWith('01') ||
          chunk.startsWith('02')
        ) {
          hasRealUcs2Prefix = true;
        }
        units.push(code);
      }
      if (!hasControl && (hasRealUcs2Prefix || str.length >= 16)) {
        const decoded = String.fromCharCode(...units).replace(/\0/g, '').trim();
        if (decoded) return decoded;
      }
    } catch {
      // Fallback
    }
  }
  return str;
}

function extractUssdRawText(info: Record<string, unknown>): string {
  let raw = info.ussd_data_info;
  if (typeof raw === 'string' && raw.trim().startsWith('{')) {
    try {
      raw = JSON.parse(raw) as Record<string, unknown>;
    } catch {
      // Keep as string
    }
  }
  if (typeof raw === 'object' && raw !== null) {
    const obj = raw as Record<string, unknown>;
    return String(obj.ussd_data ?? obj.ussd_content ?? '').trim();
  }
  return String(raw ?? '').trim();
}

function formatSmsDate(raw: unknown): string {
  const str = String(raw ?? '').trim();
  const p = str.split(',');
  if (p.length >= 5) {
    const yy = p[0].trim();
    const year = yy.length === 2 ? `20${yy}` : yy;
    return `${year}-${p[1].trim().padStart(2, '0')}-${p[2].trim().padStart(2, '0')} ${p[3].trim().padStart(2, '0')}:${p[4].trim().padStart(2, '0')}`;
  }
  return str;
}

export async function nativeProbeRouter(ip: string): Promise<ProbeResponse> {
  const clean = ip.trim();
  if (!isValidPrivateIp(clean)) {
    return {
      ok: false,
      error: 'INVALID_IP',
      message: 'শুধুমাত্র প্রাইভেট রাউটার IP (যেমন 192.168.8.1) ব্যবহার করুন।',
    };
  }
  const probeCmd =
    'network_type,network_provider,signalbar,battery_value,battery_vol_percent,battery_pers,ppp_status,loginfo,wa_inner_version,cr_version,hardware_version,model_name,device_name,product_type,sta_count,SSID1';
  const list = [clean, ...PROBE_CANDIDATES.filter((c) => c !== clean)];

  for (const cand of list) {
    try {
      const data = await nativeFetchCmd(cand, probeCmd, 2000, true);
      return {
        ok: true,
        ip: cand,
        autoDetected: cand !== clean,
        model: detectModel(data),
        protocol: routerProtocol.get(cand) ?? 'reqproc',
        firmware: String(data.wa_inner_version ?? data.cr_version ?? ''),
        data: data as Record<string, string>,
      };
    } catch {
      // Try next gateway IP
    }
  }

  return {
    ok: false,
    error: 'UNREACHABLE',
    message: 'রাউটারে পৌঁছানো যাচ্ছে না — ফোনটি Olax Wi-Fi-এ যুক্ত আছে কি না যাচাই করুন।',
  };
}

export async function nativeLoginRouter(
  ip: string,
  _username: string,
  password: string
): Promise<LoginResponse> {
  const cleanIp = ip.trim();
  if (!isValidPrivateIp(cleanIp)) {
    return {
      ok: false,
      error: 'INVALID_IP',
      message: 'সঠিক প্রাইভেট রাউটার IP দিন (যেমন 192.168.8.1)।',
    };
  }

  try {
    const meta = (await nativeFetchCmd(
      cleanIp,
      'LD,RD,AD,wa_inner_version,cr_version,hardware_version,model_name,device_name,product_type,loginfo,login_lock_time',
      2500,
      true
    ).catch(() => ({}))) as Record<string, string>;

    if (!routerCookies.has(cleanIp)) {
      await nativeGet(cleanIp, '/index.html', 2000).catch(() => {});
    }

    const model = detectModel(meta);
    const firmware = String(meta.wa_inner_version ?? meta.cr_version ?? '');
    const isAlreadyLoggedIn = String(meta.loginfo ?? '').toLowerCase() === 'ok';
    const lockSec = Number(meta.login_lock_time ?? 0);
    if (isAlreadyLoggedIn) {
      routerAuthenticatedAt.set(cleanIp, Date.now());
      return {
        ok: true,
        ip: cleanIp,
        result: 'already_logged_in',
        method: 'session',
        model,
        protocol: routerProtocol.get(cleanIp) ?? 'reqproc',
        firmware,
      };
    }
    if (Number.isFinite(lockSec) && lockSec > 0) {
      return {
        ok: false,
        ip: cleanIp,
        model,
        firmware,
        error: 'AUTH_LOCKED',
        lockSeconds: lockSec,
        message: `বারবার চেষ্টার কারণে রাউটার সাময়িকভাবে লগইন লক করেছে। প্রায় ${lockSec} সেকেন্ড অপেক্ষা করুন অথবা রাউটার একবার রিস্টার্ট করুন।`,
      };
    }

    const allAttempts: Array<{ method: string; payload: Record<string, string> }> = [
      { method: 'base64', payload: { password: encodeBase64Utf8(password), notCallback: 'true' } },
    ];
    if (meta.LD) {
      const h1 = await sha256HexUpper(password);
      const h2 = h1 ? await sha256HexUpper(h1 + meta.LD) : null;
      if (h2) allAttempts.push({ method: 'sha256_ld', payload: { password: h2, notCallback: 'true' } });
    }
    const token = meta.AD || meta.RD;
    if (token) {
      const h1 = await sha256HexUpper(password);
      const h2 = h1 ? await sha256HexUpper(h1 + token) : null;
      if (h2) {
        allAttempts.push({ method: 'sha256_ad', payload: { AD: h2, password: h2, notCallback: 'true' } });
      }
    }
    allAttempts.push({ method: 'plain', payload: { password, notCallback: 'true' } });

    const allSaved = loadAuthMethods();
    const saved = allSaved[cleanIp] || Object.values(allSaved)[0] || 'base64';
    // Strictly send 1 single LOGIN POST per click to prevent 3-strike router lockouts
    const attempts = [allAttempts.find((a) => a.method === saved) ?? allAttempts[0]];

    for (let i = 0; i < attempts.length; i++) {
      if (i > 0) await new Promise((r) => setTimeout(r, 400));
      const res = await nativePostSet(cleanIp, 'LOGIN', attempts[i].payload, 4000);
      const code = String(res.result ?? '');
      if (code === '0' || code === 'success' || code === '4') {
        routerAuthenticatedAt.set(cleanIp, Date.now());
        saveAuthMethod(cleanIp, attempts[i].method);
        return {
          ok: true,
          ip: cleanIp,
          result: code,
          method: attempts[i].method,
          model,
          protocol: routerProtocol.get(cleanIp) ?? 'reqproc',
          firmware,
        };
      }
      if (code === '3' || code.toLowerCase() === 'locked') {
        return {
          ok: false,
          ip: cleanIp,
          model,
          error: 'AUTH_LOCKED',
          message: 'বারবার চেষ্টার কারণে রাউটার সাময়িকভাবে লগইন লক করেছে। কিছুক্ষণ অপেক্ষা করুন।',
        };
      }
    }

    return {
      ok: false,
      ip: cleanIp,
      model,
      error: 'AUTH_FAILED',
      message: 'লগইন ব্যর্থ হয়েছে। সঠিক অ্যাডমিন পাসওয়ার্ড দিন।',
    };
  } catch (err) {
    return {
      ok: false,
      error: 'UNREACHABLE',
      message: err instanceof Error ? err.message : 'রাউটারে পৌঁছানো যাচ্ছে না।',
    };
  }
}

export async function nativeCheckSession(ip: string): Promise<{ ok: boolean; hasSession: boolean }> {
  const cleanIp = ip.trim();
  const hasSession = routerCookies.has(cleanIp) || routerAuthenticatedAt.has(cleanIp);
  return { ok: true, hasSession };
}

export async function nativeSyncRouter(ip: string): Promise<{
  ok: boolean;
  model?: string;
  protocol?: 'reqproc' | 'goform';
  data?: Record<string, string>;
  stations?: RawRouterStation[];
  error?: string;
}> {
  const cleanIp = ip.trim();
  if (!isValidPrivateIp(cleanIp)) return { ok: false, error: 'INVALID_IP' };
  if (routerWriteInFlight.has(cleanIp)) return { ok: false, error: 'BUSY' };
  try {
    const data = await nativeFetchCmd(cleanIp, FULL_SYNC_CMDS, 5500, true).catch(() =>
      nativeFetchCmd(cleanIp, FULL_SYNC_CMDS, 5500, false)
    );
    const stationPayload = await nativeFetchCmd(cleanIp, 'station_list', 4000, false).catch(
      () => ({})
    );
    let rawStations = (stationPayload as Record<string, unknown>).station_list;
    if (!Array.isArray(rawStations) || rawStations.length === 0) {
      const alt = await nativeFetchCmd(cleanIp, 'attached_devices', 3000, false).catch(() => ({}));
      const altList = (alt as Record<string, unknown>).attached_devices;
      if (Array.isArray(altList) && altList.length > 0) rawStations = altList;
    }
    return {
      ok: true,
      model: detectModel(data),
      protocol: routerProtocol.get(cleanIp) ?? 'reqproc',
      data: data as Record<string, string>,
      stations: Array.isArray(rawStations) ? (rawStations as RawRouterStation[]) : undefined,
    };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'UNREACHABLE' };
  }
}

export async function nativeGetCommand(
  ip: string,
  cmd: string
): Promise<{ ok: boolean; data?: Record<string, string>; error?: string }> {
  const cleanIp = ip.trim();
  if (!isValidPrivateIp(cleanIp)) return { ok: false, error: 'INVALID_IP' };
  try {
    const data = await nativeFetchCmd(cleanIp, cmd, 3500, true);
    return { ok: true, data: data as Record<string, string> };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'UNREACHABLE' };
  }
}

export async function nativeSetCommand(
  ip: string,
  goformId: string,
  params: Record<string, string | number | boolean>
): Promise<{
  ok: boolean;
  data?: Record<string, unknown>;
  error?: string;
  detail?: string;
  sessionMissing?: boolean;
}> {
  const cleanIp = ip.trim();
  if (!isValidPrivateIp(cleanIp)) return { ok: false, error: 'INVALID_IP' };

  const isWifiWrite =
    (goformId.includes('WIFI') || goformId.includes('SSID') || goformId === 'APPLY_WIFI') &&
    goformId !== 'SET_WIFI_SLEEP_INFO' &&
    goformId !== 'SET_WIFI_SLEEP_TIME' &&
    goformId !== 'SET_WIFI_COVERAGE' &&
    goformId !== 'WIFI_MAC_FILTER' &&
    goformId !== 'SET_WIFI_MAC_FILTER';
  if (isWifiWrite) {
    const last = routerLastWifiWriteAt.get(cleanIp) ?? 0;
    if (Date.now() - last < 4000) {
      return { ok: false, error: 'BUSY', detail: 'COOLDOWN_4S' };
    }
    routerLastWifiWriteAt.set(cleanIp, Date.now());
  }

  routerWriteInFlight.add(cleanIp);
  try {
    if (goformId === 'LOGOUT') {
      const data = await nativePostSet(cleanIp, 'LOGOUT', params, 3500).catch(() => ({
        result: 'success',
      }));
      routerCookies.delete(cleanIp);
      routerAuthenticatedAt.delete(cleanIp);
      return { ok: true, data };
    }

    if (!routerCookies.has(cleanIp) && !routerAuthenticatedAt.has(cleanIp)) {
      return {
        ok: false,
        error: 'SESSION_MISSING',
        detail: 'NO_ACTIVE_SESSION',
        sessionMissing: true,
      };
    }

    const data = await nativePostSet(cleanIp, goformId, params, 8000);
    const code = String(data.result ?? '');
    if (code === '1' || code === 'failure' || code === '2' || code === 'error') {
      if (isWifiWrite && code !== '1') routerLastWifiWriteAt.delete(cleanIp);
      return {
        ok: false,
        error: code === '1' ? 'AUTH_OR_REJECTED' : 'ROUTER_REJECTED',
        detail: `result=${code}`,
        data,
      };
    }
    return { ok: true, data };
  } catch (err) {
    return {
      ok: false,
      error: 'UNREACHABLE',
      detail: err instanceof Error ? err.message : 'Network error',
    };
  } finally {
    routerWriteInFlight.delete(cleanIp);
  }
}

export async function nativeFetchSms(ip: string): Promise<{
  ok: boolean;
  messages?: Array<{
    id: string;
    folder: 'inbox' | 'sent';
    sender: string;
    body: string;
    timestamp: string;
    read: boolean;
  }>;
  error?: string;
}> {
  const cleanIp = ip.trim();
  if (!isValidPrivateIp(cleanIp)) return { ok: false, error: 'INVALID_IP' };
  if (routerWriteInFlight.has(cleanIp)) return { ok: false, error: 'BUSY' };

  const preferred = routerProtocol.get(cleanIp);
  const endpoints =
    preferred === 'goform'
      ? ['/goform/goform_get_cmd_process', '/reqproc/proc_get']
      : ['/reqproc/proc_get', '/goform/goform_get_cmd_process'];

  const fetchStore = async (memStore: '0' | '1' | '2', tags: '10' | '12' | '2') => {
    const qs = `isTest=false&cmd=sms_data_total&page=0&data_per_page=500&mem_store=${memStore}&tags=${tags}&order_by=order+by+id+desc`;
    for (const ep of endpoints) {
      try {
        const res = await nativeGet(cleanIp, `${ep}?${qs}`, 5000);
        if (res.status < 200 || res.status >= 300) continue;
        const parsed = parseJsonBody(res.data) as { messages?: Array<Record<string, unknown>> };
        if (Array.isArray(parsed.messages)) return parsed.messages;
      } catch {
        // Next endpoint
      }
    }
    return null;
  };

  try {
    const devAll = (await fetchStore('1', '10')) ?? [];
    const simZero = (await fetchStore('0', '10')) ?? [];
    const simTwo = (await fetchStore('2', '10')) ?? [];
    let combinedRaw = [...devAll, ...simZero, ...simTwo];
    if (combinedRaw.length === 0) {
      const devInbox = (await fetchStore('1', '12')) ?? [];
      const devSent = (await fetchStore('1', '2')) ?? [];
      const simInbox = (await fetchStore('0', '12')) ?? [];
      const simTwoInbox = (await fetchStore('2', '12')) ?? [];
      combinedRaw = [...devInbox, ...devSent, ...simInbox, ...simTwoInbox];
    }
    const seen = new Set<string>();
    const deduped = combinedRaw.filter((m, idx) => {
      const key = `${String(m.id ?? idx)}|${String(m.number ?? '')}|${String(m.date ?? '')}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    const messages = deduped
      .map((m, idx) => {
        const tag = String(m.tag ?? '0');
        const isSent = tag === '2' || tag === '3' || tag === '4';
        return {
          id: String(m.id ?? `sms-${idx}`),
          folder: isSent ? ('sent' as const) : ('inbox' as const),
          sender: String(m.number ?? '').trim() || 'Unknown',
          body: decodeUcs2Hex(m.content),
          timestamp: formatSmsDate(m.date),
          read: tag !== '1',
          sortNum: Number(m.id ?? 0),
        };
      })
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp) || b.sortNum - a.sortNum)
      .map(({ sortNum: _sortNum, ...rest }) => rest);
    return { ok: true, messages };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'UNREACHABLE' };
  }
}

export async function nativeExecuteUssd(
  ip: string,
  code: string,
  mode: 'send' | 'reply' | 'cancel' = 'send'
): Promise<{
  ok: boolean;
  reply?: string;
  flag?: string;
  sessionMissing?: boolean;
  error?: string;
  detail?: string;
}> {
  const cleanIp = ip.trim();
  const cleanCode = code.trim();
  if (!isValidPrivateIp(cleanIp)) return { ok: false, error: 'INVALID_IP' };
  if (mode !== 'cancel' && (!cleanCode || !/^[*#0-9+]+$/.test(cleanCode))) {
    return { ok: false, error: 'INVALID_USSD_CODE' };
  }
  if (!routerCookies.has(cleanIp) && !routerAuthenticatedAt.has(cleanIp)) {
    return { ok: false, error: 'SESSION_MISSING', sessionMissing: true };
  }

  routerWriteInFlight.add(cleanIp);
  try {
    if (mode === 'cancel') {
      await nativePostSet(
        cleanIp,
        'USSD_PROCESS',
        { USSD_operator: 'ussd_cancel', notCallback: 'true' },
        5000
      ).catch(() => ({}));
      return { ok: true, reply: '', flag: 'cancelled' };
    }

    const prevInfo = (await nativeFetchCmd(
      cleanIp,
      'ussd_write_flag,ussd_data_info',
      3000,
      true
    ).catch(() => ({}))) as Record<string, unknown>;
    const prevRaw = extractUssdRawText(prevInfo);

    const payload: Record<string, string> = {
      USSD_operator: mode === 'reply' ? 'ussd_reply' : 'ussd_send',
      notCallback: 'true',
    };
    if (mode === 'reply') payload.USSD_reply_number = cleanCode;
    else payload.USSD_send_number = cleanCode;

    const sendRes = await nativePostSet(cleanIp, 'USSD_PROCESS', payload, 8000);
    const sendCode = String(sendRes.result ?? '');
    if (sendCode === 'failure' || sendCode === 'error' || sendCode === '1') {
      return { ok: false, error: 'ROUTER_REJECTED', detail: `result=${sendCode}` };
    }

    let sawPendingFlag = false;
    for (let i = 0; i < 12; i++) {
      await new Promise((r) => setTimeout(r, 1500));
      const info = (await nativeFetchCmd(
        cleanIp,
        'ussd_write_flag,ussd_data_info',
        3500,
        true
      ).catch(() => ({}))) as Record<string, unknown>;
      const flag = String(info.ussd_write_flag ?? '').trim();
      const rawData = extractUssdRawText(info);
      const decoded = decodeUcs2Hex(rawData);

      if (flag === '1' || flag === '2' || flag === '3' || flag === '19') {
        sawPendingFlag = true;
      }
      if (flag === '14' || flag === '18' || flag === '20') {
        return { ok: false, error: 'USSD_FAILED', detail: `flag=${flag}` };
      }

      const isFreshData = Boolean(rawData && (rawData !== prevRaw || sawPendingFlag || i >= 4));
      const isReadyFlag = flag === '15' || flag === '16' || flag === '17' || flag === '0' || !flag;
      if (decoded && isFreshData && isReadyFlag) {
        return { ok: true, reply: decoded, flag };
      }
    }
    return { ok: false, error: 'USSD_TIMEOUT', detail: 'NO_CARRIER_REPLY' };
  } catch (err) {
    return {
      ok: false,
      error: 'UNREACHABLE',
      detail: err instanceof Error ? err.message : 'USSD failed',
    };
  } finally {
    routerWriteInFlight.delete(cleanIp);
  }
}
