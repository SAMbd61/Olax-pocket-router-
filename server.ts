import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import crypto from 'crypto';
import http from 'http';
import os from 'os';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const app = express();
app.use(express.json({ limit: '150kb' }));

/**
 * In-memory cookie jar & detected protocol keyed by private router IP so
 * Olax M100 (/reqproc/*) and ZTE (/goform/*) sessions persist across requests.
 */
const routerCookies = new Map<string, string>();
const routerProtocol = new Map<string, 'reqproc' | 'goform'>();
const routerLastAuth = new Map<string, { username: string; password: string }>();
const routerAuthenticatedAt = new Map<string, number>();
const AUTH_METHOD_CACHE_FILE = path.join(os.tmpdir(), 'olax-router-auth-method.json');

function loadSavedAuthMethods(): Map<string, string> {
  const map = new Map<string, string>();
  try {
    if (fs.existsSync(AUTH_METHOD_CACHE_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(AUTH_METHOD_CACHE_FILE, 'utf8')) as Record<string, unknown>;
      for (const [k, v] of Object.entries(parsed)) {
        if (typeof v === 'string' && v.trim()) map.set(k, v.trim());
      }
    }
  } catch {
    // Ignore cache read errors
  }
  return map;
}

function persistAuthMethods(map: Map<string, string>): void {
  try {
    const obj: Record<string, string> = {};
    for (const [k, v] of map.entries()) obj[k] = v;
    fs.writeFileSync(AUTH_METHOD_CACHE_FILE, JSON.stringify(obj), 'utf8');
  } catch {
    // Ignore cache write errors
  }
}

const routerAuthMethod = loadSavedAuthMethods();
const routerLastWifiWriteAt = new Map<string, number>();
const routerWriteInFlight = new Set<string>();

function saveSetCookiesFromNode(ip: string, rawList: string[] | string | undefined): void {
  if (!rawList) return;
  const list = Array.isArray(rawList) ? rawList : [rawList];
  if (list.length === 0) return;

  const existing = routerCookies.get(ip) ?? '';
  const jar = new Map<string, string>();
  for (const pair of existing.split(';')) {
    const trimmed = pair.trim();
    const eq = trimmed.indexOf('=');
    if (eq > 0) jar.set(trimmed.slice(0, eq), trimmed.slice(eq + 1));
  }
  for (const header of list) {
    const firstPart = header.split(';')[0]?.trim() ?? '';
    const eq = firstPart.indexOf('=');
    if (eq > 0) jar.set(firstPart.slice(0, eq), firstPart.slice(eq + 1));
  }
  const merged = Array.from(jar.entries())
    .map(([k, v]) => `${k}=${v}`)
    .join('; ');
  if (merged) routerCookies.set(ip, merged);
}

function buildRouterHeaders(ip: string, isPost = false, contentLength = 0): Record<string, string> {
  const headers: Record<string, string> = {
    Host: ip,
    Referer: `http://${ip}/index.html`,
    'X-Requested-With': 'XMLHttpRequest',
    Accept: 'application/json, text/javascript, */*; q=0.01',
    Connection: 'close',
  };
  if (isPost) {
    headers['Content-Type'] = 'application/x-www-form-urlencoded; charset=UTF-8';
    headers['Content-Length'] = String(contentLength);
    headers.Origin = `http://${ip}`;
  }
  const cookie = routerCookies.get(ip);
  if (cookie) headers.Cookie = cookie;
  return headers;
}

/**
 * Raw HTTP helper using Node's http.request with insecureHTTPParser and Connection: close.
 * Embedded GoAhead / Demo-Webs routers (like Olax M100) often return non-strict headers
 * or drop keep-alive / chunked requests that Node's strict undici fetch() rejects.
 */
function rawRouterHttpRequest(
  ip: string,
  method: 'GET' | 'POST',
  requestPath: string,
  bodyStr: string | undefined,
  timeoutMs: number
): Promise<{ status: number; text: string }> {
  return new Promise((resolve, reject) => {
    let settled = false;
    const finishResolve = (val: { status: number; text: string }) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(val);
    };
    const finishReject = (err: Error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(err);
    };

    const payload = bodyStr ?? '';
    const byteLen = Buffer.byteLength(payload, 'utf8');
    const req = http.request(
      {
        hostname: ip,
        port: 80,
        path: requestPath,
        method,
        agent: false,
        insecureHTTPParser: true,
        headers: buildRouterHeaders(ip, method === 'POST', byteLen),
      },
      (res) => {
        saveSetCookiesFromNode(ip, res.headers['set-cookie']);
        if (method === 'POST' && bodyStr?.includes('goformId=LOGIN')) {
          const sc = res.headers['set-cookie'];
          const count = Array.isArray(sc) ? sc.length : sc ? 1 : 0;
          console.info(`[router/http] LOGIN status=${res.statusCode ?? 0} setCookieCount=${count}`);
        }
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8');
          finishResolve({ status: res.statusCode ?? 0, text });
        });
        res.on('error', (err) => finishReject(err));
      }
    );

    const timer = setTimeout(() => {
      const err = new Error(`TIMEOUT_${timeoutMs}MS`);
      req.destroy(err);
      finishReject(err);
    }, timeoutMs);

    req.on('error', (err) => finishReject(err));

    if (method === 'POST' && payload) {
      req.write(payload);
    }
    req.end();
  });
}

/**
 * Strictly allow RFC1918 private IPv4 router addresses to prevent SSRF.
 */
