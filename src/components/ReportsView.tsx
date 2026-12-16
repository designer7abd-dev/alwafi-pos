import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ChartBar,
  CurrencyDollar,
  Hourglass,
  Money,
  Package,
  Receipt,
  Storefront,
  TrendUp,
  Wallet,
  WarningCircle,
} from '@phosphor-icons/react';
import type { DebtParty, Invoice, Product, SafeTransaction, StockAdjustment } from '../types';
import { AnimatedNumber, ShamCashIcon } from './WafiIcons';

type Period = 'today' | 'week' | 'month' | 'year' | 'all';

const formatSyp = (n: number) => `${Math.round(n).toLocaleString('en-US')} ل.س`;

function inPeriod(iso: string | undefined, period: Period): boolean {
  if (period === 'all') return true;
  const d = iso ? new Date(iso) : new Date();
  const now = new Date();
  if (period === 'today') {
    return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
  }
  if (period === 'week') {
    return now.getTime() - d.getTime() <= 7 * 24 * 60 * 60 * 1000;
  }
  if (period === 'month') {
    return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
  }
  return d.getFullYear() === now.getFullYear();
}

export function ReportsView({
  invoices,
  transactions,
  products,
  debts,
  adjustments,
  rate,
  privacyMode,
}: {
  invoices: Invoice[];
  transactions: SafeTransaction[];
  products: Product[];
  debts: DebtParty[];
  adjustments: StockAdjustment[];
  rate: number;
  privacyMode: boolean;
}) {
  const [period, setPeriod] = useState<Period>('month');

  const filteredInvoices = useMemo(() => invoices.filter((i) => inPeriod(i.createdAt, period)), [invoices, period]);
  const filteredTxs = useMemo(() => transactions.filter((t) => inPeriod(t.createdAt, period)), [transactions, period]);
  const filteredAdj = useMemo(() => adjustments.filter((a) => inPeriod(a.createdAt, period)), [adjustments, period]);

  const metrics = useMemo(() => {
    const totalSalesSyp = filteredInvoices.reduce((s, i) => s + i.totalSyp, 0);
    const totalSalesUsd = filteredInvoices.reduce((s, i) => s + i.totalUsd, 0);
    const invRealizedUsd = filteredInvoices.reduce(
      (s, i) => s + (i.realizedProfitUsd ?? (i.paidDebtSyp > 0 ? 0 : i.profitUsd)),
      0
    );
    const debtCollectedProfitUsd = filteredTxs.reduce((s, t) => s + (t.realizedProfitUsd || 0), 0);
    const realizedProfitUsd = invRealizedUsd + debtCollectedProfitUsd;

    const livePendingProfitUsd = debts
      .filter((d) => d.role === 'customer')
      .reduce((s, d) => s + (d.pendingProfitUsd || 0), 0);

    const cashSypIn = filteredTxs.filter((t) => t.safe === 'cash_syp' && t.type === 'in').reduce((s, t) => s + t.amountSyp, 0);
    const shamSypIn = filteredTxs.filter((t) => t.safe === 'sham_cash' && t.type === 'in').reduce((s, t) => s + t.amountSyp, 0);
    const cashUsdIn = filteredTxs.filter((t) => t.safe === 'cash_usd' && t.type === 'in').reduce((s, t) => s + t.amountUsd, 0);
    const debtSalesSyp = filteredTxs.filter((t) => t.safe === 'debt').reduce((s, t) => s + t.amountSyp, 0);

    // أكثر المواد مبيعاً خلال الفترة
    const itemMap: Record<string, { name: string; qty: number; revenueUsd: number }> = {};
    filteredInvoices.forEach((inv) => {
      inv.items.forEach((it) => {
        if (!itemMap[it.name]) itemMap[it.name] = { name: it.name, qty: 0, revenueUsd: 0 };
        itemMap[it.name].qty += it.qty;
        itemMap[it.name].revenueUsd += it.qty * it.priceUsd;
      });
    });
    const topProducts = Object.values(itemMap).sort((a, b) => b.revenueUsd - a.revenueUsd).slice(0, 6);

    // جرد رأس مال المستودع الحالي
    const stockCostUsd = products.reduce((s, p) => s + p.stock * p.costUsd, 0);
    const stockRetailUsd = products.reduce((s, p) => s + p.stock * p.priceUsd, 0);
    const totalStockQty = products.reduce((s, p) => s + p.stock, 0);
    const adjNetUsd = filteredAdj.reduce((s, a) => s + a.valueUsd, 0);

    return {
      totalSalesSyp,
      totalSalesUsd,
      realizedProfitUsd,
      livePendingProfitUsd,
      cashSypIn,
      shamSypIn,
      cashUsdIn,
      debtSalesSyp,
      topProducts,
      stockCostUsd,
      stockRetailUsd,
      stockExpectedProfitUsd: stockRetailUsd - stockCostUsd,
      totalStockQty,
      adjNetUsd,
    };
  }, [filteredInvoices, filteredTxs, filteredAdj, products, debts]);

  const blurClass = privacyMode ? 'privacy-glass' : 'privacy-clear';

  return (
    <div className="space-y-6">
      {/* رأس التقارير + الفلتر الزمني */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold flex items-center gap-2">
            <ChartBar size={22} weight="duotone" className="text-emerald-600" />
            التقارير المالية وجرد المستودع
          </h2>
          <p className="text-xs text-slate-400">تابع أرباحك الحقيقية المقبوضة، قيمة بضاعتك، وحركة كل صندوق</p>
        </div>

        <div className="flex flex-wrap bg-white dark:bg-slate-900 p-1.5 rounded-2xl border border-slate-200 dark:border-slate-800 gap-1">
          {[
            { id: 'today', label: 'اليوم' },
            { id: 'week', label: 'أسبوعي' },
            { id: 'month', label: 'شهري' },
            { id: 'year', label: 'سنوي' },
            { id: 'all', label: 'الكل' },
          ].map((p) => (
            <button
              key={p.id}
              onClick={() => setPeriod(p.id as Period)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer transition-all ${
                period === p.id ? 'bg-emerald-600 text-white shadow' : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* 4 بطاقات KPI رئيسية */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-5">
          <div className="flex justify-between items-center text-xs font-bold text-slate-500 mb-2">
            <span>إجمالي المبيعات</span>
            <Receipt size={20} weight="duotone" className="text-teal-500" />
          </div>
          <div className="text-2xl font-extrabold">
            <AnimatedNumber value={metrics.totalSalesSyp} suffix="ل.س" />
          </div>
          <div className="text-xs text-slate-400 mt-1">
            ${metrics.totalSalesUsd.toFixed(2)} • {filteredInvoices.length} فاتورة
          </div>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }} className="bg-gradient-to-br from-emerald-600 to-teal-600 text-white rounded-3xl p-5 shadow-lg shadow-emerald-600/20">
          <div className="flex justify-between items-center text-xs font-bold opacity-90 mb-2">
            <span>الربح المقبوض (الحقيقي بإيدك)</span>
            <TrendUp size={20} weight="bold" />
          </div>
          <div className={`text-2xl font-extrabold ${blurClass}`}>
            <AnimatedNumber value={metrics.realizedProfitUsd} prefix="$" decimals={2} />
          </div>
          <div className={`text-xs text-emerald-100 mt-1 ${blurClass}`}>
            ≈ {formatSyp(metrics.realizedProfitUsd * rate)}
          </div>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="bg-white dark:bg-slate-900 border border-amber-500/35 rounded-3xl p-5">
          <div className="flex justify-between items-center text-xs font-bold text-amber-600 dark:text-amber-400 mb-2">
            <span>ربح معلّق بالديون حالياً</span>
            <Hourglass size={20} weight="duotone" />
          </div>
          <div className={`text-2xl font-extrabold text-amber-600 dark:text-amber-400 ${blurClass}`}>
            <AnimatedNumber value={metrics.livePendingProfitUsd} prefix="$" decimals={2} />
          </div>
          <div className="text-[11px] text-slate-400 mt-1">ينزل للربح الحقيقي فور سداد الزباين</div>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }} className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-5">
          <div className="flex justify-between items-center text-xs font-bold text-slate-500 mb-2">
            <span>فروقات الجرد والتوالف</span>
            <WarningCircle size={20} weight="duotone" className="text-rose-500" />
          </div>
          <div className={`text-2xl font-extrabold ${metrics.adjNetUsd < 0 ? 'text-rose-500' : 'text-emerald-600'}`}>
            ${metrics.adjNetUsd.toFixed(2)}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">{filteredAdj.length} حركة تعديل/تالف</div>
        </motion.div>
      </div>

      {/* تفصيل الداخل لكل صندوق خلال الفترة */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-5 space-y-4">
        <h3 className="font-extrabold text-sm">تفصيل السيولة الداخلة حسب الصندوق خلال الفترة</h3>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-2xl bg-emerald-500/10 space-y-1">
            <div className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
              <Money size={16} weight="duotone" /> كاش ليرة جديدة
            </div>
            <div className="text-lg font-extrabold">{formatSyp(metrics.cashSypIn)}</div>
          </div>
          <div className="p-3.5 rounded-2xl bg-indigo-500/10 space-y-1">
            <div className="text-[11px] font-bold text-indigo-700 dark:text-indigo-300 flex items-center gap-1.5">
              <ShamCashIcon size={18} /> وارد شام كاش
            </div>
            <div className="text-lg font-extrabold text-indigo-600 dark:text-indigo-300">{formatSyp(metrics.shamSypIn)}</div>
          </div>
          <div className="p-3.5 rounded-2xl bg-teal-500/10 space-y-1">
            <div className="text-[11px] font-bold text-teal-700 dark:text-teal-300 flex items-center gap-1.5">
              <CurrencyDollar size={16} weight="duotone" /> كاش دولار
            </div>
            <div className="text-lg font-extrabold">${metrics.cashUsdIn.toFixed(2)}</div>
          </div>
          <div className="p-3.5 rounded-2xl bg-rose-500/10 space-y-1">
            <div className="text-[11px] font-bold text-rose-700 dark:text-rose-300 flex items-center gap-1.5">
              <Wallet size={16} weight="duotone" /> مبيعات عالدين
            </div>
            <div className="text-lg font-extrabold text-rose-600 dark:text-rose-400">{formatSyp(metrics.debtSalesSyp)}</div>
          </div>
        </div>
      </div>

      {/* جرد رأس مال المستودع + أكثر المواد مبيعاً */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-5 space-y-4">
          <h3 className="font-extrabold text-sm flex items-center gap-2">
            <Storefront size={20} weight="duotone" className="text-indigo-500" /> جرد وقيمة البضاعة الموجودة بالمستودع الآن
          </h3>
          <div className="grid grid-cols-2 gap-3">
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800">
              <div className="text-[11px] text-slate-400">رأس المال (بسعر التكلفة)</div>
              <div className={`text-xl font-extrabold mt-1 ${blurClass}`}>${metrics.stockCostUsd.toFixed(2)}</div>
              <div className={`text-[11px] text-slate-500 ${blurClass}`}>{formatSyp(metrics.stockCostUsd * rate)}</div>
            </div>
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800">
              <div className="text-[11px] text-slate-400">القيمة بسعر المبيع</div>
              <div className="text-xl font-extrabold text-emerald-600 mt-1">${metrics.stockRetailUsd.toFixed(2)}</div>
              <div className="text-[11px] text-slate-500">{formatSyp(metrics.stockRetailUsd * rate)}</div>
            </div>
          </div>
          <div className="p-3.5 rounded-2xl bg-emerald-500/10 flex items-center justify-between text-xs font-bold">
            <span>الربح المتوقع من كامل المخزون ({metrics.totalStockQty} قطعة / {products.length} صنف):</span>
            <span className={`text-emerald-700 dark:text-emerald-300 text-sm font-extrabold ${blurClass}`}>
              ${metrics.stockExpectedProfitUsd.toFixed(2)}
            </span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-5 space-y-3">
          <h3 className="font-extrabold text-sm flex items-center gap-2">
            <Package size={20} weight="duotone" className="text-amber-500" /> أكثر المواد مبيعاً خلال الفترة
          </h3>
          {metrics.topProducts.length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-400">لا توجد مبيعات مسجلة في هذه الفترة بعد</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {metrics.topProducts.map((item, idx) => (
                <div key={item.name} className="py-2.5 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2.5">
                    <span className="w-6 h-6 rounded-lg bg-emerald-500/15 text-emerald-600 font-extrabold flex items-center justify-center">
                      {idx + 1}
                    </span>
                    <span className="font-bold">{item.name}</span>
                  </div>
                  <div className="text-left">
                    <span className="font-extrabold text-emerald-600">{item.qty} قطعة</span>
                    <span className="text-slate-400 mr-2">({formatSyp(item.revenueUsd * rate)})</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* سجل الفواتير المفصّل للفترة */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-5 space-y-3">
        <h3 className="font-extrabold text-sm">سجل فواتير الفترة ({filteredInvoices.length})</h3>
        {filteredInvoices.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-400">لا توجد فواتير مسجلة خلال هذه الفترة</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-72 overflow-y-auto">
            {filteredInvoices.map((inv) => {
              const realP = inv.realizedProfitUsd ?? (inv.paidDebtSyp > 0 ? 0 : inv.profitUsd);
              const pendP = inv.pendingProfitUsd ?? 0;
              return (
                <div key={inv.id} className="py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <div className="font-extrabold">
                      {inv.id} • {inv.timestamp} {inv.customerName ? `• ${inv.customerName}` : ''}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {inv.items.map((i) => `${i.name} ×${i.qty}`).join('، ')}
                    </div>
                  </div>
                  <div className="text-left">
                    <div className="font-extrabold">{formatSyp(inv.totalSyp)}</div>
                    <div className={`text-[11px] ${blurClass}`}>
                      <span className="text-emerald-600 font-bold">ربح مقبوض: ${realP.toFixed(2)}</span>
                      {pendP > 0 && <span className="text-amber-500 font-bold mr-2">• معلّق: ${pendP.toFixed(2)}</span>}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}