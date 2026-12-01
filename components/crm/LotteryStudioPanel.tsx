import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import * as XLSX from 'xlsx';
import {
  AlertTriangle,
  Award,
  Ban,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileSpreadsheet,
  LayoutGrid,
  Loader2,
  Plus,
  Printer,
  QrCode,
  RefreshCw,
  Search,
  Sparkles,
  Tag,
  Ticket,
  Trash2,
  Trophy,
  X
} from 'lucide-react';
import { apiCall } from '../../services/apiService';
import { saveWorkbookAndOpen } from '../../services/fileService';
import { LotteryCampaign, LotteryCode } from '../../types';
import { InstagramDrawStageModal } from './InstagramDrawStageModal';

interface EnrichedCampaign extends LotteryCampaign {
  stats?: {
    totalCodes: number;
    unusedCount: number;
    redeemedCount: number;
    voidCount: number;
    winnersCount: number;
  };
}

interface EnrichedLotteryCode extends LotteryCode {
  telegramUrl?: string;
  baleUrl?: string;
  telegramAddress?: string;
  baleAddress?: string;
  primaryQrUrl?: string;
}

interface BotLinksInfo {
  tgHandle?: string;
  baleHandle?: string;
  telegramAddress?: string;
  baleAddress?: string;
  telegramUrl?: string;
  baleUrl?: string;
  primaryQrUrl?: string;
}