function isValidPrivateRouterIp(ip: unknown): ip is string {
  if (typeof ip !== 'string') return false;
  const trimmed = ip.trim();
  const match = trimmed.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!match) return false;
  const octets = match.slice(1).map((n) => Number(n));
  if (octets.some((n) => Number.isNaN(n) || n < 0 || n > 255)) return false;
  const [a, b] = octets;
  if (a === 192 && b === 168) return true;
  if (a === 10) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  return false;
}

const ALLOWED_GET_CMDS = new Set([
  'RD',
  'AD',
  'LD',
  'cr_version',
  'wa_inner_version',
  'hardware_version',
  'loginfo',
  'network_type',
  'network_provider',
  'sub_network_type',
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
  'lte_earfcn',
  'lte_band',
  'lte_band_lock',
  'wan_active_band',
  'battery_value',
  'battery_charging',
  'battery_vol_percent',
  'battery_pers',
  'ppp_status',
  'wan_ipaddr',
  'realtime_rx_thrpt',
  'realtime_tx_thrpt',
  'realtime_rx_bytes',
  'realtime_tx_bytes',
  'monthly_rx_bytes',
  'monthly_tx_bytes',
  'monthly_time',
  'realtime_time',
  'sta_count',
  'station_list',
  'm_ssid_enable',
  'SSID1',
  'AuthMode',
  'HideSSID',
  'MAX_Access_num',
  'WPAPSK1',
  'WPAPSK1_encode',
  'passphrase',
  'passPhrase',
  'm_SSID',
  'm_HideSSID',
  'm_AuthMode',
  'm_MAX_Access_num',
  'm_WPAPSK1',
  'm_WPAPSK1_encode',
  'wifi_band',
  'Channel',
  'wifi_coverage',
  'wifi_sleep_time',
  'sms_unread_num',
  'sms_data_total',
  'ussd_data_info',
  'ussd_write_flag',
  'ussd_action',
  'imei',
  'iccid',
  'sim_iccid',
  'net_select',
  'apn_config',
  'roam_setting_option',
  'rmcc',
  'rmnc',
  'lte_ca_pcell_band',
  'lte_ca_scell_band',
  'sleep_interval',
  'Sleep_interval',
  'sta_ip_status',
  'pbm_capacity_info',
  'device_name',
  'model_name',
  'board_version',
  'product_type',
  'project_mode',
  'lan_ipaddr',
  'lan_netmask',
  'dhcpEnabled',
  'dhcpStart',
  'dhcpEnd',
  'dhcpLease_hour',
  'lan_dns_mode',
  'lan_dns_ip',
  'attached_devices',
  'wlan_station_list',
  'wifi_mac_list',
  'ACL_mode',
  'wifi_mac_black_list',
  'wifi_mac_white_list',
  'wifi_hostname_black_list',
  'wifi_hostname_white_list',
]);

const ALLOWED_SET_GOFORMS = new Set([
  'LOGIN',
  'LOGOUT',
  'CHANGE_PASSWORD',
  'CONNECT_NETWORK',
  'DISCONNECT_NETWORK',
  'SET_WIFI_INFO',
  'SET_WIFI_SSID1_SETTINGS',
  'SET_WIFI_SSID2_SETTINGS',
  'SET_WIFI_SSID1_SECURITY_INFO',
  'SET_WIFI_SSID2_SECURITY_INFO',
  'SET_SSID_SETTINGS',
  'SET_WIFI_STATUS',
  'SET_WIFI_SECURITY_INFO',
  'RESTART_WIFI',
  'WIFI_RESTART',
  'SET_WIFI_RESTART',
  'APPLY_WIFI',
  'SET_WIFI_COVERAGE',
  'SET_WIFI_SLEEP_TIME',
  'SET_WIFI_SLEEP_INFO',
  'SET_DEVICE_MODE',
  'SET_BEARER_PREFERENCE',
  'BAND_SELECT',
  'SET_FREQ_BAND',
  'SET_NETWORK_BAND_LOCK',
  'APN_PROC_EX',
  'SET_DATA_ROAM',
  'WIFI_MAC_FILTER',
  'SET_WIFI_MAC_FILTER',
  'SET_MAC_FILTER',
  'WIFI_BLACK_LIST',
  'SEND_SMS',
  'DELETE_SMS',
  'SET_MSG_READ',
  'USSD_PROCESS',
  'REBOOT_DEVICE',
  'REBOOT',
  'TURN_OFF_DEVICE',
  'SHUTDOWN_DEVICE',
  'POWER_OFF',
  'SET_POWER_OFF',
  'RESTORE_FACTORY_SETTINGS',
  'RESULT_RESTORE',
  'RESTORE_FACTORY',
  'DHCP_SETTING',
  'CLEAR_DATA_STATISTICS',
]);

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

function sha256HexUpper(input: string): string {
  return crypto.createHash('sha256').update(input).digest('hex').toUpperCase();
}

