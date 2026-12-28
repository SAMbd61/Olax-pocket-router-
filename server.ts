import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import crypto from 'crypto';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const app = express();
app.use(express.json({ limit: '150kb' }));

/**
 * In-memory cookie jar keyed by private router IP so ZTE goform session cookies
 * persist across login, get, sync, and set requests.
 */
const routerCookies = new Map<string, string>();

function saveSetCookies(ip: string, response: Response): void {
  const getSetCookie = (response.headers as Headers & { getSetCookie?: () => string[] }).getSetCookie;
  const rawList: string[] = typeof getSetCookie === 'function'
    ? getSetCookie.call(response.headers)
    : (() => {
        const single = response.headers.get('set-cookie');
        return single ? [single] : [];
      })();
  if (rawList.length === 0) return;

  const existing = routerCookies.get(ip) ?? '';
  const jar = new Map<string, string>();
  for (const pair of existing.split(';')) {
    const trimmed = pair.trim();
    const eq = trimmed.indexOf('=');
    if (eq > 0) jar.set(trimmed.slice(0, eq), trimmed.slice(eq + 1));
  }
  for (const header of rawList) {
    const firstPart = header.split(';')[0]?.trim() ?? '';
    const eq = firstPart.indexOf('=');
    if (eq > 0) jar.set(firstPart.slice(0, eq), firstPart.slice(eq + 1));
  }
  const merged = Array.from(jar.entries())
    .map(([k, v]) => `${k}=${v}`)
    .join('; ');
  if (merged) routerCookies.set(ip, merged);
}

function buildRouterHeaders(ip: string, isPost = false): Record<string, string> {
  const headers: Record<string, string> = {
    Referer: `http://${ip}/index.html`,
    'X-Requested-With': 'XMLHttpRequest',
    Accept: 'application/json, text/javascript, */*; q=0.01',
  };
  if (isPost) {
    headers['Content-Type'] = 'application/x-www-form-urlencoded; charset=UTF-8';
  }
  const cookie = routerCookies.get(ip);
  if (cookie) headers.Cookie = cookie;
  return headers;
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
  'wifi_band',
  'Channel',
  'wifi_coverage',
  'wifi_sleep_time',
  'sms_unread_num',
  'sms_data_total',
  'imei',
  'iccid',
  'net_select',
  'apn_config',
  'roam_setting_option',
  'rmcc',
  'rmnc',
  'lte_ca_pcell_band',
  'lte_ca_scell_band',
]);

