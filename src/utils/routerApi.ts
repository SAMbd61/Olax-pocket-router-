import {
  isNativeCapacitor,
  nativeCheckSession,
  nativeExecuteUssd,
  nativeFetchSms,
  nativeGetCommand,
  nativeLoginRouter,
  nativeProbeRouter,
  nativeSetCommand,
  nativeSyncRouter,
} from './nativeRouter';

export interface RawRouterStation {
  mac_addr?: string;
  hostname?: string;
  ip_addr?: string;
  dev_type?: string;
  ip_type?: string;
  connect_time?: string;
}

export interface ProbeResponse {
  ok: boolean;
  ip?: string;
  autoDetected?: boolean;
  model?: string;
  protocol?: 'reqproc' | 'goform';
  firmware?: string;
  data?: Record<string, string>;
  error?: string;
  message?: string;
  detail?: string;
}

export interface LoginResponse {
  ok: boolean;
  ip?: string;
  result?: string;
  method?: string;
  model?: string;
  protocol?: 'reqproc' | 'goform';
  firmware?: string;
  lockSeconds?: number;
  error?: string;
  message?: string;
}

export async function probeRouter(ip: string): Promise<ProbeResponse> {
  if (isNativeCapacitor()) return nativeProbeRouter(ip);
  try {
    const res = await fetch('/api/router/probe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ip: ip.trim() }),
    });
    return (await res.json()) as ProbeResponse;
  } catch (err) {
    return {
      ok: false,
      error: 'FETCH_ERROR',
      message: err instanceof Error ? err.message : 'Network request failed',
    };
  }
}

export async function loginRouter(
  ip: string,
  username: string,
  password: string
): Promise<LoginResponse> {
  if (isNativeCapacitor()) return nativeLoginRouter(ip, username, password);
  try {
    const res = await fetch('/api/router/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ip: ip.trim(), username: username.trim(), password }),
    });
    return (await res.json()) as LoginResponse;
  } catch (err) {
    return {
      ok: false,
      error: 'FETCH_ERROR',
      message: err instanceof Error ? err.message : 'Login request failed',
    };
  }
}

export async function syncRouterStatus(
  ip: string
): Promise<{
  ok: boolean;
  model?: string;
  protocol?: 'reqproc' | 'goform';
  data?: Record<string, string>;
  stations?: RawRouterStation[];
  error?: string;
}> {
  if (isNativeCapacitor()) return nativeSyncRouter(ip);
  try {
    const res = await fetch('/api/router/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ip: ip.trim() }),
    });
    return await res.json();
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Sync request failed',
    };
  }
}

export async function checkRouterSession(
  ip: string
): Promise<{ ok: boolean; hasSession: boolean }> {
  if (isNativeCapacitor()) return nativeCheckSession(ip);
  try {
    const res = await fetch('/api/router/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ip: ip.trim() }),
    });
    return (await res.json()) as { ok: boolean; hasSession: boolean };
  } catch {
    return { ok: false, hasSession: false };
  }
}

export async function routerSetCommand(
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
  if (isNativeCapacitor()) return nativeSetCommand(ip, goformId, params);
  try {
    const res = await fetch('/api/router/set', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ip: ip.trim(), goformId, params }),
    });
    return await res.json();
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Network request failed',
    };
  }
}

export async function routerGetCommand(
  ip: string,
  cmd: string
): Promise<{ ok: boolean; data?: Record<string, string>; error?: string }> {
  if (isNativeCapacitor()) return nativeGetCommand(ip, cmd);
  try {
    const res = await fetch('/api/router/get', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ip: ip.trim(), cmd }),
    });
    return await res.json();
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Network request failed',
    };
  }
}

export async function fetchRouterSms(
  ip: string
): Promise<{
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
  detail?: string;
}> {
  if (isNativeCapacitor()) return nativeFetchSms(ip);
  try {
    const res = await fetch('/api/router/sms', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ip: ip.trim() }),
    });
    return await res.json();
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'SMS request failed',
    };
  }
}

export async function executeRouterUssd(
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
  if (isNativeCapacitor()) return nativeExecuteUssd(ip, code, mode);
  try {
    const res = await fetch('/api/router/ussd', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ip: ip.trim(), code: code.trim(), mode }),
    });
    return await res.json();
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'USSD request failed',
    };
  }
}