async function tryLoginRouter(
  cleanIp: string,
  cleanUser: string,
  cleanPass: string,
  preferredMethodOnly = false
): Promise<{
  ok: boolean;
  locked?: boolean;
  lockSeconds?: number;
  result?: string;
  method?: string;
  model: string;
  firmware: string;
  lastResult: Record<string, unknown>;
}> {
  const meta = (await fetchRouterGet(
    cleanIp,
    'LD,RD,AD,wa_inner_version,cr_version,hardware_version,model_name,device_name,product_type,loginfo,login_lock_time',
    2500
  ).catch(() => ({}))) as Record<string, string>;

  // Some GoAhead/Demo-Webs builds issue the session cookie only on GET /index.html
  if (!routerCookies.has(cleanIp)) {
    await rawRouterHttpRequest(cleanIp, 'GET', '/index.html', undefined, 2000).catch(() => {});
  }

  const model = detectOlaxModel(meta);
  const firmware = String(meta.wa_inner_version ?? meta.cr_version ?? '');
  const isAlreadyLoggedIn = String(meta.loginfo ?? '').toLowerCase() === 'ok';
  const lockSec = Number(meta.login_lock_time ?? 0);
  if (isAlreadyLoggedIn) {
    console.info(
      `[router/login] ${cleanIp} already logged in (loginfo=ok, login_lock_time=${lockSec || 0}s) — reusing active session`
    );
    routerLastAuth.set(cleanIp, { username: cleanUser, password: cleanPass });
    routerAuthenticatedAt.set(cleanIp, Date.now());
    return { ok: true, result: 'already_logged_in', method: 'session', model, firmware, lastResult: {} };
  }
  if (Number.isFinite(lockSec) && lockSec > 0) {
    console.warn(`[router/login] ${cleanIp} locked for ${lockSec}s (${model})`);
    return { ok: false, locked: true, lockSeconds: lockSec, model, firmware, lastResult: { result: '3', login_lock_time: lockSec } };
  }

  // Exact payload from OLAX V1.1 js/com.js:
  // goformId:"LOGIN", password: Base64.encode(pass), notCallback: true
  const allAttempts: Array<{ method: string; payload: Record<string, string> }> = [
    {
      method: 'base64',
      payload: {
        password: Buffer.from(cleanPass, 'utf8').toString('base64'),
        notCallback: 'true',
      },
    },
  ];
  if (meta.LD) {
    allAttempts.push({
      method: 'sha256_ld',
      payload: {
        password: sha256HexUpper(sha256HexUpper(cleanPass) + meta.LD),
        notCallback: 'true',
      },
    });
  }
  const token = meta.AD || meta.RD;
  if (token) {
    allAttempts.push({
      method: 'sha256_ad',
      payload: {
        AD: sha256HexUpper(sha256HexUpper(cleanPass) + token),
        password: sha256HexUpper(sha256HexUpper(cleanPass) + token),
        notCallback: 'true',
      },
    });
  }
  allAttempts.push({
    method: 'plain',
    payload: {
      password: cleanPass,
      notCallback: 'true',
    },
  });

  const savedMethod =
    routerAuthMethod.get(cleanIp) ||
    Array.from(routerAuthMethod.values())[0] ||
    'base64';
  // Strictly send 1 single LOGIN POST per click so switching IPs (e.g. 8.1 -> 0.1)
  // or mistyping once never triggers the router's 3-strike 300s lockout.
  const match = allAttempts.find((a) => a.method === savedMethod);
  const attempts: Array<{ method: string; payload: Record<string, string> }> =
    preferredMethodOnly || savedMethod
      ? [match ?? allAttempts[0]]
      : [allAttempts[0]];

  let lastResult: Record<string, unknown> = {};
  for (let i = 0; i < attempts.length; i++) {
    const attempt = attempts[i];
    if (i > 0) {
      await new Promise((resolve) => setTimeout(resolve, 400));
    }
    const result = await postRouterSet(cleanIp, 'LOGIN', attempt.payload, 3500);
    lastResult = result;
    const code = String(result.result ?? '');
    console.info(
      `[router/login] ${cleanIp} method=${attempt.method} result=${code || 'empty'} hasCookie=${routerCookies.has(cleanIp)} model=${model} hasLD=${Boolean(meta.LD)} hasAD=${Boolean(token)}`
    );
    if (code === '0' || code === 'success' || code === '4') {
      routerLastAuth.set(cleanIp, { username: cleanUser, password: cleanPass });
      routerAuthenticatedAt.set(cleanIp, Date.now());
      routerAuthMethod.set(cleanIp, attempt.method);
      persistAuthMethods(routerAuthMethod);
      return { ok: true, result: code, method: attempt.method, model, firmware, lastResult };
    }
    // Stop immediately on lockout or explicit rejection when using saved method
    if (code === '3' || code.toLowerCase() === 'locked') {
      return { ok: false, locked: true, model, firmware, lastResult };
    }
  }
  return { ok: false, model, firmware, lastResult };
}

