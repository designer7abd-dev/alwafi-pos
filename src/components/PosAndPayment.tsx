import { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Camera,
  CheckCircle,
  Copy,
  CurrencyDollar,
  MagnifyingGlass,
  Minus,
  Money,
  Notebook,
  Pause,
  Play,
  Plus,
  Printer,
  QrCode,
  Receipt,
  Scales,
  ShoppingCart,
  Sparkle,
  Trash,
  UserPlus,
  WhatsappLogo,
  X,
} from '@phosphor-icons/react';
import type { CartItem, DebtParty, HeldCart, Product, ShopSettings } from '../types';
import { AnimatedNumber, ShamCashIcon } from './WafiIcons';
import { BarcodeScannerModal } from './BarcodeScannerModal';

interface PosProps {
  products: Product[];
  customers: DebtParty[];
  heldCarts: HeldCart[];
  settings: ShopSettings;
  privacyMode: boolean;
  onCompleteSale: (payload: {
    items: CartItem[];
    paidCashSyp: number;
    paidCashUsd: number;
    paidShamCashSyp: number;
    paidDebtSyp: number;
    customerId?: string;
    shamCashRef?: string;
  }) => string;
  onQuickAddCustomer: (name: string, phone: string) => string;
  onHoldCart: (items: CartItem[]) => void;
  onPopHeldCart: (id: string) => CartItem[] | null;
  onToast: (msg: string) => void;
}

interface CompletedReceipt {
  id: string;
  date: string;
  items: CartItem[];
  totalSyp: number;
  totalUsd: number;
  paidCashSyp: number;
  paidCashUsd: number;
  paidShamCashSyp: number;
  paidDebtSyp: number;
  customerName?: string;
  shamCashRef?: string;
}

function isWeightUnit(unit: string): boolean {
  const u = (unit || '').toLowerCase();
  return u.includes('كيلو') || u.includes('كغ') || u.includes('غرام') || u.includes('غ') || u.includes('لتر') || u.includes('متر');
}

function formatQty(q: number): string {
  return Number.isInteger(q) ? String(q) : q.toFixed(3).replace(/\.?0+$/, '');
}

