import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  BillingCycle,
  CloudShopRecord,
  DebtParty,
  HeldCart,
  Invoice,
  Product,
  SafeTransaction,
  ShopSettings,
  StockAdjustment,
  SubscriptionPlan,
} from '../types';
import { supabase } from '../lib/supabase';

export interface WafiData {
  products: Product[];
  transactions: SafeTransaction[];
  invoices: Invoice[];
  debts: DebtParty[];
  heldCarts: HeldCart[];
  adjustments: StockAdjustment[];
  settings: ShopSettings;
}

const nowTime = () =>
  new Date().toLocaleTimeString('ar-SY', { hour: '2-digit', minute: '2-digit' });

const isTodayIso = (iso?: string) => {
  if (!iso) return true;
  const d = new Date(iso);
  const n = new Date();
  return d.getFullYear() === n.getFullYear() && d.getMonth() === n.getMonth() && d.getDate() === n.getDate();
};

function createCleanShopData(shop?: Partial<CloudShopRecord>): WafiData {
  const defaultExpiry = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  return {
    settings: {
      shopName: shop?.shop_name || 'ماركت جديد',
      ownerName: shop?.owner_name || 'المالك',
      phone: shop?.phone || '',
      exchangeRate: 115,
      shopShamCashId: '',
      shopShamCashQr: null,
      plan: shop?.plan || 'trial',
      billingCycle: shop?.billing_cycle || 'monthly',
      expiresAt: shop?.expires_at || defaultExpiry,
      trustUnlockUntil: shop?.trust_unlock_until || null,
      isSuspended: shop?.is_suspended || false,
    },
    products: [],
    transactions: [],
    invoices: [],
    debts: [],
    heldCarts: [],
    adjustments: [],
  };
}

