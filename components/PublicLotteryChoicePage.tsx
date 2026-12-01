import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Bot,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Gift,
  Loader2,
  MessageSquare,
  Search,
  Send,
  Ticket,
  Trophy
} from 'lucide-react';

interface PublicBotLinks {
  tgHandle?: string;
  baleHandle?: string;
  telegramAddress?: string;
  baleAddress?: string;
  telegramUrl?: string;
  baleUrl?: string;
  webChoiceUrl?: string;
}

interface PublicCodeInfo {
  code?: string;
  exists?: boolean;
  status?: 'unused' | 'redeemed' | 'redeeming' | 'void' | 'unknown' | 'none';
  campaignTitle?: string;
  drawDateShamsi?: string;
  campaignStatus?: string;
  prizes?: Array<{ rank: number; title: string; winnerCount: number }>;
}

const normalizeCode = (raw: string): string => {
  return String(raw || '')
    .replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '');
};

const extractInitialCode = (): string => {
  try {
    const hash = window.location.hash || '';
    const qIdx = hash.indexOf('?');
    if (qIdx >= 0) {
      const params = new URLSearchParams(hash.slice(qIdx));
      const c = params.get('code') || params.get('c') || '';
      if (c) return normalizeCode(c);
    }
    const searchParams = new URLSearchParams(window.location.search || '');
    const sc = searchParams.get('code') || searchParams.get('lottery') || '';
    if (sc) return normalizeCode(sc);
  } catch {}
  return '';
};

