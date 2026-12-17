import { useEffect, useState, type ChangeEvent } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowsClockwise,
  Check,
  CheckCircle,
  Copy,
  Key,
  Prohibit,
  QrCode,
  ShieldStar,
  SignOut,
  Storefront,
  Ticket,
  Trash,
  WarningCircle,
  X,
} from '@phosphor-icons/react';
import { compressImageToDataUrl, supabase } from '../lib/supabase';
import type { BillingCycle, CloudShopRecord, SubscriptionPlan } from '../types';
import { AlWafiLogo, ShamCashIcon, VipCrownIcon } from './WafiIcons';

interface PaymentRequestRow {
  id: string;
  shop_id: string;
  shop_name: string;
  phone: string;
  requested_plan: SubscriptionPlan;
  billing_cycle: BillingCycle;
  amount_usd: number;
  sham_cash_ref: string;
  status: 'pending' | 'approved' | 'rejected';
  created_at: string;
}

interface CodeRow {
  code: string;
  plan: SubscriptionPlan;
  billing_cycle: BillingCycle;
  duration_days: number;
  note: string;
  is_used: boolean;
  used_by_shop_name: string | null;
  created_at: string;
}

interface PaymentSettingsPayload {
  sham_cash_id?: string;
  sham_cash_qr?: string | null;
}

