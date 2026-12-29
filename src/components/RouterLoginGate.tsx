import { FormEvent, useEffect, useState } from 'react';
import {
  AlertCircle,
  Eye,
  EyeOff,
  Lock,
  Moon,
  RotateCw,
  Sun,
  User,
  Wifi,
} from 'lucide-react';
import { Language, ThemeMode } from '../types';
import { loginRouter, probeRouter } from '../utils/routerApi';

interface RouterLoginGateProps {
  gatewayIp: string;
  defaultUsername?: string;
  detectedModel: string;
  language: Language;
  theme: ThemeMode;
  isLocalHost: boolean;
  onToggleLanguage: () => void;
  onToggleTheme: () => void;
  onAuthenticated: (info: {
    ip: string;
    model?: string;
    protocol?: 'reqproc' | 'goform';
    firmware?: string;
    username: string;
    password: string;
  }) => void;
}

export function RouterLoginGate({
  gatewayIp,
  defaultUsername = 'admin',
  detectedModel,
  language,
  theme,
  isLocalHost,
  onToggleLanguage,
  onToggleTheme,
  onAuthenticated,
}: RouterLoginGateProps) {
  const isBn = language === 'bn';
  const [username, setUsername] = useState(defaultUsername || 'admin');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showIpEditor, setShowIpEditor] = useState(false);
  const [ipDraft, setIpDraft] = useState(gatewayIp);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!showIpEditor) {
      setIpDraft(gatewayIp);
    }
  }, [gatewayIp, showIpEditor]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanUser = username.trim() || 'admin';
    const cleanPass = password.trim();
    if (!cleanPass) {
      setError(
        isBn
          ? 'রাউটারের অ্যাডমিন পাসওয়ার্ড লিখুন।'
          : 'Please enter the router admin password.'
      );
      return;
    }

    const cleanIp = ipDraft.trim() || gatewayIp;
    const ipOk = /^(192\.168|10\.|172\.(1[6-9]|2\d|3[01]))\.\d{1,3}\.\d{1,3}$/.test(cleanIp);
    if (!ipOk) {
      setError(
        isBn
          ? 'সঠিক রাউটার IP দিন (যেমন 192.168.8.1 বা 192.168.0.1)।'
          : 'Enter a valid private router IP (e.g. 192.168.8.1).'
      );
      return;
    }

    if (!isLocalHost) {
      setError(
        isBn
          ? 'এটি ক্লাউড লিংক — আসল রাউটারে লগইন করতে Olax Wi-Fi-এ যুক্ত থেকে Termux-এ http://localhost:3000 খুলুন।'
          : 'Cloud preview cannot reach your local router. Open http://localhost:3000 from Termux on Olax Wi-Fi.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const probe = await probeRouter(cleanIp);
      if (!probe.ok) {
        const reason = probe.detail || probe.error || 'UNREACHABLE';
        setError(
          isBn
            ? `রাউটারে পৌঁছানো যায়নি (${reason})। Olax Wi-Fi সংযোগ ও IP যাচাই করুন।`
            : `Cannot reach router (${reason}). Check Olax Wi-Fi connection and IP.`
        );
        return;
      }

      const activeIp = probe.ip || cleanIp;
      setIpDraft(activeIp);

      const login = await loginRouter(activeIp, cleanUser, cleanPass);
      if (!login.ok) {
        if (login.error === 'AUTH_FAILED') {
          setError(
            isBn
              ? 'ভুল অ্যাডমিন পাসওয়ার্ড! সঠিক পাসওয়ার্ড দিয়ে আবার চেষ্টা করুন।'
              : 'Incorrect admin password. Please try again.'
          );
        } else {
          setError(
            login.message ||
              (isBn
                ? 'লগইন করা যায়নি। রাউটার সংযোগ যাচাই করে আবার চেষ্টা করুন।'
                : 'Login failed. Verify router connection and try again.')
          );
        }
        return;
      }

      onAuthenticated({
        ip: activeIp,
        model: login.model || probe.model,
        protocol: login.protocol || probe.protocol,
        firmware: login.firmware || probe.firmware,
        username: cleanUser,
        password: cleanPass,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative z-10 flex min-h-screen flex-col items-center justify-center px-5 py-10">
      {/* Top minimal utility toggles */}
      <div className="fixed right-4 top-4 z-20 flex items-center gap-2">
        <button
          type="button"
          onClick={onToggleLanguage}
          className="olax-rgb-surface flex h-9 items-center justify-center rounded-full px-3 text-xs font-bold text-slate-900 transition-transform duration-150 hover:scale-105 dark:text-white"
        >
          {isBn ? 'EN' : 'বাংলা'}
        </button>
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={isBn ? 'থিম পরিবর্তন' : 'Toggle theme'}
          className="olax-rgb-surface flex h-9 w-9 items-center justify-center rounded-full text-slate-900 transition-transform duration-150 hover:scale-105 dark:text-white"
        >
          {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>
      </div>

      {/* Centered Brand Emblem */}
      <div className="mb-7 flex flex-col items-center text-center">
        <div className="relative flex h-24 w-24 items-center justify-center rounded-full p-1.5 ring-4 ring-white/45 dark:ring-white/20">
          <div className="olax-rgb-tile olax-rgb-2 relative flex h-full w-full items-center justify-center overflow-hidden rounded-full">
            <span className="olax-wifi-ripple pointer-events-none absolute h-12 w-12 rounded-full border border-white/60" />
            <Wifi className="olax-anim-pop-tilt relative z-10 h-10 w-10 text-white" />
          </div>
        </div>
        <h1 className="mt-4 font-display text-3xl font-bold tracking-tight text-slate-900 drop-shadow-[0_1px_6px_rgba(255,255,255,0.85)] dark:text-white dark:drop-shadow-[0_2px_10px_rgba(0,0,0,0.75)]">
          Olax pocket router
        </h1>
        <p className="mt-1 text-xs font-semibold text-slate-700 dark:text-slate-200">
          {detectedModel && detectedModel !== 'Olax Router' ? `${detectedModel} · ` : ''}
          {isBn ? 'রাউটার অ্যাডমিন লগইন' : 'Router Admin Login'}
        </p>
      </div>

      {/* Frosted RGB Glass Login Card */}
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="olax-rgb-surface w-full max-w-sm rounded-[28px] p-6 sm:p-7"
      >
        <div className="mb-6 flex items-center justify-center gap-2">
          <span className="h-5 w-1 rounded-full bg-gradient-to-b from-pink-500 via-violet-500 to-cyan-500" />
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            {isBn ? 'লগইন' : 'Login'}
          </h2>
        </div>

        <div className="space-y-4">
          <div className="relative">
            <label
              htmlFor="olax-admin-username"
              className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              {isBn ? 'ইউজারনেম' : 'Username'}
            </label>
            <div className="flex items-center gap-2 rounded-2xl border border-white/65 bg-white/30 px-3 py-2.5 backdrop-blur-[2px] focus-within:border-indigo-500 dark:border-white/20 dark:bg-slate-950/30">
              <input
                id="olax-admin-username"
                type="text"
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  if (error) setError('');
                }}
                autoComplete="username"
                placeholder={isBn ? 'যেমন: admin' : 'e.g. admin'}
                className="w-full bg-transparent px-1 text-sm font-semibold text-slate-900 placeholder:font-normal placeholder:text-slate-500 focus:outline-none dark:text-white dark:placeholder:text-slate-400"
              />
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/45 text-indigo-700 dark:bg-white/10 dark:text-cyan-300">
                <User className="h-4 w-4" />
              </span>
            </div>
          </div>

          <div className="relative">
            <label
              htmlFor="olax-admin-password"
              className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              {isBn ? 'অ্যাডমিন পাসওয়ার্ড' : 'Password'}
            </label>
            <div className="flex items-center gap-2 rounded-2xl border border-white/65 bg-white/30 px-3 py-2.5 backdrop-blur-[2px] focus-within:border-indigo-500 dark:border-white/20 dark:bg-slate-950/30">
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-slate-700 transition-colors hover:bg-white/40 dark:text-slate-200 dark:hover:bg-white/10"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
              <input
                id="olax-admin-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (error) setError('');
                }}
                autoComplete="current-password"
                autoFocus
                placeholder={isBn ? 'রাউটারের পাসওয়ার্ড দিন' : 'Enter router password'}
                className="w-full bg-transparent text-sm font-semibold text-slate-900 placeholder:font-normal placeholder:text-slate-500 focus:outline-none dark:text-white dark:placeholder:text-slate-400"
              />
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/45 text-indigo-700 dark:bg-white/10 dark:text-cyan-300">
                <Lock className="h-4 w-4" />
              </span>
            </div>
          </div>

          {showIpEditor && (
            <div>
              <label
                htmlFor="olax-gateway-ip"
                className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                {isBn ? 'রাউটার IP ঠিকানা' : 'Router Gateway IP'}
              </label>
              <input
                id="olax-gateway-ip"
                type="text"
                value={ipDraft}
                onChange={(e) => setIpDraft(e.target.value)}
                placeholder="192.168.8.1"
                className="w-full rounded-2xl border border-white/65 bg-white/30 px-4 py-2.5 font-mono text-sm font-semibold text-slate-900 placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none dark:border-white/20 dark:bg-slate-950/30 dark:text-white"
              />
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2 rounded-2xl border border-rose-300/70 bg-rose-500/15 px-3.5 py-2.5 text-xs font-semibold text-rose-800 dark:border-rose-500/35 dark:bg-rose-950/45 dark:text-rose-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="olax-rgb-btn flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-sm font-bold text-white transition-transform duration-200 hover:-translate-y-0.5 hover:scale-[1.01] active:scale-95 disabled:opacity-65"
          >
            {submitting && <RotateCw className="h-4 w-4 animate-spin" />}
            {submitting
              ? isBn
                ? 'যাচাই করা হচ্ছে...'
                : 'Logging in...'
              : isBn
                ? 'লগইন করুন'
                : 'Login'}
          </button>
        </div>

        <div className="mt-4 flex items-center justify-between text-[11px] font-medium text-slate-600 dark:text-slate-300">
          <span className="font-mono">IP: {ipDraft || gatewayIp}</span>
          <button
            type="button"
            onClick={() => setShowIpEditor((prev) => !prev)}
            className="font-semibold text-indigo-700 hover:underline dark:text-cyan-300"
          >
            {showIpEditor
              ? isBn
                ? 'লুকান'
                : 'Hide'
              : isBn
                ? 'IP পরিবর্তন'
                : 'Change IP'}
          </button>
        </div>
      </form>
    </div>
  );
}
