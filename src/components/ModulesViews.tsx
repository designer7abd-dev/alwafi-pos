import { useEffect, useMemo, useState, type ChangeEvent } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Bell,
  Camera,
  ChartBar,
  Check,
  CheckCircle,
  ClipboardText,
  CloudArrowUp,
  Copy,
  CurrencyDollar,
  Hourglass,
  Money,
  Package,
  Plus,
  QrCode,
  ShieldCheck,
  Sparkle,
  Ticket,
  TrendUp,
  Wallet,
  WhatsappLogo,
  X,
} from '@phosphor-icons/react';
import type {
  BillingCycle,
  NavTab,
  Product,
  SafeTransaction,
  ShopSettings,
  StockAdjustment,
  SubscriptionPlan,
} from '../types';
import { compressImageToDataUrl, supabase } from '../lib/supabase';
import { AnimatedNumber, RadarPulseIcon, ShamCashIcon, VipCrownIcon } from './WafiIcons';
import { BarcodeScannerModal } from './BarcodeScannerModal';

const formatSyp = (n: number) => `${Math.round(n).toLocaleString('en-US')} ل.س`;
const formatQty = (q: number) => (Number.isInteger(q) ? String(q) : q.toFixed(3).replace(/\.?0+$/, ''));

/* =========================================================
   1) شاشة نبض المحل
   ========================================================= */
