import React, { useMemo, useState } from 'react';
import { Plus, Search, Trash2, X } from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useStore } from '../context/StoreContext';
import { TRANSLATIONS, formatDZD } from '../i18n/translations';
import {
  isValidNonEmptyString,
  parseSafeNonNegNumber,
  parseSafePositiveInt,
  todayIsoDate,
} from '../lib/validation';
import { BLUEPRINT_LIMITS, Language, Purchase } from '../types/models';

export function PurchasesModule({ lang }: { lang: Language }) {
  const t = TRANSLATIONS[lang];
  const { products, purchases, recordPurchase, deletePurchase } = useStore();

  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Purchase | null>(null);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [supplierName, setSupplierName] = useState('');
  const [productId, setProductId] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [unitPurchasePrice, setUnitPurchasePrice] = useState('');
  const [purchasedAt, setPurchasedAt] = useState(todayIsoDate());
  const [notes, setNotes] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return purchases.filter(
      (p) =>
        !q ||
        p.supplierName.toLowerCase().includes(q) ||
        p.productName.toLowerCase().includes(q)
    );
  }, [purchases, search]);

  const totalCostSum = useMemo(
    () => filtered.reduce((sum, p) => sum + p.totalCost, 0),
    [filtered]
  );

  const openModal = () => {
    const first = products[0];
    setSupplierName('');
    setProductId(first?.id || '');
    setQuantity('1');
    setUnitPurchasePrice(first ? String(first.purchasePrice) : '');
    setPurchasedAt(todayIsoDate());
    setNotes('');
    setErrorMsg(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const qty = parseSafePositiveInt(quantity);
    const price = parseSafeNonNegNumber(unitPurchasePrice);
    if (
      !isValidNonEmptyString(supplierName, BLUEPRINT_LIMITS.NAME_MAX_LEN) ||
      !productId ||
      qty === null ||
      price === null ||
      !purchasedAt
    ) {
      setErrorMsg(t.requiredField);
      return;
    }

    setBusy(true);
    try {
      await recordPurchase({
        supplierName: supplierName.trim(),
        productId,
        quantity: qty,
        unitPurchasePrice: price,
        purchasedAt,
        notes: notes.trim() || undefined,
      });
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
          <h2 className="text-xl sm:text-2xl font-bold text-[#111113]">{t.purch.title}</h2>
          <p className="text-xs text-zinc-500 mt-1">
            {t.total}: <span className="font-mono-num font-bold text-[#111113]">{formatDZD(totalCostSum, lang)}</span>
          </p>
        </div>

        <button
          type="button"
          onClick={openModal}
          disabled={products.length === 0}
          className="min-h-[46px] px-5 rounded-xl bg-[#111113] text-white text-sm font-semibold hover:bg-zinc-800 disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-4 h-4 text-[#F472B6]" />
          <span>{t.purch.addPurchase}</span>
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
        <div className="bg-white border border-zinc-200 rounded-2xl p-10 text-center">
          <p className="text-sm text-zinc-500">{t.noData}</p>
        </div>
      ) : (
        <div className="bg-white border border-zinc-200 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-zinc-50 border-b border-zinc-200 text-xs text-zinc-500">
                <tr>
                  <th className="text-start py-3.5 px-4 font-semibold">{t.purch.supplier}</th>
                  <th className="text-start py-3.5 px-4 font-semibold">{t.purch.product}</th>
                  <th className="text-start py-3.5 px-4 font-semibold">{t.purch.quantity}</th>
                  <th className="text-start py-3.5 px-4 font-semibold">{t.purch.unitPrice}</th>
                  <th className="text-start py-3.5 px-4 font-semibold">{t.purch.totalCost}</th>
                  <th className="text-start py-3.5 px-4 font-semibold">{t.date}</th>
                  <th className="text-end py-3.5 px-4 font-semibold">{t.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {filtered.map((p) => (
                  <tr key={p.id} className="hover:bg-zinc-50/70">
                    <td className="py-3.5 px-4 font-semibold text-[#111113]">{p.supplierName}</td>
                    <td className="py-3.5 px-4 text-zinc-700">{p.productName}</td>
                    <td className="py-3.5 px-4 font-mono-num font-semibold">{p.quantity}</td>
                    <td className="py-3.5 px-4 font-mono-num text-zinc-600">{formatDZD(p.unitPurchasePrice, lang)}</td>
                    <td className="py-3.5 px-4 font-mono-num font-bold text-[#111113]">{formatDZD(p.totalCost, lang)}</td>
                    <td className="py-3.5 px-4 font-mono-num text-xs text-zinc-500">{p.purchasedAt}</td>
                    <td className="py-3.5 px-4 text-end">
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(p)}
                        className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-lg text-zinc-500 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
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
              <h3 className="text-lg font-bold text-[#111113]">{t.purch.addPurchase}</h3>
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
                <label className="block text-xs font-semibold text-zinc-700">{t.purch.supplier}</label>
                <input
                  type="text"
                  value={supplierName}
                  onChange={(e) => setSupplierName(e.target.value)}
                  maxLength={BLUEPRINT_LIMITS.NAME_MAX_LEN}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-zinc-200 text-sm focus:outline-none focus:border-[#D9467A]"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-zinc-700">{t.purch.product}</label>
                <select
                  value={productId}
                  onChange={(e) => {
                    setProductId(e.target.value);
                    const prod = products.find((p) => p.id === e.target.value);
                    if (prod) setUnitPurchasePrice(String(prod.purchasePrice));
                  }}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-zinc-200 text-sm bg-white focus:outline-none focus:border-[#D9467A]"
                  required
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.quantityRemaining})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-zinc-700">{t.purch.quantity}</label>
                  <input
                    type="number"
                    min="1"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-zinc-200 text-sm font-mono-num focus:outline-none focus:border-[#D9467A]"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-zinc-700">{t.purch.unitPrice}</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={unitPurchasePrice}
                    onChange={(e) => setUnitPurchasePrice(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-zinc-200 text-sm font-mono-num focus:outline-none focus:border-[#D9467A]"
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-zinc-700">{t.purch.purchasedAt}</label>
                <input
                  type="date"
                  value={purchasedAt}
                  onChange={(e) => setPurchasedAt(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-zinc-200 text-sm font-mono-num focus:outline-none focus:border-[#D9467A]"
                  required
                />
              </div>

              <p className="text-xs text-zinc-500">{t.purch.autoStockNote}</p>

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
            await deletePurchase(deleteTarget);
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
