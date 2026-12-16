import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowDownLeft,
  ArrowUpRight,
  ListBullets,
  PlusCircle,
  UserPlus,
  WarningCircle,
  WhatsappLogo,
  X,
} from '@phosphor-icons/react';
import type { DebtParty } from '../types';

const formatSyp = (n: number) => `${Math.round(n).toLocaleString('en-US')} ل.س`;

export function DebtsView({
  debts,
  rate,
  onAddParty,
  onPayDebt,
  onAddManualDebt,
  onToast,
}: {
  debts: DebtParty[];
  rate: number;
  onAddParty: (p: Omit<DebtParty, 'id' | 'history'>) => string;
  onPayDebt: (id: string, amount: number, via: 'cash_syp' | 'sham_cash') => void;
  onAddManualDebt: (id: string, amount: number, note: string) => void;
  onToast: (msg: string) => void;
}) {
  const [roleTab, setRoleTab] = useState<'customer' | 'supplier'>('customer');
  const [detailPartyId, setDetailPartyId] = useState<string | null>(null);
  const [payTarget, setPayTarget] = useState<DebtParty | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payVia, setPayVia] = useState<'cash_syp' | 'sham_cash'>('cash_syp');

  // إضافة دين يدوي من داخل الكشف
  const [manualDebtOpen, setManualDebtOpen] = useState(false);
  const [manualAmount, setManualAmount] = useState('');
  const [manualNote, setManualNote] = useState('');

  // إضافة حساب جديد
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newBalance, setNewBalance] = useState('0');
  const [newLimit, setNewLimit] = useState('3000');

  const list = debts.filter((d) => d.role === roleTab);
  const totalRoleBalance = list.reduce((s, d) => s + d.balanceSyp, 0);
  const activeDetail = debts.find((d) => d.id === detailPartyId) || null;

  const sendDetailedWhatsApp = (p: DebtParty) => {
    const recent = p.history
      .slice(0, 6)
      .map(
        (h) =>
          `${h.kind === 'payment' ? '✅ دفعة' : '📌 دين'} (${h.date}): ${formatSyp(h.amountSyp)} — ${h.note}`
      )
      .join('\n');

    const text = `السلام عليكم ${p.name} 🌷\nكشف حسابكم المفصّل لدينا:\n\n${
      recent || 'لا توجد حركات مسجلة'
    }\n\n💰 *الرصيد المتبقي الآن:* ${formatSyp(p.balanceSyp)}\nشكراً لتعاملكم معنا (نظام الوافي)`;
    window.open(`https://wa.me/${p.phone}?text=${encodeURIComponent(text)}`, '_blank');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex bg-white dark:bg-slate-900 p-1.5 rounded-2xl border border-slate-200/80 dark:border-slate-800 gap-1">
          <button
            onClick={() => setRoleTab('customer')}
            className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
              roleTab === 'customer' ? 'bg-emerald-600 text-white' : 'text-slate-500'
            }`}
          >
            إلك عند الزباين
          </button>
          <button
            onClick={() => setRoleTab('supplier')}
            className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
              roleTab === 'supplier' ? 'bg-indigo-600 text-white' : 'text-slate-500'
            }`}
          >
            إلن عندك (الموردين)
          </button>
        </div>

        <div className="flex items-center gap-3">
          <div className="px-4 py-2 rounded-2xl bg-rose-500/10 text-rose-600 dark:text-rose-400 text-xs font-extrabold">
            الإجمالي: {formatSyp(totalRoleBalance)}
          </div>
          <button
            onClick={() => setAdding(!adding)}
            className="px-4 py-2.5 rounded-2xl bg-slate-900 dark:bg-emerald-600 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <UserPlus size={16} weight="duotone" /> إضافة حساب
          </button>
        </div>
      </div>

      {adding && (
        <div className="bg-white dark:bg-slate-900 border border-emerald-500/40 rounded-3xl p-4 grid grid-cols-1 sm:grid-cols-4 gap-2.5">
          <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="الاسم*" className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-bold" />
          <input value={newPhone} onChange={(e) => setNewPhone(e.target.value)} placeholder="رقم واتساب (963...)" className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs" />
          <input type="number" value={newBalance} onChange={(e) => setNewBalance(e.target.value)} placeholder="رصيد حالي (ليرة جديدة)" className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs" />
          <input type="number" value={newLimit} onChange={(e) => setNewLimit(e.target.value)} placeholder="سقف الدين المسموح" className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs" />
          <button
            onClick={() => {
              if (!newName.trim()) return;
              onAddParty({
                name: newName.trim(),
                phone: newPhone.trim(),
                role: roleTab,
                balanceSyp: Number(newBalance) || 0,
                creditLimitSyp: Number(newLimit) || 3000,
              });
              setNewName('');
              setNewPhone('');
              setNewBalance('0');
              setAdding(false);
              onToast('تمت إضافة الحساب لدفتر الدين');
            }}
            className="sm:col-span-4 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold cursor-pointer"
          >
            حفظ في دفتر الدين
          </button>
        </div>
      )}

      {list.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 rounded-3xl p-12 text-center text-xs text-slate-400">
          لا توجد حسابات مسجلة في هذا القسم بعد — اضغط «إضافة حساب» للبدء.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {list.map((p) => {
            const overLimit = p.role === 'customer' && p.balanceSyp > p.creditLimitSyp;
            return (
              <div
                key={p.id}
                className={`bg-white dark:bg-slate-900 border rounded-3xl p-5 space-y-3 ${
                  overLimit ? 'border-rose-500/50' : 'border-slate-200/80 dark:border-slate-800'
                }`}
              >
                <div className="flex items-start justify-between">
                  <div>
                    <h4 className="font-extrabold text-sm flex items-center gap-2">
                      {p.name}
                      {overLimit && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-500 flex items-center gap-1">
                          <WarningCircle size={12} weight="fill" /> تجاوز السقف
                        </span>
                      )}
                    </h4>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      السقف: {formatSyp(p.creditLimitSyp)} • {p.history.length} حركات مسجلة
                    </p>
                  </div>
                  <div className="text-left">
                    <div className="text-lg font-extrabold text-rose-600 dark:text-rose-400">
                      {formatSyp(p.balanceSyp)}
                    </div>
                    <div className="text-[11px] text-slate-400">${(p.balanceSyp / rate).toFixed(2)}</div>
                  </div>
                </div>

                {p.history[0] && (
                  <div className="text-[11px] text-slate-500 bg-slate-50 dark:bg-slate-950 p-2.5 rounded-xl flex items-center justify-between gap-2">
                    <span className="truncate">
                      آخر حركة ({p.history[0].date}): {p.history[0].note}
                    </span>
                    <span className={`font-bold shrink-0 ${p.history[0].kind === 'payment' ? 'text-emerald-600' : 'text-rose-500'}`}>
                      {p.history[0].kind === 'payment' ? '-' : '+'}
                      {formatSyp(p.history[0].amountSyp)}
                    </span>
                  </div>
                )}

                <div className="grid grid-cols-3 gap-2">
                  <button
                    onClick={() => {
                      setDetailPartyId(p.id);
                      setManualDebtOpen(false);
                    }}
                    className="py-2.5 rounded-xl bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <ListBullets size={15} weight="bold" /> التفاصيل
                  </button>
                  <button
                    onClick={() => {
                      setPayTarget(p);
                      setPayAmount(String(p.balanceSyp));
                    }}
                    className="py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold cursor-pointer"
                  >
                    {p.role === 'customer' ? 'استلام دفعة' : 'سداد'}
                  </button>
                  <button
                    onClick={() => sendDetailedWhatsApp(p)}
                    className="py-2.5 rounded-xl bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <WhatsappLogo size={15} weight="duotone" /> واتساب
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* نافذة كشف الحساب الكامل (كل الدفعات وكل الفواتير بالتفصيل) */}
      <AnimatePresence>
        {activeDetail && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.94, y: 18 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.94, y: 18 }}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 max-w-2xl w-full space-y-4 shadow-2xl max-h-[90vh] flex flex-col"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-extrabold text-lg">كشف حساب — {activeDetail.name}</h3>
                  <p className="text-xs text-slate-400">
                    {activeDetail.phone || 'بدون رقم هاتف'} • إجمالي الحركات: {activeDetail.history.length}
                  </p>
                </div>
                <button onClick={() => setDetailPartyId(null)} className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 cursor-pointer">
                  <X size={18} />
                </button>
              </div>

              {/* ملخص 3 أرقام */}
              {(() => {
                const totalCharged = activeDetail.history
                  .filter((h) => h.kind === 'charge')
                  .reduce((s, h) => s + h.amountSyp, 0);
                const totalPaid = activeDetail.history
                  .filter((h) => h.kind === 'payment')
                  .reduce((s, h) => s + h.amountSyp, 0);
                return (
                  <div className="grid grid-cols-3 gap-2.5">
                    <div className="p-3 rounded-2xl bg-rose-500/10 text-center">
                      <div className="text-[11px] text-slate-500">إجمالي الديون</div>
                      <div className="font-extrabold text-sm text-rose-600 mt-0.5">{formatSyp(totalCharged)}</div>
                    </div>
                    <div className="p-3 rounded-2xl bg-emerald-500/10 text-center">
                      <div className="text-[11px] text-slate-500">إجمالي الدفعات</div>
                      <div className="font-extrabold text-sm text-emerald-600 mt-0.5">{formatSyp(totalPaid)}</div>
                    </div>
                    <div className="p-3 rounded-2xl bg-slate-100 dark:bg-slate-950 text-center border border-slate-200 dark:border-slate-800">
                      <div className="text-[11px] text-slate-500">الباقي الآن</div>
                      <div className="font-extrabold text-sm mt-0.5">{formatSyp(activeDetail.balanceSyp)}</div>
                    </div>
                  </div>
                );
              })()}

              {/* أزرار سريعة داخل الكشف */}
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => {
                    setPayTarget(activeDetail);
                    setPayAmount(String(activeDetail.balanceSyp));
                  }}
                  className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold cursor-pointer"
                >
                  + تسجيل دفعة جديدة
                </button>
                <button
                  onClick={() => setManualDebtOpen(!manualDebtOpen)}
                  className="px-4 py-2 rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-400 text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <PlusCircle size={15} weight="bold" /> إضافة دين يدوي
                </button>
                <button
                  onClick={() => sendDetailedWhatsApp(activeDetail)}
                  className="px-4 py-2 rounded-xl bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <WhatsappLogo size={15} weight="fill" /> إرسال الكشف واتساب
                </button>
              </div>

              {manualDebtOpen && (
                <div className="p-3.5 rounded-2xl bg-rose-500/5 border border-rose-500/25 grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="number"
                    value={manualAmount}
                    onChange={(e) => setManualAmount(e.target.value)}
                    placeholder="المبلغ (ليرة جديدة)*"
                    className="p-2.5 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-bold"
                  />
                  <input
                    value={manualNote}
                    onChange={(e) => setManualNote(e.target.value)}
                    placeholder="البيان / السبب*"
                    className="p-2.5 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs"
                  />
                  <button
                    onClick={() => {
                      const amt = Number(manualAmount) || 0;
                      if (amt <= 0) return;
                      onAddManualDebt(activeDetail.id, amt, manualNote.trim() || 'دين يدوي');
                      setManualAmount('');
                      setManualNote('');
                      setManualDebtOpen(false);
                      onToast('تمت إضافة الدين للسجل');
                    }}
                    className="py-2.5 rounded-xl bg-rose-600 text-white text-xs font-bold cursor-pointer"
                  >
                    حفظ الدين
                  </button>
                </div>
              )}

              {/* قائمة كل الحركات والدفعات */}
              <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800 pt-2">
                {activeDetail.history.length === 0 ? (
                  <p className="py-10 text-center text-xs text-slate-400">لا توجد حركات مسجلة لهذا الحساب بعد</p>
                ) : (
                  activeDetail.history.map((h) => (
                    <div key={h.id} className="py-3 flex items-center justify-between gap-3">
                      <div className="flex items-start gap-2.5">
                        <div
                          className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                            h.kind === 'payment'
                              ? 'bg-emerald-500/15 text-emerald-600'
                              : 'bg-rose-500/15 text-rose-500'
                          }`}
                        >
                          {h.kind === 'payment' ? <ArrowDownLeft size={16} weight="bold" /> : <ArrowUpRight size={16} weight="bold" />}
                        </div>
                        <div>
                          <div className="text-xs font-bold">{h.note}</div>
                          <div className="text-[11px] text-slate-400 flex items-center gap-2 mt-0.5">
                            <span>{h.date}</span>
                            {h.via && (
                              <span
                                className={`px-2 py-0.2 rounded-full text-[10px] font-bold ${
                                  h.via === 'sham_cash'
                                    ? 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400'
                                    : 'bg-emerald-500/15 text-emerald-600'
                                }`}
                              >
                                {h.via === 'sham_cash' ? 'شام كاش' : 'كاش بالدرج'}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`text-sm font-extrabold shrink-0 ${
                          h.kind === 'payment' ? 'text-emerald-600' : 'text-rose-500'
                        }`}
                      >
                        {h.kind === 'payment' ? '-' : '+'}
                        {formatSyp(h.amountSyp)}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* نافذة استلام / سداد دفعة */}
      <AnimatePresence>
        {payTarget && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[60] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.94 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.94 }}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 max-w-md w-full space-y-4 shadow-2xl"
            >
              <h3 className="font-extrabold text-base">تسجيل دفعة — {payTarget.name}</h3>
              <input
                type="number"
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                className="w-full p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-lg font-extrabold"
              />
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => setPayVia('cash_syp')}
                  className={`py-2.5 rounded-xl text-xs font-bold border cursor-pointer ${
                    payVia === 'cash_syp' ? 'bg-emerald-600 text-white border-emerald-600' : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  كاش بالدرج
                </button>
                <button
                  onClick={() => setPayVia('sham_cash')}
                  className={`py-2.5 rounded-xl text-xs font-bold border cursor-pointer ${
                    payVia === 'sham_cash' ? 'bg-indigo-600 text-white border-indigo-600' : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  عبر شام كاش
                </button>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    const amt = Number(payAmount) || 0;
                    if (amt <= 0) return;
                    onPayDebt(payTarget.id, amt, payVia);
                    onToast(`تم تسجيل الدفعة وتحديث صندوق ${payVia === 'sham_cash' ? 'شام كاش' : 'الكاش'}`);
                    setPayTarget(null);
                  }}
                  className="flex-1 py-3 rounded-2xl bg-emerald-600 text-white font-bold text-xs cursor-pointer"
                >
                  تثبيت الدفعة
                </button>
                <button
                  onClick={() => setPayTarget(null)}
                  className="px-4 py-3 rounded-2xl bg-slate-100 dark:bg-slate-800 text-xs font-bold cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}