export const PublicLotteryChoicePage: React.FC = () => {
  const [codeInput, setCodeInput] = useState<string>(() => extractInitialCode());
  const [activeCode, setActiveCode] = useState<string>(() => extractInitialCode());
  const [loading, setLoading] = useState<boolean>(true);
  const [companyName, setCompanyName] = useState<string>('شرکت لپان بافت');
  const [botLinks, setBotLinks] = useState<PublicBotLinks>({
    tgHandle: 'LepanBaftBot',
    baleHandle: 'lepanbaft_bot',
    telegramAddress: '@LepanBaftBot',
    baleAddress: '@lepanbaft_bot',
    telegramUrl: 'https://t.me/LepanBaftBot',
    baleUrl: 'https://ble.ir/lepanbaft_bot'
  });
  const [codeInfo, setCodeInfo] = useState<PublicCodeInfo | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const loadLotteryData = async (codeToLookup: string) => {
    setLoading(true);
    try {
      const clean = normalizeCode(codeToLookup);
      const endpoint = clean
        ? `/api/public/lottery/${encodeURIComponent(clean)}`
        : '/api/public/lottery';
      const res = await fetch(endpoint);
      if (res.ok) {
        const data = await res.json();
        if (data?.companyName) setCompanyName(data.companyName);
        if (data?.botLinks) setBotLinks(data.botLinks);
        setCodeInfo(data?.codeInfo || null);
      }
    } catch {
      // Non-blocking fallback uses default bot links
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadLotteryData(activeCode);
  }, [activeCode]);

  const effectiveCode = useMemo(() => normalizeCode(codeInput || activeCode), [codeInput, activeCode]);

  const resolvedTelegramUrl = useMemo(() => {
    const base = botLinks.tgHandle
      ? `https://t.me/${botLinks.tgHandle}`
      : (botLinks.telegramUrl || 'https://t.me/LepanBaftBot').split('?')[0];
    const clean = effectiveCode.replace(/[^A-Z0-9_-]/g, '');
    return clean ? `${base}?start=${encodeURIComponent(`lot_${clean}`)}` : `${base}?start=loyalty`;
  }, [botLinks, effectiveCode]);

  const resolvedBaleUrl = useMemo(() => {
    const base = botLinks.baleHandle
      ? `https://ble.ir/${botLinks.baleHandle}`
      : (botLinks.baleUrl || 'https://ble.ir/lepanbaft_bot').split('?')[0];
    const clean = effectiveCode.replace(/[^A-Z0-9_-]/g, '');
    return clean ? `${base}?start=${encodeURIComponent(`lot_${clean}`)}` : `${base}?start=loyalty`;
  }, [botLinks, effectiveCode]);

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {}
  };

  const handleCheckCode = (e: React.FormEvent) => {
    e.preventDefault();
    setActiveCode(normalizeCode(codeInput));
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans pb-16" dir="rtl">
      <header className="border-b border-slate-800 bg-slate-950/95 sticky top-0 z-30">
        <div className="max-w-3xl mx-auto px-4 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center shrink-0">
              <Trophy className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <h1 className="text-sm sm:text-base font-black text-white">{companyName}</h1>
              <p className="text-[11px] text-slate-400 font-medium">
                ثبت کد قرعه‌کشی مشتریان — انتخاب پیام‌رسان دلخواه (بله یا تلگرام)
              </p>
            </div>
          </div>

          <div className="hidden sm:flex items-center gap-1.5 text-xs font-bold text-amber-300 border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 rounded-lg">
            <Gift className="w-4 h-4" />
            <span>جشنواره قرعه‌کشی</span>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 pt-6 space-y-5">
        {/* Code Card & Lookup */}
        <section className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-6 space-y-4">
          <div className="flex items-start justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2.5">
              <Ticket className="w-5 h-5 text-amber-400 shrink-0" />
              <div>
                <h2 className="text-sm sm:text-base font-black text-white">
                  {codeInfo?.campaignTitle || 'شرکت در جشنواره قرعه‌کشی'}
                </h2>
                {codeInfo?.drawDateShamsi && (
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    تاریخ قرعه‌کشی: <span className="font-mono font-bold text-amber-300" dir="ltr">{codeInfo.drawDateShamsi}</span>
                  </p>
                )}
              </div>
            </div>

            {effectiveCode && !loading && codeInfo && (
              <div>
                {codeInfo.status === 'unused' ? (
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-bold inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    کد معتبر و آماده ثبت
                  </span>
                ) : codeInfo.status === 'redeemed' ? (
                  <span className="px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-bold">
                    این کد قبلاً ثبت شده است
                  </span>
                ) : codeInfo.status === 'void' ? (
                  <span className="px-2.5 py-1 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs font-bold">
                    کد باطل‌شده است
                  </span>
                ) : null}
              </div>
            )}
          </div>

          <form onSubmit={handleCheckCode} className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <input
                type="text"
                value={codeInput}
                onChange={e => setCodeInput(e.target.value.toUpperCase())}
                placeholder="کد قرعه‌کشی خود را وارد کنید (مثال: LPN-7K9M2X)"
                className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 focus:border-amber-400 text-white font-mono text-sm sm:text-base font-black tracking-wider outline-none text-center"
                dir="ltr"
              />
            </div>
            <div className="flex items-center gap-2">
              {effectiveCode && (
                <button
                  type="button"
                  onClick={() => handleCopy('code', effectiveCode)}
                  className="min-h-[46px] px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {copiedKey === 'code' ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                  <span>{copiedKey === 'code' ? 'کد کپی شد' : 'کپی کد'}</span>
                </button>
              )}
              <button
                type="submit"
                disabled={loading}
                className="min-h-[46px] px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                <span>بررسی کد</span>
              </button>
            </div>
          </form>
        </section>

        {/* Dual Messenger Choice Cards — Bale & Telegram Equal Priority */}
        <section className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-6 space-y-4">
          <div className="space-y-1">
            <h3 className="text-sm sm:text-base font-black text-white">
              پیام‌رسان دلخواه خود را برای ثبت کد انتخاب کنید:
            </h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              هر کدام از پیام‌رسان‌های زیر را که راحت‌تر هستید انتخاب کنید؛ کد قرعه‌کشی به صورت خودکار به ربات ارسال می‌شود و پس از تکمیل نظرسنجی کوتاه، شماره شانس شما صادر خواهد شد.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {/* Bale Option */}
            <div className="rounded-2xl border border-emerald-500/40 bg-emerald-950/20 p-4 flex flex-col justify-between gap-3">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-sm font-black text-emerald-300">
                    <MessageSquare className="w-4 h-4" />
                    <span>ثبت از طریق پیام‌رسان بله</span>
                  </span>
                  <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-200 font-bold">
                    بله (بدون نیاز به فیلترشکن)
                  </span>
                </div>
                <div className="text-[11px] font-mono text-slate-300 bg-slate-950/80 border border-slate-800 rounded-lg px-2.5 py-2 break-all" dir="ltr">
                  {resolvedBaleUrl}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <a
                  href={resolvedBaleUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 min-h-[44px] px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-black flex items-center justify-center gap-2 transition-colors"
                >
                  <Bot className="w-4 h-4 shrink-0" />
                  <span>ورود به ربات بله</span>
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                </a>
                <button
                  type="button"
                  onClick={() => handleCopy('bale', resolvedBaleUrl)}
                  title="کپی لینک ربات بله"
                  className="min-h-[44px] px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
                >
                  {copiedKey === 'bale' ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                  <span>کپی</span>
                </button>
              </div>
            </div>

            {/* Telegram Option */}
            <div className="rounded-2xl border border-sky-500/40 bg-sky-950/20 p-4 flex flex-col justify-between gap-3">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-sm font-black text-sky-300">
                    <Send className="w-4 h-4" />
                    <span>ثبت از طریق تلگرام</span>
                  </span>
                  <span className="text-[10px] px-2 py-0.5 rounded bg-sky-500/20 text-sky-200 font-bold">
                    تلگرام
                  </span>
                </div>
                <div className="text-[11px] font-mono text-slate-300 bg-slate-950/80 border border-slate-800 rounded-lg px-2.5 py-2 break-all" dir="ltr">
                  {resolvedTelegramUrl}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <a
                  href={resolvedTelegramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 min-h-[44px] px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs sm:text-sm font-black flex items-center justify-center gap-2 transition-colors"
                >
                  <Send className="w-4 h-4 shrink-0" />
                  <span>ورود به ربات تلگرام</span>
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                </a>
                <button
                  type="button"
                  onClick={() => handleCopy('tg', resolvedTelegramUrl)}
                  title="کپی لینک ربات تلگرام"
                  className="min-h-[44px] px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
                >
                  {copiedKey === 'tg' ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                  <span>کپی</span>
                </button>
              </div>
            </div>
          </div>

          <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-3.5 text-xs text-slate-300 space-y-1.5 leading-relaxed">
            <div className="font-bold text-amber-300">راهنمای سریع ثبت کد:</div>
            <div>۱. روی دکمه **ورود به ربات بله** یا **ورود به ربات تلگرام** بزنید و دکمه Start / شروع را انتخاب کنید.</div>
            <div>۲. در صورت باز نشدن مستقیم کد، دستور «ثبت کد قرعه‌کشی» را در منوی ربات بزنید و کد خود را ارسال کنید.</div>
            <div>۳. پس از پاسخ به چند سوال کوتاه نظرسنجی کیفیت، شماره شانس اختصاصی شما صادر می‌شود.</div>
          </div>
        </section>

        {/* Prizes Section if available */}
        {Array.isArray(codeInfo?.prizes) && codeInfo.prizes.length > 0 && (
          <section className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3">
            <h4 className="text-xs sm:text-sm font-black text-white flex items-center gap-2">
              <Award className="w-4 h-4 text-amber-400" />
              <span>جوایز این جشنواره</span>
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {codeInfo.prizes.map((p, idx) => (
                <div
                  key={idx}
                  className="px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-2 text-xs"
                >
                  <span className="font-bold text-slate-200">
                    {p.rank}. {p.title}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 font-mono font-bold shrink-0">
                    {p.winnerCount} برنده
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
};

export default PublicLotteryChoicePage;
