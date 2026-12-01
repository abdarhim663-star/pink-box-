import React, { useMemo, useState } from 'react';
import { Edit3, Plus, Search, Trash2, X } from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useStore } from '../context/StoreContext';
import { TRANSLATIONS, formatDZD } from '../i18n/translations';
import { isValidNonEmptyString, parseSafeNonNegNumber, todayIsoDate } from '../lib/validation';
import { BLUEPRINT_LIMITS, Expense, ExpenseCategory, Language } from '../types/models';

const EXPENSE_CATS: ExpenseCategory[] = [
  'rent',
  'salary',
  'electricity',
  'transport',
  'marketing',
  'maintenance',
  'other',
];

export function ExpensesModule({ lang }: { lang: Language }) {
  const t = TRANSLATIONS[lang];
  const { expenses, addExpense, updateExpense, deleteExpense } = useStore();

  const [search, setSearch] = useState('');
  const [monthFilter, setMonthFilter] = useState(todayIsoDate().slice(0, 7));
  const [catFilter, setCatFilter] = useState<string>('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Expense | null>(null);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [category, setCategory] = useState<ExpenseCategory>('rent');
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [expenseDate, setExpenseDate] = useState(todayIsoDate());
  const [isSharedPartnerExpense, setIsSharedPartnerExpense] = useState(true);
  const [notes, setNotes] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return expenses.filter((e) => {
      const mMonth = !monthFilter || e.expenseDate.startsWith(monthFilter);
      const mCat = catFilter === 'ALL' || e.category === catFilter;
      const mSearch = !q || e.title.toLowerCase().includes(q);
      return mMonth && mCat && mSearch;
    });
  }, [expenses, monthFilter, catFilter, search]);

  const totalAmount = useMemo(
    () => filtered.reduce((s, e) => s + e.amount, 0),
    [filtered]
  );

  const openCreate = () => {
    setEditing(null);
    setCategory('rent');
    setTitle('');
    setAmount('');
    setExpenseDate(todayIsoDate());
    setIsSharedPartnerExpense(true);
    setNotes('');
    setErrorMsg(null);
    setModalOpen(true);
  };

  const openEdit = (exp: Expense) => {
    setEditing(exp);
    setCategory(exp.category);
    setTitle(exp.title);
    setAmount(String(exp.amount));
    setExpenseDate(exp.expenseDate);
    setIsSharedPartnerExpense(exp.isSharedPartnerExpense);
    setNotes(exp.notes || '');
    setErrorMsg(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const num = parseSafeNonNegNumber(amount);
    if (!isValidNonEmptyString(title, BLUEPRINT_LIMITS.TITLE_MAX_LEN) || num === null || !expenseDate) {
      setErrorMsg(t.requiredField);
      return;
    }

    setBusy(true);
    try {
      const payload = {
        category,
        title: title.trim(),
        amount: num,
        expenseDate,
        isSharedPartnerExpense,
        notes: notes.trim(),
      };
      if (editing) {
        await updateExpense(editing.id, payload);
      } else {
        await addExpense(payload);
      }
      setModalOpen(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t.requiredField);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-[#111113]">{t.exp.title}</h2>
          <p className="text-xs text-zinc-500 mt-1">
            {t.total}: <span className="font-mono-num font-bold text-[#111113]">{formatDZD(totalAmount, lang)}</span>
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="min-h-[46px] px-5 rounded-xl bg-[#111113] text-white text-sm font-semibold hover:bg-zinc-800 flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-4 h-4 text-[#F472B6]" />
          <span>{t.exp.addExpense}</span>
        </button>
      </div>

      <div className="bg-white border border-zinc-200 rounded-2xl p-4 grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-zinc-400 absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.searchPlaceholder}
            className="w-full min-h-[44px] ps-10 pe-3.5 rounded-xl border border-zinc-200 text-sm focus:outline-none focus:border-[#D9467A]"
          />
        </div>
        <input
          type="month"
          value={monthFilter}
          onChange={(e) => setMonthFilter(e.target.value)}
          className="min-h-[44px] px-3.5 rounded-xl border border-zinc-200 text-sm font-mono-num focus:outline-none focus:border-[#D9467A]"
        />
        <select
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value)}
          className="min-h-[44px] px-3.5 rounded-xl border border-zinc-200 text-sm bg-white focus:outline-none focus:border-[#D9467A]"
        >
          <option value="ALL">{t.all}</option>
          {EXPENSE_CATS.map((c) => (
            <option key={c} value={c}>
              {t.exp.categories[c]}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-zinc-200 rounded-2xl p-10 text-center">
          <p className="text-sm text-zinc-500">{t.noData}</p>
        </div>
      ) : (
        <div className="bg-white border border-zinc-200 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-zinc-50 border-b border-zinc-200 text-xs text-zinc-500">
                <tr>
                  <th className="text-start py-3.5 px-4 font-semibold">{t.exp.expenseTitle}</th>
                  <th className="text-start py-3.5 px-4 font-semibold">{t.exp.category}</th>
                  <th className="text-start py-3.5 px-4 font-semibold">{t.exp.amount}</th>
                  <th className="text-start py-3.5 px-4 font-semibold">{t.date}</th>
                  <th className="text-end py-3.5 px-4 font-semibold">{t.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {filtered.map((e) => (
                  <tr key={e.id} className="hover:bg-zinc-50/70">
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-[#111113]">{e.title}</div>
                      {e.isSharedPartnerExpense && (
                        <div className="text-xs text-[#D9467A]">{t.exp.sharedWithPartner}</div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-zinc-600">{t.exp.categories[e.category]}</td>
                    <td className="py-3.5 px-4 font-mono-num font-bold text-[#111113]">
                      {formatDZD(e.amount, lang)}
                    </td>
                    <td className="py-3.5 px-4 font-mono-num text-xs text-zinc-500">{e.expenseDate}</td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(e)}
                          className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-zinc-600 hover:bg-zinc-100 cursor-pointer"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(e)}
                          className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-zinc-500 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl max-h-[90vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#111113]">{t.exp.addExpense}</h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center text-zinc-500 rounded-xl cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-zinc-700">{t.exp.category}</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-zinc-200 text-sm bg-white focus:outline-none focus:border-[#D9467A]"
                >
                  {EXPENSE_CATS.map((c) => (
                    <option key={c} value={c}>
                      {t.exp.categories[c]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-zinc-700">{t.exp.expenseTitle}</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={BLUEPRINT_LIMITS.TITLE_MAX_LEN}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-zinc-200 text-sm focus:outline-none focus:border-[#D9467A]"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-zinc-700">{t.exp.amount}</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-zinc-200 text-sm font-mono-num focus:outline-none focus:border-[#D9467A]"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-zinc-700">{t.exp.date}</label>
                  <input
                    type="date"
                    value={expenseDate}
                    onChange={(e) => setExpenseDate(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-zinc-200 text-sm font-mono-num focus:outline-none focus:border-[#D9467A]"
                    required
                  />
                </div>
              </div>

              <label className="flex items-center gap-3 min-h-[44px] cursor-pointer">
                <input
                  type="checkbox"
                  checked={isSharedPartnerExpense}
                  onChange={(e) => setIsSharedPartnerExpense(e.target.checked)}
                  className="w-4 h-4 accent-[#D9467A]"
                />
                <span className="text-sm font-medium text-[#111113]">{t.exp.sharedWithPartner}</span>
              </label>

              {errorMsg && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
                  {errorMsg}
                </div>
              )}

              <div className="flex gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="flex-1 min-h-[46px] rounded-xl border border-zinc-200 text-sm font-semibold cursor-pointer"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="flex-1 min-h-[46px] rounded-xl bg-[#111113] text-white text-sm font-semibold hover:bg-zinc-800 disabled:opacity-50 cursor-pointer"
                >
                  {t.save}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={t.confirmDeleteTitle}
        message={t.confirmDeleteMsg}
        confirmLabel={t.delete}
        cancelLabel={t.cancel}
        busy={busy}
        onConfirm={async () => {
          if (!deleteTarget) return;
          setBusy(true);
          try {
            await deleteExpense(deleteTarget.id);
            setDeleteTarget(null);
          } finally {
            setBusy(false);
          }
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
