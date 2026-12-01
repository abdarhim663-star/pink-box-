import React, { useMemo, useState } from 'react';
import { Plus, Search, Trash2, X } from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useStore } from '../context/StoreContext';
import { TRANSLATIONS, formatDZD } from '../i18n/translations';
import {
  nowIsoDateTime,
  parseSafeNonNegNumber,
  parseSafePositiveInt,
  todayIsoDate,
} from '../lib/validation';
import { Language, Sale } from '../types/models';

export function SalesModule({ lang }: { lang: Language }) {
  const t = TRANSLATIONS[lang];
  const { products, sales, employees, recordSale, deleteSale } = useStore();

  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Sale | null>(null);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [productId, setProductId] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [unitPrice, setUnitPrice] = useState('');
  const [employeeName, setEmployeeName] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [soldAt, setSoldAt] = useState(nowIsoDateTime());
  const [notes, setNotes] = useState('');

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === productId) || null,
    [products, productId]
  );

  const todayPrefix = todayIsoDate();
  const todayStats = useMemo(() => {
    const todayRows = sales.filter((s) => s.soldAt.startsWith(todayPrefix));
    return {
      total: todayRows.reduce((s, r) => s + r.totalAmount, 0),
      profit: todayRows.reduce((s, r) => s + r.profit, 0),
    };
  }, [sales, todayPrefix]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sales.filter(
      (s) =>
        !q ||
        s.productName.toLowerCase().includes(q) ||
        (s.customerName && s.customerName.toLowerCase().includes(q)) ||
        (s.employeeName && s.employeeName.toLowerCase().includes(q))
    );
  }, [sales, search]);

  const openNewSale = () => {
    const firstAvailable = products.find((p) => p.quantityRemaining > 0) || products[0];
    setProductId(firstAvailable?.id || '');
    setQuantity('1');
    setUnitPrice(firstAvailable ? String(firstAvailable.sellingPrice) : '');
    setEmployeeName(employees.find((e) => e.active)?.fullName || '');
    setCustomerName('');
    setSoldAt(nowIsoDateTime());
    setNotes('');
    setErrorMsg(null);
    setModalOpen(true);
  };

  const handleProductChange = (newId: string) => {
    setProductId(newId);
    const prod = products.find((p) => p.id === newId);
    if (prod) setUnitPrice(String(prod.sellingPrice));
  };

  const previewTotal =
    (Number(quantity) || 0) * (Number(unitPrice) || 0);
  const previewProfit = selectedProduct
    ? ((Number(unitPrice) || 0) - selectedProduct.purchasePrice) * (Number(quantity) || 0)
    : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const qty = parseSafePositiveInt(quantity);
    const price = parseSafeNonNegNumber(unitPrice);
    if (!productId || !selectedProduct || qty === null || price === null || !soldAt.trim()) {
      setErrorMsg(t.requiredField);
      return;
    }
    if (qty > selectedProduct.quantityRemaining) {
      setErrorMsg(t.sale.insufficientStock);
      return;
    }

    setBusy(true);
    try {
      await recordSale({
        productId,
        quantity: qty,
        unitPrice: price,
        employeeName: employeeName.trim() || undefined,
        customerName: customerName.trim() || undefined,
        soldAt: soldAt.trim(),
        notes: notes.trim() || undefined,
      });
      setModalOpen(false);
    } catch (err) {
      if (err instanceof Error && err.message === 'INSUFFICIENT_STOCK') {
        setErrorMsg(t.sale.insufficientStock);
      } else {
        setErrorMsg(err instanceof Error ? err.message : t.requiredField);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-[#111113]">{t.sale.title}</h2>
          <p className="text-xs text-zinc-500 mt-1">
            {t.sale.todaySales}: <span className="font-mono-num font-bold text-[#111113]">{formatDZD(todayStats.total, lang)}</span>
            <span className="mx-2" aria-hidden="true">·</span>
            {t.sale.todayProfit}: <span className="font-mono-num font-bold text-emerald-700">{formatDZD(todayStats.profit, lang)}</span>
          </p>
        </div>

        <button
          type="button"
          onClick={openNewSale}
          disabled={products.length === 0}
          className="min-h-[46px] px-5 rounded-xl bg-[#D9467A] text-white text-sm font-semibold hover:bg-[#9D174D] disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>{t.sale.addSale}</span>
        </button>
      </div>

      <div className="bg-white border border-zinc-200 rounded-2xl p-4">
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
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-zinc-200 rounded-2xl p-10 text-center space-y-3">
          <p className="text-sm text-zinc-500">{t.noData}</p>
        </div>
      ) : (
        <div className="bg-white border border-zinc-200 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-zinc-50 border-b border-zinc-200 text-xs text-zinc-500">
                <tr>
                  <th className="text-start py-3.5 px-4 font-semibold">{t.sale.product}</th>
                  <th className="text-start py-3.5 px-4 font-semibold">{t.sale.quantity}</th>
                  <th className="text-start py-3.5 px-4 font-semibold">{t.sale.unitPrice}</th>
                  <th className="text-start py-3.5 px-4 font-semibold">{t.sale.totalAmount}</th>
                  <th className="text-start py-3.5 px-4 font-semibold">{t.profit}</th>
                  <th className="text-start py-3.5 px-4 font-semibold">{t.sale.soldAt}</th>
                  <th className="text-end py-3.5 px-4 font-semibold">{t.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {filtered.map((s) => (
                  <tr key={s.id} className="hover:bg-zinc-50/70">
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-[#111113]">{s.productName}</div>
                      <div className="text-xs text-zinc-500">
                        {[s.employeeName, s.customerName].filter(Boolean).join(' · ') || s.category || '—'}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-mono-num font-semibold">{s.quantity}</td>
                    <td className="py-3.5 px-4 font-mono-num text-zinc-600">{formatDZD(s.unitPrice, lang)}</td>
                    <td className="py-3.5 px-4 font-mono-num font-bold text-[#111113]">
                      {formatDZD(s.totalAmount, lang)}
                    </td>
                    <td className={`py-3.5 px-4 font-mono-num font-bold ${s.profit >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                      {formatDZD(s.profit, lang)}
                    </td>
                    <td className="py-3.5 px-4 font-mono-num text-xs text-zinc-500">
                      {s.soldAt.replace('T', ' ')}
                    </td>
                    <td className="py-3.5 px-4 text-end">
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(s)}
                        className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-lg text-zinc-500 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                        aria-label={t.delete}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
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
              <h3 className="text-lg font-bold text-[#111113]">{t.sale.addSale}</h3>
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
                <label className="block text-xs font-semibold text-zinc-700">{t.sale.product}</label>
                <select
                  value={productId}
                  onChange={(e) => handleProductChange(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-zinc-200 text-sm bg-white focus:outline-none focus:border-[#D9467A]"
                  required
                >
                  <option value="">{t.sale.selectProduct}</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id} disabled={p.quantityRemaining === 0}>
                      {p.name} ({p.quantityRemaining}) — {formatDZD(p.sellingPrice, lang)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-zinc-700">{t.sale.quantity}</label>
                  <input
                    type="number"
                    min="1"
                    max={selectedProduct?.quantityRemaining || undefined}
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-zinc-200 text-sm font-mono-num focus:outline-none focus:border-[#D9467A]"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-zinc-700">{t.sale.unitPrice}</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={unitPrice}
                    onChange={(e) => setUnitPrice(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-zinc-200 text-sm font-mono-num focus:outline-none focus:border-[#D9467A]"
                    required
                  />
                </div>
              </div>

              <div className="bg-[#FDF2F8] border border-pink-200 rounded-xl p-3.5 grid grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-zinc-600 block">{t.sale.totalAmount}</span>
                  <span className="text-base font-bold font-mono-num text-[#111113]">
                    {formatDZD(previewTotal, lang)}
                  </span>
                </div>
                <div>
                  <span className="text-zinc-600 block">{t.sale.estimatedProfit}</span>
                  <span className="text-base font-bold font-mono-num text-emerald-700">
                    {formatDZD(previewProfit, lang)}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-zinc-700">{t.sale.employee}</label>
                  <input
                    list="pb-staff"
                    value={employeeName}
                    onChange={(e) => setEmployeeName(e.target.value)}
                    maxLength={80}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-zinc-200 text-sm focus:outline-none focus:border-[#D9467A]"
                  />
                  <datalist id="pb-staff">
                    {employees.map((emp) => (
                      <option key={emp.id} value={emp.fullName} />
                    ))}
                  </datalist>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-zinc-700">{t.sale.customer}</label>
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    maxLength={100}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-zinc-200 text-sm focus:outline-none focus:border-[#D9467A]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-zinc-700">{t.sale.soldAt}</label>
                <input
                  type="datetime-local"
                  value={soldAt}
                  onChange={(e) => setSoldAt(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-zinc-200 text-sm font-mono-num focus:outline-none focus:border-[#D9467A]"
                  required
                />
              </div>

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
                  className="flex-1 min-h-[46px] rounded-xl bg-[#D9467A] text-white text-sm font-semibold hover:bg-[#9D174D] disabled:opacity-50 cursor-pointer"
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
            await deleteSale(deleteTarget);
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