export function DashboardView({
  safeTotals,
  transactions,
  lowStockProducts,
  expiringProducts,
  settings,
  privacyMode,
  hasProducts,
  onLoadDemo,
  onClearDemo,
  onNavigate,
  onToast,
}: {
  safeTotals: {
    cashSyp: number;
    cashUsd: number;
    shamCashSyp: number;
    todayDebtSyp: number;
    todayRealizedProfitUsd: number;
    totalPendingProfitUsd: number;
  };
  transactions: SafeTransaction[];
  lowStockProducts: Product[];
  expiringProducts: Product[];
  settings: ShopSettings;
  privacyMode: boolean;
  hasProducts: boolean;
  onLoadDemo: () => void;
  onClearDemo: () => void;
  onNavigate: (tab: NavTab) => void;
  onToast: (msg: string) => void;
}) {
  const [shamDrawerOpen, setShamDrawerOpen] = useState(false);
  const [closingModal, setClosingModal] = useState(false);
  const [countedCash, setCountedCash] = useState<number>(safeTotals.cashSyp);
  const [celebrate, setCelebrate] = useState(false);

  const shamTxs = transactions.filter((t) => t.safe === 'sham_cash');
  const rate = settings.exchangeRate || 115;
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'صباح الرزق والبركة' : hour < 18 ? 'يعطيك ألف عافية' : 'مساء الخير والرزق';

  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="relative overflow-hidden rounded-3xl bg-gradient-to-l from-emerald-600 via-teal-600 to-indigo-700 p-6 text-white shadow-xl shadow-emerald-900/15">
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="text-xs font-semibold bg-white/15 px-3 py-1 rounded-full inline-flex items-center gap-1.5">
              <Sparkle size={14} weight="fill" /> {settings.shopName} • العملة الجديدة
            </span>
            <h2 className="text-2xl font-extrabold mt-2.5">{greeting} يا {settings.ownerName}</h2>
            <p className="text-xs text-white/80 mt-1">الأرباح المعلّقة بالديون مفصولة عن ربحك المقبوض — وما بتنحسب ربح حقيقي إلا وقت القبض.</p>
            <button onClick={() => onNavigate('reports')} className="mt-3 px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
              <ChartBar size={16} weight="duotone" /> فتح التقارير الأسبوعية والشهرية ←
            </button>
          </div>

          <div className="bg-white/15 backdrop-blur-md border border-white/20 rounded-2xl p-4 min-w-[230px] space-y-2">
            <div>
              <div className="text-xs text-white/85 flex items-center gap-1.5"><TrendUp size={16} weight="bold" /> صافي الربح المقبوض اليوم</div>
              <div className={`text-2xl font-extrabold mt-0.5 ${privacyMode ? 'privacy-glass' : 'privacy-clear'}`}>
                <AnimatedNumber value={safeTotals.todayRealizedProfitUsd * rate} suffix="ل.س" />
              </div>
              <div className={`text-xs text-emerald-200 ${privacyMode ? 'privacy-glass' : 'privacy-clear'}`} dir="ltr">
                ≈ ${safeTotals.todayRealizedProfitUsd.toFixed(2)}
              </div>
            </div>
            <div className="pt-2 border-t border-white/20 flex items-center justify-between text-[11px]">
              <span className="text-amber-200 flex items-center gap-1"><Hourglass size={13} weight="fill" /> ربح معلّق بالديون:</span>
              <span className={`font-extrabold text-amber-200 ${privacyMode ? 'privacy-glass' : 'privacy-clear'}`}>
                {formatSyp(safeTotals.totalPendingProfitUsd * rate)}
              </span>
            </div>
          </div>
        </div>
      </motion.div>

      {!hasProducts && (
        <div className="bg-white dark:bg-slate-900 border-2 border-dashed border-emerald-500/40 rounded-3xl p-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-extrabold text-sm">محلك جاهز ونضيف!</h3>
            <p className="text-xs text-slate-500 mt-0.5">بلّش بإضافة بضاعتك الحقيقية من المستودع، أو حمّل 4 أصناف تجريبية لتجرب التطبيق.</p>
          </div>
          <div className="flex gap-2">
            <button onClick={() => onNavigate('inventory')} className="px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold cursor-pointer">+ أضف أول مادة</button>
            <button onClick={() => { onLoadDemo(); onToast('تم تحميل 4 أصناف تجريبية للتجربة'); }} className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold cursor-pointer">بيانات تجريبية للتعلم</button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold text-slate-500">درج الكاش (ليرة جديدة)</span>
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 text-emerald-600 flex items-center justify-center"><Money size={22} weight="duotone" /></div>
          </div>
          <div className="text-2xl font-extrabold"><AnimatedNumber value={safeTotals.cashSyp} suffix="ل.س" /></div>
          <button onClick={() => { setCountedCash(safeTotals.cashSyp); setCelebrate(false); setClosingModal(true); }} className="mt-3 text-xs font-bold text-emerald-600 hover:underline cursor-pointer">جرد ومطابقة الدرج ←</button>
        </div>

        <div onClick={() => setShamDrawerOpen(true)} className="bg-gradient-to-br from-indigo-600/10 via-sky-500/5 to-white dark:from-indigo-950/60 dark:to-slate-900 border-2 border-indigo-500/35 rounded-3xl p-5 shadow-sm cursor-pointer hover:border-indigo-500 transition-colors">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-extrabold text-indigo-600 dark:text-indigo-400">محفظة شام كاش (مستقلة)</span>
            <ShamCashIcon size={34} />
          </div>
          <div className="text-2xl font-extrabold text-indigo-700 dark:text-indigo-300"><AnimatedNumber value={safeTotals.shamCashSyp} suffix="ل.س" /></div>
          <div className="mt-3 flex items-center justify-between text-xs font-bold text-indigo-600 dark:text-indigo-400">
            <span>{shamTxs.length} حوالات مسجلة</span><span>عرض الكشف ←</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold text-slate-500">صندوق الدولار ($)</span>
            <div className="w-10 h-10 rounded-2xl bg-teal-500/15 text-teal-600 flex items-center justify-center"><CurrencyDollar size={22} weight="duotone" /></div>
          </div>
          <div className="text-2xl font-extrabold"><AnimatedNumber value={safeTotals.cashUsd} prefix="$" decimals={2} /></div>
          <div className="mt-3 text-xs text-slate-400">≈ {formatSyp(safeTotals.cashUsd * rate)}</div>
        </div>

        <div onClick={() => onNavigate('debts')} className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-5 shadow-sm cursor-pointer hover:border-rose-500/40 transition-colors">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold text-slate-500">الآجل (الديون اليوم)</span>
            <div className="w-10 h-10 rounded-2xl bg-rose-500/15 text-rose-500 flex items-center justify-center"><Wallet size={22} weight="duotone" /></div>
          </div>
          <div className="text-2xl font-extrabold"><AnimatedNumber value={safeTotals.todayDebtSyp} suffix="ل.س" /></div>
          <div className="mt-3 text-xs font-bold text-rose-500">فتح دفتر الدين ←</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-extrabold text-sm flex items-center gap-2 text-amber-600 dark:text-amber-400"><RadarPulseIcon /> رادار الوافي (نواقص وصلاحية)</h3>
            <div className="flex items-center gap-3">
              {hasProducts && (
                <button onClick={() => { onClearDemo(); onToast('تم مسح الأصناف التجريبية'); }} className="text-[11px] text-slate-400 hover:text-rose-500 cursor-pointer">مسح التجريبي</button>
              )}
              <button onClick={() => onNavigate('inventory')} className="text-xs font-bold text-emerald-600 hover:underline cursor-pointer">إدارة اللوازم ←</button>
            </div>
          </div>
          {lowStockProducts.length === 0 && expiringProducts.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400">كل أمور المستودع تمام — لا توجد تنبيهات عاجلة</p>
          ) : (
            <div className="space-y-2">
              {lowStockProducts.slice(0, 3).map((p) => (
                <div key={p.id} className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-between text-xs">
                  <span className="font-bold">نقص بضاعة: <strong className="text-amber-700 dark:text-amber-300">{p.name}</strong></span>
                  <span className="px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-800 dark:text-amber-200 font-bold">باقي {formatQty(p.stock)} {p.unit}</span>
                </div>
              ))}
              {expiringProducts.slice(0, 2).map((p) => (
                <div key={`exp-${p.id}`} className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-between text-xs">
                  <span className="font-bold">تنتهي قريباً: <strong className="text-rose-600 dark:text-rose-400">{p.name}</strong></span>
                  <span className="font-bold text-rose-500">{p.expiryDate}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-5 space-y-3">
          <h3 className="font-extrabold text-sm flex items-center gap-2"><Bell size={18} weight="duotone" className="text-indigo-500" /> أحدث حركات الصناديق</h3>
          {transactions.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400">ستظهر هنا كل حركة بيع أو تحصيل فور حدوثها</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-56 overflow-y-auto">
              {transactions.slice(0, 6).map((t) => (
                <div key={t.id} className="py-2.5 flex items-center justify-between text-xs">
                  <div>
                    <div className="font-bold">{t.title}</div>
                    <div className="text-[11px] text-slate-400">{t.timestamp} {t.reference ? `• مرجع: ${t.reference}` : ''}</div>
                  </div>
                  <span className={`font-extrabold ${t.safe === 'sham_cash' ? 'text-indigo-600 dark:text-indigo-400' : t.type === 'in' ? 'text-emerald-600' : 'text-rose-500'}`}>
                    {t.type === 'in' ? '+' : '-'}{t.safe === 'cash_usd' ? `$${t.amountUsd.toFixed(2)}` : formatSyp(t.amountSyp)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* كشف شام كاش */}
      <AnimatePresence>
        {shamDrawerOpen && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
            <motion.div initial={{ scale: 0.94, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.94, y: 20 }} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 max-w-lg w-full space-y-4 shadow-2xl">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <ShamCashIcon size={32} />
                  <div>
                    <h3 className="font-extrabold text-base">سجل محفظة شام كاش المستقل</h3>
                    <p className="text-xs text-slate-400">طابق هالرقم مباشرة مع تطبيق شام كاش بجوالك</p>
                  </div>
                </div>
                <button onClick={() => setShamDrawerOpen(false)} className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 cursor-pointer"><X size={18} /></button>
              </div>
              <div className="p-4 rounded-2xl bg-indigo-600 text-white flex items-center justify-between">
                <span className="text-xs font-bold opacity-85">إجمالي الوارد على شام كاش</span>
                <span className="text-xl font-extrabold">{formatSyp(safeTotals.shamCashSyp)}</span>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-64 overflow-y-auto">
                {shamTxs.length === 0 ? (
                  <p className="py-8 text-center text-xs text-slate-400">لا توجد حوالات شام كاش مسجلة بعد</p>
                ) : (
                  shamTxs.map((t) => (
                    <div key={t.id} className="py-3 flex items-center justify-between text-xs">
                      <div>
                        <div className="font-bold">{t.title}</div>
                        <div className="text-[11px] text-slate-400">{t.timestamp} • {t.subtitle || 'مباشر'} • مرجع {t.reference}</div>
                      </div>
                      <span className="font-extrabold text-indigo-600 dark:text-indigo-400">{formatSyp(t.amountSyp)}</span>
                    </div>
                  ))
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* مطابقة الدرج */}
      <AnimatePresence>
        {closingModal && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
            <motion.div initial={{ scale: 0.92 }} animate={{ scale: 1 }} exit={{ scale: 0.92 }} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 max-w-md w-full space-y-4 text-center shadow-2xl">
              {celebrate ? (
                <motion.div initial={{ scale: 0.7 }} animate={{ scale: 1 }} className="py-6 space-y-3">
                  <div className="w-20 h-20 mx-auto rounded-full bg-amber-400/20 text-amber-500 flex items-center justify-center"><CheckCircle size={52} weight="fill" /></div>
                  <h3 className="text-xl font-extrabold text-emerald-600">حسابك وافي ومطابق!</h3>
                  <p className="text-xs text-slate-500">صفر عجز، الدرج مطابق بالليرة. الله يبارك برزقك.</p>
                  <button onClick={() => setClosingModal(false)} className="mt-2 px-6 py-2.5 rounded-xl bg-emerald-600 text-white font-bold text-xs cursor-pointer">تم بحمد الله</button>
                </motion.div>
              ) : (
                <>
                  <h3 className="font-extrabold text-base">مطابقة درج الكاش آخر اليوم</h3>
                  <p className="text-xs text-slate-400">المفروض بالدرج: <strong className="text-emerald-600">{formatSyp(safeTotals.cashSyp)}</strong></p>
                  <input type="number" value={countedCash} onChange={(e) => setCountedCash(Number(e.target.value) || 0)} className="w-full p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-center text-lg font-extrabold" />
                  <div className="text-xs font-bold">
                    {countedCash === safeTotals.cashSyp ? <span className="text-emerald-600">مطابق بالليرة (صفر فرق)</span> : <span className="text-rose-500">يوجد فرق: {formatSyp(countedCash - safeTotals.cashSyp)}</span>}
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => { if (countedCash === safeTotals.cashSyp) setCelebrate(true); else { onToast(`تم تسجيل الجرد بفرق ${formatSyp(countedCash - safeTotals.cashSyp)}`); setClosingModal(false); } }} className="flex-1 py-3 rounded-2xl bg-emerald-600 text-white font-bold text-xs cursor-pointer">اعتماد الإقفال</button>
                    <button onClick={() => setClosingModal(false)} className="px-4 py-3 rounded-2xl bg-slate-100 dark:bg-slate-800 text-xs font-bold cursor-pointer">إلغاء</button>
                  </div>
                </>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* =========================================================
   2) شاشة المستودع واللوازم والجرد السريع (التسعير بالليرة الجديدة أولاً)
   ========================================================= */
export function InventoryView({
  products,
  lowStockProducts,
  adjustments,
  rate,
  onAddProduct,
  onAdjustStock,
  onToast,
}: {
  products: Product[];
  lowStockProducts: Product[];
  adjustments: StockAdjustment[];
  rate: number;
  onAddProduct: (p: Omit<Product, 'id'>) => void;
  onAdjustStock: (id: string, newStock: number, reason: 'audit' | 'damaged' | 'personal') => void;
  onToast: (msg: string) => void;
}) {
  const [subTab, setSubTab] = useState<'stock' | 'restock' | 'audit'>('stock');
  const [showAdd, setShowAdd] = useState(products.length === 0);
  const [auditInputs, setAuditInputs] = useState<Record<string, string>>({});
  const [auditSearch, setAuditSearch] = useState('');
  const [scanMode, setScanMode] = useState<'add' | 'audit' | null>(null);

  const [name, setName] = useState('');
  const [barcode, setBarcode] = useState('');
  const [category, setCategory] = useState('مواد غذائية');
  const [unit, setUnit] = useState('قطعة');
  const [costSyp, setCostSyp] = useState('');
  const [priceSyp, setPriceSyp] = useState('');
  const [stock, setStock] = useState('');
  const [minStock, setMinStock] = useState('5');
  const [supplier, setSupplier] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [quickTap, setQuickTap] = useState(false);

  const restockBySupplier = useMemo(() => {
    const map: Record<string, Product[]> = {};
    lowStockProducts.forEach((p) => {
      if (!map[p.supplier]) map[p.supplier] = [];
      map[p.supplier].push(p);
    });
    return Object.entries(map);
  }, [lowStockProducts]);

  const auditList = useMemo(() => {
    if (!auditSearch.trim()) return products;
    const q = auditSearch.trim().toLowerCase();
    return products.filter((p) => p.name.toLowerCase().includes(q) || p.barcode.includes(q));
  }, [products, auditSearch]);

  const safeRate = rate || 115;
  const parsedCostSyp = Number(costSyp) || 0;
  const parsedPriceSyp = Number(priceSyp) || 0;
  const unitProfitSyp = parsedPriceSyp - parsedCostSyp;
  const marginPct = parsedCostSyp > 0 ? Math.round((unitProfitSyp / parsedCostSyp) * 100) : 0;

  const handleSaveProduct = () => {
    if (!name.trim()) return onToast('اكتب اسم المادة أولاً');
    if (parsedPriceSyp <= 0) return onToast('أدخل سعر المبيع بالليرة السورية الجديدة');
    onAddProduct({
      name: name.trim(),
      barcode: barcode.trim() || `${Math.floor(6210000 + Math.random() * 9000)}`,
      category: category.trim() || 'مواد غذائية',
      unit: unit.trim() || 'قطعة',
      costUsd: Number((parsedCostSyp / safeRate).toFixed(4)),
      priceUsd: Number((parsedPriceSyp / safeRate).toFixed(4)),
      stock: Number(stock) || 0,
      minStock: Number(minStock) || 5,
      supplier: supplier.trim() || 'مورد عام',
      expiryDate: expiryDate || undefined,
      quickTap,
    });
    setName('');
    setBarcode('');
    setCostSyp('');
    setPriceSyp('');
    setStock('');
    setExpiryDate('');
    setQuickTap(false);
    setShowAdd(false);
    onToast('تمت إضافة المادة للمستودع والكاشير فوراً');
  };

  const sendSupplierOrder = (sup: string, items: Product[]) => {
    const list = items.map((i) => `• ${i.name} (الرصيد الحالي: ${formatQty(i.stock)} ${i.unit})`).join('\n');
    const text = `مرحباً ${sup} 🌷\nنرجو تجهيز طلبية النواقص التالية:\n${list}\n\nشكراً لكم (مرسلة عبر نظام الوافي)`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex bg-white dark:bg-slate-900 p-1.5 rounded-2xl border border-slate-200/80 dark:border-slate-800 gap-1">
          {[
            { id: 'stock', label: `المستودع (${products.length})` },
            { id: 'restock', label: `اللوازم والنواقص (${lowStockProducts.length})` },
            { id: 'audit', label: 'الجرد السريع والتوالف' },
          ].map((t) => (
            <button key={t.id} onClick={() => setSubTab(t.id as 'stock' | 'restock' | 'audit')} className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${subTab === t.id ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-500'}`}>
              {t.label}
            </button>
          ))}
        </div>

        <button onClick={() => setShowAdd(!showAdd)} className="px-4 py-2.5 rounded-2xl bg-slate-900 dark:bg-emerald-600 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer">
          <Plus size={16} weight="bold" /> {showAdd ? 'إخفاء النموذج' : 'إضافة بضاعة جديدة'}
        </button>
      </div>

      <AnimatePresence>
        {showAdd && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
            <div className="bg-white dark:bg-slate-900 border-2 border-emerald-500/35 rounded-3xl p-5 space-y-4">
              <h4 className="font-extrabold text-sm text-emerald-600">إضافة مادة جديدة للمستودع والكاشير (التسعير بالليرة الجديدة)</h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                <div>
                  <label className="text-[11px] font-bold text-slate-500 block mb-1">اسم المادة *</label>
                  <input value={name} onChange={(e) => setName(e.target.value)} placeholder="مثلاً: شيش طاووق طازج" className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-bold" />
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-500 block mb-1">رقم الباركود (امسحه بالكاميرا أو اكتبه)</label>
                  <div className="flex gap-1.5">
                    <input value={barcode} onChange={(e) => setBarcode(e.target.value)} placeholder="امسح أو اتركه تلقائياً" dir="ltr" className="flex-1 p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-left font-bold" />
                    <button type="button" onClick={() => setScanMode('add')} className="px-3.5 rounded-xl bg-emerald-600 text-white flex items-center justify-center cursor-pointer" title="مسح باركود بالكاميرا">
                      <Camera size={19} weight="duotone" />
                    </button>
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-500 block mb-1">القسم / التصنيف</label>
                  <input value={category} onChange={(e) => setCategory(e.target.value)} placeholder="مواد غذائية، فروج، مشروبات..." className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs" />
                </div>

                <div>
                  <label className="text-[11px] font-bold text-emerald-600 block mb-1">سعر التكلفة عليك (بالليرة الجديدة ل.س) *</label>
                  <input type="number" value={costSyp} onChange={(e) => setCostSyp(e.target.value)} placeholder="مثلاً: 450" dir="ltr" className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-bold text-left" />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-indigo-600 block mb-1">سعر المبيع للزبون (بالليرة الجديدة ل.س) *</label>
                  <input type="number" value={priceSyp} onChange={(e) => setPriceSyp(e.target.value)} placeholder="مثلاً: 560" dir="ltr" className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-bold text-left" />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-500 block mb-1">وحدة البيع</label>
                  <select value={unit} onChange={(e) => setUnit(e.target.value)} className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-bold">
                    <option value="قطعة">قطعة</option>
                    <option value="كيلو">كيلو (وزن / فرط)</option>
                    <option value="غرام">غرام</option>
                    <option value="علبة">علبة</option>
                    <option value="لتر">لتر</option>
                    <option value="ربطة">ربطة</option>
                    <option value="عبوة">عبوة</option>
                    <option value="طرد">طرد / كرتونة</option>
                  </select>
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-500 block mb-1">الكمية الموجودة حالياً بالمحل *</label>
                  <input type="number" step="0.05" value={stock} onChange={(e) => setStock(e.target.value)} placeholder="مثلاً: 24" className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-bold" />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-amber-600 block mb-1">حد التنبيه (أخبرني عندما تصل الكمية إلى)</label>
                  <input type="number" value={minStock} onChange={(e) => setMinStock(e.target.value)} placeholder="مثلاً: 5" className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs" />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-500 block mb-1">اسم المورد (لفرز طلبية اللوازم)</label>
                  <input value={supplier} onChange={(e) => setSupplier(e.target.value)} placeholder="مثلاً: شركة النخبة للتوزيع" className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs" />
                </div>

                <div>
                  <label className="text-[11px] font-bold text-rose-500 block mb-1">تاريخ انتهاء الصلاحية (اختياري)</label>
                  <input type="date" value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs" />
                </div>

                <label className="sm:col-span-2 flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 cursor-pointer self-end">
                  <input type="checkbox" checked={quickTap} onChange={(e) => setQuickTap(e.target.checked)} className="w-4 h-4 accent-emerald-600" />
                  <span className="text-xs font-bold">إظهار ضمن قائمة «سريع ⚡» في الكاشير</span>
                </label>
              </div>

              {parsedPriceSyp > 0 && (
                <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
                  <span>
                    سعر المبيع: <strong className="text-emerald-700 dark:text-emerald-300">{formatSyp(parsedPriceSyp)}</strong>{' '}
                    <span className="text-[11px] text-slate-400" dir="ltr">(≈ ${(parsedPriceSyp / safeRate).toFixed(2)})</span>
                  </span>
                  <span className={unitProfitSyp >= 0 ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-500'}>
                    ربحك بالـ {unit}: {formatSyp(unitProfitSyp)} {parsedCostSyp > 0 ? `• هامش ${marginPct}%` : ''}
                  </span>
                </div>
              )}

              <button onClick={handleSaveProduct} className="w-full py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs cursor-pointer">
                حفظ المادة في المستودع فوراً
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {subTab === 'stock' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {products.map((p) => {
            const isLow = p.stock <= p.minStock;
            return (
              <div key={p.id} className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 flex items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="font-bold text-sm">{p.name}</h4>
                    {isLow && <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-500 font-bold">قرب يخلص</span>}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1">المورد: {p.supplier} • باركود: {p.barcode} {p.expiryDate ? `• انتهاء: ${p.expiryDate}` : ''}</div>
                  <div className="text-xs font-bold text-emerald-600 mt-1">
                    مبيع: {formatSyp(p.priceUsd * safeRate)} • تكلفة: {formatSyp(p.costUsd * safeRate)}
                    <span className="text-[10px] text-slate-400 font-normal mr-1.5" dir="ltr">(≈ ${p.priceUsd.toFixed(2)})</span>
                  </div>
                </div>
                <div className="text-center bg-slate-50 dark:bg-slate-950 px-3.5 py-2 rounded-2xl border border-slate-200/70 dark:border-slate-800">
                  <div className={`text-lg font-extrabold ${isLow ? 'text-rose-500' : ''}`}>{formatQty(p.stock)}</div>
                  <div className="text-[10px] text-slate-400">{p.unit}</div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {subTab === 'restock' && (
        <div className="space-y-4">
          {restockBySupplier.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 rounded-3xl p-10 text-center text-sm text-emerald-600 font-bold">ممتاز! كل بضائعك فوق الحد الأدنى ولا توجد نواقص حالياً.</div>
          ) : (
            restockBySupplier.map(([sup, items]) => (
              <div key={sup} className="bg-white dark:bg-slate-900 border border-amber-500/30 rounded-3xl p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Package size={20} weight="duotone" className="text-amber-500" />
                    <h4 className="font-extrabold text-sm">مورد: {sup}</h4>
                  </div>
                  <button onClick={() => sendSupplierOrder(sup, items)} className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer">
                    <WhatsappLogo size={16} weight="fill" /> إرسال طلبية واتساب للمورد
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {items.map((i) => (
                    <div key={i.id} className="p-3 rounded-2xl bg-amber-500/10 flex justify-between text-xs font-bold">
                      <span>{i.name}</span><span className="text-rose-600">باقي {formatQty(i.stock)} (الحد {i.minStock})</span>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {subTab === 'audit' && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="font-extrabold text-sm flex items-center gap-2">
                <ClipboardText size={20} weight="duotone" className="text-indigo-500" /> جرد الرفوف السريع
              </h4>
              <div className="flex items-center gap-2">
                <input value={auditSearch} onChange={(e) => setAuditSearch(e.target.value)} placeholder="بحث بالاسم أو الباركود..." className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs" />
                {auditSearch && <button onClick={() => setAuditSearch('')} className="px-2.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold cursor-pointer">الكل</button>}
                <button onClick={() => setScanMode('audit')} className="px-3.5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer">
                  <Camera size={16} weight="duotone" /> امسح للجرد
                </button>
              </div>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {auditList.map((p) => {
                const rawVal = auditInputs[p.id];
                const actual = rawVal !== undefined && rawVal !== '' ? Number(rawVal) : p.stock;
                const diff = Number((actual - p.stock).toFixed(3));
                return (
                  <div key={p.id} className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div>
                      <div className="font-bold">{p.name}</div>
                      <div className="text-[11px] text-slate-400">بالنظام: {formatQty(p.stock)} {p.unit} • باركود: {p.barcode}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <input type="number" step="0.05" placeholder={String(p.stock)} value={rawVal ?? ''} onChange={(e) => setAuditInputs({ ...auditInputs, [p.id]: e.target.value })} className="w-20 p-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-center font-extrabold" />
                      {diff !== 0 && (
                        <span className={`font-extrabold ${diff < 0 ? 'text-rose-500' : 'text-emerald-600'}`}>
                          {diff > 0 ? `+${formatQty(diff)}` : formatQty(diff)} ({formatSyp(diff * p.costUsd * safeRate)})
                        </span>
                      )}
                      <button disabled={diff === 0} onClick={() => { onAdjustStock(p.id, actual, 'audit'); setAuditInputs((prev) => ({ ...prev, [p.id]: '' })); onToast(`تم اعتماد جرد ${p.name}`); }} className="px-3 py-2 rounded-xl bg-indigo-600 disabled:opacity-35 text-white font-bold cursor-pointer">اعتماد</button>
                      <button onClick={() => { onAdjustStock(p.id, Math.max(0, p.stock - 1), 'damaged'); onToast(`تم تسجيل 1 ${p.unit} تالف لـ ${p.name}`); }} className="px-2.5 py-2 rounded-xl bg-rose-500/10 text-rose-500 font-bold cursor-pointer">-1 تالف</button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {adjustments.length > 0 && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-4 space-y-2">
              <h5 className="text-xs font-extrabold text-slate-500">سجل فروقات الجرد والتوالف</h5>
              {adjustments.map((a) => (
                <div key={a.id} className="text-xs flex justify-between py-1">
                  <span>{a.productName} • {a.timestamp}</span>
                  <span className={a.diff < 0 ? 'text-rose-500 font-bold' : 'text-emerald-600 font-bold'}>
                    {a.diff > 0 ? `+${a.diff}` : a.diff} ({formatSyp(a.valueUsd * safeRate)})
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <AnimatePresence>
        {scanMode && (
          <BarcodeScannerModal
            title={scanMode === 'add' ? 'مسح باركود المادة الجديدة' : 'مسح باركود مادة للجرد السريع'}
            onScan={(code) => {
              if (scanMode === 'add') {
                setBarcode(code);
                onToast(`تم التقاط الباركود: ${code}`);
                return { ok: true, label: `تم تعبئة الباركود: ${code}` };
              }
              setAuditSearch(code);
              const found = products.find((p) => p.barcode === code);
              return found ? { ok: true, label: `تم العثور على: ${found.name}` } : { ok: false, label: `لا توجد مادة مسجلة بالباركود ${code}` };
            }}
            onClose={() => setScanMode(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

/* =========================================================
   3) شاشة المحل والاشتراك (يعرض باركودك وحسابك الحقيقي من السيرفر + كاش أوفلاين)
   ========================================================= */
export function SettingsView({
  settings,
  daysRemaining,
  syncStatus,
  onSyncNow,
  onUpdateSettings,
  onSubmitShamRequest,
  onRedeemCode,
  onToast,
}: {
  settings: ShopSettings;
  daysRemaining: number;
  syncStatus: string;
  onSyncNow: () => void;
  onUpdateSettings: (patch: Partial<ShopSettings>) => void;
  onSubmitShamRequest: (plan: SubscriptionPlan, cycle: BillingCycle, ref: string) => Promise<{ ok: boolean; msg: string }>;
  onRedeemCode: (code: string) => Promise<{ ok: boolean; msg: string }>;
  onToast: (msg: string) => void;
}) {
  const [selectedPlan, setSelectedPlan] = useState<'basic' | 'vip'>('vip');
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('monthly');
  const [transferRef, setTransferRef] = useState('');
  const [voucherCode, setVoucherCode] = useState('');
  const [busy, setBusy] = useState(false);

  const [officialShamId, setOfficialShamId] = useState(() => {
    try {
      const c = JSON.parse(localStorage.getItem('alwafi_official_payment_v1') || '{}');
      return c.sham_cash_id || '';
    } catch {
      return '';
    }
  });
  const [officialShamQr, setOfficialShamQr] = useState<string | null>(() => {
    try {
      const c = JSON.parse(localStorage.getItem('alwafi_official_payment_v1') || '{}');
      return c.sham_cash_qr || null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    supabase.rpc('get_payment_settings').then(({ data }) => {
      if (data) {
        const d = data as { sham_cash_id?: string; sham_cash_qr?: string | null };
        setOfficialShamId(d.sham_cash_id || '');
        setOfficialShamQr(d.sham_cash_qr || null);
        try {
          localStorage.setItem('alwafi_official_payment_v1', JSON.stringify(d));
        } catch {
          // تجاهل
        }
      }
    });
  }, []);

  const handleQrUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageToDataUrl(file, 320);
      onUpdateSettings({ shopShamCashQr: compressed });
      onToast('تم ضغط وحفظ باركود شام كاش الخاص بمحلك بنجاح!');
    } catch {
      onToast('تعذر قراءة الصورة — جرب صورة أخرى');
    }
  };

  const priceUsd = selectedPlan === 'basic' ? (billingCycle === 'monthly' ? 5 : 50) : billingCycle === 'monthly' ? 10 : 100;

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-3.5">
          <div className="flex items-center justify-between">
            <h3 className="font-extrabold text-base">هوية المحل وباركود شام كاش</h3>
            <button onClick={() => { onSyncNow(); onToast('تم رفع نسخة احتياطية مضغوطة للسحابة'); }} className="px-3 py-1.5 rounded-xl bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer">
              <CloudArrowUp size={16} weight="duotone" />
              {syncStatus === 'syncing' ? 'جاري المزامنة...' : 'نسخ احتياطي الآن'}
            </button>
          </div>
          <div>
            <label className="text-xs font-bold text-slate-500 block mb-1">اسم الماركت</label>
            <input value={settings.shopName} onChange={(e) => onUpdateSettings({ shopName: e.target.value })} className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm font-bold" />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-500 block mb-1">رقم حساب شام كاش الخاص بمحلك (لاستقبال الدفع من زبائنك)</label>
            <input value={settings.shopShamCashId} onChange={(e) => onUpdateSettings({ shopShamCashId: e.target.value })} placeholder="أدخل رقم حساب محلك بشام كاش" dir="ltr" className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm font-bold text-left" />
          </div>
          <label className="inline-flex items-center gap-2 px-4 py-3 rounded-2xl bg-indigo-600 text-white text-xs font-bold cursor-pointer hover:brightness-110">
            <QrCode size={18} weight="bold" /> رفع صورة باركود (QR) شام كاش الخاص بمحلك
            <input type="file" accept="image/*" onChange={handleQrUpload} className="hidden" />
          </label>
        </div>

        <div className="flex flex-col items-center justify-center p-5 rounded-3xl bg-slate-50 dark:bg-slate-950 border border-dashed border-indigo-400/50 text-center">
          {settings.shopShamCashQr ? (
            <img src={settings.shopShamCashQr} alt="QR" className="w-40 h-40 object-contain rounded-2xl bg-white p-2 shadow" />
          ) : (
            <QrCode size={72} weight="duotone" className="text-indigo-500 mb-2" />
          )}
          <p className="text-xs font-bold mt-2 text-slate-500">
            {settings.shopShamCashQr ? 'باركود محلك مضغوط ومحفوظ وجاهز بواجهة الكاشير' : 'ارفع صورة باركود محلك لتظهر للزبائن عند الدفع'}
          </p>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-extrabold text-lg flex items-center gap-2"><VipCrownIcon size={24} /> باقات اشتراك «الوافي»</h3>
            <p className="text-xs text-slate-400 mt-0.5">المتبقي في اشتراكك الحالي: <strong className="text-emerald-600">{daysRemaining} يوم</strong></p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex bg-slate-100 dark:bg-slate-950 p-1 rounded-2xl border border-slate-200 dark:border-slate-800">
              <button onClick={() => setBillingCycle('monthly')} className={`px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${billingCycle === 'monthly' ? 'bg-emerald-600 text-white' : 'text-slate-500'}`}>شهري</button>
              <button onClick={() => setBillingCycle('yearly')} className={`px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${billingCycle === 'yearly' ? 'bg-emerald-600 text-white' : 'text-slate-500'}`}>سنوي (شهرين مجاناً)</button>
            </div>
            <span className="px-3 py-1.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-xs font-extrabold flex items-center gap-1">
              <ShieldCheck size={16} weight="fill" /> {settings.plan.toUpperCase()}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div onClick={() => setSelectedPlan('basic')} className={`p-5 rounded-3xl border-2 cursor-pointer transition-all ${selectedPlan === 'basic' ? 'border-emerald-500 bg-emerald-500/5' : 'border-slate-200 dark:border-slate-800'}`}>
            <div className="flex justify-between items-center">
              <h4 className="font-extrabold text-base">الباقة الأساسية</h4>
              <span className="text-2xl font-extrabold text-emerald-600">${billingCycle === 'monthly' ? '5' : '50'}<span className="text-xs text-slate-400">/{billingCycle === 'monthly' ? 'شهر' : 'سنة'}</span></span>
            </div>
            <ul className="mt-3 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
              <li className="flex items-center gap-1.5"><Check size={14} className="text-emerald-500" /> كاشير سريع + ماسح باركود بالكاميرا</li>
              <li className="flex items-center gap-1.5"><Check size={14} className="text-emerald-500" /> فصل صندوق شام كاش + دفتر الدين</li>
              <li className="flex items-center gap-1.5"><Check size={14} className="text-emerald-500" /> تقارير أسبوعية وشهرية + نسخ سحابي</li>
            </ul>
          </div>

          <div onClick={() => setSelectedPlan('vip')} className={`relative p-5 rounded-3xl border-2 cursor-pointer transition-all ${selectedPlan === 'vip' ? 'border-amber-500 bg-gradient-to-br from-amber-500/10 to-indigo-500/10' : 'border-slate-200 dark:border-slate-800'}`}>
            <span className="absolute -top-3 left-5 px-3 py-0.5 rounded-full bg-amber-500 text-slate-950 text-[10px] font-extrabold">الأكثر طلباً</span>
            <div className="flex justify-between items-center">
              <h4 className="font-extrabold text-base flex items-center gap-1.5"><VipCrownIcon size={18} /> باقة VIP الاحترافية</h4>
              <span className="text-2xl font-extrabold text-amber-500">${billingCycle === 'monthly' ? '10' : '100'}<span className="text-xs text-slate-400">/{billingCycle === 'monthly' ? 'شهر' : 'سنة'}</span></span>
            </div>
            <ul className="mt-3 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
              <li className="flex items-center gap-1.5"><Check size={14} className="text-amber-500" /> كل ميزات الأساسية + حتى 3 موظفين وأجهزة</li>
              <li className="flex items-center gap-1.5"><Check size={14} className="text-amber-500" /> عين المالك لايف + سجل الرقابة ومنع التلاعب</li>
              <li className="flex items-center gap-1.5"><Check size={14} className="text-amber-500" /> رادار انتهاء الصلاحية + أولوية الدعم الفني</li>
            </ul>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
          <div className="p-5 rounded-3xl bg-indigo-500/10 border border-indigo-500/25 space-y-3.5">
            <div className="flex items-center gap-2 font-extrabold text-xs text-indigo-700 dark:text-indigo-300">
              <ShamCashIcon size={24} /> الدفع عبر شام كاش (فتح فوري بالثقة 24 ساعة)
            </div>

            {officialShamQr && (
              <div className="flex flex-col items-center p-3 rounded-2xl bg-white dark:bg-slate-950 border border-indigo-500/20">
                <img src={officialShamQr} alt="QR الإدارة" className="w-44 h-44 object-contain rounded-xl bg-white p-1" />
                <span className="text-[11px] font-bold text-slate-500 mt-1.5">امسح الباركود أو انسخ رقم الحساب بالأسفل</span>
              </div>
            )}

            <div className="p-3 rounded-2xl bg-white/80 dark:bg-slate-950/80 border border-indigo-500/20 flex items-center justify-between gap-2 text-xs">
              <div className="min-w-0">
                <span className="text-slate-500 block text-[11px]">
                  حوّل مبلغ <strong className="text-emerald-600">${priceUsd}</strong> إلى حساب إدارة الوافي:
                </span>
                <strong dir="ltr" className="text-indigo-700 dark:text-indigo-300 text-sm break-all">
                  {officialShamId || 'تواصل واتساب للحصول على الحساب'}
                </strong>
              </div>
              {officialShamId && (
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(officialShamId);
                    onToast('تم نسخ رقم حساب شام كاش');
                  }}
                  className="px-3 py-2 rounded-xl bg-indigo-600/15 text-indigo-700 dark:text-indigo-300 font-bold text-[11px] flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Copy size={14} /> نسخ
                </button>
              )}
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                value={transferRef}
                onChange={(e) => setTransferRef(e.target.value)}
                placeholder="أدخل رقم عملية التحويل..."
                className="w-full sm:flex-1 px-3 py-2.5 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-bold"
              />
              <button
                disabled={busy}
                onClick={async () => {
                  if (!transferRef.trim()) return onToast('أدخل رقم العملية أولاً');
                  setBusy(true);
                  const res = await onSubmitShamRequest(selectedPlan, billingCycle, transferRef);
                  setBusy(false);
                  onToast(res.msg);
                  if (res.ok) setTransferRef('');
                }}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-bold cursor-pointer disabled:opacity-50 shrink-0"
              >
                تم التحويل
              </button>
            </div>
          </div>

          <div className="p-5 rounded-3xl bg-emerald-500/10 border border-emerald-500/25 flex flex-col justify-between space-y-3">
            <div className="space-y-2">
              <div className="flex items-center gap-2 font-extrabold text-xs text-emerald-700 dark:text-emerald-300">
                <Ticket size={20} weight="duotone" /> تفعيل بكود شحن (شهري أو سنوي)
              </div>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                إذا اشتريت كود اشتراك من الإدارة أو المندوب، أدخله هنا لتفعيل باقتك فوراً بدون انتظار (30 يوم أو 365 يوم):
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input value={voucherCode} onChange={(e) => setVoucherCode(e.target.value)} placeholder="WAFI-VIP-M-XXXXXX" dir="ltr" className="w-full sm:flex-1 px-3 py-2.5 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-bold text-left" />
              <button disabled={busy} onClick={async () => { if (!voucherCode.trim()) return; setBusy(true); const res = await onRedeemCode(voucherCode); setBusy(false); onToast(res.msg); if (res.ok) setVoucherCode(''); }} className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold cursor-pointer disabled:opacity-50 shrink-0">تفعيل</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}