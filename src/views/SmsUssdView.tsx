import { useEffect, useState } from 'react';
import { PhoneCall, RefreshCw, Search, Send, Trash2 } from 'lucide-react';
import { RouterState } from '../types';
import { BD_CARRIER_PRESETS } from '../data/presets';

interface SmsUssdViewProps {
  state: RouterState;
  smsLoading?: boolean;
  smsError?: string;
  ussdLoading?: boolean;
  onRefreshSms: () => void;
  onSendSms: (recipient: string, body: string) => void;
  onMarkRead: (id: string) => void;
  onDeleteSms: (id: string) => void;
  onRunUssd: (code: string, mode?: 'send' | 'reply' | 'cancel') => Promise<string>;
}

function matchCarrierPreset(rawCarrier: string) {
  const c = rawCarrier.trim().toLowerCase();
  if (c.includes('robi')) return BD_CARRIER_PRESETS.find((p) => p.name === 'Robi') ?? BD_CARRIER_PRESETS[0];
  if (c.includes('airtel')) return BD_CARRIER_PRESETS.find((p) => p.name === 'Airtel') ?? BD_CARRIER_PRESETS[0];
  if (c.includes('banglalink') || c === 'bl' || c.includes('bl ')) return BD_CARRIER_PRESETS.find((p) => p.name === 'Banglalink') ?? BD_CARRIER_PRESETS[0];
  if (c.includes('teletalk') || c === 'tt') return BD_CARRIER_PRESETS.find((p) => p.name === 'Teletalk') ?? BD_CARRIER_PRESETS[0];
  return BD_CARRIER_PRESETS.find((p) => p.name === 'Grameenphone') ?? BD_CARRIER_PRESETS[0];
}

