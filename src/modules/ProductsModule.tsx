import React, { useMemo, useState } from 'react';
import { AlertTriangle, Edit3, Plus, Search, Trash2, X } from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import { TRANSLATIONS, formatDZD, formatNumber } from '../i18n/translations';
import { isValidNonEmptyString, parseSafeNonNegNumber } from '../lib/validation';
import { BLUEPRINT_LIMITS, Language, Product } from '../types/models';

interface ProductsModuleProps {
  lang: Language;
  mode: 'products' | 'inventory';
}

export function ProductsModule({ lang, mode }: ProductsModuleProps) {
  const t = TRANSLATIONS[lang];
  const { workspace } = useAuth();
  const { products, addProduct, updateProduct, deleteProduct } = useStore();

  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [lowOnly, setLowOnly] = useState(mode === 'inventory');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [category, setCategory] = useState<string>(t.prod.categories[0]);
  const [sku, setSku] = useState('');
  const [purchasePrice, setPurchasePrice] = useState('');
  const [sellingPrice, setSellingPrice] = useState('');
  const [quantityPurchased, setQuantityPurchased] = useState('');
  const [quantityRemaining, setQuantityRemaining] = useState('');
  const [minStockAlert, setMinStockAlert] = useState(String(workspace?.lowStockThreshold ?? 5));
  const [notes, setNotes] = useState('');

  const categories = useMemo(() => {
    const set = new Set<string>(t.prod.categories);
    products.forEach((p) => {
      if (p.category) set.add(p.category);
    });
    return Array.from(set);
  }, [products, t.prod.categories]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const matchesQ =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        (p.sku && p.sku.toLowerCase().includes(q));
      const matchesCat = selectedCategory === 'ALL' || p.category === selectedCategory;
      const matchesLow = !lowOnly || p.quantityRemaining <= p.minStockAlert;
      return matchesQ && matchesCat && matchesLow;
    });
  }, [products, search, selectedCategory, lowOnly]);

  const totals = useMemo(() => {
    const totalUnits = products.reduce((s, p) => s + p.quantityRemaining, 0);
    const lowCount = products.filter((p) => p.quantityRemaining <= p.minStockAlert).length;
    const costVal = products.reduce((s, p) => s + p.quantityRemaining * p.purchasePrice, 0);
    const retailVal = products.reduce((s, p) => s + p.quantityRemaining * p.sellingPrice, 0);
    return { totalUnits, lowCount, costVal, retailVal };
  }, [products]);

  const openCreate = () => {
    setEditing(null);
    setName('');
    setCategory(t.prod.categories[0]);
    setSku('');
    setPurchasePrice('');
    setSellingPrice('');
    setQuantityPurchased('');
    setQuantityRemaining('');
    setMinStockAlert(String(workspace?.lowStockThreshold ?? 5));
    setNotes('');
    setErrorMsg(null);
    setModalOpen(true);
  };

  const openEdit = (p: Product) => {
    setEditing(p);
    setName(p.name);
    setCategory(p.category);
    setSku(p.sku || '');
    setPurchasePrice(String(p.purchasePrice));
    setSellingPrice(String(p.sellingPrice));
    setQuantityPurchased(String(p.quantityPurchased));
    setQuantityRemaining(String(p.quantityRemaining));
    setMinStockAlert(String(p.minStockAlert));
    setNotes(p.notes || '');
    setErrorMsg(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const pPrice = parseSafeNonNegNumber(purchasePrice);
    const sPrice = parseSafeNonNegNumber(sellingPrice);
    const qPurch = parseSafeNonNegNumber(quantityPurchased);
    const qRem = parseSafeNonNegNumber(quantityRemaining === '' ? quantityPurchased : quantityRemaining);
    const minAlert = parseSafeNonNegNumber(minStockAlert);

    if (
      !isValidNonEmptyString(name, BLUEPRINT_LIMITS.NAME_MAX_LEN) ||
      !isValidNonEmptyString(category, BLUEPRINT_LIMITS.CATEGORY_MAX_LEN) ||
      pPrice === null ||
      sPrice === null ||
      qPurch === null ||
      qRem === null ||
      minAlert === null
    ) {
      setErrorMsg(t.requiredField);
      return;
    }

    setBusy(true);
    try {
      const payload = {
        name: name.trim(),
        category: category.trim(),
        sku: sku.trim(),
        purchasePrice: pPrice,
        sellingPrice: sPrice,
        quantityPurchased: qPurch,
        quantityRemaining: qRem,
        minStockAlert: minAlert,
        notes: notes.trim(),
      };
      if (editing) {
        await updateProduct(editing.id, payload);
      } else {
        await addProduct(payload);
      }
      setModalOpen(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t.requiredField);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await deleteProduct(deleteTarget.id);
      setDeleteTarget(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-[#111113]">
            {mode === 'inventory' ? t.prod.inventoryTitle : t.prod.title}
          </h2>
          <p className="text-xs text-zinc-500 mt-1">
            {t.prod.totalUnits}: <span className="font-mono-num font-bold text-[#111113]">{formatNumber(totals.totalUnits)}</span>
            <span className="mx-2" aria-hidden="true">·</span>
            {t.prod.stockValuation}: <span className="font-mono-num font-bold text-[#111113]">{formatDZD(totals.costVal, lang)}</span>
            <span className="mx-2" aria-hidden="true">·</span>
            {t.prod.lowCount}: <span className="font-mono-num font-bold text-[#D9467A]">{totals.lowCount}</span>
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="min-h-[46px] px-5 rounded-xl bg-[#111113] text-white text-sm font-semibold hover:bg-zinc-800 flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-4 h-4 text-[#F472B6]" />
          <span>{t.prod.addProduct}</span>
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white border border-zinc-200 rounded-2xl p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="relative md:col-span-2">
            <Search className="w-4 h-4 text-zinc-400 absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.searchPlaceholder}
              className="w-full min-h-[44px] ps-10 pe-3.5 rounded-xl border border-zinc-200 text-sm focus:outline-none focus:border-[#D9467A]"
            />
          </div>

          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="min-h-[44px] px-3.5 rounded-xl border border-zinc-200 text-sm bg-white focus:outline-none focus:border-[#D9467A]"
          >
            <option value="ALL">{t.all}</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setLowOnly((v) => !v)}
            className={`min-h-[38px] px-3.5 rounded-lg border text-xs font-semibold flex items-center gap-2 cursor-pointer ${
              lowOnly
                ? 'bg-[#FDF2F8] border-[#D9467A] text-[#9D174D]'
                : 'bg-white border-zinc-200 text-zinc-600'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>{t.prod.lowStockOnly}</span>
          </button>
        </div>
      </div>

      {/* List / Table */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-zinc-200 rounded-2xl p-10 text-center space-y-3">
          <p className="text-sm text-zinc-500">{t.noData}</p>
          <button
            type="button"
            onClick={openCreate}
            className="min-h-[44px] px-5 rounded-xl bg-[#D9467A] text-white text-xs font-semibold cursor-pointer"
          >
            {t.prod.addProduct}
          </button>
        </div>
      ) : (
        <div className="bg-white border border-zinc-200 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-zinc-50 border-b border-zinc-200 text-xs text-zinc-500">
                <tr>
                  <th className="text-start py-3.5 px-4 font-semibold">{t.prod.name}</th>
                  <th className="text-start py-3.5 px-4 font-semibold">{t.prod.purchasePrice}</th>
                  <th className="text-start py-3.5 px-4 font-semibold">{t.prod.sellingPrice}</th>
                  <th className="text-start py-3.5 px-4 font-semibold">{t.prod.qtyRemaining}</th>
                  <th className="text-start py-3.5 px-4 font-semibold">{t.status}</th>
                  <th className="text-end py-3.5 px-4 font-semibold">{t.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {filtered.map((p) => {
                  const isOut = p.quantityRemaining === 0;
                  const isLow = !isOut && p.quantityRemaining <= p.minStockAlert;
                  const margin = p.sellingPrice - p.purchasePrice;
                  return (
                    <tr key={p.id} className="hover:bg-zinc-50/70">
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-[#111113]">{p.name}</div>
                        <div className="text-xs text-zinc-500">
                          {p.category}
                          {p.sku ? ` · ${p.sku}` : ''}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-mono-num text-zinc-700">
                        {formatDZD(p.purchasePrice, lang)}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-mono-num font-semibold text-[#111113]">
                          {formatDZD(p.sellingPrice, lang)}
                        </div>
                        <div className="text-[11px] font-mono-num text-emerald-700">
                          +{formatDZD(margin, lang)}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-mono-num font-bold text-[#111113]">
                        {formatNumber(p.quantityRemaining)}
                        <span className="text-xs font-normal text-zinc-400">
                          {' '}
                          / {formatNumber(p.quantityPurchased)}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-xs font-semibold">
                        {isOut ? (
                          <span className="text-rose-600">{t.prod.outOfStock}</span>
                        ) : isLow ? (
                          <span className="text-amber-700">{t.prod.lowStock}</span>
                        ) : (
                          <span className="text-emerald-700">{t.prod.inStock}</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(p)}
                            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-zinc-600 hover:bg-zinc-100 hover:text-[#111113] cursor-pointer"
                            aria-label={t.edit}
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(p)}
                            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-zinc-500 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                            aria-label={t.delete}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl max-h-[90vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#111113]">
                {editing ? t.prod.editProduct : t.prod.addProduct}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center text-zinc-500 rounded-xl cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-zinc-700">{t.prod.name}</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={BLUEPRINT_LIMITS.NAME_MAX_LEN}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-zinc-200 text-sm focus:outline-none focus:border-[#D9467A]"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-zinc-700">{t.prod.category}</label>
                  <input
                    list="pb-categories"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    maxLength={BLUEPRINT_LIMITS.CATEGORY_MAX_LEN}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-zinc-200 text-sm focus:outline-none focus:border-[#D9467A]"
                    required
                  />
                  <datalist id="pb-categories">
                    {categories.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-zinc-700">{t.prod.sku}</label>
                  <input
                    type="text"
                    value={sku}
                    onChange={(e) => setSku(e.target.value)}
                    maxLength={BLUEPRINT_LIMITS.SKU_MAX_LEN}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-zinc-200 text-sm font-mono-num focus:outline-none focus:border-[#D9467A]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-zinc-700">
                    {t.prod.purchasePrice}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={purchasePrice}
                    onChange={(e) => setPurchasePrice(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-zinc-200 text-sm font-mono-num focus:outline-none focus:border-[#D9467A]"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-zinc-700">
                    {t.prod.sellingPrice}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={sellingPrice}
                    onChange={(e) => setSellingPrice(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-zinc-200 text-sm font-mono-num focus:outline-none focus:border-[#D9467A]"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-zinc-700">
                    {t.prod.qtyPurchased}
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={quantityPurchased}
                    onChange={(e) => {
                      setQuantityPurchased(e.target.value);
                      if (!editing) setQuantityRemaining(e.target.value);
                    }}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-zinc-200 text-sm font-mono-num focus:outline-none focus:border-[#D9467A]"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-zinc-700">
                    {t.prod.qtyRemaining}
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={quantityRemaining}
                    onChange={(e) => setQuantityRemaining(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-zinc-200 text-sm font-mono-num focus:outline-none focus:border-[#D9467A]"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-zinc-700">
                    {t.prod.minAlert}
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={minStockAlert}
                    onChange={(e) => setMinStockAlert(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-zinc-200 text-sm font-mono-num focus:outline-none focus:border-[#D9467A]"
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-zinc-700">{t.notes}</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  maxLength={BLUEPRINT_LIMITS.NOTES_MAX_LEN}
                  className="w-full p-3 rounded-xl border border-zinc-200 text-sm focus:outline-none focus:border-[#D9467A]"
                />
              </div>

              {errorMsg && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
                  {errorMsg}
                </div>
              )}

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="flex-1 min-h-[46px] rounded-xl border border-zinc-200 text-sm font-semibold text-[#111113] cursor-pointer"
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
        message={`${t.confirmDeleteMsg} (${deleteTarget?.name || ''})`}
        confirmLabel={t.delete}
        cancelLabel={t.cancel}
        busy={busy}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