export function useWafiStore(userId: string | null, cloudShop: CloudShopRecord | null) {
  const storageKey = userId ? `alwafi_shop_${userId}` : 'alwafi_guest_v2';

  const [state, setState] = useState<WafiData>(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) return JSON.parse(raw) as WafiData;
    } catch {
      // تجاهل
    }
    return createCleanShopData(cloudShop || undefined);
  });

  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'synced' | 'offline'>('idle');
  const syncTimer = useRef<number | null>(null);
  const initialHydrated = useRef(false);

  useEffect(() => {
    if (!userId || !cloudShop) return;
    let cancelled = false;

    async function hydrateFromCloud() {
      const localRaw = localStorage.getItem(storageKey);
      if (!localRaw) {
        setSyncStatus('syncing');
        const { data } = await supabase
          .from('shop_backups')
          .select('data_json, updated_at')
          .eq('owner_id', userId)
          .maybeSingle();

        if (!cancelled && data?.data_json && Object.keys(data.data_json).length > 0) {
          const restored = data.data_json as WafiData;
          setState({
            ...restored,
            settings: {
              ...restored.settings,
              shopName: cloudShop!.shop_name,
              ownerName: cloudShop!.owner_name,
              phone: cloudShop!.phone,
              plan: cloudShop!.plan,
              billingCycle: cloudShop!.billing_cycle,
              expiresAt: cloudShop!.expires_at,
              trustUnlockUntil: cloudShop!.trust_unlock_until,
              isSuspended: cloudShop!.is_suspended,
              lastCloudSync: data.updated_at,
            },
          });
          setSyncStatus('synced');
          initialHydrated.current = true;
          return;
        }
      }

      if (!cancelled) {
        setState((prev) => ({
          ...prev,
          settings: {
            ...prev.settings,
            shopName: cloudShop!.shop_name,
            ownerName: cloudShop!.owner_name,
            phone: cloudShop!.phone,
            plan: cloudShop!.plan,
            billingCycle: cloudShop!.billing_cycle,
            expiresAt: cloudShop!.expires_at,
            trustUnlockUntil: cloudShop!.trust_unlock_until,
            isSuspended: cloudShop!.is_suspended,
          },
        }));
        initialHydrated.current = true;
      }
    }

    hydrateFromCloud();
    return () => {
      cancelled = true;
    };
  }, [userId, cloudShop, storageKey]);

  const pushBackupNow = useCallback(
    async (snapshot: WafiData) => {
      if (!userId || !cloudShop) return;
      if (!navigator.onLine) {
        setSyncStatus('offline');
        return;
      }
      setSyncStatus('syncing');
      const jsonStr = JSON.stringify(snapshot);
      const sizeKb = Math.max(1, Math.round(new Blob([jsonStr]).size / 1024));
      const { error } = await supabase.from('shop_backups').upsert({
        shop_id: cloudShop.id,
        owner_id: userId,
        data_json: snapshot,
        size_kb: sizeKb,
        updated_at: new Date().toISOString(),
      });
      if (!error) {
        await supabase.from('shops').update({ last_sync_at: new Date().toISOString() }).eq('id', cloudShop.id);
        setSyncStatus('synced');
      } else {
        setSyncStatus('offline');
      }
    },
    [userId, cloudShop]
  );

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(state));
    } catch {
      // امتلاء التخزين
    }
    if (!userId || !cloudShop || !initialHydrated.current) return;
    if (syncTimer.current) window.clearTimeout(syncTimer.current);
    syncTimer.current = window.setTimeout(() => pushBackupNow(state), 2500);
    return () => {
      if (syncTimer.current) window.clearTimeout(syncTimer.current);
    };
  }, [state, storageKey, userId, cloudShop, pushBackupNow]);

  const rate = state.settings.exchangeRate || 115;

  const loadDemoSamples = () => {
    const future = (d: number) => new Date(Date.now() + d * 86400000).toISOString().split('T')[0];
    setState((prev) => ({
      ...prev,
      products: [
        { id: 'demo-1', name: 'ربطة خبز سياحي', barcode: '1001', category: 'مخبوزات', costUsd: 0.25, priceUsd: 0.35, stock: 25, minStock: 10, unit: 'ربطة', supplier: 'مخبز الشام', quickTap: true },
        { id: 'demo-2', name: 'صحن بيض بلدي', barcode: '1002', category: 'ألبان وأجبان', costUsd: 2.8, priceUsd: 3.4, stock: 8, minStock: 5, unit: 'صحن', supplier: 'مزارع الريف', expiryDate: future(12), quickTap: true },
        { id: 'demo-3', name: 'متة خضراء 250غ', barcode: '6210001', category: 'مشروبات', costUsd: 1.4, priceUsd: 1.85, stock: 3, minStock: 8, unit: 'علبة', supplier: 'شركة النخبة', quickTap: true },
        { id: 'demo-4', name: 'زيت نباتي 1 لتر', barcode: '6210002', category: 'مواد غذائية', costUsd: 1.75, priceUsd: 2.2, stock: 18, minStock: 6, unit: 'عبوة', supplier: 'شركة النخبة', expiryDate: future(160) },
      ],
      debts: [
        { id: 'demo-d1', name: 'أبو أحمد (تجريبي)', phone: '963933000111', role: 'customer', balanceSyp: 1450, pendingProfitUsd: 2.5, creditLimitSyp: 3000, history: [{ id: 'h1', date: 'اليوم', note: 'رصيد تجريبي', amountSyp: 1450, kind: 'charge' }] },
      ],
    }));
  };

  const clearDemoSamples = () => {
    setState((prev) => ({
      ...prev,
      products: prev.products.filter((p) => !p.id.startsWith('demo-')),
      debts: prev.debts.filter((d) => !d.id.startsWith('demo-')),
    }));
  };

  /* إتمام عملية البيع مع فصل الربح المقبوض عن الربح المعلّق بالدين */
  const completeSale = (payload: {
    items: { product: Product; qty: number }[];
    paidCashSyp: number;
    paidCashUsd: number;
    paidShamCashSyp: number;
    paidDebtSyp: number;
    customerId?: string;
    shamCashRef?: string;
  }) => {
    const invId = `INV-${101 + state.invoices.length}`;
    const totalUsd = payload.items.reduce((s, i) => s + i.product.priceUsd * i.qty, 0);
    const totalSyp = Math.round(totalUsd * rate);
    const profitUsd = payload.items.reduce((s, i) => s + (i.product.priceUsd - i.product.costUsd) * i.qty, 0);

    const paidNowSyp = payload.paidCashSyp + Math.round(payload.paidCashUsd * rate) + payload.paidShamCashSyp;
    const paidRatio = totalSyp > 0 ? Math.min(1, paidNowSyp / totalSyp) : 1;
    const realizedProfitUsd = Number((profitUsd * paidRatio).toFixed(2));
    const pendingProfitUsd = Number(Math.max(0, profitUsd - realizedProfitUsd).toFixed(2));

    const timestamp = nowTime();
    const createdAt = new Date().toISOString();
    const customer = state.debts.find((d) => d.id === payload.customerId);

    setState((prev) => {
      const updatedProducts = prev.products.map((p) => {
        const sold = payload.items.find((i) => i.product.id === p.id);
        if (!sold) return p;
        return { ...p, stock: Math.max(0, Number((p.stock - sold.qty).toFixed(2))) };
      });

      const newTxs: SafeTransaction[] = [];
      if (payload.paidCashSyp > 0) {
        newTxs.push({
          id: `tx-cs-${Date.now()}`,
          safe: 'cash_syp',
          amountSyp: payload.paidCashSyp,
          amountUsd: payload.paidCashSyp / rate,
          title: `مبيعات فاتورة ${invId}`,
          timestamp,
          createdAt,
          type: 'in',
        });
      }
      if (payload.paidCashUsd > 0) {
        newTxs.push({
          id: `tx-cu-${Date.now() + 1}`,
          safe: 'cash_usd',
          amountSyp: Math.round(payload.paidCashUsd * rate),
          amountUsd: payload.paidCashUsd,
          title: `كاش دولار فاتورة ${invId}`,
          timestamp,
          createdAt,
          type: 'in',
        });
      }
      if (payload.paidShamCashSyp > 0) {
        newTxs.push({
          id: `tx-sc-${Date.now() + 2}`,
          safe: 'sham_cash',
          amountSyp: payload.paidShamCashSyp,
          amountUsd: payload.paidShamCashSyp / rate,
          title: `تحويل شام كاش - فاتورة ${invId}`,
          subtitle: customer ? customer.name : 'زبون مباشر',
          timestamp,
          createdAt,
          type: 'in',
          reference: payload.shamCashRef || `SC-${Math.floor(10000 + Math.random() * 90000)}`,
        });
      }
      if (payload.paidDebtSyp > 0) {
        newTxs.push({
          id: `tx-db-${Date.now() + 3}`,
          safe: 'debt',
          amountSyp: payload.paidDebtSyp,
          amountUsd: payload.paidDebtSyp / rate,
          title: `مبيعات آجل - ${customer?.name || 'زبون'}`,
          timestamp,
          createdAt,
          type: 'in',
        });
      }

      const updatedDebts = prev.debts.map((d) => {
        if (d.id !== payload.customerId || payload.paidDebtSyp <= 0) return d;
        const summary = payload.items.map((i) => `${i.product.name} ×${i.qty}`).join('، ');
        return {
          ...d,
          balanceSyp: d.balanceSyp + payload.paidDebtSyp,
          pendingProfitUsd: Number(((d.pendingProfitUsd || 0) + pendingProfitUsd).toFixed(2)),
          history: [
            {
              id: `h-${Date.now()}`,
              date: `اليوم ${timestamp}`,
              note: `فاتورة ${invId}: ${summary}`,
              amountSyp: payload.paidDebtSyp,
              kind: 'charge' as const,
            },
            ...d.history,
          ],
        };
      });

      const newInvoice: Invoice = {
        id: invId,
        timestamp,
        createdAt,
        items: payload.items.map((i) => ({
          productId: i.product.id,
          name: i.product.name,
          qty: i.qty,
          priceUsd: i.product.priceUsd,
        })),
        totalUsd,
        totalSyp,
        profitUsd,
        realizedProfitUsd,
        pendingProfitUsd,
        paidCashSyp: payload.paidCashSyp,
        paidCashUsd: payload.paidCashUsd,
        paidShamCashSyp: payload.paidShamCashSyp,
        paidDebtSyp: payload.paidDebtSyp,
        customerName: customer?.name,
      };

      return {
        ...prev,
        products: updatedProducts,
        transactions: [...newTxs, ...prev.transactions],
        invoices: [newInvoice, ...prev.invoices],
        debts: updatedDebts,
      };
    });

    return invId;
  };

  const holdCart = (items: { product: Product; qty: number }[]) => {
    if (!items.length) return;
    setState((prev) => ({
      ...prev,
      heldCarts: [{ id: `hold-${Date.now()}`, label: `معلقة #${prev.heldCarts.length + 1}`, time: nowTime(), items }, ...prev.heldCarts],
    }));
  };

  const popHeldCart = (id: string) => {
    const found = state.heldCarts.find((h) => h.id === id);
    if (!found) return null;
    setState((prev) => ({ ...prev, heldCarts: prev.heldCarts.filter((h) => h.id !== id) }));
    return found.items;
  };

  const addProduct = (product: Omit<Product, 'id'>) => {
    setState((prev) => ({ ...prev, products: [{ ...product, id: `p-${Date.now()}` }, ...prev.products] }));
  };

  const adjustStock = (productId: string, newStock: number, reason: 'audit' | 'damaged' | 'personal') => {
    setState((prev) => {
      const target = prev.products.find((p) => p.id === productId);
      if (!target) return prev;
      const diff = Number((newStock - target.stock).toFixed(2));
      if (diff === 0) return prev;
      const adj: StockAdjustment = {
        id: `adj-${Date.now()}`,
        productName: target.name,
        diff,
        reason,
        valueUsd: Number((diff * target.costUsd).toFixed(2)),
        timestamp: nowTime(),
        createdAt: new Date().toISOString(),
      };
      return {
        ...prev,
        products: prev.products.map((p) => (p.id === productId ? { ...p, stock: Math.max(0, newStock) } : p)),
        adjustments: [adj, ...prev.adjustments],
      };
    });
  };

  const addDebtParty = (party: Omit<DebtParty, 'id' | 'history'>): string => {
    const newId = `d-${Date.now()}`;
    setState((prev) => ({
      ...prev,
      debts: [
        {
          ...party,
          id: newId,
          pendingProfitUsd: party.pendingProfitUsd || 0,
          history:
            party.balanceSyp > 0
              ? [{ id: `h-${Date.now()}`, date: `اليوم ${nowTime()}`, note: 'رصيد افتتاحي', amountSyp: party.balanceSyp, kind: 'charge' }]
              : [],
        },
        ...prev.debts,
      ],
    }));
    return newId;
  };

  const addManualDebt = (partyId: string, amountSyp: number, note: string) => {
    if (amountSyp <= 0) return;
    const timestamp = nowTime();
    setState((prev) => ({
      ...prev,
      debts: prev.debts.map((d) =>
        d.id === partyId
          ? {
              ...d,
              balanceSyp: d.balanceSyp + amountSyp,
              history: [{ id: `h-${Date.now()}`, date: `اليوم ${timestamp}`, note, amountSyp, kind: 'charge' }, ...d.history],
            }
          : d
      ),
    }));
  };

  /* عند تحصيل دفعة من زبون: يتحول نصيبها من الربح المعلّق إلى ربح مقبوض حقيقي فوراً */
  const payDebt = (partyId: string, amountSyp: number, via: 'cash_syp' | 'sham_cash') => {
    if (amountSyp <= 0) return;
    const timestamp = nowTime();
    const createdAt = new Date().toISOString();

    setState((prev) => {
      const target = prev.debts.find((d) => d.id === partyId);
      if (!target) return prev;
      const isCustomer = target.role === 'customer';
      const newBalance = Math.max(0, target.balanceSyp - amountSyp);

      const payRatio = isCustomer && target.balanceSyp > 0 ? Math.min(1, amountSyp / target.balanceSyp) : 0;
      const releasedProfitUsd = isCustomer ? Number(((target.pendingProfitUsd || 0) * payRatio).toFixed(2)) : 0;
      const remainingPendingUsd = isCustomer ? Number(Math.max(0, (target.pendingProfitUsd || 0) - releasedProfitUsd).toFixed(2)) : 0;

      const tx: SafeTransaction = {
        id: `tx-pay-${Date.now()}`,
        safe: via,
        amountSyp,
        amountUsd: amountSyp / rate,
        title: isCustomer ? `تحصيل دين من ${target.name}` : `سداد للمورد ${target.name}`,
        subtitle: via === 'sham_cash' ? 'عبر محفظة شام كاش' : 'نقداً بالدرج',
        timestamp,
        createdAt,
        type: isCustomer ? 'in' : 'out',
        reference: via === 'sham_cash' ? `SC-D${Math.floor(1000 + Math.random() * 9000)}` : undefined,
        realizedProfitUsd: releasedProfitUsd,
      };

      return {
        ...prev,
        transactions: [tx, ...prev.transactions],
        debts: prev.debts.map((d) =>
          d.id === partyId
            ? {
                ...d,
                balanceSyp: newBalance,
                pendingProfitUsd: remainingPendingUsd,
                lockedUsd: d.lockedUsd ? Number((newBalance / rate).toFixed(2)) : undefined,
                history: [
                  {
                    id: `h-${Date.now()}`,
                    date: `اليوم ${timestamp}`,
                    note: via === 'sham_cash' ? 'تسديد عبر شام كاش' : 'تسديد كاش',
                    amountSyp,
                    kind: 'payment',
                    via,
                  },
                  ...d.history,
                ],
              }
            : d
        ),
      };
    });
  };

  const updateSettings = (patch: Partial<ShopSettings>) => {
    setState((prev) => ({ ...prev, settings: { ...prev.settings, ...patch } }));
  };

  const submitShamCashRequest = async (plan: SubscriptionPlan, cycle: BillingCycle, ref: string) => {
    const { data, error } = await supabase.rpc('submit_sham_cash_request', { p_plan: plan, p_cycle: cycle, p_ref: ref });
    if (error) return { ok: false, msg: error.message };
    const res = data as { ok: boolean; msg: string };
    if (res.ok) updateSettings({ trustUnlockUntil: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString() });
    return res;
  };

  const redeemCode = async (rawCode: string) => {
    const { data, error } = await supabase.rpc('redeem_wafi_code', { p_code: rawCode });
    if (error) return { ok: false, msg: error.message };
    const res = data as { ok: boolean; msg: string; plan?: SubscriptionPlan; billing_cycle?: BillingCycle; expires_at?: string };
    if (res.ok && res.plan && res.expires_at) {
      updateSettings({ plan: res.plan, billingCycle: res.billing_cycle || 'monthly', expiresAt: res.expires_at, trustUnlockUntil: null, isSuspended: false });
    }
    return res;
  };

  const todayInvoiceRealized = state.invoices
    .filter((i) => isTodayIso(i.createdAt))
    .reduce((s, i) => s + (i.realizedProfitUsd ?? (i.paidDebtSyp > 0 ? 0 : i.profitUsd)), 0);

  const todayDebtCollectionRealized = state.transactions
    .filter((t) => isTodayIso(t.createdAt))
    .reduce((s, t) => s + (t.realizedProfitUsd || 0), 0);

  const totalPendingProfitUsd = state.debts
    .filter((d) => d.role === 'customer')
    .reduce((s, d) => s + (d.pendingProfitUsd || 0), 0);

  const safeTotals = {
    cashSyp: state.transactions.filter((t) => t.safe === 'cash_syp').reduce((s, t) => s + (t.type === 'in' ? t.amountSyp : -t.amountSyp), 0),
    cashUsd: state.transactions.filter((t) => t.safe === 'cash_usd').reduce((s, t) => s + (t.type === 'in' ? t.amountUsd : -t.amountUsd), 0),
    shamCashSyp: state.transactions.filter((t) => t.safe === 'sham_cash').reduce((s, t) => s + (t.type === 'in' ? t.amountSyp : -t.amountSyp), 0),
    todayDebtSyp: state.transactions.filter((t) => t.safe === 'debt' && isTodayIso(t.createdAt)).reduce((s, t) => s + t.amountSyp, 0),
    todayRealizedProfitUsd: Number((todayInvoiceRealized + todayDebtCollectionRealized).toFixed(2)),
    totalPendingProfitUsd: Number(totalPendingProfitUsd.toFixed(2)),
  };

  const lowStockProducts = state.products.filter((p) => p.stock <= p.minStock);
  const expiringProducts = state.products.filter((p) => {
    if (!p.expiryDate) return false;
    return Math.ceil((new Date(p.expiryDate).getTime() - Date.now()) / 86400000) <= 20;
  });

  const nowMs = Date.now();
  const expiresMs = new Date(state.settings.expiresAt).getTime();
  const trustMs = state.settings.trustUnlockUntil ? new Date(state.settings.trustUnlockUntil).getTime() : 0;
  const isSubscriptionActive = !state.settings.isSuspended && (expiresMs > nowMs || trustMs > nowMs);
  const daysRemaining = Math.max(0, Math.ceil((expiresMs - nowMs) / 86400000));

  return {
    state,
    rate,
    syncStatus,
    safeTotals,
    lowStockProducts,
    expiringProducts,
    isSubscriptionActive,
    daysRemaining,
    pushBackupNow: () => pushBackupNow(state),
    loadDemoSamples,
    clearDemoSamples,
    completeSale,
    holdCart,
    popHeldCart,
    addProduct,
    adjustStock,
    addDebtParty,
    addManualDebt,
    payDebt,
    updateSettings,
    submitShamCashRequest,
    redeemCode,
  };
}