export const LotteryStudioPanel: React.FC = () => {
  const [campaigns, setCampaigns] = useState<EnrichedCampaign[]>([]);
  const [botLinks, setBotLinks] = useState<BotLinksInfo>({});
  const [selectedCampaignId, setSelectedCampaignId] = useState<string>('');
  const [codes, setCodes] = useState<EnrichedLotteryCode[]>([]);
  const [loadingCampaigns, setLoadingCampaigns] = useState(true);
  const [loadingCodes, setLoadingCodes] = useState(false);

  // Sub-views inside Lottery Studio
  const [studioTab, setStudioTab] = useState<'codes' | 'print'>('codes');
  const [printFormat, setPrintFormat] = useState<'a4_cards' | 'carton_stickers'>('a4_cards');
  const [printScope, setPrintScope] = useState<'unused' | 'all'>('unused');
  const [qrTargetOverride, setQrTargetOverride] = useState<'campaign' | 'telegram' | 'bale'>('campaign');
  const [qrMap, setQrMap] = useState<Record<string, string>>({});
  const [generatingQr, setGeneratingQr] = useState(false);

  // Filters & actions
  const [statusFilter, setStatusFilter] = useState<'all' | 'unused' | 'redeemed' | 'void'>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Batch Generation Form
  const [batchCount, setBatchCount] = useState<number>(24);
  const [batchPermit, setBatchPermit] = useState<string>('');
  const [batchNote, setBatchNote] = useState<string>('');
  const [isGeneratingCodes, setIsGeneratingCodes] = useState(false);

  // Create Campaign Modal
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isSavingCampaign, setIsSavingCampaign] = useState(false);
  const [newCampaignTitle, setNewCampaignTitle] = useState('');
  const [newCampaignPrefix, setNewCampaignPrefix] = useState('LPN');
  const [newCampaignDate, setNewCampaignDate] = useState('');
  const [newCampaignPlatform, setNewCampaignPlatform] = useState<'both' | 'telegram' | 'bale'>('both');
  const [newCampaignDesc, setNewCampaignDesc] = useState('');
  const [newPrizes, setNewPrizes] = useState<Array<{ title: string; winnerCount: number }>>([
    { title: 'جایزه اول (سکه یا اعتبار ویژه خرید)', winnerCount: 1 },
    { title: 'جایزه دوم (تخفیف اختصاصی بار بعدی)', winnerCount: 3 }
  ]);

  // Instagram Stage Modal
  const [isStageOpen, setIsStageOpen] = useState(false);

  const selectedCampaign = useMemo(
    () => campaigns.find(c => c.id === selectedCampaignId) || null,
    [campaigns, selectedCampaignId]
  );

  const fetchCampaigns = async (preserveSelection = true) => {
    setLoadingCampaigns(true);
    try {
      const res = await apiCall<{ success: boolean; campaigns: EnrichedCampaign[]; botLinks: BotLinksInfo }>(
        '/crm/lottery/campaigns'
      );
      const list = Array.isArray(res.campaigns) ? res.campaigns : [];
      setCampaigns(list);
      setBotLinks(res.botLinks || {});
      if (list.length > 0) {
        if (!preserveSelection || !selectedCampaignId || !list.some(c => c.id === selectedCampaignId)) {
          setSelectedCampaignId(list[0].id);
        }
      } else {
        setSelectedCampaignId('');
        setCodes([]);
      }
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'خطا در دریافت کمپین‌های قرعه‌کشی' });
    } finally {
      setLoadingCampaigns(false);
    }
  };

  const fetchCodesForCampaign = async (cmpId: string) => {
    if (!cmpId) {
      setCodes([]);
      return;
    }
    setLoadingCodes(true);
    try {
      const res = await apiCall<{
        success: boolean;
        campaign: EnrichedCampaign;
        botLinks: BotLinksInfo;
        codes: EnrichedLotteryCode[];
      }>(`/crm/lottery/campaigns/${encodeURIComponent(cmpId)}/codes`);
      setCodes(Array.isArray(res.codes) ? res.codes : []);
      if (res.botLinks) setBotLinks(res.botLinks);
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'خطا در دریافت لیست کدهای قرعه‌کشی' });
    } finally {
      setLoadingCodes(false);
    }
  };

  useEffect(() => {
    fetchCampaigns(false);
  }, []);

  useEffect(() => {
    if (selectedCampaignId) {
      fetchCodesForCampaign(selectedCampaignId);
    }
  }, [selectedCampaignId]);

  const filteredCodes = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return codes.filter(c => {
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (!q) return true;
      return (
        c.code.toLowerCase().includes(q) ||
        (c.customerName || '').toLowerCase().includes(q) ||
        (c.maskedPhone || '').toLowerCase().includes(q) ||
        (c.ticketSerial || '').toLowerCase().includes(q) ||
        (c.permitNumber || '').toLowerCase().includes(q) ||
        (c.batchNote || '').toLowerCase().includes(q)
      );
    });
  }, [codes, statusFilter, searchTerm]);

  const printableCodes = useMemo(() => {
    const base = printScope === 'unused' ? codes.filter(c => c.status === 'unused') : codes.filter(c => c.status !== 'void');
    return base.slice(0, 120);
  }, [codes, printScope]);

  const resolveCodeQrUrl = (codeItem: EnrichedLotteryCode) => {
    if (qrTargetOverride === 'telegram') {
      return codeItem.telegramUrl || codeItem.baleUrl || codeItem.primaryQrUrl || codeItem.code;
    }
    if (qrTargetOverride === 'bale') {
      return codeItem.baleUrl || codeItem.telegramUrl || codeItem.primaryQrUrl || codeItem.code;
    }
    return codeItem.primaryQrUrl || codeItem.telegramUrl || codeItem.baleUrl || codeItem.code;
  };

  // Generate QR data URLs whenever printable codes or QR target changes
  useEffect(() => {
    if (studioTab !== 'print' || printableCodes.length === 0) return;
    let cancelled = false;
    setGeneratingQr(true);

    (async () => {
      const nextMap: Record<string, string> = {};
      for (const item of printableCodes) {
        const targetText = resolveCodeQrUrl(item);
        try {
          nextMap[item.id] = await QRCode.toDataURL(targetText, {
            width: 240,
            margin: 1,
            errorCorrectionLevel: 'M',
            color: { dark: '#0f172a', light: '#ffffff' }
          });
        } catch {
          nextMap[item.id] = '';
        }
      }
      if (!cancelled) {
        setQrMap(nextMap);
        setGeneratingQr(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [studioTab, printableCodes, qrTargetOverride]);

  const printablePages = useMemo(() => {
    const perPage = printFormat === 'a4_cards' ? 8 : 12;
    const chunks: EnrichedLotteryCode[][] = [];
    for (let i = 0; i < printableCodes.length; i += perPage) {
      chunks.push(printableCodes.slice(i, i + perPage));
    }
    return chunks;
  }, [printableCodes, printFormat]);

  const handleCreateCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCampaignTitle.trim()) {
      setFeedback({ type: 'error', text: 'عنوان جشنواره قرعه‌کشی الزامی است.' });
      return;
    }
    const validPrizes = newPrizes
      .map((p, idx) => ({
        rank: idx + 1,
        title: p.title.trim(),
        winnerCount: Math.max(1, Number(p.winnerCount) || 1)
      }))
      .filter(p => p.title);

    if (validPrizes.length === 0) {
      setFeedback({ type: 'error', text: 'حداقل یک جایزه برای کمپین تعریف کنید.' });
      return;
    }

    setIsSavingCampaign(true);
    setFeedback(null);
    try {
      const res = await apiCall<{ success: boolean; campaign: EnrichedCampaign }>('/crm/lottery/campaigns', 'POST', {
        title: newCampaignTitle.trim(),
        prefix: newCampaignPrefix.trim() || 'LPN',
        drawDateShamsi: newCampaignDate.trim(),
        targetPlatform: newCampaignPlatform,
        description: newCampaignDesc.trim(),
        prizes: validPrizes
      });
      setIsCreateModalOpen(false);
      setNewCampaignTitle('');
      setNewCampaignDesc('');
      setNewCampaignDate('');
      await fetchCampaigns(false);
      if (res.campaign?.id) {
        setSelectedCampaignId(res.campaign.id);
      }
      setFeedback({ type: 'success', text: `کمپین «${res.campaign.title}» ایجاد شد. اکنون کدهای یک‌بارمصرف بسازید.` });
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'خطا در ایجاد کمپین قرعه‌کشی' });
    } finally {
      setIsSavingCampaign(false);
    }
  };

  const handleGenerateBatch = async () => {
    if (!selectedCampaignId) return;
    setIsGeneratingCodes(true);
    setFeedback(null);
    try {
      const qty = Math.max(1, Math.min(500, Number(batchCount) || 20));
      const res = await apiCall<{ success: boolean; count: number }>(
        `/crm/lottery/campaigns/${encodeURIComponent(selectedCampaignId)}/codes`,
        'POST',
        {
          count: qty,
          permitNumber: batchPermit.trim(),
          batchNote: batchNote.trim()
        }
      );
      setBatchPermit('');
      setBatchNote('');
      await Promise.all([fetchCodesForCampaign(selectedCampaignId), fetchCampaigns(true)]);
      setFeedback({
        type: 'success',
        text: `${res.count} کد یک‌بارمصرف با موفقیت تولید شد. برای چاپ کارت A4 یا لیبل کارتن روی تب «استودیوی چاپ QR» کلیک کنید.`
      });
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'خطا در تولید کدهای یک‌بارمصرف' });
    } finally {
      setIsGeneratingCodes(false);
    }
  };

  const handleToggleCampaignStatus = async () => {
    if (!selectedCampaign) return;
    const nextStatus = selectedCampaign.status === 'active' ? 'closed' : 'active';
    try {
      await apiCall(`/crm/lottery/campaigns/${encodeURIComponent(selectedCampaign.id)}`, 'PUT', {
        status: nextStatus
      });
      await fetchCampaigns(true);
      setFeedback({
        type: 'success',
        text: nextStatus === 'active' ? 'کمپین مجدداً فعال شد.' : 'ثبت کد جدید برای این کمپین بسته شد.'
      });
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'خطا در تغییر وضعیت کمپین' });
    }
  };

  const handleVoidCode = async (codeId: string) => {
    try {
      await apiCall(`/crm/lottery/codes/${encodeURIComponent(codeId)}/void`, 'PUT', {});
      setCodes(prev => prev.map(c => (c.id === codeId ? { ...c, status: 'void' } : c)));
      await fetchCampaigns(true);
      setFeedback({ type: 'success', text: 'کد انتخاب‌شده ابطال شد.' });
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'خطا در ابطال کد' });
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {}
  };

  const handleExportExcel = () => {
    if (!selectedCampaign) return;
    const rows = filteredCodes.map(c => ({
      'کد قرعه‌کشی': c.code,
      'وضعیت': c.status === 'redeemed' ? 'ثبت‌شده با نظرسنجی' : c.status === 'void' ? 'باطل شده' : 'آماده ثبت',
      'شماره شانس': c.ticketSerial || '-',
      'نام مشتری': c.customerName || '-',
      'موبایل (ماسک‌شده)': c.maskedPhone || '-',
      'پلتفرم': c.platform === 'telegram' ? 'تلگرام' : c.platform === 'bale' ? 'بله' : '-',
      'شماره حواله / سری': c.permitNumber || '-',
      'یادداشت سری چاپ': c.batchNote || '-',
      'لینک مستقیم تلگرام': c.telegramUrl || '',
      'لینک مستقیم بله': c.baleUrl || ''
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'LotteryCodes');
    void saveWorkbookAndOpen(XLSX, wb, `lottery-${selectedCampaign.prefix}.xlsx`);
  };

  const handlePrintSheet = () => {
    window.print();
  };

  const hasAnyBotHandle = Boolean(botLinks.tgHandle || botLinks.baleHandle);

  return (
    <div className="space-y-4 sm:space-y-5 animate-fade-in" dir="rtl">
      {/* Feedback Alert */}
      {feedback && (
        <div
          className={`no-print p-3.5 rounded-2xl border text-xs sm:text-sm font-bold flex items-center justify-between gap-2 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
              : 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
          }`}
        >
          <span className="flex items-center gap-2">
            {feedback.type === 'success' ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
            {feedback.text}
          </span>
          <button type="button" onClick={() => setFeedback(null)} className="p-1 opacity-70 hover:opacity-100">
            <X size={15} />
          </button>
        </div>
      )}

      {/* Bot Config Warning Banner if no bot username found */}
      {!loadingCampaigns && !hasAnyBotHandle && (
        <div className="no-print p-3.5 rounded-2xl border border-amber-300 dark:border-amber-700/60 bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200 text-xs font-bold flex items-start gap-2.5">
          <AlertTriangle size={18} className="shrink-0 text-amber-600 mt-0.5" />
          <div>
            نام کاربری ربات تلگرام یا بله در تنظیمات سامانه ثبت نشده است. برای اینکه QR کدها مستقیماً لینک ربات را باز کنند، در بخش «تنظیمات سیستم» آیدی یا لینک ربات مشتریان را ذخیره کنید.
          </div>
        </div>
      )}

      {/* Top Campaign Control Card */}
      <div className="no-print glass-panel rounded-2xl border border-gray-200/80 dark:border-gray-800 bg-white/95 dark:bg-gray-900/95 p-4 sm:p-5 shadow-sm space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-amber-100 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800/60 flex items-center justify-center text-amber-700 dark:text-amber-300 shrink-0">
              <Ticket size={22} />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-black text-gray-900 dark:text-white">
                مدیریت کد قرعه‌کشی، چاپ QR و استودیوی اینستاگرام
              </h3>
              <p className="text-[11px] sm:text-xs text-gray-500 dark:text-gray-400">
                تولید کد یک‌بارمصرف با الزام نظرسنجی در ربات، چاپ کارت A4 و لیبل کارتن، قرعه‌کشی زنده
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setIsCreateModalOpen(true)}
              className="flex-1 sm:flex-none min-h-[42px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
            >
              <Plus size={16} />
              <span>جشنواره جدید</span>
            </button>

            {selectedCampaign && (
              <button
                type="button"
                onClick={() => setIsStageOpen(true)}
                className="flex-1 sm:flex-none min-h-[42px] px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-amber-400 dark:hover:bg-amber-300 text-amber-300 dark:text-slate-950 text-xs font-black flex items-center justify-center gap-1.5 shadow-md cursor-pointer"
              >
                <Trophy size={16} />
                <span>صحنه قرعه‌کشی و لایو اینستاگرام</span>
              </button>
            )}
          </div>
        </div>

        {/* Campaign Selector Row */}
        {loadingCampaigns ? (
          <div className="py-6 flex items-center justify-center gap-2 text-xs font-bold text-gray-500">
            <Loader2 size={18} className="animate-spin text-blue-600" />
            <span>در حال دریافت کمپین‌ها...</span>
          </div>
        ) : campaigns.length === 0 ? (
          <div className="p-6 rounded-2xl border border-dashed border-gray-300 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-800/30 text-center space-y-3">
            <QrCode size={36} className="mx-auto text-gray-400" />
            <div className="text-sm font-bold text-gray-700 dark:text-gray-200">هنوز هیچ جشنواره قرعه‌کشی ایجاد نشده است</div>
            <p className="text-xs text-gray-500 max-w-md mx-auto">
              یک جشنواره جدید بسازید تا بتوانید سری کدهای یک‌بارمصرف بسازید، برگه A4 یا لیبل کارتن با QR چاپ کنید و در ربات با شرط نظرسنجی ثبت بگیرید.
            </p>
            <button
              type="button"
              onClick={() => setIsCreateModalOpen(true)}
              className="px-5 py-2.5 min-h-[44px] rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black inline-flex items-center gap-2 cursor-pointer"
            >
              <Plus size={16} />
              <span>ساخت اولین جشنواره قرعه‌کشی</span>
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
              <div className="flex-1 flex flex-wrap items-center gap-2">
                <select
                  value={selectedCampaignId}
                  onChange={e => setSelectedCampaignId(e.target.value)}
                  className="w-full sm:w-auto min-w-[260px] min-h-[42px] px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white text-xs sm:text-sm font-black outline-none focus:border-blue-500"
                >
                  {campaigns.map(c => (
                    <option key={c.id} value={c.id}>
                      {c.title} ({c.prefix}) — {c.status === 'active' ? 'فعال' : c.status === 'drawn' ? 'قرعه‌کشی شده' : 'بسته'}
                    </option>
                  ))}
                </select>

                {selectedCampaign && (
                  <button
                    type="button"
                    onClick={handleToggleCampaignStatus}
                    className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer ${
                      selectedCampaign.status === 'active'
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-300'
                        : 'border-gray-200 bg-gray-100 text-gray-700 dark:bg-gray-800 dark:border-gray-700 dark:text-gray-300'
                    }`}
                  >
                    {selectedCampaign.status === 'active' ? 'وضعیت: فعال (بستن ثبت‌نام)' : 'بازگشایی ثبت‌نام'}
                  </button>
                )}
              </div>

              {selectedCampaign && (
                <div className="flex items-center gap-2 text-[11px] text-gray-500 dark:text-gray-400 flex-wrap">
                  {botLinks.telegramAddress && (
                    <span className="px-2.5 py-1 rounded-lg bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 font-mono font-bold" dir="ltr">
                      TG: {botLinks.telegramAddress}
                    </span>
                  )}
                  {botLinks.baleAddress && (
                    <span className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 font-mono font-bold" dir="ltr">
                      Bale: {botLinks.baleAddress}
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* KPI Strip */}
            {selectedCampaign && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="p-3 rounded-xl border border-gray-200/80 dark:border-gray-800 bg-gray-50/60 dark:bg-gray-800/40">
                  <div className="text-[11px] text-gray-500">کل کدهای ساخته‌شده</div>
                  <div className="text-lg font-black text-gray-900 dark:text-white tabular-nums mt-0.5">
                    {codes.length}
                  </div>
                </div>
                <div className="p-3 rounded-xl border border-blue-200/70 dark:border-blue-900/50 bg-blue-50/40 dark:bg-blue-950/20">
                  <div className="text-[11px] text-blue-700 dark:text-blue-300">آماده چاپ و ثبت</div>
                  <div className="text-lg font-black text-blue-700 dark:text-blue-300 tabular-nums mt-0.5">
                    {codes.filter(c => c.status === 'unused').length}
                  </div>
                </div>
                <div className="p-3 rounded-xl border border-emerald-200/70 dark:border-emerald-900/50 bg-emerald-50/40 dark:bg-emerald-950/20">
                  <div className="text-[11px] text-emerald-700 dark:text-emerald-300">ثبت‌شده (با نظرسنجی)</div>
                  <div className="text-lg font-black text-emerald-700 dark:text-emerald-300 tabular-nums mt-0.5">
                    {codes.filter(c => c.status === 'redeemed').length}
                  </div>
                </div>
                <div className="p-3 rounded-xl border border-amber-200/70 dark:border-amber-900/50 bg-amber-50/40 dark:bg-amber-950/20">
                  <div className="text-[11px] text-amber-700 dark:text-amber-300">جوایز و برندگان</div>
                  <div className="text-lg font-black text-amber-700 dark:text-amber-300 tabular-nums mt-0.5">
                    {selectedCampaign.stats?.winnersCount || 0} / {(selectedCampaign.prizes || []).reduce((s, p) => s + (p.winnerCount || 1), 0)}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Main Workspace when Campaign Selected */}
      {selectedCampaign && (
        <>
          {/* Batch Code Generator */}
          <div className="no-print glass-panel rounded-2xl border border-gray-200/80 dark:border-gray-800 bg-white/95 dark:bg-gray-900/95 p-4 sm:p-5 shadow-sm space-y-3">
            <h4 className="text-xs sm:text-sm font-black text-gray-900 dark:text-white flex items-center gap-2">
              <Sparkles size={16} className="text-indigo-600" />
              <span>تولید سری جدید کدهای یک‌بارمصرف</span>
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 items-end">
              <div>
                <label className="block text-[11px] font-bold text-gray-500 mb-1">تعداد کد (۱ تا ۵۰۰)</label>
                <input
                  type="number"
                  min={1}
                  max={500}
                  value={batchCount}
                  onChange={e => setBatchCount(Number(e.target.value))}
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-sm font-black font-mono text-gray-900 dark:text-white outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-gray-500 mb-1">شماره حواله / محموله (اختیاری)</label>
                <input
                  type="text"
                  value={batchPermit}
                  onChange={e => setBatchPermit(e.target.value)}
                  placeholder="مثلاً: 1405-882"
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-xs font-bold text-gray-900 dark:text-white outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-gray-500 mb-1">یادداشت سری چاپ (اختیاری)</label>
                <input
                  type="text"
                  value={batchNote}
                  onChange={e => setBatchNote(e.target.value)}
                  placeholder="مثلاً: سری کارتن‌های آذرماه"
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-xs font-bold text-gray-900 dark:text-white outline-none focus:border-indigo-500"
                />
              </div>
              <button
                type="button"
                disabled={isGeneratingCodes}
                onClick={handleGenerateBatch}
                className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white text-xs sm:text-sm font-black flex items-center justify-center gap-2 shadow-sm cursor-pointer"
              >
                {isGeneratingCodes ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}
                <span>تولید کدهای یک‌بارمصرف</span>
              </button>
            </div>
          </div>

          {/* Sub-tabs: Code Registry vs QR Print Studio */}
          <div className="no-print flex flex-wrap items-center justify-between gap-2.5 bg-gray-100/90 dark:bg-gray-800/80 p-1.5 rounded-2xl border border-gray-200/80 dark:border-gray-700/60">
            <div className="flex flex-1 min-w-[240px] gap-1.5">
              <button
                type="button"
                onClick={() => setStudioTab('codes')}
                className={`flex-1 min-h-[40px] py-2 px-3 rounded-xl text-xs sm:text-sm font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  studioTab === 'codes'
                    ? 'bg-white dark:bg-gray-900 text-blue-700 dark:text-blue-300 shadow-sm'
                    : 'text-gray-600 dark:text-gray-300'
                }`}
              >
                <Ticket size={15} />
                <span>فهرست کدها و ثبت‌ها ({codes.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setStudioTab('print')}
                className={`flex-1 min-h-[40px] py-2 px-3 rounded-xl text-xs sm:text-sm font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  studioTab === 'print'
                    ? 'bg-white dark:bg-gray-900 text-emerald-700 dark:text-emerald-300 shadow-sm'
                    : 'text-gray-600 dark:text-gray-300'
                }`}
              >
                <QrCode size={15} />
                <span>استودیوی چاپ کارت A4 و لیبل کارتن</span>
              </button>
            </div>
          </div>

          {/* TAB 1: CODE REGISTRY */}
          {studioTab === 'codes' && (
            <div className="glass-panel rounded-2xl border border-gray-200/80 dark:border-gray-800 bg-white/95 dark:bg-gray-900/95 p-4 sm:p-5 shadow-sm space-y-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-2 flex-1">
                  <div className="relative flex-1 min-w-[200px] max-w-sm">
                    <input
                      type="text"
                      value={searchTerm}
                      onChange={e => setSearchTerm(e.target.value)}
                      placeholder="جستجوی کد، مشتری، شماره شانس یا حواله..."
                      className="w-full min-h-[40px] pr-9 pl-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-xs font-bold outline-none focus:border-blue-500"
                    />
                    <Search size={15} className="absolute right-3 top-3 text-gray-400" />
                  </div>
                  <select
                    value={statusFilter}
                    onChange={e => setStatusFilter(e.target.value as any)}
                    className="min-h-[40px] px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-xs font-bold outline-none"
                  >
                    <option value="all">همه وضعیت‌ها ({codes.length})</option>
                    <option value="unused">آماده ثبت ({codes.filter(c => c.status === 'unused').length})</option>
                    <option value="redeemed">ثبت‌شده ({codes.filter(c => c.status === 'redeemed').length})</option>
                    <option value="void">ابطال‌شده ({codes.filter(c => c.status === 'void').length})</option>
                  </select>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => fetchCodesForCampaign(selectedCampaignId)}
                    className="min-h-[40px] px-3 py-2 rounded-xl bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw size={14} className={loadingCodes ? 'animate-spin' : ''} />
                    <span>بروزرسانی</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleExportExcel}
                    disabled={filteredCodes.length === 0}
                    className="min-h-[40px] px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <FileSpreadsheet size={15} />
                    <span>خروجی اکسل</span>
                  </button>
                </div>
              </div>

              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-xs text-right">
                  <thead>
                    <tr className="border-b border-gray-200 dark:border-gray-800 bg-gray-50/80 dark:bg-gray-800/50 text-gray-500">
                      <th className="p-3 font-bold">کد یک‌بارمصرف</th>
                      <th className="p-3 font-bold text-center">وضعیت</th>
                      <th className="p-3 font-bold text-center">شماره شانس</th>
                      <th className="p-3 font-bold">مشتری / شرکت‌کننده</th>
                      <th className="p-3 font-bold text-center">موبایل (ماسک)</th>
                      <th className="p-3 font-bold text-center">حواله / سری</th>
                      <th className="p-3 font-bold text-center">عملیات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                    {filteredCodes.slice(0, 150).map(item => (
                      <tr key={item.id} className="hover:bg-gray-50/70 dark:hover:bg-gray-800/30">
                        <td className="p-3 font-mono font-black text-gray-900 dark:text-white tabular-nums" dir="ltr">
                          {item.code}
                        </td>
                        <td className="p-3 text-center">
                          {item.status === 'redeemed' ? (
                            <span className="px-2.5 py-1 rounded-lg bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-bold">
                              ثبت‌شده + نظرسنجی
                            </span>
                          ) : item.status === 'void' ? (
                            <span className="px-2.5 py-1 rounded-lg bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 font-bold">
                              باطل شده
                            </span>
                          ) : (
                            <span className="px-2.5 py-1 rounded-lg bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-bold">
                              آماده ثبت
                            </span>
                          )}
                        </td>
                        <td className="p-3 text-center font-mono font-bold text-amber-700 dark:text-amber-300 tabular-nums" dir="ltr">
                          {item.ticketSerial || '-'}
                        </td>
                        <td className="p-3 font-bold text-gray-800 dark:text-gray-200">
                          {item.customerName || <span className="text-gray-400 font-normal">در انتظار ثبت مشتری</span>}
                        </td>
                        <td className="p-3 text-center font-mono text-gray-600 dark:text-gray-300 tabular-nums" dir="ltr">
                          {item.maskedPhone || '-'}
                        </td>
                        <td className="p-3 text-center text-gray-500">
                          {item.permitNumber || item.batchNote || '-'}
                        </td>
                        <td className="p-3">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleCopy(item.id, resolveCodeQrUrl(item))}
                              title="کپی لینک مستقیم کد در ربات"
                              className="p-2 rounded-lg bg-gray-100 dark:bg-gray-800 hover:bg-blue-50 text-gray-700 dark:text-gray-300 cursor-pointer"
                            >
                              {copiedId === item.id ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
                            </button>
                            {item.status === 'unused' && (
                              <button
                                type="button"
                                onClick={() => handleVoidCode(item.id)}
                                title="ابطال کد"
                                className="p-2 rounded-lg bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 text-rose-600 cursor-pointer"
                              >
                                <Ban size={14} />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                    {filteredCodes.length === 0 && (
                      <tr>
                        <td colSpan={7} className="p-8 text-center text-gray-400 font-bold">
                          کدی مطابق فیلتر فعلی یافت نشد.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Mobile & Android Card List */}
              <div className="md:hidden space-y-2.5">
                {filteredCodes.slice(0, 80).map(item => (
                  <div
                    key={item.id}
                    className="p-3.5 rounded-2xl border border-gray-200 dark:border-gray-800 bg-gray-50/70 dark:bg-gray-800/40 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-black text-sm text-gray-900 dark:text-white tabular-nums" dir="ltr">
                        {item.code}
                      </span>
                      {item.status === 'redeemed' ? (
                        <span className="px-2 py-0.5 rounded-lg bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
                          ثبت‌شده
                        </span>
                      ) : item.status === 'void' ? (
                        <span className="px-2 py-0.5 rounded-lg bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 text-[10px] font-bold">
                          باطل
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-lg bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 text-[10px] font-bold">
                          آماده ثبت
                        </span>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 text-[11px] text-gray-600 dark:text-gray-300">
                      <div>مشتری: <b>{item.customerName || '-'}</b></div>
                      <div className="text-left font-mono" dir="ltr">{item.maskedPhone || '-'}</div>
                      {item.ticketSerial && <div>شانس: <b className="font-mono text-amber-600">{item.ticketSerial}</b></div>}
                      {(item.permitNumber || item.batchNote) && <div>سری: {item.permitNumber || item.batchNote}</div>}
                    </div>
                    <div className="flex items-center gap-2 pt-1 border-t border-gray-200/70 dark:border-gray-700/60">
                      <button
                        type="button"
                        onClick={() => handleCopy(item.id, resolveCodeQrUrl(item))}
                        className="flex-1 min-h-[40px] px-3 py-1.5 rounded-xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 text-xs font-bold flex items-center justify-center gap-1.5"
                      >
                        {copiedId === item.id ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
                        <span>{copiedId === item.id ? 'لینک کپی شد' : 'کپی لینک ربات'}</span>
                      </button>
                      {item.status === 'unused' && (
                        <button
                          type="button"
                          onClick={() => handleVoidCode(item.id)}
                          className="min-h-[40px] px-3 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 text-xs font-bold flex items-center gap-1"
                        >
                          <Ban size={14} />
                          <span>ابطال</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
                {filteredCodes.length === 0 && (
                  <div className="p-6 text-center text-xs text-gray-400 font-bold">کدی یافت نشد.</div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: DUAL-FORMAT PRINT STUDIO (A4 CARDS + CARTON STICKERS) */}
          {studioTab === 'print' && (
            <div className="space-y-4">
              {/* Print Controls (Hidden in print output) */}
              <div className="no-print glass-panel rounded-2xl border border-gray-200/80 dark:border-gray-800 bg-white/95 dark:bg-gray-900/95 p-4 sm:p-5 shadow-sm space-y-4">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setPrintFormat('a4_cards')}
                      className={`min-h-[42px] px-4 py-2 rounded-xl border text-xs font-black flex items-center gap-2 cursor-pointer transition-all ${
                        printFormat === 'a4_cards'
                          ? 'bg-blue-600 border-blue-600 text-white shadow-sm'
                          : 'bg-gray-50 dark:bg-gray-800 border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-200'
                      }`}
                    >
                      <LayoutGrid size={15} />
                      <span>قالب کارت چاپی A4 (۸ کارت در صفحه)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPrintFormat('carton_stickers')}
                      className={`min-h-[42px] px-4 py-2 rounded-xl border text-xs font-black flex items-center gap-2 cursor-pointer transition-all ${
                        printFormat === 'carton_stickers'
                          ? 'bg-emerald-600 border-emerald-600 text-white shadow-sm'
                          : 'bg-gray-50 dark:bg-gray-800 border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-200'
                      }`}
                    >
                      <Tag size={15} />
                      <span>قالب لیبل برچسب روی کارتن (۱۲ لیبل در صفحه)</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handlePrintSheet}
                    disabled={printableCodes.length === 0 || generatingQr}
                    className="min-h-[44px] px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:bg-gray-300 text-white text-xs sm:text-sm font-black flex items-center justify-center gap-2 shadow-md cursor-pointer"
                  >
                    {generatingQr ? <Loader2 size={16} className="animate-spin" /> : <Printer size={16} />}
                    <span>چاپ مستقیم / ذخیره PDF ({printableCodes.length} عدد)</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                  <div>
                    <label className="block text-[11px] font-bold text-gray-500 mb-1">کدهای قابل چاپ</label>
                    <select
                      value={printScope}
                      onChange={e => setPrintScope(e.target.value as any)}
                      className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 font-bold outline-none"
                    >
                      <option value="unused">فقط کدهای استفاده‌نشده (پیشنهادی)</option>
                      <option value="all">همه کدهای فعال (غیرباطل)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-gray-500 mb-1">لینک مقصد داخل QR کد</label>
                    <select
                      value={qrTargetOverride}
                      onChange={e => setQrTargetOverride(e.target.value as any)}
                      className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 font-bold outline-none"
                    >
                      <option value="campaign">پیش‌فرض جشنواره</option>
                      <option value="telegram">ربات تلگرام (?start=lot_CODE)</option>
                      <option value="bale">ربات بله (?start=lot_CODE)</option>
                    </select>
                  </div>
                  <div className="flex items-end">
                    <div className="w-full p-2.5 rounded-xl bg-gray-50 dark:bg-gray-800/70 border border-gray-200 dark:border-gray-700 text-[11px] text-gray-600 dark:text-gray-300">
                      صفحات آماده چاپ: <b className="tabular-nums">{printablePages.length}</b> صفحه A4
                    </div>
                  </div>
                </div>
              </div>

              {/* Printable Sheet Container */}
              {printableCodes.length === 0 ? (
                <div className="glass-panel rounded-2xl border border-dashed border-gray-300 dark:border-gray-700 p-8 text-center text-xs font-bold text-gray-500">
                  هیچ کد آماده‌ای برای چاپ در این فیلتر وجود ندارد. از کادر بالا سری جدید کد تولید کنید.
                </div>
              ) : (
                <div id="lottery-print-sheet" className="space-y-6">
                  {printablePages.map((pageCodes, pageIndex) => (
                    <div
                      key={pageIndex}
                      className="lottery-print-page bg-white text-slate-900 rounded-2xl border border-gray-200 shadow-sm p-3 sm:p-5 mx-auto"
                      style={{ maxWidth: '210mm' }}
                    >
                      {/* Page Print Meta Header */}
                      <div className="flex items-center justify-between border-b border-slate-200 pb-2 mb-3 text-[10px] text-slate-500">
                        <span className="font-bold text-slate-800">
                          {selectedCampaign.title} — {printFormat === 'a4_cards' ? 'برگه کارت برشی A4' : 'برگه لیبل برچسب روی کارتن'}
                        </span>
                        <span className="tabular-nums">صفحه {pageIndex + 1} از {printablePages.length}</span>
                      </div>

                      {printFormat === 'a4_cards' ? (
                        /* A4 2x4 Cut-out Cards Grid */
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {pageCodes.map(item => (
                            <div
                              key={item.id}
                              className="lottery-card-item border-2 border-dashed border-slate-400 rounded-xl p-3 bg-white flex flex-col justify-between gap-2.5"
                              style={{ minHeight: '62mm' }}
                            >
                              <div className="flex items-start justify-between gap-2 border-b border-slate-200 pb-2">
                                <div className="min-w-0">
                                  <div className="text-xs font-black text-slate-900 truncate">
                                    جشنواره قرعه‌کشی مشتریان لپان بافت
                                  </div>
                                  <div className="text-[10px] font-bold text-amber-700 truncate">
                                    {selectedCampaign.title}
                                  </div>
                                </div>
                                <span className="px-2 py-0.5 rounded bg-slate-900 text-amber-300 text-[9px] font-black shrink-0">
                                  کارت شانس یک‌بارمصرف
                                </span>
                              </div>

                              <div className="flex items-center gap-3">
                                {/* QR Code Box */}
                                <div className="w-[88px] h-[88px] shrink-0 rounded-lg border border-slate-300 p-1 bg-white flex items-center justify-center">
                                  {qrMap[item.id] ? (
                                    <img src={qrMap[item.id]} alt={item.code} className="w-full h-full object-contain" />
                                  ) : (
                                    <QrCode size={42} className="text-slate-400" />
                                  )}
                                </div>

                                <div className="flex-1 min-w-0 space-y-1.5">
                                  <div className="px-2.5 py-1.5 rounded-lg bg-slate-100 border border-slate-300 text-center">
                                    <div className="text-[9px] text-slate-500 font-bold">کد اختصاصی قرعه‌کشی</div>
                                    <div className="font-mono text-sm sm:text-base font-black text-slate-950 tracking-wider tabular-nums" dir="ltr">
                                      {item.code}
                                    </div>
                                  </div>

                                  <div className="text-[9.5px] text-slate-700 leading-relaxed space-y-0.5">
                                    <div>۱. اسکن QR یا ورود به ربات تلگرام / بله</div>
                                    <div>۲. تکمیل نظرسنجی کوتاه رضایت مشتری</div>
                                    <div>۳. ثبت خودکار کد و دریافت شماره شانس</div>
                                  </div>
                                </div>
                              </div>

                              <div className="border-t border-slate-200 pt-1.5 flex flex-wrap items-center justify-between gap-1 text-[9px] text-slate-600 font-mono" dir="ltr">
                                {botLinks.telegramAddress && <span>t.me/{botLinks.tgHandle} ({botLinks.telegramAddress})</span>}
                                {botLinks.baleAddress && <span>ble.ir/{botLinks.baleHandle} ({botLinks.baleAddress})</span>}
                                {!botLinks.telegramAddress && !botLinks.baleAddress && <span>ربات رسمی فروش و مشتریان</span>}
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        /* Carton Stickers 3x4 Compact Label Grid */
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                          {pageCodes.map(item => (
                            <div
                              key={item.id}
                              className="lottery-card-item border border-slate-800 rounded-lg p-2.5 bg-white flex flex-col justify-between gap-2"
                              style={{ minHeight: '48mm' }}
                            >
                              <div className="flex items-center justify-between gap-1 border-b border-slate-200 pb-1">
                                <span className="text-[10px] font-black text-slate-900 truncate">
                                  قرعه‌کشی لپان بافت
                                </span>
                                <span className="text-[8.5px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 shrink-0">
                                  اسکن و شرکت در قرعه
                                </span>
                              </div>

                              <div className="flex items-center gap-2">
                                <div className="w-[70px] h-[70px] shrink-0 border border-slate-300 rounded p-0.5 bg-white flex items-center justify-center">
                                  {qrMap[item.id] ? (
                                    <img src={qrMap[item.id]} alt={item.code} className="w-full h-full object-contain" />
                                  ) : (
                                    <QrCode size={32} className="text-slate-400" />
                                  )}
                                </div>
                                <div className="flex-1 min-w-0 space-y-1">
                                  <div className="bg-slate-900 text-white rounded px-1.5 py-1 text-center font-mono text-xs font-black tracking-wide tabular-nums" dir="ltr">
                                    {item.code}
                                  </div>
                                  <div className="text-[8.5px] text-slate-700 leading-snug">
                                    کد را در ربات با تکمیل نظرسنجی ثبت کنید و شانس جایزه بگیرید.
                                  </div>
                                </div>
                              </div>

                              <div className="text-[8.5px] font-mono text-slate-600 truncate border-t border-slate-200 pt-1 text-center" dir="ltr">
                                {botLinks.telegramAddress ? `TG: ${botLinks.telegramAddress}` : ''}
                                {botLinks.telegramAddress && botLinks.baleAddress ? ' | ' : ''}
                                {botLinks.baleAddress ? `Bale: ${botLinks.baleAddress}` : ''}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* CREATE CAMPAIGN MODAL */}
      {isCreateModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[110] flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-sm animate-fade-in"
          dir="rtl"
        >
          <form
            onSubmit={handleCreateCampaign}
            className="w-full max-w-xl rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
          >
            <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Trophy size={18} className="text-amber-300" />
                <h3 className="text-sm sm:text-base font-black">تعریف جشنواره قرعه‌کشی جدید</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsCreateModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-white/15"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block font-bold text-gray-600 dark:text-gray-300 mb-1">عنوان جشنواره *</label>
                  <input
                    type="text"
                    required
                    value={newCampaignTitle}
                    onChange={e => setNewCampaignTitle(e.target.value)}
                    placeholder="مثلاً: جشنواره زمستانه مشتریان وفادار ۱۴۰۵"
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 font-bold outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-gray-600 dark:text-gray-300 mb-1">پیشوند کد (انگلیسی)</label>
                  <input
                    type="text"
                    maxLength={6}
                    value={newCampaignPrefix}
                    onChange={e => setNewCampaignPrefix(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                    placeholder="LPN"
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 font-mono font-black text-center uppercase outline-none focus:border-blue-500"
                    dir="ltr"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-gray-600 dark:text-gray-300 mb-1">تاریخ قرعه‌کشی (شمسی)</label>
                  <input
                    type="text"
                    value={newCampaignDate}
                    onChange={e => setNewCampaignDate(e.target.value)}
                    placeholder="مثلاً: 1405/10/15"
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 font-mono font-bold outline-none focus:border-blue-500"
                    dir="ltr"
                  />
                </div>
                <div>
                  <label className="block font-bold text-gray-600 dark:text-gray-300 mb-1">پلتفرم پیش‌فرض QR</label>
                  <select
                    value={newCampaignPlatform}
                    onChange={e => setNewCampaignPlatform(e.target.value as any)}
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 font-bold outline-none"
                  >
                    <option value="both">هر دو ربات (تلگرام + بله)</option>
                    <option value="telegram">فقط ربات تلگرام</option>
                    <option value="bale">فقط ربات بله</option>
                  </select>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="font-black text-gray-700 dark:text-gray-200 flex items-center gap-1.5">
                    <Award size={14} className="text-amber-500" />
                    <span>لیست جوایز جشنواره</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setNewPrizes(prev => [...prev, { title: '', winnerCount: 1 }])}
                    className="px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Plus size={13} />
                    <span>افزودن جایزه</span>
                  </button>
                </div>
                <div className="space-y-2">
                  {newPrizes.map((pr, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <span className="w-6 text-center font-mono font-black text-gray-400">{idx + 1}</span>
                      <input
                        type="text"
                        required
                        value={pr.title}
                        onChange={e =>
                          setNewPrizes(prev => prev.map((x, i) => (i === idx ? { ...x, title: e.target.value } : x)))
                        }
                        placeholder="عنوان جایزه..."
                        className="flex-1 min-h-[40px] px-3 py-1.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 font-bold outline-none"
                      />
                      <input
                        type="number"
                        min={1}
                        max={100}
                        value={pr.winnerCount}
                        onChange={e =>
                          setNewPrizes(prev =>
                            prev.map((x, i) => (i === idx ? { ...x, winnerCount: Number(e.target.value) } : x))
                          )
                        }
                        className="w-16 min-h-[40px] px-2 py-1.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 font-mono font-bold text-center outline-none"
                        title="تعداد برنده"
                      />
                      {newPrizes.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setNewPrizes(prev => prev.filter((_, i) => i !== idx))}
                          className="p-2 text-rose-500 hover:bg-rose-50 rounded-lg"
                        >
                          <Trash2 size={15} />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <label className="block font-bold text-gray-600 dark:text-gray-300 mb-1">توضیحات تکمیلی (اختیاری)</label>
                <textarea
                  rows={2}
                  value={newCampaignDesc}
                  onChange={e => setNewCampaignDesc(e.target.value)}
                  placeholder="توضیحات یا شرایط کمپین..."
                  className="w-full p-3 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 font-bold outline-none"
                />
              </div>
            </div>

            <div className="p-4 border-t border-gray-100 dark:border-gray-800 bg-gray-50 dark:bg-gray-800/40 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsCreateModalOpen(false)}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-200 text-xs font-bold"
              >
                انصراف
              </button>
              <button
                type="submit"
                disabled={isSavingCampaign}
                className="min-h-[42px] px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
              >
                {isSavingCampaign ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle2 size={15} />}
                <span>ثبت و شروع جشنواره</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* INSTAGRAM LIVE & STORY DRAW STAGE MODAL */}
      {selectedCampaign && (
        <InstagramDrawStageModal
          campaignId={selectedCampaign.id}
          isOpen={isStageOpen}
          onClose={() => setIsStageOpen(false)}
          onStageUpdated={() => {
            fetchCampaigns(true);
            fetchCodesForCampaign(selectedCampaign.id);
          }}
        />
      )}
    </div>
  );
};