export function SmsUssdView({
  state,
  smsLoading = false,
  smsError = '',
  ussdLoading = false,
  onRefreshSms,
  onSendSms,
  onMarkRead,
  onDeleteSms,
  onRunUssd,
}: SmsUssdViewProps) {
  const isBn = state.language === 'bn';
  const [folder, setFolder] = useState<'inbox' | 'sent'>('inbox');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string>(state.sms[0]?.id ?? '');
  const [composeOpen, setComposeOpen] = useState(false);
  const [recipient, setRecipient] = useState('');
  const [body, setBody] = useState('');

  const [ussdCode, setUssdCode] = useState('*121#');
  const [ussdReplyDraft, setUssdReplyDraft] = useState('');
  const [ussdOutput, setUssdOutput] = useState<string>('');

  const carrierPreset = matchCarrierPreset(state.carrier);

  useEffect(() => {
    const firstQuick = carrierPreset.ussdQuick[0]?.code;
    if (firstQuick) setUssdCode(firstQuick);
  }, [carrierPreset.name]);

  const messages = state.sms.filter((m) => {
    if (m.folder !== folder) return false;
    if (unreadOnly && folder === 'inbox' && m.read) return false;
    const q = searchQuery.trim().toLowerCase();
    if (q && !m.sender.toLowerCase().includes(q) && !m.body.toLowerCase().includes(q)) {
      return false;
    }
    return true;
  });
  const selectedMsg = messages.find((m) => m.id === selectedId) ?? messages[0] ?? null;

  useEffect(() => {
    if (!selectedId && state.sms.length > 0) {
      const first = state.sms.find((m) => m.folder === folder) ?? state.sms[0];
      if (first) setSelectedId(first.id);
    }
  }, [state.sms, folder, selectedId]);

  const handleSelectMessage = (id: string) => {
    setSelectedId(id);
    onMarkRead(id);
  };

  const handleComposeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!recipient.trim() || !body.trim()) return;
    onSendSms(recipient.trim(), body.trim());
    setRecipient('');
    setBody('');
    setComposeOpen(false);
    setFolder('sent');
  };

  const handleExecuteUssd = (codeToRun: string, mode: 'send' | 'reply' | 'cancel' = 'send') => {
    const clean = codeToRun.trim();
    if ((mode !== 'cancel' && !clean) || ussdLoading) return;
    if (mode === 'send') setUssdCode(clean);
    if (mode === 'cancel') {
      void (async () => {
        await onRunUssd('', 'cancel');
        setUssdOutput('');
        setUssdReplyDraft('');
      })();
      return;
    }
    setUssdOutput(
      isBn
        ? `${clean} পাঠানো হয়েছে — অপারেটরের উত্তরের জন্য অপেক্ষা করা হচ্ছে (সর্বোচ্চ ১৮ সেকেন্ড)...`
        : `Sending ${clean} — waiting for carrier reply (up to 18s)...`
    );
    void (async () => {
      const reply = await onRunUssd(clean, mode);
      setUssdOutput(reply);
      if (mode === 'reply') setUssdReplyDraft('');
    })();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
            {isBn ? 'SMS ও USSD ডায়ালার' : 'SMS & USSD Dialer'}
          </h2>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            {isBn
              ? 'রাউটারের সিম খোলার ঝামেলা ছাড়াই OTP, ব্যালেন্স ও প্যাক মেসেজ দেখুন'
              : 'Read OTPs, send SMS, and dial USSD without removing the SIM'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setComposeOpen((v) => !v)}
          className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500"
        >
          <Send className="h-4 w-4" />
          {isBn ? 'নতুন SMS লিখুন' : 'Compose SMS'}
        </button>
      </div>

      {composeOpen && (
        <form
          onSubmit={handleComposeSubmit}
          className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111827]"
        >
          <h3 className="mb-3 text-sm font-semibold text-slate-900 dark:text-slate-100">
            {isBn ? 'নতুন SMS পাঠান' : 'Send New SMS'}
          </h3>
          <div className="grid grid-cols-1 gap-3">
            <input
              type="text"
              required
              value={recipient}
              onChange={(e) => setRecipient(e.target.value)}
              placeholder={isBn ? 'প্রাপকের নম্বর (যেমন: 017XXXXXXXX বা 121)' : 'Recipient number'}
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 font-mono text-sm text-slate-900 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
            <textarea
              required
              rows={3}
              maxLength={320}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder={isBn ? 'আপনার মেসেজ লিখুন...' : 'Type your message...'}
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs tabular-nums text-slate-500">
                {body.length} / 320
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setComposeOpen(false)}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  {isBn ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-teal-700 px-4 py-1.5 text-xs font-medium text-white hover:bg-teal-800 dark:bg-teal-600"
                >
                  {isBn ? 'পাঠান' : 'Send'}
                </button>
              </div>
            </div>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* SMS Split Pane */}
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111827] lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
            <div className="inline-flex rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => {
                  setFolder('inbox');
                  const first = state.sms.find((m) => m.folder === 'inbox');
                  setSelectedId(first?.id ?? '');
                }}
                className={`whitespace-nowrap rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                  folder === 'inbox'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {isBn ? 'ইনবক্স' : 'Inbox'} (
                {state.sms.filter((m) => m.folder === 'inbox').length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setFolder('sent');
                  setUnreadOnly(false);
                  const first = state.sms.find((m) => m.folder === 'sent');
                  setSelectedId(first?.id ?? '');
                }}
                className={`whitespace-nowrap rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                  folder === 'sent'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {isBn ? 'সেন্ট' : 'Sent'} (
                {state.sms.filter((m) => m.folder === 'sent').length})
              </button>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onRefreshSms}
                disabled={smsLoading}
                className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${smsLoading ? 'animate-spin' : ''}`} />
                {isBn ? 'রিফ্রেশ' : 'Refresh'}
              </button>
              {folder === 'inbox' && (
                <button
                  type="button"
                  onClick={() => setUnreadOnly((v) => !v)}
                  className={`whitespace-nowrap rounded-lg border px-2.5 py-1 text-xs font-medium ${
                    unreadOnly
                      ? 'border-[#0d7279] bg-teal-50 text-[#0b5c63] dark:border-teal-400 dark:bg-teal-950/50 dark:text-teal-300'
                      : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-400'
                  }`}
                >
                  {isBn ? 'অপঠিত' : 'Unread'}
                </button>
              )}
              <div className="relative w-32 sm:w-44">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={isBn ? 'খুঁজুন...' : 'Search...'}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1 pl-8 pr-2 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>
            </div>
          </div>

          {smsError && (
            <div className="border-b border-rose-200 bg-rose-50 px-4 py-2 text-xs font-medium text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300">
              {smsError}
            </div>
          )}

          <div className="grid min-h-[300px] grid-cols-1 divide-y divide-slate-200 dark:divide-slate-800 md:grid-cols-12 md:divide-x md:divide-y-0">
            <div className="divide-y divide-slate-100 dark:divide-slate-800 md:col-span-5">
              {smsLoading && messages.length === 0 ? (
                <p className="p-6 text-center text-sm text-slate-500">
                  {isBn ? 'রাউটার থেকে SMS লোড হচ্ছে...' : 'Loading SMS from router...'}
                </p>
              ) : messages.length === 0 ? (
                <p className="p-6 text-center text-sm text-slate-500">
                  {isBn ? 'কোনো মেসেজ নেই' : 'No messages yet'}
                </p>
              ) : (
                messages.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => handleSelectMessage(m.id)}
                    className={`w-full px-4 py-3 text-left transition-colors ${
                      selectedMsg?.id === m.id
                        ? 'bg-teal-50/70 dark:bg-teal-950/30'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`truncate font-mono text-xs ${
                          !m.read
                            ? 'font-bold text-slate-900 dark:text-slate-100'
                            : 'font-medium text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {m.sender}
                      </span>
                      <span className="shrink-0 text-[11px] text-slate-400">
                        {m.timestamp}
                      </span>
                    </div>
                    <p
                      className={`mt-1 line-clamp-2 text-xs ${
                        !m.read
                          ? 'font-medium text-slate-800 dark:text-slate-200'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {m.body}
                    </p>
                  </button>
                ))
              )}
            </div>

            <div className="flex flex-col justify-between p-5 md:col-span-7">
              {selectedMsg ? (
                <>
                  <div>
                    <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3 dark:border-slate-800">
                      <div>
                        <p className="font-mono text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {selectedMsg.sender}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {selectedMsg.timestamp}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteSms(selectedMsg.id)}
                        aria-label="Delete message"
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                      {selectedMsg.body}
                    </p>
                  </div>
                </>
              ) : (
                <p className="m-auto text-sm text-slate-400">
                  {isBn ? 'একটি মেসেজ নির্বাচন করুন' : 'Select a message to read'}
                </p>
              )}
            </div>
          </div>
        </section>

        {/* USSD Dialer */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111827] lg:col-span-4">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {isBn ? 'USSD কোড ডায়াল' : 'USSD Quick Dial'}
          </h3>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {state.carrier || 'OLAX M100'} · {isBn ? 'দ্রুত ব্যালেন্স ও প্যাক চেক' : 'Quick balance checks'}
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleExecuteUssd(ussdCode);
            }}
            className="mt-4 flex gap-2"
          >
            <input
              type="text"
              value={ussdCode}
              onChange={(e) => setUssdCode(e.target.value)}
              placeholder="*121#"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
            <button
              type="submit"
              disabled={ussdLoading}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-60 dark:bg-teal-600"
            >
              {ussdLoading ? (
                <RefreshCw className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <PhoneCall className="h-3.5 w-3.5" />
              )}
              {ussdLoading
                ? isBn
                  ? 'অপেক্ষা...'
                  : 'Waiting...'
                : isBn
                  ? 'ডায়াল'
                  : 'Dial'}
            </button>
          </form>

          <div className="mt-4 grid grid-cols-1 gap-2">
            {carrierPreset.ussdQuick.map((item) => (
              <button
                key={item.code}
                type="button"
                onClick={() => handleExecuteUssd(item.code)}
                className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-left text-xs transition-colors hover:border-teal-600 hover:bg-teal-50/40 dark:border-slate-800 dark:hover:border-teal-500 dark:hover:bg-teal-950/20"
              >
                <span className="font-medium text-slate-700 dark:text-slate-200">
                  {isBn ? item.labelBn : item.labelEn}
                </span>
                <span className="font-mono text-teal-700 dark:text-teal-400">
                  {item.code}
                </span>
              </button>
            ))}
          </div>

          {ussdOutput && (
            <div className="mt-4 space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs dark:border-slate-700 dark:bg-slate-900">
              <div className="flex items-center justify-between gap-2">
                <p className="font-medium text-slate-500 dark:text-slate-400">
                  {isBn ? 'অপারেটর উত্তর:' : 'Carrier Response:'}
                </p>
                <button
                  type="button"
                  disabled={ussdLoading}
                  onClick={() => handleExecuteUssd('', 'cancel')}
                  className="text-[11px] font-semibold text-rose-600 hover:underline disabled:opacity-50 dark:text-rose-400"
                >
                  {isBn ? 'বন্ধ করুন' : 'Cancel'}
                </button>
              </div>
              <p className="whitespace-pre-wrap leading-relaxed text-slate-800 dark:text-slate-200">
                {ussdOutput}
              </p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (ussdReplyDraft.trim()) handleExecuteUssd(ussdReplyDraft, 'reply');
                }}
                className="flex gap-2 border-t border-slate-200 pt-2.5 dark:border-slate-700"
              >
                <input
                  type="text"
                  inputMode="numeric"
                  value={ussdReplyDraft}
                  onChange={(e) => setUssdReplyDraft(e.target.value)}
                  placeholder={isBn ? 'মেনু রিপ্লাই (যেমন: 1)' : 'Reply (e.g. 1)'}
                  className="min-w-0 flex-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 focus:border-teal-600 focus:outline-none dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
                />
                <button
                  type="submit"
                  disabled={ussdLoading || !ussdReplyDraft.trim()}
                  className="shrink-0 rounded-md bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50 dark:bg-teal-600"
                >
                  {isBn ? 'রিপ্লাই' : 'Reply'}
                </button>
              </form>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