function detectOlaxModel(data: Record<string, unknown>): string {
  const direct = String(
    data.model_name ?? data.device_name ?? data.product_type ?? ''
  ).trim();
  if (direct && !/^unknown$/i.test(direct)) {
    return /^olax/i.test(direct) ? direct : `OLAX ${direct}`;
  }
  const haystack = [
    data.wa_inner_version,
    data.cr_version,
    data.hardware_version,
    data.board_version,
  ]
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

async function fetchRouterGetPath(
  ip: string,
  endpointPath: string,
  cmd: string,
  multiData: boolean,
  timeoutMs: number
): Promise<Record<string, unknown>> {
  const qs = multiData
    ? `isTest=false&cmd=${encodeURIComponent(cmd)}&multi_data=1`
    : `isTest=false&cmd=${encodeURIComponent(cmd)}`;
  const { status, text } = await rawRouterHttpRequest(
    ip,
    'GET',
    `${endpointPath}?${qs}`,
    undefined,
    timeoutMs
  );
  if (status < 200 || status >= 300) {
    throw new Error(`HTTP ${status} (${endpointPath})`);
  }
  const cleaned = text.replace(/^\uFEFF/, '').trim();
  if (!cleaned || cleaned.startsWith('<')) {
    throw new Error(`HTML_OR_EMPTY (${endpointPath})`);
  }
  return JSON.parse(cleaned) as Record<string, unknown>;
}

async function fetchRouterGet(
  ip: string,
  cmd: string,
  timeoutMs = 5000,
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

  let lastErr: unknown;
  for (const cand of candidates) {
    try {
      const json = await fetchRouterGetPath(ip, cand.path, cmd, multiData, timeoutMs);
      routerProtocol.set(ip, cand.proto);
      return json;
    } catch (err) {
      lastErr = err;
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('TIMEOUT') || msg.includes('ECONNREFUSED') || msg.includes('EHOSTUNREACH') || msg.includes('ENETUNREACH')) {
        break;
      }
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error('Router GET failed');
}

async function postRouterSetPath(
  ip: string,
  endpointPath: string,
  goformId: string,
  params: Record<string, string | number | boolean>,
  timeoutMs: number
): Promise<{ status: number; data: Record<string, unknown> }> {
  const body = new URLSearchParams();
  body.set('isTest', 'false');
  body.set('goformId', goformId);
  for (const [k, v] of Object.entries(params)) {
    body.set(k, String(v));
  }
  const { status, text } = await rawRouterHttpRequest(
    ip,
    'POST',
    endpointPath,
    body.toString(),
    timeoutMs
  );
  const cleaned = text.replace(/^\uFEFF/, '').trim();
  if (status === 404 || (cleaned.startsWith('<') && (status < 200 || status >= 300))) {
    throw new Error(`HTTP ${status} on ${endpointPath}`);
  }
  if (!cleaned || cleaned.startsWith('<')) {
    return {
      status,
      data: { result: 'failure', raw: cleaned.slice(0, 120) || 'EMPTY_RESPONSE' },
    };
  }
  try {
    return { status, data: JSON.parse(cleaned) as Record<string, unknown> };
  } catch {
    return {
      status,
      data: { result: status >= 200 && status < 300 ? 'success' : 'failure', raw: cleaned.slice(0, 120) },
    };
  }
}

async function postRouterSet(
  ip: string,
  goformId: string,
  params: Record<string, string | number | boolean>,
  timeoutMs = 8000
): Promise<Record<string, unknown>> {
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

  const isWifiWrite =
    goformId.includes('WIFI') || goformId.includes('SSID') || goformId === 'APPLY_WIFI';
  let lastErr: unknown;
  for (const cand of candidates) {
    try {
      const res = await postRouterSetPath(ip, cand.path, goformId, params, timeoutMs);
      routerProtocol.set(ip, cand.proto);
      return res.data;
    } catch (err) {
      lastErr = err;
      const msg = err instanceof Error ? err.message : '';
      // Never re-send Wi-Fi/reboot commands to a second endpoint on network drop/reset
      if (
        isWifiWrite ||
        msg.includes('TIMEOUT') ||
        msg.includes('ECONNREFUSED') ||
        msg.includes('ECONNRESET') ||
        msg.includes('socket hang up') ||
        msg.includes('EHOSTUNREACH') ||
        msg.includes('ENETUNREACH')
      ) {
        if (isWifiWrite && !msg.includes('HTTP 404')) break;
        if (!isWifiWrite) break;
      }
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error('Router POST failed');
}

app.post('/api/router/probe', async (req, res) => {
  const { ip } = req.body ?? {};
  if (!isValidPrivateRouterIp(ip)) {
    res.status(400).json({
      ok: false,
      error: 'INVALID_IP',
      message: 'শুধুমাত্র প্রাইভেট রাউটার IP (যেমন 192.168.0.1 বা 192.168.8.1) ব্যবহার করুন।',
    });
    return;
  }

  const cleanIp = ip.trim();

  const buildCandidateIps = (preferred: string): string[] => {
    const set = new Set<string>([preferred]);
    try {
      const ifaces = os.networkInterfaces();
      for (const entries of Object.values(ifaces)) {
        if (!entries) continue;
        for (const entry of entries) {
          if (entry.family === 'IPv4' && !entry.internal && entry.address) {
            const parts = entry.address.split('.');
            if (parts.length === 4) {
              const guess = `${parts[0]}.${parts[1]}.${parts[2]}.1`;
              if (isValidPrivateRouterIp(guess)) set.add(guess);
            }
          }
        }
      }
    } catch {
      // Android Termux may restrict networkInterfaces; ignore safely.
    }
    const common = [
      '192.168.0.1',
      '192.168.8.1',
      '192.168.1.1',
      '192.168.100.1',
      '192.168.2.1',
      '192.168.43.1',
      '192.168.10.1',
      '192.168.50.1',
    ];
    for (const c of common) {
      if (isValidPrivateRouterIp(c)) set.add(c);
    }
    return Array.from(set);
  };

  const fields =
    'network_type,network_provider,signalbar,battery_value,battery_vol_percent,battery_pers,ppp_status,loginfo,wa_inner_version,cr_version,hardware_version,model_name,device_name,product_type,sta_count,SSID1';

  const probeOne = async (candidate: string, timeoutMs: number) => {
    try {
      const data = await fetchRouterGet(candidate, fields, timeoutMs, true);
      return { candidate, data };
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('TIMEOUT') || msg.includes('ECONNREFUSED') || msg.includes('EHOSTUNREACH') || msg.includes('ENETUNREACH')) {
        throw err;
      }
      // Some older Olax firmwares reject multi_data=1; retry without it
      const data = await fetchRouterGet(candidate, fields, timeoutMs, false);
      return { candidate, data };
    }
  };

  let primaryErr: unknown = null;
  try {
    const { candidate, data } = await probeOne(cleanIp, 3000);
    res.json({
      ok: true,
      ip: candidate,
      autoDetected: false,
      model: detectOlaxModel(data),
      protocol: routerProtocol.get(candidate) ?? 'reqproc',
      firmware: String(data.wa_inner_version ?? data.cr_version ?? ''),
      data,
    });
    return;
  } catch (err) {
    primaryErr = err;
  }

  const fallbacks = buildCandidateIps(cleanIp).slice(1);
  if (fallbacks.length > 0) {
    try {
      const { candidate, data } = await Promise.any(fallbacks.map((c) => probeOne(c, 2200)));
      res.json({
        ok: true,
        ip: candidate,
        autoDetected: true,
        model: detectOlaxModel(data),
        protocol: routerProtocol.get(candidate) ?? 'reqproc',
        firmware: String(data.wa_inner_version ?? data.cr_version ?? ''),
        data,
      });
      return;
    } catch {
      // All fallback candidates failed; return primary error below.
    }
  }

  const detail = primaryErr instanceof Error ? primaryErr.message : 'Network error';
  res.status(502).json({
    ok: false,
    error: 'UNREACHABLE',
    message:
      'এই ক্লাউড সার্ভার থেকে আপনার লোকাল রাউটার (192.168.x.x) সরাসরি অ্যাক্সেস করা যায় না। Olax Wi-Fi-এ যুক্ত পিসি/ফোনে অ্যাপটি লোকালে (`npm run dev`) চালালে সব লাইভ সেটিংস সরাসরি কাজ করবে।',
    detail,
  });
});

app.post('/api/router/session', (req, res) => {
  const { ip } = req.body ?? {};
  if (!isValidPrivateRouterIp(ip)) {
    res.status(400).json({ ok: false, hasSession: false, error: 'INVALID_IP' });
    return;
  }
  const cleanIp = ip.trim();
  res.json({
    ok: true,
    hasSession: routerCookies.has(cleanIp) || routerAuthenticatedAt.has(cleanIp),
  });
});

app.post('/api/router/login', async (req, res) => {
  const { ip, username, password } = req.body ?? {};
  if (!isValidPrivateRouterIp(ip)) {
    res.status(400).json({ ok: false, error: 'INVALID_IP' });
    return;
  }
  const cleanIp = ip.trim();
  const cleanUser = typeof username === 'string' && username.trim() ? username.trim() : 'admin';
  const cleanPass = typeof password === 'string' ? password : '';

  try {
    const auth = await tryLoginRouter(cleanIp, cleanUser, cleanPass);
    if (auth.ok) {
      res.json({
        ok: true,
        ip: cleanIp,
        result: auth.result,
        method: auth.method,
        model: auth.model,
        protocol: routerProtocol.get(cleanIp) ?? 'reqproc',
        firmware: auth.firmware,
      });
      return;
    }

    if (auth.locked) {
      const waitNote =
        typeof auth.lockSeconds === 'number' && auth.lockSeconds > 0
          ? `প্রায় ${Math.ceil(auth.lockSeconds / 60)} মিনিট (${auth.lockSeconds} সেকেন্ড)`
          : '৩–৫ মিনিট';
      res.status(429).json({
        ok: false,
        error: 'AUTH_LOCKED',
        lockSeconds: auth.lockSeconds ?? 300,
        result: auth.lastResult,
        model: auth.model,
        message: `বারবার চেষ্টার কারণে রাউটার সাময়িকভাবে লগইন লক করেছে। ${waitNote} অপেক্ষা করে অথবা একবার রিস্টার্ট করে আবার চেষ্টা করুন।`,
      });
      return;
    }

    res.status(401).json({
      ok: false,
      error: 'AUTH_FAILED',
      result: auth.lastResult,
      model: auth.model,
      message: 'লগইন ব্যর্থ হয়েছে। সঠিক অ্যাডমিন পাসওয়ার্ড দিয়ে আবার চেষ্টা করুন।',
    });
  } catch (err) {
    res.status(502).json({
      ok: false,
      error: 'UNREACHABLE',
      message:
        'রাউটারে পৌঁছানো যাচ্ছে না। Olax Wi-Fi-এ যুক্ত অবস্থায় লোকাল সার্ভার চালু আছে কি না যাচাই করুন।',
      detail: err instanceof Error ? err.message : 'Network error',
    });
  }
});

app.post('/api/router/sync', async (req, res) => {
  const { ip } = req.body ?? {};
  if (!isValidPrivateRouterIp(ip)) {
    res.status(400).json({ ok: false, error: 'INVALID_IP' });
    return;
  }
  const cleanIp = ip.trim();
  if (routerWriteInFlight.has(cleanIp)) {
    res.status(200).json({ ok: false, error: 'BUSY' });
    return;
  }
  try {
    // Run sequentially: embedded Demo-Webs (GoAhead) can drop concurrent sockets
    const data = await fetchRouterGet(cleanIp, FULL_SYNC_CMDS, 5500, true).catch(() =>
      fetchRouterGet(cleanIp, FULL_SYNC_CMDS, 5500, false)
    );
    const stationPayload = await fetchRouterGet(cleanIp, 'station_list', 4000, false).catch(
      () => ({})
    );
    let rawStations = (stationPayload as Record<string, unknown>).station_list;
    if (!Array.isArray(rawStations) || rawStations.length === 0) {
      const altPayload = await fetchRouterGet(cleanIp, 'attached_devices', 3000, false).catch(
        () => ({})
      );
      const alt = (altPayload as Record<string, unknown>).attached_devices;
      if (Array.isArray(alt) && alt.length > 0) rawStations = alt;
    }
    const stations = Array.isArray(rawStations) ? rawStations : undefined;
    res.json({
      ok: true,
      model: detectOlaxModel(data),
      protocol: routerProtocol.get(cleanIp) ?? 'reqproc',
      data,
      stations,
    });
  } catch (err) {
    const detail = err instanceof Error ? err.message : 'Network error';
    res.status(502).json({
      ok: false,
      error: 'UNREACHABLE',
      detail,
    });
  }
});

app.post('/api/router/get', async (req, res) => {
  const { ip, cmd } = req.body ?? {};
  if (!isValidPrivateRouterIp(ip)) {
    res.status(400).json({ ok: false, error: 'INVALID_IP' });
    return;
  }
  if (typeof cmd !== 'string' || !cmd.trim()) {
    res.status(400).json({ ok: false, error: 'INVALID_CMD' });
    return;
  }

  const filtered = cmd
    .split(',')
    .map((item) => item.trim())
    .filter((item) => ALLOWED_GET_CMDS.has(item));

  if (filtered.length === 0) {
    res.status(400).json({ ok: false, error: 'CMD_NOT_ALLOWED' });
    return;
  }

  try {
    const data = await fetchRouterGet(ip.trim(), filtered.join(','), 3000);
    res.json({ ok: true, data });
  } catch (err) {
    res.status(502).json({
      ok: false,
      error: 'UNREACHABLE',
      detail: err instanceof Error ? err.message : 'Network error',
    });
  }
});

app.post('/api/router/set', async (req, res) => {
  const { ip, goformId, params } = req.body ?? {};
  if (!isValidPrivateRouterIp(ip)) {
    res.status(400).json({ ok: false, error: 'INVALID_IP' });
    return;
  }
  if (typeof goformId !== 'string' || !ALLOWED_SET_GOFORMS.has(goformId)) {
    res.status(400).json({ ok: false, error: 'GOFORM_NOT_ALLOWED' });
    return;
  }

  const safeParams: Record<string, string | number | boolean> = {};
  if (params && typeof params === 'object' && !Array.isArray(params)) {
    for (const [k, v] of Object.entries(params)) {
      if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
        safeParams[k] = v;
      }
    }
  }

  const cleanIp = ip.trim();
  const isRejectedCode = (code: string) =>
    code === '1' || code === 'failure' || code === '2' || code === 'error';

  const isWifiWrite =
    (goformId.includes('WIFI') || goformId.includes('SSID') || goformId === 'APPLY_WIFI') &&
    goformId !== 'SET_WIFI_SLEEP_INFO' &&
    goformId !== 'SET_WIFI_SLEEP_TIME' &&
    goformId !== 'SET_WIFI_COVERAGE' &&
    goformId !== 'WIFI_MAC_FILTER' &&
    goformId !== 'SET_WIFI_MAC_FILTER';
  if (isWifiWrite) {
    const lastWifiAt = routerLastWifiWriteAt.get(cleanIp) ?? 0;
    if (Date.now() - lastWifiAt < 4000) {
      res.status(200).json({
        ok: false,
        error: 'BUSY',
        detail: 'COOLDOWN_4S',
      });
      return;
    }
    routerLastWifiWriteAt.set(cleanIp, Date.now());
  }

  routerWriteInFlight.add(cleanIp);
  try {
    if (goformId === 'LOGOUT') {
      const data = await postRouterSet(cleanIp, goformId, safeParams, 4000).catch(() => ({
        result: 'success',
      }));
      routerCookies.delete(cleanIp);
      routerLastAuth.delete(cleanIp);
      routerAuthenticatedAt.delete(cleanIp);
      res.json({ ok: true, data });
      return;
    }

    const hasLocalSession = routerCookies.has(cleanIp) || routerAuthenticatedAt.has(cleanIp);
    if (!hasLocalSession && goformId !== 'LOGIN') {
      console.warn(`[router/set] ${goformId} blocked locally: no active router session for ${cleanIp}`);
      res.status(200).json({
        ok: false,
        error: 'SESSION_MISSING',
        detail: 'NO_ACTIVE_SESSION',
        sessionMissing: true,
      });
      return;
    }

    // Never silently re-LOGIN on /api/router/set — avoids tripping brute-force lockout
    const data = await postRouterSet(cleanIp, goformId, safeParams, 8000);
    const code = String(data.result ?? '');

    if (isWifiWrite || goformId.includes('MAC') || goformId === 'DHCP_SETTING') {
      const safePairs = Object.entries(safeParams)
        .filter(([k]) => !/pass|psk|key/i.test(k))
        .map(([k, v]) => `${k}=${String(v)}`);
      const passEntry = Object.entries(safeParams).find(([k]) => /passphrase|wpapsk1$/i.test(k));
      if (passEntry) {
        const pv = String(passEntry[1]);
        const looksB64 = /^[A-Za-z0-9+/]+=*$/.test(pv) && pv.length >= 12 && pv.length % 4 === 0 && pv.includes('=');
        safePairs.push(`${passEntry[0]}Len=${pv.length}`, `passLooksB64=${looksB64}`);
      }
      console.info(
        `[router/set] ${goformId} {${safePairs.join(',')}} -> result=${code || 'empty'} (hasCookie=${routerCookies.has(cleanIp)} hasAuth=${routerAuthenticatedAt.has(cleanIp)} raw=${JSON.stringify(data).slice(0, 120)})`
      );
    }

    if (isRejectedCode(code)) {
      // Explicit rejection did not trigger Wi-Fi radio reload, so allow 1 safe fallback
      if (isWifiWrite && code !== '1') {
        routerLastWifiWriteAt.delete(cleanIp);
      }
      const logCheck = (await fetchRouterGet(cleanIp, 'loginfo', 2000).catch(() => ({}))) as Record<
        string,
        string
      >;
      const routerLoginfo = String(logCheck.loginfo ?? '').toLowerCase();
      const sessionDead =
        routerLoginfo === 'no' ||
        (routerLoginfo !== 'ok' &&
          !routerCookies.has(cleanIp) &&
          !routerAuthenticatedAt.has(cleanIp));
      if (sessionDead) {
        routerAuthenticatedAt.delete(cleanIp);
      }
      console.warn(
        `[router/set] ${goformId} rejected: result=${code} loginfo=${routerLoginfo || 'unknown'} hasCookie=${routerCookies.has(cleanIp)} hasAuth=${routerAuthenticatedAt.has(cleanIp)} sessionDead=${sessionDead}`
      );
      res.status(200).json({
        ok: false,
        error: code === '1' ? 'AUTH_OR_REJECTED' : 'ROUTER_REJECTED',
        detail: `result=${code}`,
        sessionMissing: sessionDead,
        data: { ...data, routerLoginfo },
      });
      return;
    }
    res.json({ ok: true, data });
  } catch (err) {
    const detail = err instanceof Error ? err.message : 'Network error';
    res.status(502).json({
      ok: false,
      error: 'UNREACHABLE',
      detail,
    });
  } finally {
    routerWriteInFlight.delete(cleanIp);
  }
});

function decodeRouterUcs2Hex(raw: unknown): string {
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
          chunk.startsWith('09') || // Bengali / Devanagari
          chunk.startsWith('06') || // Arabic
          chunk.startsWith('20') || // Smart punctuation
          chunk.startsWith('01') ||
          chunk.startsWith('02')
        ) {
          hasRealUcs2Prefix = true;
        }
        units.push(code);
      }
      // Avoid corrupting plain numeric OTPs like "1234" or "20270101" into Unicode glyphs
      if (!hasControl && (hasRealUcs2Prefix || str.length >= 16)) {
        const decoded = String.fromCharCode(...units).replace(/\0/g, '').trim();
        if (decoded) return decoded;
      }
    } catch {
      // Fallback to raw text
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

function formatRouterSmsDate(raw: unknown): string {
  const str = String(raw ?? '').trim();
  const parts = str.split(',');
  if (parts.length >= 5) {
    const yy = parts[0].trim();
    const year = yy.length === 2 ? `20${yy}` : yy;
    const mm = parts[1].trim().padStart(2, '0');
    const dd = parts[2].trim().padStart(2, '0');
    const hh = parts[3].trim().padStart(2, '0');
    const min = parts[4].trim().padStart(2, '0');
    return `${year}-${mm}-${dd} ${hh}:${min}`;
  }
  return str || '';
}

app.post('/api/router/sms', async (req, res) => {
  const { ip } = req.body ?? {};
  if (!isValidPrivateRouterIp(ip)) {
    res.status(400).json({ ok: false, error: 'INVALID_IP' });
    return;
  }
  const cleanIp = ip.trim();
  if (routerWriteInFlight.has(cleanIp)) {
    res.status(200).json({ ok: false, error: 'BUSY' });
    return;
  }

  const preferred = routerProtocol.get(cleanIp);
  const endpoints =
    preferred === 'goform'
      ? ['/goform/goform_get_cmd_process', '/reqproc/proc_get']
      : ['/reqproc/proc_get', '/goform/goform_get_cmd_process'];

  const fetchStore = async (memStore: '0' | '1' | '2', tags: '10' | '12' | '2') => {
    const qs = `isTest=false&cmd=sms_data_total&page=0&data_per_page=500&mem_store=${memStore}&tags=${tags}&order_by=order+by+id+desc`;
    for (const ep of endpoints) {
      try {
        const { status, text } = await rawRouterHttpRequest(cleanIp, 'GET', `${ep}?${qs}`, undefined, 5000);
        if (status < 200 || status >= 300) continue;
        const cleaned = text.replace(/^\uFEFF/, '').trim();
        if (!cleaned || cleaned.startsWith('<')) continue;
        const parsed = JSON.parse(cleaned) as { messages?: Array<Record<string, unknown>> };
        if (Array.isArray(parsed.messages)) {
          return parsed.messages;
        }
      } catch {
        // Try next endpoint
      }
    }
    return null;
  };

  try {
    // Query device (1), SIM (0), and combined (2) sequentially matching com.js data_per_page=500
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
          body: decodeRouterUcs2Hex(m.content),
          timestamp: formatRouterSmsDate(m.date),
          read: tag !== '1',
          sortNum: Number(m.id ?? 0),
        };
      })
      .sort((a, b) => (b.timestamp.localeCompare(a.timestamp) || b.sortNum - a.sortNum))
      .map(({ sortNum: _sortNum, ...rest }) => rest);

    console.info(
      `[router/sms] ${cleanIp} store0=${simZero.length} store1=${devAll.length} store2=${simTwo.length} total=${messages.length}`
    );
    res.json({ ok: true, messages });
  } catch (err) {
    res.status(502).json({
      ok: false,
      error: 'UNREACHABLE',
      detail: err instanceof Error ? err.message : 'SMS fetch failed',
    });
  }
});