export function AdminPanel({ onLogout }: { onLogout: () => void }) {
  const [tab, setTab] = useState<'payments' | 'shops' | 'codes' | 'billing_settings'>('payments');
  const [shops, setShops] = useState<CloudShopRecord[]>([]);
  const [payments, setPayments] = useState<PaymentRequestRow[]>([]);
  const [codes, setCodes] = useState<CodeRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // إعدادات شام كاش الخاصة بالإدارة
  const [adminShamId, setAdminShamId] = useState('');
  const [adminShamQr, setAdminShamQr] = useState<string | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsMsg, setSettingsMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // مولد الأكواد
  const [genPlan, setGenPlan] = useState<'basic' | 'vip'>('vip');
  const [genCycle, setGenCycle] = useState<'monthly' | 'yearly'>('monthly');
  const [genCount, setGenCount] = useState<number>(5);
  const [genNote, setGenNote] = useState<string>('');

  // نافذة تعيين كلمة سر جديدة + نافذة تأكيد الحذف
  const [resetTarget, setResetTarget] = useState<CloudShopRecord | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<CloudShopRecord | null>(null);
  const [busyAction, setBusyAction] = useState(false);

  const notify = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(null), 3500);
  };

  const fetchAll = async () => {
    setLoading(true);
    setErrorBanner(null);
    const [dashRes, settingsRes] = await Promise.all([
      supabase.rpc('admin_get_dashboard'),
      supabase.rpc('get_payment_settings'),
    ]);

    if (dashRes.error) {
      setErrorBanner(`خطأ في جلب بيانات الإدارة: ${dashRes.error.message}`);
    } else {
      const payload = dashRes.data as {
        shops: CloudShopRecord[];
        payments: PaymentRequestRow[];
        codes: CodeRow[];
      };
      setShops(payload?.shops || []);
      setPayments(payload?.payments || []);
      setCodes(payload?.codes || []);
    }

    if (settingsRes.error) {
      setSettingsMsg({ ok: false, text: `تعذر جلب إعدادات شام كاش: ${settingsRes.error.message}` });
    } else if (settingsRes.data) {
      const s = settingsRes.data as PaymentSettingsPayload;
      setAdminShamId(s.sham_cash_id || '');
      setAdminShamQr(s.sham_cash_qr || null);
    }

    setLoading(false);
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const handleAdminQrUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageToDataUrl(file, 360);
      setAdminShamQr(compressed);
      setSettingsMsg({ ok: true, text: 'تم تجهيز صورة الباركود — اضغط "حفظ الإعدادات وتعميمها" لتثبيتها في السيرفر' });
    } catch {
      setSettingsMsg({ ok: false, text: 'تعذر قراءة الصورة — اختر صورة أخرى' });
    }
  };

  const savePaymentSettings = async () => {
    setSavingSettings(true);
    setSettingsMsg(null);

    const { data, error } = await supabase.rpc('admin_update_payment_settings', {
      p_sham_cash_id: adminShamId.trim(),
      p_sham_cash_qr: adminShamQr,
    });

    if (error) {
      setSavingSettings(false);
      const errText = `فشل الحفظ في السيرفر: ${error.message}`;
      setSettingsMsg({ ok: false, text: errText });
      setErrorBanner(errText);
      notify(errText);
      return;
    }

    // إعادة القراءة فوراً من قاعدة البيانات للتأكد 100% من الثبات
    const verify = await supabase.rpc('get_payment_settings');
    setSavingSettings(false);

    if (verify.data) {
      const v = verify.data as PaymentSettingsPayload;
      setAdminShamId(v.sham_cash_id || '');
      setAdminShamQr(v.sham_cash_qr || null);
      try {
        localStorage.setItem('alwafi_official_payment_v1', JSON.stringify(v));
      } catch {
        // تجاهل
      }
    }

    const okMsg = (data as { msg?: string })?.msg || 'تم حفظ بيانات شام كاش بنجاح!';
    setSettingsMsg({ ok: true, text: okMsg });
    notify(okMsg);
  };

  const reviewPayment = async (id: string, approve: boolean) => {
    const { data, error } = await supabase.rpc('admin_review_payment', {
      p_request_id: id,
      p_approve: approve,
    });
    if (error) return setErrorBanner(error.message);
    notify((data as { msg: string }).msg);
    fetchAll();
  };

  const generateCodes = async () => {
    setErrorBanner(null);
    const { data, error } = await supabase.rpc('admin_generate_codes', {
      p_plan: genPlan,
      p_cycle: genCycle,
      p_count: genCount,
      p_note: genNote,
    });
    if (error) return setErrorBanner(`فشل توليد الأكواد: ${error.message}`);
    const created = (data || []) as CodeRow[];
    if (created.length > 0) setCodes((prev) => [...created, ...prev]);
    notify(`تم توليد ${created.length} كود بنجاح!`);
    setGenNote('');
    fetchAll();
  };

  const manageShop = async (shop: CloudShopRecord, suspend: boolean, addDays = 0) => {
    const { data, error } = await supabase.rpc('admin_manage_shop', {
      p_shop_id: shop.id,
      p_suspend: suspend,
      p_add_days: addDays,
    });
    if (error) return setErrorBanner(error.message);
    notify((data as { msg: string }).msg);
    fetchAll();
  };

  const confirmResetPassword = async () => {
    if (!resetTarget || newPassword.trim().length < 6) {
      notify('كلمة السر يجب أن تكون 6 خانات على الأقل');
      return;
    }
    setBusyAction(true);
    const { data, error } = await supabase.rpc('admin_reset_shop_password', {
      p_shop_id: resetTarget.id,
      p_new_password: newPassword.trim(),
    });
    setBusyAction(false);
    if (error) return setErrorBanner(error.message);
    const res = data as { ok: boolean; msg: string };
    notify(res.msg);
    if (res.ok) {
      const info = `بيانات الدخول لـ ${resetTarget.shop_name}:\nرقم الجوال: ${resetTarget.phone}\nكلمة السر الجديدة: ${newPassword.trim()}`;
      navigator.clipboard?.writeText(info);
      setResetTarget(null);
      setNewPassword('');
    }
  };

  const confirmDeleteShop = async () => {
    if (!deleteTarget) return;
    setBusyAction(true);
    const { data, error } = await supabase.rpc('admin_delete_shop', {
      p_shop_id: deleteTarget.id,
    });
    setBusyAction(false);
    if (error) return setErrorBanner(error.message);
    const res = data as { ok: boolean; msg: string };
    notify(res.msg);
    setDeleteTarget(null);
    fetchAll();
  };

  const pendingCount = payments.filter((p) => p.status === 'pending').length;

  return (
    <div className="min-h-screen bg-[#F6F8FB] dark:bg-[#070B14] p-4 md:p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        <header className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 flex flex-wrap items-center justify-between gap-4 shadow-sm">
          <div className="flex items-center gap-3">
            <AlWafiLogo size={46} />
            <div>
              <h1 className="text-lg font-extrabold flex items-center gap-2">
                لوحة قيادة «الوافي» <ShieldStar size={20} weight="fill" className="text-indigo-500" />
              </h1>
              <p className="text-xs text-slate-400">إدارة المشتركين، استعادة الحسابات، حوالات شام كاش، وتوليد الأكواد</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={fetchAll}
              className="px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowsClockwise size={17} className={loading ? 'animate-spin' : ''} /> تحديث
            </button>
            <button
              onClick={onLogout}
              className="px-4 py-2.5 rounded-xl bg-rose-500/10 text-rose-500 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <SignOut size={16} /> خروج
            </button>
          </div>
        </header>

        {errorBanner && (
          <div className="p-4 rounded-2xl bg-rose-500/15 border border-rose-500/40 text-rose-600 dark:text-rose-300 text-xs font-bold flex items-center gap-2">
            <WarningCircle size={20} weight="fill" className="shrink-0" />
            <span>{errorBanner}</span>
          </div>
        )}

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
          <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4">
            <div className="text-xs text-slate-400">إجمالي المحلات</div>
            <div className="text-2xl font-extrabold mt-1">{shops.length}</div>
          </div>
          <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4">
            <div className="text-xs text-slate-400">مشتركي VIP</div>
            <div className="text-2xl font-extrabold text-amber-500 mt-1">
              {shops.filter((s) => s.plan === 'vip').length}
            </div>
          </div>
          <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4">
            <div className="text-xs text-slate-400">حوالات بانتظار التأكيد</div>
            <div className="text-2xl font-extrabold text-indigo-600 mt-1">{pendingCount}</div>
          </div>
          <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4">
            <div className="text-xs text-slate-400">أكواد جاهزة للبيع</div>
            <div className="text-2xl font-extrabold text-emerald-600 mt-1">
              {codes.filter((c) => !c.is_used).length}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap bg-white dark:bg-slate-900 p-1.5 rounded-2xl border border-slate-200 dark:border-slate-800 gap-1 w-fit">
          {[
            { id: 'payments', label: `حوالات شام كاش (${pendingCount})` },
            { id: 'shops', label: `المشتركين (${shops.length})` },
            { id: 'codes', label: `توليد الأكواد (${codes.length})` },
            { id: 'billing_settings', label: 'باركود وحساب شام كاش' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id as 'payments' | 'shops' | 'codes' | 'billing_settings')}
              className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                tab === t.id ? 'bg-indigo-600 text-white' : 'text-slate-500'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* 1) حوالات شام كاش */}
        {tab === 'payments' && (
          <div className="space-y-3">
            {payments.length === 0 ? (
              <div className="bg-white dark:bg-slate-900 rounded-3xl p-10 text-center text-xs text-slate-400">
                لا توجد طلبات حوالات مرسلة من المحلات بعد
              </div>
            ) : (
              payments.map((p) => (
                <div
                  key={p.id}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3">
                    <ShamCashIcon size={34} />
                    <div>
                      <div className="font-extrabold text-sm">
                        {p.shop_name} ({p.phone})
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        الباقة: <strong>{p.requested_plan.toUpperCase()}</strong> ({p.billing_cycle === 'yearly' ? 'سنوي' : 'شهري'}) • المبلغ: <strong className="text-emerald-600">${p.amount_usd}</strong> • رقم العملية: <strong dir="ltr">{p.sham_cash_ref}</strong>
                      </div>
                    </div>
                  </div>

                  {p.status === 'pending' ? (
                    <div className="flex gap-2">
                      <button onClick={() => reviewPayment(p.id, true)} className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold flex items-center gap-1 cursor-pointer">
                        <Check size={15} weight="bold" /> تأكيد وتفعيل
                      </button>
                      <button onClick={() => reviewPayment(p.id, false)} className="px-3 py-2 rounded-xl bg-rose-500/15 text-rose-500 text-xs font-bold flex items-center gap-1 cursor-pointer">
                        <X size={15} weight="bold" /> رفض
                      </button>
                    </div>
                  ) : (
                    <span className={`text-xs font-bold px-3 py-1 rounded-full ${p.status === 'approved' ? 'bg-emerald-500/15 text-emerald-600' : 'bg-rose-500/15 text-rose-500'}`}>
                      {p.status === 'approved' ? 'مقبول ومفعّل' : 'مرفوض'}
                    </span>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {/* 2) المشتركين */}
        {tab === 'shops' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {shops.length === 0 ? (
              <div className="md:col-span-2 bg-white dark:bg-slate-900 rounded-3xl p-10 text-center text-xs text-slate-400">
                لا توجد محلات مسجلة بعد
              </div>
            ) : (
              shops.map((s) => {
                const daysLeft = Math.max(0, Math.ceil((new Date(s.expires_at).getTime() - Date.now()) / 86400000));
                return (
                  <div key={s.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 space-y-3">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-2.5">
                        <Storefront size={24} weight="duotone" className="text-emerald-600" />
                        <div>
                          <h4 className="font-extrabold text-sm flex items-center gap-1.5">
                            {s.shop_name} {s.plan === 'vip' && <VipCrownIcon size={16} />}
                          </h4>
                          <p className="text-[11px] text-slate-400">{s.owner_name}</p>
                        </div>
                      </div>
                      <span className={`text-[11px] font-bold px-2.5 py-1 rounded-full ${s.is_suspended ? 'bg-rose-500/15 text-rose-500' : daysLeft > 0 ? 'bg-emerald-500/15 text-emerald-600' : 'bg-amber-500/15 text-amber-600'}`}>
                        {s.is_suspended ? 'مجمّد' : `باقي ${daysLeft} يوم`}
                      </span>
                    </div>

                    <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800 flex items-center justify-between text-xs">
                      <span className="text-slate-500">
                        رقم الدخول: <strong dir="ltr" className="text-slate-900 dark:text-white">{s.phone || 'غير مسجل'}</strong>
                      </span>
                      {s.phone && (
                        <button onClick={() => { navigator.clipboard?.writeText(s.phone); notify(`تم نسخ رقم الدخول: ${s.phone}`); }} className="text-indigo-500 hover:underline flex items-center gap-1 text-[11px] font-bold cursor-pointer">
                          <Copy size={13} /> نسخ
                        </button>
                      )}
                    </div>

                    <div className="text-[11px] text-slate-500">
                      الخطة: <strong>{s.plan.toUpperCase()}</strong> ({s.billing_cycle === 'yearly' ? 'سنوي' : 'شهري'}) • آخر مزامنة: {new Date(s.last_sync_at).toLocaleDateString('ar-SY')}
                    </div>

                    <div className="flex flex-wrap gap-2 pt-1">
                      <button onClick={() => manageShop(s, false, 30)} className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold cursor-pointer">+30 يوم</button>
                      <button onClick={() => { setResetTarget(s); setNewPassword(String(Math.floor(100000 + Math.random() * 900000))); }} className="px-3 py-1.5 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 text-xs font-bold flex items-center gap-1 cursor-pointer">
                        <Key size={14} weight="duotone" /> كلمة سر جديدة
                      </button>
                      <button onClick={() => manageShop(s, !s.is_suspended, 0)} className="px-3 py-1.5 rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-400 text-xs font-bold flex items-center gap-1 cursor-pointer">
                        <Prohibit size={14} /> {s.is_suspended ? 'فك التجميد' : 'تجميد'}
                      </button>
                      <button onClick={() => setDeleteTarget(s)} className="px-3 py-1.5 rounded-xl bg-rose-500/10 text-rose-500 text-xs font-bold flex items-center gap-1 cursor-pointer">
                        <Trash size={14} weight="duotone" /> حذف
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* 3) توليد الأكواد */}
        {tab === 'codes' && (
          <div className="space-y-5">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end">
              <div>
                <label className="text-[11px] font-bold text-slate-400 block mb-1">الباقة</label>
                <select value={genPlan} onChange={(e) => setGenPlan(e.target.value as 'basic' | 'vip')} className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-bold">
                  <option value="basic">الأساسية ($5 شهر / $50 سنة)</option>
                  <option value="vip">VIP ($10 شهر / $100 سنة)</option>
                </select>
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-400 block mb-1">المدة</label>
                <select value={genCycle} onChange={(e) => setGenCycle(e.target.value as 'monthly' | 'yearly')} className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-bold">
                  <option value="monthly">شهري (30 يوم)</option>
                  <option value="yearly">سنوي (365 يوم)</option>
                </select>
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-400 block mb-1">عدد الأكواد</label>
                <input type="number" min={1} max={50} value={genCount} onChange={(e) => setGenCount(Number(e.target.value) || 1)} className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-bold" />
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-400 block mb-1">ملاحظة / اسم المندوب</label>
                <input value={genNote} onChange={(e) => setGenNote(e.target.value)} placeholder="مثلاً: دفعة دمشق" className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs" />
              </div>
              <button onClick={generateCodes} className="py-2.5 px-4 rounded-xl bg-indigo-600 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer">
                <Ticket size={16} weight="fill" /> توليد الأكواد
              </button>
            </div>

            {codes.length === 0 ? (
              <div className="bg-white dark:bg-slate-900 rounded-3xl p-10 text-center text-xs text-slate-400">اضغط «توليد الأكواد» بالأعلى وستظهر الأكواد فوراً هنا</div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {codes.map((c) => (
                  <div key={c.code} className={`p-4 rounded-2xl border flex items-center justify-between ${c.is_used ? 'bg-slate-100/60 dark:bg-slate-900/40 border-slate-200/60 dark:border-slate-800 opacity-60' : 'bg-white dark:bg-slate-900 border-emerald-500/35'}`}>
                    <div>
                      <div className="font-extrabold text-sm tracking-wider" dir="ltr">{c.code}</div>
                      <div className="text-[11px] text-slate-400 mt-0.5">{c.plan.toUpperCase()} • {c.duration_days} يوم {c.note ? `• ${c.note}` : ''}</div>
                      {c.is_used && <div className="text-[10px] text-rose-500 font-bold mt-0.5">مستخدم من: {c.used_by_shop_name}</div>}
                    </div>
                    {!c.is_used && (
                      <button onClick={() => { navigator.clipboard?.writeText(c.code); notify(`تم نسخ الكود: ${c.code}`); }} className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-600 hover:bg-emerald-500/20 cursor-pointer">
                        <Copy size={16} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 4) باركود وحساب شام كاش الخاص بك لاستلام الاشتراكات */}
        {tab === 'billing_settings' && (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <div className="flex items-center gap-2.5">
                <ShamCashIcon size={32} />
                <div>
                  <h3 className="font-extrabold text-base">حساب شام كاش الرسمي لاستلام الاشتراكات</h3>
                  <p className="text-xs text-slate-400">يظهر هذا الرقم والباركود تلقائياً لكل التجار في شاشة تجديد الاشتراك</p>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-500 block mb-1.5">رقم حساب شام كاش الخاص بك (أو المعرّف)*</label>
                <input
                  value={adminShamId}
                  onChange={(e) => setAdminShamId(e.target.value)}
                  placeholder="أدخل رقم حسابك في شام كاش..."
                  dir="ltr"
                  className="w-full p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm font-extrabold text-left"
                />
              </div>

              <div className="flex flex-wrap gap-2.5">
                <label className="inline-flex items-center gap-2 px-4 py-3 rounded-2xl bg-indigo-600 text-white text-xs font-bold cursor-pointer hover:brightness-110">
                  <QrCode size={18} weight="bold" />
                  {adminShamQr ? 'تغيير صورة باركود (QR)' : 'رفع صورة باركود (QR) شام كاش'}
                  <input type="file" accept="image/*" onChange={handleAdminQrUpload} className="hidden" />
                </label>

                {adminShamQr && (
                  <button type="button" onClick={() => setAdminShamQr(null)} className="px-3.5 py-3 rounded-2xl bg-rose-500/10 text-rose-500 text-xs font-bold cursor-pointer">
                    حذف الصورة
                  </button>
                )}
              </div>

              {settingsMsg && (
                <div
                  className={`p-3.5 rounded-2xl text-xs font-bold flex items-center gap-2 ${
                    settingsMsg.ok
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                      : 'bg-rose-500/15 text-rose-600 dark:text-rose-300 border border-rose-500/35'
                  }`}
                >
                  {settingsMsg.ok ? <CheckCircle size={18} weight="fill" className="shrink-0" /> : <WarningCircle size={18} weight="fill" className="shrink-0" />}
                  <span>{settingsMsg.text}</span>
                </div>
              )}

              <button
                disabled={savingSettings}
                onClick={savePaymentSettings}
                className="w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs cursor-pointer disabled:opacity-50 shadow-lg shadow-emerald-600/20"
              >
                {savingSettings ? 'جاري الحفظ والتأكيد من السيرفر...' : 'حفظ الإعدادات وتعميمها على كل التطبيقات'}
              </button>
            </div>

            <div className="flex flex-col items-center justify-center p-6 rounded-3xl bg-slate-50 dark:bg-slate-950 border-2 border-dashed border-indigo-400/40 text-center">
              {adminShamQr ? (
                <img src={adminShamQr} alt="Admin Sham Cash QR" className="w-48 h-48 object-contain rounded-2xl bg-white p-2 shadow-md" />
              ) : (
                <QrCode size={84} weight="duotone" className="text-indigo-500 mb-2" />
              )}
              <p className="text-xs font-bold mt-3 text-slate-600 dark:text-slate-300">
                {adminShamQr ? 'معاينة الباركود كما سيظهر للتجار عند الدفع' : 'ارفع لقطة شاشة لباركود حسابك من تطبيق شام كاش'}
              </p>
              {adminShamId && (
                <p className="text-xs font-extrabold text-indigo-600 dark:text-indigo-400 mt-1" dir="ltr">
                  {adminShamId}
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* نافذة تعيين كلمة سر جديدة لصاحب المحل */}
      <AnimatePresence>
        {resetTarget && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4">
            <motion.div initial={{ scale: 0.94 }} animate={{ scale: 1 }} exit={{ scale: 0.94 }} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 max-w-md w-full space-y-4 shadow-2xl">
              <div className="flex items-center justify-between">
                <h3 className="font-extrabold text-base">تعيين كلمة سر جديدة</h3>
                <button onClick={() => setResetTarget(null)} className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 cursor-pointer"><X size={16} /></button>
              </div>
              <p className="text-xs text-slate-500">المحل: <strong>{resetTarget.shop_name}</strong> • رقم الدخول: <strong dir="ltr">{resetTarget.phone}</strong></p>
              <div>
                <label className="text-xs font-bold text-slate-500 block mb-1.5">كلمة السر الجديدة (ستُنسخ تلقائياً):</label>
                <input value={newPassword} onChange={(e) => setNewPassword(e.target.value)} dir="ltr" className="w-full p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-center text-lg font-extrabold tracking-widest" />
              </div>
              <div className="flex gap-2">
                <button disabled={busyAction} onClick={confirmResetPassword} className="flex-1 py-3 rounded-2xl bg-indigo-600 text-white text-xs font-bold cursor-pointer disabled:opacity-50">
                  {busyAction ? 'جاري التحديث...' : 'اعتماد ونسخ البيانات'}
                </button>
                <button onClick={() => setResetTarget(null)} className="px-4 py-3 rounded-2xl bg-slate-100 dark:bg-slate-800 text-xs font-bold cursor-pointer">إلغاء</button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* نافذة تأكيد حذف الحساب نهائياً */}
      <AnimatePresence>
        {deleteTarget && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4">
            <motion.div initial={{ scale: 0.94 }} animate={{ scale: 1 }} exit={{ scale: 0.94 }} className="bg-white dark:bg-slate-900 border border-rose-500/40 rounded-3xl p-6 max-w-md w-full space-y-4 text-center shadow-2xl">
              <div className="w-14 h-14 mx-auto rounded-full bg-rose-500/15 text-rose-500 flex items-center justify-center"><Trash size={28} weight="duotone" /></div>
              <h3 className="font-extrabold text-base text-rose-600">تأكيد حذف الحساب نهائياً</h3>
              <p className="text-xs text-slate-500">سيتم حذف محل <strong>{deleteTarget.shop_name}</strong> ({deleteTarget.phone}) مع كامل نسخه السحابية ولا يمكن التراجع عن ذلك.</p>
              <div className="flex gap-2 pt-2">
                <button disabled={busyAction} onClick={confirmDeleteShop} className="flex-1 py-3 rounded-2xl bg-rose-600 text-white text-xs font-bold cursor-pointer disabled:opacity-50">
                  {busyAction ? 'جاري الحذف...' : 'نعم، احذف نهائياً'}
                </button>
                <button onClick={() => setDeleteTarget(null)} className="px-5 py-3 rounded-2xl bg-slate-100 dark:bg-slate-800 text-xs font-bold cursor-pointer">تراجع</button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {toast && (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-indigo-600 text-white px-5 py-3 rounded-2xl text-xs font-bold shadow-xl text-center">
          {toast}
        </motion.div>
      )}
    </div>
  );
}