export function PosView({
  products,
  customers,
  heldCarts,
  settings,
  privacyMode,
  onCompleteSale,
  onQuickAddCustomer,
  onHoldCart,
  onPopHeldCart,
  onToast,
}: PosProps) {
  const [query, setQuery] = useState('');
  const [activeCat, setActiveCat] = useState('الكل');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [payOpen, setPayOpen] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);

  // نافذة البيع بالوزن / التجزئة / الفرط
  const [weightProduct, setWeightProduct] = useState<Product | null>(null);
  const [weightMode, setWeightMode] = useState<'byWeight' | 'byAmount'>('byWeight');
  const [weightInput, setWeightInput] = useState('0.5');
  const [amountInput, setAmountInput] = useState('');

  // نافذة الفاتورة النهائية الاحترافية (طباعة حرارية / PDF / واتساب)
  const [receipt, setReceipt] = useState<CompletedReceipt | null>(null);

  const [payTab, setPayTab] = useState<'cash' | 'sham' | 'debt' | 'split'>('cash');
  const [givenCashSyp, setGivenCashSyp] = useState<number>(0);
  const [cardFlipped, setCardFlipped] = useState(false);
  const [shamRef, setShamRef] = useState('');

  const [debtDownCash, setDebtDownCash] = useState<number>(0);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [newCustName, setNewCustName] = useState('');
  const [newCustPhone, setNewCustPhone] = useState('');
  const [modalError, setModalError] = useState<string | null>(null);

  const [splitCashSyp, setSplitCashSyp] = useState<number>(0);
  const [splitCashUsd, setSplitCashUsd] = useState<number>(0);
  const [splitShamSyp, setSplitShamSyp] = useState<number>(0);
  const [splitDebtSyp, setSplitDebtSyp] = useState<number>(0);

  const rate = settings.exchangeRate || 115;
  const formatSyp = (n: number) => `${Math.round(n).toLocaleString('en-US')} ل.س`;

  const categories = useMemo(
    () => ['الكل', 'سريع ⚡', ...Array.from(new Set(products.map((p) => p.category)))],
    [products]
  );

  const filtered = useMemo(() => {
    return products.filter((p) => {
      const matchSearch =
        !query.trim() ||
        p.name.toLowerCase().includes(query.toLowerCase()) ||
        p.barcode.includes(query.trim());
      if (!matchSearch) return false;
      if (activeCat === 'الكل') return true;
      if (activeCat === 'سريع ⚡') return Boolean(p.quickTap);
      return p.category === activeCat;
    });
  }, [products, query, activeCat]);

  const addToCart = (product: Product, customQty = 1) => {
    if (product.stock <= 0) {
      onToast(`انتبه: ${product.name} نفد من المستودع!`);
      return false;
    }
    const cleanQty = Number(customQty.toFixed(3));
    if (cleanQty <= 0) return false;

    setCart((prev) => {
      const found = prev.find((i) => i.product.id === product.id);
      if (found) {
        return prev.map((i) =>
          i.product.id === product.id
            ? { ...i, qty: Number((i.qty + cleanQty).toFixed(3)) }
            : i
        );
      }
      return [...prev, { product, qty: cleanQty }];
    });
    return true;
  };

  const openWeightModal = (product: Product) => {
    setWeightProduct(product);
    setWeightMode('byWeight');
    setWeightInput('0.5');
    setAmountInput(String(Math.round(product.priceUsd * rate * 0.5)));
  };

  const confirmWeightAdd = () => {
    if (!weightProduct) return;
    const unitPriceSyp = weightProduct.priceUsd * rate;
    let qtyToAdd = 0;

    if (weightMode === 'byWeight') {
      qtyToAdd = Number(weightInput) || 0;
    } else {
      const desiredSyp = Number(amountInput) || 0;
      qtyToAdd = unitPriceSyp > 0 ? desiredSyp / unitPriceSyp : 0;
    }

    qtyToAdd = Number(qtyToAdd.toFixed(3));
    if (qtyToAdd <= 0) {
      onToast('أدخل وزناً أو مبلغاً صحيحاً أكبر من صفر');
      return;
    }

    if (addToCart(weightProduct, qtyToAdd)) {
      onToast(
        `أُضيف ${formatQty(qtyToAdd)} ${weightProduct.unit} من ${weightProduct.name} (${formatSyp(
          qtyToAdd * unitPriceSyp
        )})`
      );
      setWeightProduct(null);
    }
  };

  const handleBarcodeEnter = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && query.trim()) {
      const exact = products.find((p) => p.barcode === query.trim());
      if (exact) {
        if (addToCart(exact)) {
          setQuery('');
          onToast(`تمت إضافة ${exact.name} عبر الباركود`);
        }
      }
    }
  };

  const handleCameraScan = (code: string) => {
    const exact = products.find((p) => p.barcode === code);
    if (!exact) {
      return { ok: false, label: `الباركود (${code}) غير مسجل في المستودع بعد` };
    }
    if (exact.stock <= 0) {
      return { ok: false, label: `${exact.name} نفد من المستودع!` };
    }
    addToCart(exact);
    return {
      ok: true,
      label: `أُضيف للسلة: ${exact.name} (${formatSyp(exact.priceUsd * rate)})`,
    };
  };

  const updateQty = (id: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((i) =>
          i.product.id === id ? { ...i, qty: Number((i.qty + delta).toFixed(3)) } : i
        )
        .filter((i) => i.qty > 0)
    );
  };

  const totalUsd = cart.reduce((s, i) => s + i.product.priceUsd * i.qty, 0);
  const totalSyp = Math.round(totalUsd * rate);
  const profitUsd = cart.reduce((s, i) => s + (i.product.priceUsd - i.product.costUsd) * i.qty, 0);

  const openPaymentModal = (initialTab: 'cash' | 'sham' | 'debt' | 'split' = 'cash') => {
    if (!cart.length) return;
    setPayTab(initialTab);
    setModalError(null);
    setQuickAddOpen(false);
    setGivenCashSyp(totalSyp);
    setCardFlipped(initialTab === 'sham');
    setDebtDownCash(0);
    setSplitCashSyp(0);
    setSplitShamSyp(0);
    setSplitCashUsd(0);
    setSplitDebtSyp(0);
    setSelectedCustomerId(customers[0]?.id || '');
    setShamRef('');
    setPayOpen(true);
  };

  const handleCreateQuickCustomer = () => {
    if (!newCustName.trim()) {
      setModalError('اكتب اسم الزبون أولاً');
      return;
    }
    const newId = onQuickAddCustomer(newCustName.trim(), newCustPhone.trim());
    setSelectedCustomerId(newId);
    setNewCustName('');
    setNewCustPhone('');
    setQuickAddOpen(false);
    setModalError(null);
    onToast('تمت إضافة الزبون واختياره فوراً');
  };

  const debtAmountToRecord = Math.max(0, totalSyp - debtDownCash);
  const splitCoveredSyp =
    splitCashSyp + Math.round(splitCashUsd * rate) + splitShamSyp + splitDebtSyp;
  const splitRemainingSyp = totalSyp - splitCoveredSyp;
  const selectedCustomer = customers.find((c) => c.id === selectedCustomerId);

  const activeDebtPart =
    payTab === 'debt' ? debtAmountToRecord : payTab === 'split' ? splitDebtSyp : 0;
  const willExceedLimit =
    selectedCustomer &&
    activeDebtPart > 0 &&
    selectedCustomer.balanceSyp + activeDebtPart > selectedCustomer.creditLimitSyp;

  const confirmCheckout = () => {
    if (!cart.length) return;
    setModalError(null);

    let payload = {
      items: cart,
      paidCashSyp: 0,
      paidCashUsd: 0,
      paidShamCashSyp: 0,
      paidDebtSyp: 0,
      customerId: undefined as string | undefined,
      shamCashRef: shamRef || undefined,
    };

    if (payTab === 'cash') {
      payload.paidCashSyp = totalSyp;
    } else if (payTab === 'sham') {
      payload.paidShamCashSyp = totalSyp;
    } else if (payTab === 'debt') {
      if (!selectedCustomerId) {
        setModalError('لازم تختار اسم الزبون أو تضغط "+ زبون جديد" قبل تسجيل الدين!');
        return;
      }
      payload.paidCashSyp = Math.min(totalSyp, Math.max(0, debtDownCash));
      payload.paidDebtSyp = debtAmountToRecord;
      payload.customerId = selectedCustomerId;
    } else {
      if (splitCoveredSyp < totalSyp - 2) {
        setModalError(
          `باقي ${formatSyp(totalSyp - splitCoveredSyp)} غير موزعة — وزّع كامل المبلغ أولاً`
        );
        return;
      }
      if (splitDebtSyp > 0 && !selectedCustomerId) {
        setModalError('اختر اسم الزبون أو أضف زبوناً جديداً لتسجيل جزء الدين');
        return;
      }
      payload = {
        ...payload,
        paidCashSyp: splitCashSyp,
        paidCashUsd: splitCashUsd,
        paidShamCashSyp: splitShamSyp,
        paidDebtSyp: splitDebtSyp,
        customerId: splitDebtSyp > 0 ? selectedCustomerId : undefined,
      };
    }

    const soldItems = [...cart];
    const invId = onCompleteSale(payload);

    // حفظ الفاتورة لفتح الإيصال الاحترافي القابل للطباعة وPDF فوراً
    setReceipt({
      id: invId,
      date: new Date().toLocaleString('ar-SY'),
      items: soldItems,
      totalSyp,
      totalUsd,
      paidCashSyp: payload.paidCashSyp,
      paidCashUsd: payload.paidCashUsd,
      paidShamCashSyp: payload.paidShamCashSyp,
      paidDebtSyp: payload.paidDebtSyp,
      customerName: payload.customerId ? selectedCustomer?.name : undefined,
      shamCashRef: payload.shamCashRef,
    });

    setCart([]);
    setPayOpen(false);
    onToast(`تم تثبيت الفاتورة ${invId} بنجاح`);
  };

  const printThermalReceipt = (r: CompletedReceipt) => {
    const rowsHtml = r.items
      .map((i) => {
        const lineSyp = Math.round(i.product.priceUsd * i.qty * rate);
        return `
          <tr>
            <td style="text-align:right;padding:6px 2px;border-bottom:1px dashed #cbd5e1;">${i.product.name}</td>
            <td style="text-align:center;padding:6px 2px;border-bottom:1px dashed #cbd5e1;">${formatQty(i.qty)} ${i.product.unit}</td>
            <td style="text-align:left;padding:6px 2px;border-bottom:1px dashed #cbd5e1;font-weight:bold;">${lineSyp.toLocaleString('en-US')}</td>
          </tr>
        `;
      })
      .join('');

    const paymentsHtml = [
      r.paidCashSyp > 0 ? `<div>كاش (ل.س): <strong>${formatSyp(r.paidCashSyp)}</strong></div>` : '',
      r.paidCashUsd > 0 ? `<div>كاش ($): <strong>$${r.paidCashUsd.toFixed(2)}</strong></div>` : '',
      r.paidShamCashSyp > 0 ? `<div>شام كاش: <strong>${formatSyp(r.paidShamCashSyp)}</strong></div>` : '',
      r.paidDebtSyp > 0 ? `<div>على الدين (${r.customerName || 'زبون'}): <strong>${formatSyp(r.paidDebtSyp)}</strong></div>` : '',
    ]
      .filter(Boolean)
      .join('');

    const html = `
      <!doctype html>
      <html lang="ar" dir="rtl">
      <head>
        <meta charset="utf-8" />
        <title>فاتورة ${r.id}</title>
        <style>
          @page { size: 80mm auto; margin: 4mm; }
          body {
            font-family: 'Segoe UI', Tahoma, Arial, sans-serif;
            width: 72mm;
            margin: 0 auto;
            color: #0f172a;
            font-size: 12px;
            line-height: 1.5;
          }
          .center { text-align: center; }
          .shop { font-size: 18px; font-weight: 800; margin: 0; }
          .muted { color: #475569; font-size: 11px; }
          .divider { border-top: 1px dashed #64748b; margin: 8px 0; }
          table { width: 100%; border-collapse: collapse; margin: 6px 0; font-size: 11.5px; }
          th { border-bottom: 1.5px solid #0f172a; padding: 5px 2px; font-size: 11px; }
          .total {
            background: #f1f5f9;
            padding: 8px;
            border-radius: 6px;
            display: flex;
            justify-content: space-between;
            font-size: 15px;
            font-weight: 800;
            margin-top: 6px;
          }
          .footer { text-align: center; margin-top: 10px; font-size: 10.5px; color: #475569; }
        </style>
      </head>
      <body>
        <div class="center">
          <p class="shop">${settings.shopName}</p>
          ${settings.phone ? `<div class="muted" dir="ltr">${settings.phone}</div>` : ''}
          <div class="muted">فاتورة بيع • ${r.id}</div>
          <div class="muted">${r.date}</div>
        </div>
        <div class="divider"></div>
        <table>
          <thead>
            <tr>
              <th style="text-align:right;">المادة</th>
              <th style="text-align:center;">الكمية</th>
              <th style="text-align:left;">السعر ل.س</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
        <div class="total">
          <span>الإجمالي</span>
          <span>${formatSyp(r.totalSyp)}</span>
        </div>
        <div class="muted" style="text-align:left;margin-top:2px;" dir="ltr">≈ $${r.totalUsd.toFixed(2)}</div>
        <div class="divider"></div>
        <div style="font-size:11px;line-height:1.7;">${paymentsHtml}</div>
        <div class="divider"></div>
        <div class="footer">
          شكراً لتسوقكم من ${settings.shopName} 🌷<br/>
          صادرة عبر نظام «الوافي» لإدارة المبيعات
        </div>
        <script>window.onload = function() { window.print(); };</script>
      </body>
      </html>
    `;

    const win = window.open('', '_blank', 'width=360,height=640');
    if (win) {
      win.document.open();
      win.document.write(html);
      win.document.close();
    } else {
      onToast('تعذر فتح نافذة الطباعة — تأكد من السماح بالنوافذ المنبثقة');
    }
  };

  const sendWhatsAppReceipt = (r: CompletedReceipt) => {
    const lines = r.items
      .map(
        (i) =>
          `• ${i.product.name} (${formatQty(i.qty)} ${i.product.unit}) = ${formatSyp(
            i.product.priceUsd * i.qty * rate
          )}`
      )
      .join('\n');
    const msg = `🧾 *فاتورة من ${settings.shopName}*\nرقم الفاتورة: ${r.id}\nالتاريخ: ${r.date}\n━━━━━━━━━━━━\n${lines}\n━━━━━━━━━━━━\n💰 *الإجمالي:* ${formatSyp(
      r.totalSyp
    )}\n${r.customerName ? `الزبون: ${r.customerName}\n` : ''}\nشكراً لتعاملكم معنا • نظام الوافي`;
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');
  };

  const sendWhatsAppDraft = () => {
    if (!cart.length) return;
    const lines = cart
      .map(
        (i) =>
          `• ${i.product.name} (${formatQty(i.qty)} ${i.product.unit}) = ${formatSyp(
            i.product.priceUsd * i.qty * rate
          )}`
      )
      .join('\n');
    const msg = `🧾 *فاتورة من ${settings.shopName}*\n${lines}\n\n💰 *الإجمالي:* ${formatSyp(
      totalSyp
    )}\n\n✨ صدرت عبر نظام الوافي الذكي`;
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');
  };

  const renderCustomerPicker = () => (
    <div className="space-y-2.5 p-3.5 rounded-2xl bg-rose-500/5 border border-rose-500/25">
      <div className="flex items-center justify-between">
        <label className="text-xs font-extrabold text-rose-600 dark:text-rose-400">
          الزبون المسجل عليه الدين*:
        </label>
        <button
          type="button"
          onClick={() => setQuickAddOpen(!quickAddOpen)}
          className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
        >
          <UserPlus size={14} weight="bold" /> {quickAddOpen ? 'إلغاء' : '+ زبون جديد'}
        </button>
      </div>

      {quickAddOpen ? (
        <div className="space-y-2 pt-1">
          <input
            value={newCustName}
            onChange={(e) => setNewCustName(e.target.value)}
            placeholder="اسم الزبون الجديد*"
            className="w-full p-2.5 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-bold"
          />
          <input
            value={newCustPhone}
            onChange={(e) => setNewCustPhone(e.target.value)}
            placeholder="رقم الواتساب (اختياري - 963...)"
            dir="ltr"
            className="w-full p-2.5 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-left"
          />
          <button
            type="button"
            onClick={handleCreateQuickCustomer}
            className="w-full py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold cursor-pointer"
          >
            حفظ واختيار الزبون فوراً
          </button>
        </div>
      ) : (
        <select
          value={selectedCustomerId}
          onChange={(e) => {
            setSelectedCustomerId(e.target.value);
            setModalError(null);
          }}
          className="w-full p-3 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-bold"
        >
          {customers.length === 0 && (
            <option value="">— لا يوجد زبائن بعد، اضغط "+ زبون جديد" بالأعلى —</option>
          )}
          {customers.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} (عليه حالياً: {formatSyp(c.balanceSyp)})
            </option>
          ))}
        </select>
      )}

      {willExceedLimit && (
        <p className="text-[11px] font-bold text-rose-500 flex items-center gap-1">
          <Sparkle size={14} /> تنبيه حماية: هذا المبلغ سيتجاوز سقف الدين لـ {selectedCustomer?.name}!
        </p>
      )}
    </div>
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      <div className="lg:col-span-8 space-y-4">
        {/* شريط البحث + زر كاميرا الباركود */}
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="flex gap-2 flex-1">
            <div className="relative flex-1">
              <MagnifyingGlass
                size={20}
                weight="duotone"
                className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={handleBarcodeEnter}
                placeholder="ابحث باسم المادة أو امسح الباركود..."
                className="w-full pr-12 pl-4 py-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 focus:border-emerald-500 focus:outline-none shadow-sm text-sm font-medium"
              />
            </div>

            <motion.button
              whileTap={{ scale: 0.94 }}
              type="button"
              onClick={() => setScannerOpen(true)}
              className="px-4 py-3.5 rounded-2xl bg-gradient-to-l from-emerald-600 to-teal-500 text-white font-bold text-xs flex items-center gap-2 shadow-md shadow-emerald-600/20 shrink-0 cursor-pointer"
              title="فتح كاميرا مسح الباركود"
            >
              <Camera size={20} weight="duotone" />
              <span className="hidden sm:inline">مسح باركود</span>
            </motion.button>
          </div>

          {heldCarts.length > 0 && (
            <div className="flex items-center gap-2 overflow-x-auto">
              {heldCarts.map((h) => (
                <motion.button
                  whileTap={{ scale: 0.95 }}
                  key={h.id}
                  onClick={() => {
                    const restored = onPopHeldCart(h.id);
                    if (restored) {
                      setCart(restored);
                      onToast(`تم استرجاع ${h.label}`);
                    }
                  }}
                  className="shrink-0 flex items-center gap-2 px-3.5 py-3 rounded-2xl bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 text-xs font-bold cursor-pointer"
                >
                  <Play size={16} weight="fill" />
                  {h.label} ({h.items.length})
                </motion.button>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {categories.map((cat) => {
            const active = activeCat === cat;
            return (
              <button
                key={cat}
                onClick={() => setActiveCat(cat)}
                className={`relative shrink-0 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  active
                    ? 'text-white'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-200/80 dark:border-slate-800'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="posCatPill"
                    className="absolute inset-0 bg-gradient-to-l from-emerald-600 to-teal-500 rounded-xl shadow-md shadow-emerald-500/20"
                    transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                  />
                )}
                <span className="relative z-10">{cat}</span>
              </button>
            );
          })}
        </div>

        {filtered.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 rounded-3xl p-12 text-center space-y-2">
            <p className="font-bold text-sm">لا توجد بضاعة معروضة بعد</p>
            <p className="text-xs text-slate-400">
              أضف موادك من «المستودع» أو حمّل البيانات التجريبية من «النبض».
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
            {filtered.map((p) => {
              const isLow = p.stock <= p.minStock;
              const inCart = cart.find((i) => i.product.id === p.id);
              const priceSyp = Math.round(p.priceUsd * rate);
              const byWeight = isWeightUnit(p.unit);
              return (
                <motion.div
                  key={p.id}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => (byWeight ? openWeightModal(p) : addToCart(p))}
                  className={`relative text-right p-4 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between gap-3 ${
                    inCart
                      ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-500 shadow-md'
                      : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 hover:border-emerald-500/50 shadow-sm'
                  }`}
                >
                  {inCart && (
                    <span className="absolute -top-2 -left-2 px-2 min-w-7 h-7 rounded-full bg-emerald-600 text-white text-[11px] font-bold flex items-center justify-center shadow-lg">
                      {formatQty(inCart.qty)}
                    </span>
                  )}

                  <div>
                    <div className="flex items-center justify-between gap-1 mb-1.5">
                      <span className="text-[11px] font-semibold text-slate-400">{p.category}</span>
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                          isLow
                            ? 'bg-rose-500/15 text-rose-500'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        باقي {formatQty(p.stock)} {p.unit}
                      </span>
                    </div>
                    <h3 className="font-bold text-sm leading-snug">{p.name}</h3>
                  </div>

                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 flex items-end justify-between w-full gap-1">
                    <div>
                      <div className="text-base font-extrabold text-emerald-600 dark:text-emerald-400 leading-tight">
                        {formatSyp(priceSyp)}
                        <span className="text-[10px] font-semibold text-slate-400 mr-1">/{p.unit}</span>
                      </div>
                      <div className="text-[10px] text-slate-400" dir="ltr">
                        ≈ ${p.priceUsd.toFixed(2)}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openWeightModal(p);
                      }}
                      title="بيع بالوزن أو حسب المبلغ (فرط)"
                      className="px-2 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-300 text-[10px] font-extrabold flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      <Scales size={14} weight="duotone" /> فرط
                    </button>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>

      {/* سلة الكاشير */}
      <aside className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-5 shadow-xl shadow-slate-200/40 dark:shadow-none sticky top-24">
        <div className="flex items-center justify-between pb-3.5 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-600 flex items-center justify-center">
              <ShoppingCart size={20} weight="duotone" />
            </div>
            <div>
              <h2 className="font-bold text-sm">سلة الكاشير</h2>
              <p className="text-[11px] text-slate-400">{cart.length} أصناف</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {cart.length > 0 && (
              <>
                <button
                  onClick={() => {
                    onHoldCart(cart);
                    setCart([]);
                    onToast('تم تعليق الفاتورة');
                  }}
                  title="تعليق الفاتورة"
                  className="p-2 rounded-xl bg-amber-500/15 text-amber-600 cursor-pointer"
                >
                  <Pause size={17} weight="bold" />
                </button>
                <button
                  onClick={() => setCart([])}
                  title="تفريغ السلة"
                  className="p-2 rounded-xl bg-rose-500/10 text-rose-500 cursor-pointer"
                >
                  <Trash size={17} weight="duotone" />
                </button>
              </>
            )}
          </div>
        </div>

        <div className="my-3 max-h-64 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/70">
          {cart.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <Receipt size={38} weight="duotone" className="mx-auto text-slate-300 dark:text-slate-700" />
              <p className="text-xs text-slate-400">اضغط على أي صنف أو زر «فرط» أو امسح بالكاميرا</p>
            </div>
          ) : (
            cart.map((item) => {
              const step = isWeightUnit(item.product.unit) ? 0.25 : 1;
              return (
                <div key={item.product.id} className="py-3 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-bold text-xs truncate">{item.product.name}</div>
                    <div className="text-[11px] text-emerald-600 font-semibold mt-0.5">
                      {formatSyp(item.product.priceUsd * item.qty * rate)}
                      <span className="text-slate-400 font-normal mr-1">
                        ({formatQty(item.qty)} {item.product.unit})
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl shrink-0">
                    <button
                      onClick={() => updateQty(item.product.id, step)}
                      className="w-7 h-7 rounded-lg bg-white dark:bg-slate-700 flex items-center justify-center cursor-pointer"
                    >
                      <Plus size={13} weight="bold" />
                    </button>
                    <span className="min-w-9 text-center text-[11px] font-bold">
                      {formatQty(item.qty)}
                    </span>
                    <button
                      onClick={() => updateQty(item.product.id, -step)}
                      className="w-7 h-7 rounded-lg bg-white dark:bg-slate-700 flex items-center justify-center cursor-pointer"
                    >
                      <Minus size={13} weight="bold" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="pt-3.5 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>صافي ربح الفاتورة (محمي):</span>
            <span className={`font-bold text-emerald-600 ${privacyMode ? 'privacy-glass' : 'privacy-clear'}`}>
              {formatSyp(profitUsd * rate)}{' '}
              <span className="text-[10px] text-slate-400">(${profitUsd.toFixed(2)})</span>
            </span>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800 flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">المجموع المطلوب</span>
            <div className="text-left">
              <div className="text-xl font-extrabold text-emerald-600 dark:text-emerald-400">
                <AnimatedNumber value={totalSyp} suffix="ل.س" />
              </div>
              <div className="text-[10px] text-slate-400" dir="ltr">
                ≈ ${totalUsd.toFixed(2)}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              disabled={!cart.length}
              onClick={() => openPaymentModal('cash')}
              className="py-3 rounded-2xl bg-gradient-to-l from-emerald-600 to-teal-500 disabled:opacity-40 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-md cursor-pointer"
            >
              <Money size={18} weight="duotone" /> دفع كاش
            </button>
            <button
              disabled={!cart.length}
              onClick={() => openPaymentModal('sham')}
              className="py-3 rounded-2xl bg-gradient-to-l from-indigo-600 to-sky-500 disabled:opacity-40 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-md cursor-pointer"
            >
              <QrCode size={18} weight="duotone" /> شام كاش
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              disabled={!cart.length}
              onClick={() => openPaymentModal('debt')}
              className="py-2.5 rounded-2xl bg-rose-600 hover:bg-rose-500 disabled:opacity-40 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Notebook size={17} weight="duotone" /> تسجيل على الدين
            </button>
            <button
              disabled={!cart.length}
              onClick={() => openPaymentModal('split')}
              className="py-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800 disabled:opacity-40 text-xs font-bold cursor-pointer"
            >
              دفع مقسّم
            </button>
          </div>

          <button
            disabled={!cart.length}
            onClick={sendWhatsAppDraft}
            className="w-full py-2.5 rounded-xl bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 disabled:opacity-40 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <WhatsappLogo size={16} weight="duotone" /> إرسال مسودة واتساب
          </button>
        </div>
      </aside>

      {/* نافذة البيع بالوزن أو المبلغ (فرط / تجزئة) */}
      <AnimatePresence>
        {weightProduct && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.94, y: 16 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.94, y: 16 }}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 max-w-sm w-full shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-600 flex items-center justify-center">
                    <Scales size={20} weight="duotone" />
                  </div>
                  <div>
                    <h3 className="font-extrabold text-sm">{weightProduct.name}</h3>
                    <p className="text-[11px] text-emerald-600 font-bold">
                      السعر: {formatSyp(weightProduct.priceUsd * rate)} لكل {weightProduct.unit}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setWeightProduct(null)}
                  className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-1.5 bg-slate-100 dark:bg-slate-950 p-1 rounded-2xl">
                <button
                  type="button"
                  onClick={() => setWeightMode('byWeight')}
                  className={`py-2 rounded-xl text-xs font-bold cursor-pointer ${
                    weightMode === 'byWeight'
                      ? 'bg-white dark:bg-slate-800 shadow text-slate-900 dark:text-white'
                      : 'text-slate-500'
                  }`}
                >
                  حسب الوزن / العدد
                </button>
                <button
                  type="button"
                  onClick={() => setWeightMode('byAmount')}
                  className={`py-2 rounded-xl text-xs font-bold cursor-pointer ${
                    weightMode === 'byAmount'
                      ? 'bg-white dark:bg-slate-800 shadow text-slate-900 dark:text-white'
                      : 'text-slate-500'
                  }`}
                >
                  حسب المبلغ (ل.س)
                </button>
              </div>

              {weightMode === 'byWeight' ? (
                <div className="space-y-3">
                  <input
                    type="number"
                    step="0.05"
                    value={weightInput}
                    onChange={(e) => setWeightInput(e.target.value)}
                    dir="ltr"
                    className="w-full p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-center text-xl font-extrabold"
                  />
                  <div className="flex flex-wrap gap-1.5 justify-center">
                    {[0.25, 0.5, 0.75, 1, 1.5, 2].map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => setWeightInput(String(q))}
                        className="px-3 py-1.5 rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-300 text-xs font-bold cursor-pointer"
                      >
                        {q} {weightProduct.unit}
                      </button>
                    ))}
                  </div>
                  <div className="p-3 rounded-2xl bg-emerald-500/10 text-center text-xs font-bold text-emerald-700 dark:text-emerald-300">
                    السعر المطلوب:{' '}
                    {formatSyp((Number(weightInput) || 0) * weightProduct.priceUsd * rate)}
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <input
                    type="number"
                    value={amountInput}
                    onChange={(e) => setAmountInput(e.target.value)}
                    placeholder="مثلاً: 200"
                    dir="ltr"
                    className="w-full p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-center text-xl font-extrabold"
                  />
                  <div className="flex flex-wrap gap-1.5 justify-center">
                    {[100, 150, 200, 300, 500].map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setAmountInput(String(amt))}
                        className="px-3 py-1.5 rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-bold cursor-pointer"
                      >
                        {amt} ل.س
                      </button>
                    ))}
                  </div>
                  <div className="p-3 rounded-2xl bg-amber-500/10 text-center text-xs font-bold text-amber-700 dark:text-amber-300">
                    الكمية المحسوبة:{' '}
                    {formatQty(
                      (Number(amountInput) || 0) / (weightProduct.priceUsd * rate || 1)
                    )}{' '}
                    {weightProduct.unit}
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={confirmWeightAdd}
                className="w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs cursor-pointer"
              >
                إضافة للسلة فوراً
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* نافذة الدفع */}
      <AnimatePresence>
        {payOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.92, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.94, y: 12 }}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 max-w-lg w-full shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-extrabold">إتمام البيع والدفع</h3>
                  <p className="text-xs text-slate-400">
                    إجمالي الفاتورة: <strong className="text-emerald-500">{formatSyp(totalSyp)}</strong>{' '}
                    (≈ ${totalUsd.toFixed(2)})
                  </p>
                </div>
                <button
                  onClick={() => setPayOpen(false)}
                  className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="grid grid-cols-4 gap-1 bg-slate-100 dark:bg-slate-950 p-1.5 rounded-2xl">
                {[
                  { id: 'cash', label: 'كاش' },
                  { id: 'sham', label: 'شام كاش' },
                  { id: 'debt', label: 'على الدين' },
                  { id: 'split', label: 'مقسّم' },
                ].map((t) => (
                  <button
                    key={t.id}
                    onClick={() => {
                      setPayTab(t.id as 'cash' | 'sham' | 'debt' | 'split');
                      setModalError(null);
                      if (t.id === 'sham') setCardFlipped(true);
                    }}
                    className={`py-2 rounded-xl text-xs font-bold cursor-pointer ${
                      payTab === t.id
                        ? t.id === 'debt'
                          ? 'bg-rose-600 text-white shadow'
                          : 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-500'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {payTab === 'cash' && (
                <div className="space-y-4">
                  <div>
                    <label className="text-xs font-bold text-slate-500 block mb-2">
                      المبلغ المستلم من الزبون (ليرة جديدة):
                    </label>
                    <input
                      type="number"
                      value={givenCashSyp}
                      onChange={(e) => setGivenCashSyp(Number(e.target.value) || 0)}
                      className="w-full p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-lg font-extrabold text-left"
                      dir="ltr"
                    />
                    <div className="flex flex-wrap gap-2 mt-2">
                      {[totalSyp, 100, 250, 500, 1000, 2000].map((bill, i) => (
                        <button
                          key={i}
                          onClick={() => setGivenCashSyp(bill)}
                          className="px-3 py-1.5 rounded-xl bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-xs font-bold cursor-pointer"
                        >
                          {i === 0 ? 'مطابق تماماً' : bill.toLocaleString('en-US')}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-between">
                    <span className="text-sm font-bold text-emerald-800 dark:text-emerald-300">
                      الباقي للزبون:
                    </span>
                    <span className="text-xl font-extrabold text-emerald-600">
                      {formatSyp(Math.max(0, givenCashSyp - totalSyp))}
                    </span>
                  </div>
                </div>
              )}

              {payTab === 'sham' && (
                <div className="space-y-4">
                  <div className="perspective-1000 w-full h-60">
                    <motion.div
                      animate={{ rotateY: cardFlipped ? 180 : 0 }}
                      transition={{ type: 'spring', stiffness: 180, damping: 18 }}
                      onClick={() => setCardFlipped(!cardFlipped)}
                      className="relative w-full h-full preserve-3d cursor-pointer"
                    >
                      <div className="absolute inset-0 backface-hidden rounded-3xl bg-gradient-to-br from-indigo-600 via-blue-600 to-cyan-500 p-6 text-white flex flex-col justify-between shadow-xl">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2.5">
                            <ShamCashIcon size={32} />
                            <div>
                              <div className="text-xs opacity-80">محفظة المحل المستقلة</div>
                              <div className="font-extrabold text-base">{settings.shopName}</div>
                            </div>
                          </div>
                          <span className="text-[11px] bg-white/20 px-3 py-1 rounded-full font-bold">
                            اضغط لـ QR
                          </span>
                        </div>
                        <div>
                          <div className="text-xs opacity-80 mb-1">المبلغ المطلوب تحويله</div>
                          <div className="text-3xl font-extrabold">{formatSyp(totalSyp)}</div>
                        </div>
                      </div>

                      <div className="absolute inset-0 backface-hidden rotate-y-180 rounded-3xl bg-white text-slate-900 border-2 border-indigo-500 p-4 flex flex-col items-center justify-between shadow-xl">
                        <div className="flex items-center justify-between w-full">
                          <span className="text-xs font-extrabold text-indigo-600 flex items-center gap-1.5">
                            <ShamCashIcon size={20} /> باركود شام كاش
                          </span>
                          <span className="text-xs font-extrabold bg-indigo-50 text-indigo-700 px-2.5 py-1 rounded-lg">
                            {formatSyp(totalSyp)}
                          </span>
                        </div>
                        {settings.shopShamCashQr ? (
                          <img
                            src={settings.shopShamCashQr}
                            alt="QR"
                            className="w-32 h-32 object-contain rounded-xl border p-1"
                          />
                        ) : (
                          <div className="w-32 h-32 rounded-2xl bg-slate-100 border-2 border-dashed border-indigo-300 flex flex-col items-center justify-center text-center p-2">
                            <QrCode size={46} weight="duotone" className="text-indigo-600" />
                            <span className="text-[10px] font-bold text-slate-500">
                              ارفع باركودك من "المحل"
                            </span>
                          </div>
                        )}
                        <div className="flex items-center gap-2 text-xs font-bold text-slate-600" dir="ltr">
                          <span>{settings.shopShamCashId || 'لم يُضف رقم الحساب بعد'}</span>
                          {settings.shopShamCashId && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                navigator.clipboard?.writeText(settings.shopShamCashId);
                                onToast('تم نسخ رقم الحساب');
                              }}
                              className="p-1 text-indigo-600"
                            >
                              <Copy size={14} />
                            </button>
                          )}
                        </div>
                      </div>
                    </motion.div>
                  </div>
                  <input
                    type="text"
                    value={shamRef}
                    onChange={(e) => setShamRef(e.target.value)}
                    placeholder="رقم العملية أو اسم المحوّل (اختياري)..."
                    className="w-full px-4 py-3 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-semibold"
                  />
                </div>
              )}

              {payTab === 'debt' && (
                <div className="space-y-4">
                  {renderCustomerPicker()}
                  <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2">
                    <label className="text-xs font-bold text-slate-500 block">
                      هل دفع الزبون جزء كاش الآن؟ (اتركها 0 إذا كامل الفاتورة دين)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={totalSyp}
                      value={debtDownCash}
                      onChange={(e) =>
                        setDebtDownCash(Math.min(totalSyp, Math.max(0, Number(e.target.value) || 0)))
                      }
                      className="w-full p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 font-extrabold text-sm"
                    />
                  </div>
                  <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/25 flex items-center justify-between">
                    <span className="text-xs font-extrabold text-rose-700 dark:text-rose-300">
                      المبلغ الذي سيسجّل على الدين:
                    </span>
                    <span className="text-xl font-extrabold text-rose-600 dark:text-rose-400">
                      {formatSyp(debtAmountToRecord)}
                    </span>
                  </div>
                </div>
              )}

              {payTab === 'split' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                      <div className="flex justify-between items-center mb-1">
                        <label className="text-[11px] font-bold text-emerald-600">كاش ليرة</label>
                        <button
                          type="button"
                          onClick={() => setSplitCashSyp(Math.max(0, splitCashSyp + splitRemainingSyp))}
                          className="text-[10px] text-emerald-600 underline cursor-pointer"
                        >
                          الباقي
                        </button>
                      </div>
                      <input
                        type="number"
                        value={splitCashSyp}
                        onChange={(e) => setSplitCashSyp(Number(e.target.value) || 0)}
                        className="w-full bg-transparent font-extrabold text-sm focus:outline-none"
                      />
                    </div>
                    <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                      <div className="flex justify-between items-center mb-1">
                        <label className="text-[11px] font-bold text-indigo-500">شام كاش (ل.س)</label>
                        <button
                          type="button"
                          onClick={() => setSplitShamSyp(Math.max(0, splitShamSyp + splitRemainingSyp))}
                          className="text-[10px] text-indigo-500 underline cursor-pointer"
                        >
                          الباقي
                        </button>
                      </div>
                      <input
                        type="number"
                        value={splitShamSyp}
                        onChange={(e) => setSplitShamSyp(Number(e.target.value) || 0)}
                        className="w-full bg-transparent font-extrabold text-sm focus:outline-none"
                      />
                    </div>
                    <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                      <label className="text-[11px] font-bold text-teal-600 flex items-center gap-1 mb-1">
                        <CurrencyDollar size={13} /> كاش دولار ($)
                      </label>
                      <input
                        type="number"
                        value={splitCashUsd}
                        onChange={(e) => setSplitCashUsd(Number(e.target.value) || 0)}
                        className="w-full bg-transparent font-extrabold text-sm focus:outline-none"
                      />
                    </div>
                    <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                      <div className="flex justify-between items-center mb-1">
                        <label className="text-[11px] font-bold text-rose-500">على الدين</label>
                        <button
                          type="button"
                          onClick={() => setSplitDebtSyp(Math.max(0, splitDebtSyp + splitRemainingSyp))}
                          className="text-[10px] text-rose-500 underline cursor-pointer"
                        >
                          الباقي
                        </button>
                      </div>
                      <input
                        type="number"
                        value={splitDebtSyp}
                        onChange={(e) => setSplitDebtSyp(Number(e.target.value) || 0)}
                        className="w-full bg-transparent font-extrabold text-sm focus:outline-none"
                      />
                    </div>
                  </div>
                  {splitDebtSyp > 0 && renderCustomerPicker()}
                  <div
                    className={`p-3 rounded-2xl text-xs font-bold flex items-center justify-between ${
                      splitRemainingSyp > 2
                        ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                        : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    }`}
                  >
                    <span>{splitRemainingSyp > 2 ? 'المتبقي للتوزيع:' : 'التوزيع مكتمل 100%'}</span>
                    <span>{formatSyp(Math.max(0, splitRemainingSyp))}</span>
                  </div>
                </div>
              )}

              {modalError && (
                <div className="p-3 rounded-2xl bg-rose-500/15 border border-rose-500/40 text-rose-600 dark:text-rose-300 text-xs font-bold">
                  {modalError}
                </div>
              )}

              <motion.button
                whileTap={{ scale: 0.98 }}
                onClick={confirmCheckout}
                className={`w-full py-3.5 rounded-2xl text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-lg cursor-pointer ${
                  payTab === 'debt'
                    ? 'bg-rose-600'
                    : payTab === 'sham'
                    ? 'bg-indigo-600'
                    : 'bg-gradient-to-l from-emerald-600 to-teal-500'
                }`}
              >
                <CheckCircle size={20} weight="fill" />
                {payTab === 'cash' && `تثبيت ${formatSyp(totalSyp)} كاش بالدرج`}
                {payTab === 'sham' && `تثبيت ${formatSyp(totalSyp)} على شام كاش`}
                {payTab === 'debt' &&
                  `تسجيل ${formatSyp(debtAmountToRecord)} على دين ${
                    selectedCustomer?.name || '(اختر زبوناً)'
                  }`}
                {payTab === 'split' && 'تثبيت الدفع المقسّم'}
              </motion.button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* نافذة الفاتورة الاحترافية بعد إتمام البيع (طباعة حرارية / PDF / واتساب) */}
      <AnimatePresence>
        {receipt && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[60] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.92, y: 18 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.92, y: 18 }}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 max-w-sm w-full shadow-2xl space-y-4"
            >
              <div className="text-center border-b border-dashed border-slate-300 dark:border-slate-700 pb-3">
                <div className="w-11 h-11 mx-auto mb-2 rounded-full bg-emerald-500/15 text-emerald-600 flex items-center justify-center">
                  <CheckCircle size={26} weight="fill" />
                </div>
                <h3 className="font-extrabold text-base">{settings.shopName}</h3>
                <p className="text-[11px] text-slate-400">
                  فاتورة {receipt.id} • {receipt.date}
                </p>
              </div>

              <div className="max-h-52 overflow-y-auto divide-y divide-dashed divide-slate-200 dark:divide-slate-800 text-xs">
                {receipt.items.map((item) => (
                  <div key={item.product.id} className="py-2 flex items-center justify-between gap-2">
                    <div>
                      <div className="font-bold">{item.product.name}</div>
                      <div className="text-[10.5px] text-slate-400">
                        {formatQty(item.qty)} {item.product.unit} × {formatSyp(item.product.priceUsd * rate)}
                      </div>
                    </div>
                    <span className="font-extrabold text-emerald-600 dark:text-emerald-400">
                      {formatSyp(item.product.priceUsd * item.qty * rate)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 space-y-1">
                <div className="flex items-center justify-between text-sm font-extrabold">
                  <span>الإجمالي</span>
                  <span className="text-emerald-600">{formatSyp(receipt.totalSyp)}</span>
                </div>
                <div className="text-[10.5px] text-slate-400 text-left" dir="ltr">
                  ≈ ${receipt.totalUsd.toFixed(2)}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => printThermalReceipt(receipt)}
                  className="py-3 rounded-2xl bg-slate-900 dark:bg-indigo-600 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Printer size={17} weight="duotone" /> طباعة / PDF
                </button>
                <button
                  type="button"
                  onClick={() => sendWhatsAppReceipt(receipt)}
                  className="py-3 rounded-2xl bg-emerald-600 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <WhatsappLogo size={17} weight="fill" /> واتساب
                </button>
              </div>

              <button
                type="button"
                onClick={() => setReceipt(null)}
                className="w-full py-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800 text-xs font-bold cursor-pointer"
              >
                إغلاق وبدء بيعة جديدة
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* نافذة كاميرا مسح الباركود بالكاشير (وضع مستمر) */}
      <AnimatePresence>
        {scannerOpen && (
          <BarcodeScannerModal
            title="مسح باركود البضائع للكاشير"
            continuous
            onScan={handleCameraScan}
            onClose={() => setScannerOpen(false)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}