app.post('/api/router/ussd', async (req, res) => {
  const { ip, code, mode } = req.body ?? {};
  if (!isValidPrivateRouterIp(ip)) {
    res.status(400).json({ ok: false, error: 'INVALID_IP' });
    return;
  }
  const cleanMode: 'send' | 'reply' | 'cancel' =
    mode === 'reply' ? 'reply' : mode === 'cancel' ? 'cancel' : 'send';
  const cleanCode = typeof code === 'string' ? code.trim() : '';
  if (cleanMode !== 'cancel' && (!cleanCode || !/^[*#0-9+]+$/.test(cleanCode))) {
    res.status(400).json({ ok: false, error: 'INVALID_USSD_CODE' });
    return;
  }

  const cleanIp = ip.trim();
  const hasLocalSession = routerCookies.has(cleanIp) || routerAuthenticatedAt.has(cleanIp);
  if (!hasLocalSession) {
    res.status(200).json({
      ok: false,
      error: 'SESSION_MISSING',
      sessionMissing: true,
    });
    return;
  }

  routerWriteInFlight.add(cleanIp);
  try {
    if (cleanMode === 'cancel') {
      await postRouterSet(
        cleanIp,
        'USSD_PROCESS',
        { USSD_operator: 'ussd_cancel', notCallback: 'true' },
        5000
      ).catch(() => ({}));
      res.json({ ok: true, reply: '', flag: 'cancelled' });
      return;
    }

    // Snapshot previous reply so we never immediately return stale data from the last dial
    const prevInfo = (await fetchRouterGet(
      cleanIp,
      'ussd_write_flag,ussd_data_info',
      3000,
      true
    ).catch(() => ({}))) as Record<string, unknown>;
    const prevRaw = extractUssdRawText(prevInfo);

    const payload: Record<string, string> = {
      USSD_operator: cleanMode === 'reply' ? 'ussd_reply' : 'ussd_send',
      notCallback: 'true',
    };
    if (cleanMode === 'reply') {
      payload.USSD_reply_number = cleanCode;
    } else {
      payload.USSD_send_number = cleanCode;
    }

    const sendRes = await postRouterSet(cleanIp, 'USSD_PROCESS', payload, 8000);
    const sendCode = String(sendRes.result ?? '');
    console.info(
      `[router/ussd] ${cleanIp} mode=${cleanMode} sendResult=${sendCode || 'empty'}`
    );
    if (sendCode === 'failure' || sendCode === 'error' || sendCode === '1') {
      res.status(200).json({
        ok: false,
        error: 'ROUTER_REJECTED',
        detail: `result=${sendCode}`,
      });
      return;
    }

    // Poll gently up to ~18s (12 × 1500ms) for Bangladeshi carrier CSFB USSD replies
    let sawPendingFlag = false;
    for (let i = 0; i < 12; i++) {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      const info = (await fetchRouterGet(
        cleanIp,
        'ussd_write_flag,ussd_data_info',
        3500,
        true
      ).catch(() => ({}))) as Record<string, unknown>;

      const flag = String(info.ussd_write_flag ?? '').trim();
      const rawData = extractUssdRawText(info);
      const decoded = decodeRouterUcs2Hex(rawData);

      if (flag === '1' || flag === '2' || flag === '3' || flag === '19') {
        sawPendingFlag = true;
      }

      if (flag === '14' || flag === '18' || flag === '20') {
        console.warn(`[router/ussd] ${cleanIp} failed flag=${flag}`);
        res.status(200).json({
          ok: false,
          error: 'USSD_FAILED',
          detail: `flag=${flag}`,
        });
        return;
      }

      const isFreshData = Boolean(rawData && (rawData !== prevRaw || sawPendingFlag || i >= 4));
      const isReadyFlag = flag === '15' || flag === '16' || flag === '17' || flag === '0' || !flag;
      if (decoded && isFreshData && isReadyFlag) {
        console.info(
          `[router/ussd] ${cleanIp} ok flag=${flag || 'none'} replyLen=${decoded.length}`
        );
        res.json({ ok: true, reply: decoded, flag });
        return;
      }
    }

    res.status(200).json({
      ok: false,
      error: 'USSD_TIMEOUT',
      detail: 'NO_CARRIER_REPLY',
    });
  } catch (err) {
    res.status(502).json({
      ok: false,
      error: 'UNREACHABLE',
      detail: err instanceof Error ? err.message : 'USSD request failed',
    });
  } finally {
    routerWriteInFlight.delete(cleanIp);
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Olax M100 Controller server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