const ALLOWED_SET_GOFORMS = new Set([
  'LOGIN',
  'LOGOUT',
  'CHANGE_PASSWORD',
  'CONNECT_NETWORK',
  'DISCONNECT_NETWORK',
  'SET_WIFI_INFO',
  'SET_WIFI_SSID1_SETTINGS',
  'SET_WIFI_COVERAGE',
  'SET_WIFI_SLEEP_TIME',
  'SET_DEVICE_MODE',
  'SET_BEARER_PREFERENCE',
  'BAND_SELECT',
  'SET_NETWORK_BAND_LOCK',
  'APN_PROC_EX',
  'SET_DATA_ROAM',
  'WIFI_MAC_FILTER',
  'SEND_SMS',
  'DELETE_SMS',
  'SET_MSG_READ',
  'USSD_PROCESS',
  'REBOOT_DEVICE',
  'RESTORE_FACTORY_SETTINGS',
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
  'battery_pers',
  'battery_charging',
  'ppp_status',
  'wan_ipaddr',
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
  'Channel',
  'wifi_coverage',
  'wifi_sleep_time',
  'sms_unread_num',
  'imei',
  'iccid',
  'cr_version',
  'wa_inner_version',
  'hardware_version',
  'net_select',
  'roam_setting_option',
].join(',');

function sha256HexUpper(input: string): string {
  return crypto.createHash('sha256').update(input).digest('hex').toUpperCase();
}

function sha256HexLower(input: string): string {
  return crypto.createHash('sha256').update(input).digest('hex').toLowerCase();
}

async function fetchRouterGet(ip: string, cmd: string, timeoutMs = 3000): Promise<Record<string, string>> {
  const url = `http://${ip}/goform/goform_get_cmd_process?isTest=false&cmd=${encodeURIComponent(
    cmd
  )}&multi_data=1`;
  const response = await fetch(url, {
    method: 'GET',
    headers: buildRouterHeaders(ip, false),
    signal: AbortSignal.timeout(timeoutMs),
  });
  saveSetCookies(ip, response);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  const json = await response.json();
  return json as Record<string, string>;
}

async function postRouterSet(
  ip: string,
  goformId: string,
  params: Record<string, string | number | boolean>,
  timeoutMs = 4500
): Promise<Record<string, unknown>> {
  const body = new URLSearchParams();
  body.set('isTest', 'false');
  body.set('goformId', goformId);
  for (const [k, v] of Object.entries(params)) {
    body.set(k, String(v));
  }
  const response = await fetch(`http://${ip}/goform/goform_set_cmd_process`, {
    method: 'POST',
    headers: buildRouterHeaders(ip, true),
    body: body.toString(),
    signal: AbortSignal.timeout(timeoutMs),
  });
  saveSetCookies(ip, response);
  const text = await response.text();
  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    return { result: response.ok ? 'success' : 'failure', raw: text.slice(0, 120) };
  }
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

  try {
    const data = await fetchRouterGet(
      ip.trim(),
      'network_type,signalbar,battery_value,battery_pers,ppp_status,loginfo',
      2500
    );
    res.json({ ok: true, ip: ip.trim(), data });
  } catch (err) {
    res.status(502).json({
      ok: false,
      error: 'UNREACHABLE',
      message:
        'এই ক্লাউড সার্ভার থেকে আপনার লোকাল রাউটার (192.168.x.x) সরাসরি অ্যাক্সেস করা যায় না। Olax M100 Wi-Fi-এ যুক্ত পিসি/ফোনে অ্যাপটি লোকালে (`npm run dev`) চালালে সব লাইভ সেটিংস সরাসরি কাজ করবে।',
      detail: err instanceof Error ? err.message : 'Network error',
    });
  }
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
    const meta = await fetchRouterGet(cleanIp, 'LD,RD,wa_inner_version,cr_version,loginfo', 2500).catch(
      () => ({} as Record<string, string>)
    );

    const attempts: Array<Record<string, string>> = [];
    if (meta.LD) {
      const innerUpper = sha256HexUpper(cleanPass);
      attempts.push({
        password: sha256HexUpper(innerUpper + meta.LD),
        username: cleanUser,
      });
      attempts.push({
        password: sha256HexLower(sha256HexLower(cleanPass) + meta.LD),
        username: cleanUser,
      });
    }
    attempts.push({
      password: Buffer.from(cleanPass, 'utf8').toString('base64'),
      username: cleanUser,
    });
    attempts.push({
      password: cleanPass,
      username: cleanUser,
    });

    let lastResult: Record<string, unknown> = {};
    for (const payload of attempts) {
      const result = await postRouterSet(cleanIp, 'LOGIN', payload, 3500);
      lastResult = result;
      const code = String(result.result ?? '');
      if (code === '0' || code === 'success' || code === '4') {
        res.json({ ok: true, ip: cleanIp, result: code, method: meta.LD ? 'sha256_ld' : 'base64_or_plain' });
        return;
      }
    }

    res.status(401).json({
      ok: false,
      error: 'AUTH_FAILED',
      result: lastResult,
      message: 'লগইন ব্যর্থ হয়েছে। সঠিক অ্যাডমিন পাসওয়ার্ড দিয়ে আবার চেষ্টা করুন।',
    });
  } catch (err) {
    res.status(502).json({
      ok: false,
      error: 'UNREACHABLE',
      message:
        'রাউটারে পৌঁছানো যাচ্ছে না। Olax M100 Wi-Fi-এ যুক্ত অবস্থায় লোকাল সার্ভার চালু আছে কি না যাচাই করুন।',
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
  try {
    const data = await fetchRouterGet(ip.trim(), FULL_SYNC_CMDS, 3500);
    res.json({ ok: true, data });
  } catch (err) {
    res.status(502).json({
      ok: false,
      error: 'UNREACHABLE',
      detail: err instanceof Error ? err.message : 'Network error',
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

  try {
    const data = await postRouterSet(ip.trim(), goformId, safeParams, 4500);
    res.json({ ok: true, data });
  } catch (err) {
    res.status(502).json({
      ok: false,
      error: 'UNREACHABLE',
      detail: err instanceof Error ? err.message : 'Network error',
    });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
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
