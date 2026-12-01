import React, { useMemo, useState } from 'react';
import { Check, Edit3, Phone, Plus, Search, Trash2, X } from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useStore } from '../context/StoreContext';
import { TRANSLATIONS, formatDZD } from '../i18n/translations';
import { isValidNonEmptyString, parseSafeNonNegNumber, todayIsoDate } from '../lib/validation';
import {
  BLUEPRINT_LIMITS,
  Language,
  PaymentStatus,
  RentalBooking,
  RentalServiceType,
  ReturnStatus,
} from '../types/models';

export function RentalsModule({ lang }: { lang: Language }) {
  const t = TRANSLATIONS[lang];
  const { rentals, addRental, updateRental, deleteRental } = useStore();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | ReturnStatus>('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<RentalBooking | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<RentalBooking | null>(null);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [serviceType, setServiceType] = useState<RentalServiceType>('rental');
  const [itemName, setItemName] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [bookingDate, setBookingDate] = useState(todayIsoDate());
  const [rentalDate, setRentalDate] = useState(todayIsoDate());
  const [returnDate, setReturnDate] = useState(todayIsoDate());
  const [price, setPrice] = useState('');
  const [depositPaid, setDepositPaid] = useState('');
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>('partial');
  const [returnStatus, setReturnStatus] = useState<ReturnStatus>('pending');
  const [notes, setNotes] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rentals.filter((r) => {
      const mStatus = statusFilter === 'ALL' || r.returnStatus === statusFilter;
      const mQ =
        !q ||
        r.itemName.toLowerCase().includes(q) ||
        r.customerName.toLowerCase().includes(q) ||
        r.customerPhone.toLowerCase().includes(q);
      return mStatus && mQ;
    });
  }, [rentals, statusFilter, search]);

  const summary = useMemo(() => {
    const outstandingItems = rentals.filter((r) => r.returnStatus !== 'returned').length;
    const collected = rentals.reduce((s, r) => s + r.depositPaid, 0);
    const remainingDue = rentals.reduce((s, r) => s + Math.max(0, r.price - r.depositPaid), 0);
    return { outstandingItems, collected, remainingDue };
  }, [rentals]);

  const openCreate = () => {
    setEditing(null);
    setServiceType('rental');
    setItemName('');
    setCustomerName('');
    setCustomerPhone('');
    setBookingDate(todayIsoDate());
    setRentalDate(todayIsoDate());
    setReturnDate(todayIsoDate());
    setPrice('');
    setDepositPaid('0');
    setPaymentStatus('unpaid');
    setReturnStatus('pending');
    setNotes('');
    setErrorMsg(null);
    setModalOpen(true);
  };

  const openEdit = (r: RentalBooking) => {
    setEditing(r);
    setServiceType(r.serviceType);
    setItemName(r.itemName);
    setCustomerName(r.customerName);
    setCustomerPhone(r.customerPhone);
    setBookingDate(r.bookingDate);
    setRentalDate(r.rentalDate);
    setReturnDate(r.returnDate);
    setPrice(String(r.price));
    setDepositPaid(String(r.depositPaid));
    setPaymentStatus(r.paymentStatus);
    setReturnStatus(r.returnStatus);
    setNotes(r.notes || '');
    setErrorMsg(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const pNum = parseSafeNonNegNumber(price);
    const depNum = parseSafeNonNegNumber(depositPaid || '0');
    if (
      !isValidNonEmptyString(itemName, BLUEPRINT_LIMITS.TITLE_MAX_LEN) ||
      !isValidNonEmptyString(customerName, BLUEPRINT_LIMITS.NAME_MAX_LEN) ||
      !isValidNonEmptyString(customerPhone, BLUEPRINT_LIMITS.PHONE_MAX_LEN) ||
      pNum === null ||
      depNum === null ||
      !bookingDate ||
      !rentalDate ||
      !returnDate
    ) {
      setErrorMsg(t.requiredField);
      return;
    }

    const autoPayStatus: PaymentStatus =
      depNum >= pNum && pNum > 0 ? 'paid' : depNum > 0 ? 'partial' : paymentStatus;

    setBusy(true);
    try {
      const payload = {
        serviceType,
        itemName: itemName.trim(),
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        bookingDate,
        rentalDate,
        returnDate,
        price: pNum,
        depositPaid: depNum,
        paymentStatus: autoPayStatus,
        returnStatus,
        notes: notes.trim(),
      };
      if (editing) {
        await updateRental(editing.id, payload);
      } else {
        await addRental(payload);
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
          <h2 className="text-xl sm:text-2xl font-bold text-[#111113]">{t.rent.title}</h2>
          <p className="text-xs text-zinc-500 mt-1">
            {t.dash.collectedRentals}: <span className="font-mono-num font-bold text-[#111113]">{formatDZD(summary.collected, lang)}</span>
            <span className="mx-2" aria-hidden="true">·</span>
            {t.rent.remainingDue}: <span className="font-mono-num font-bold text-amber-700">{formatDZD(summary.remainingDue, lang)}</span>
            <span className="mx-2" aria-hidden="true">·</span>
            {t.dash.activeRentals}: <span className="font-mono-num font-bold text-[#D9467A]">{summary.outstandingItems}</span>
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="min-h-[46px] px-5 rounded-xl bg-[#D9467A] text-white text-sm font-semibold hover:bg-[#9D174D] flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>{t.rent.addBooking}</span>
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white border border-zinc-200 rounded-2xl p-4 space-y-3">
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

        <div className="flex flex-wrap gap-2">
          {(['ALL', 'pending', 'delivered', 'returned'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                statusFilter === st
                  ? 'bg-[#111113] border-[#111113] text-white'
                  : 'bg-white border-zinc-200 text-zinc-600 hover:text-[#111113]'
              }`}
            >
              {st === 'ALL' ? t.all : t.rent.returnLabels[st]}
            </button>
          ))}
        </div>
      </div>

      {/* Bookings List */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-zinc-200 rounded-2xl p-10 text-center">
          <p className="text-sm text-zinc-500">{t.noData}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((r) => {
            const due = Math.max(0, r.price - r.depositPaid);
            return (
              <div
                key={r.id}
                className="bg-white border border-zinc-200 rounded-2xl p-5 space-y-4 flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold text-[#D9467A]">
                        {t.rent.types[r.serviceType]}
                      </p>
                      <h3 className="text-base font-bold text-[#111113]">{r.itemName}</h3>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(r)}
                        className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg text-zinc-600 hover:bg-zinc-100 cursor-pointer"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(r)}
                        className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg text-zinc-500 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="text-sm text-zinc-700 flex items-center justify-between">
                    <span className="font-semibold">{r.customerName}</span>
                    <a
                      href={`tel:${r.customerPhone}`}
                      className="text-xs font-mono-num text-zinc-600 hover:text-[#D9467A] flex items-center gap-1"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      <span>{r.customerPhone}</span>
                    </a>
                  </div>

                  <div className="text-xs text-zinc-500 font-mono-num">
                    {t.rent.rentalDate}: {r.rentalDate} · {t.rent.returnDate}: {r.returnDate}
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-zinc-100 text-xs">
                    <div>
                      <span className="text-zinc-500 block">{t.rent.price}</span>
                      <span className="font-mono-num font-bold text-[#111113]">{formatDZD(r.price, lang)}</span>
                    </div>
                    <div>
                      <span className="text-zinc-500 block">{t.rent.depositPaid}</span>
                      <span className="font-mono-num font-bold text-emerald-700">{formatDZD(r.depositPaid, lang)}</span>
                    </div>
                    <div>
                      <span className="text-zinc-500 block">{t.rent.remainingDue}</span>
                      <span className="font-mono-num font-bold text-amber-700">{formatDZD(due, lang)}</span>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-zinc-100 space-y-3">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className={r.paymentStatus === 'paid' ? 'text-emerald-700' : 'text-amber-700'}>
                      {t.rent.paymentLabels[r.paymentStatus]}
                    </span>
                    <span
                      className={
                        r.returnStatus === 'returned'
                          ? 'text-emerald-700'
                          : r.returnStatus === 'delivered'
                          ? 'text-[#D9467A]'
                          : 'text-zinc-600'
                      }
                    >
                      {t.rent.returnLabels[r.returnStatus]}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {r.paymentStatus !== 'paid' && (
                      <button
                        type="button"
                        onClick={() =>
                          void updateRental(r.id, { depositPaid: r.price, paymentStatus: 'paid' })
                        }
                        className="flex-1 min-h-[40px] px-3 rounded-xl border border-zinc-200 text-xs font-semibold text-[#111113] hover:bg-zinc-50 flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5 text-emerald-700" />
                        <span>{t.rent.markPaid}</span>
                      </button>
                    )}

                    {r.returnStatus === 'pending' && (
                      <button
                        type="button"
                        onClick={() => void updateRental(r.id, { returnStatus: 'delivered' })}
                        className="flex-1 min-h-[40px] px-3 rounded-xl bg-[#111113] text-white text-xs font-semibold hover:bg-zinc-800 cursor-pointer"
                      >
                        {t.rent.markDelivered}
                      </button>
                    )}

                    {r.returnStatus === 'delivered' && (
                      <button
                        type="button"
                        onClick={() => void updateRental(r.id, { returnStatus: 'returned' })}
                        className="flex-1 min-h-[40px] px-3 rounded-xl bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 cursor-pointer"
                      >
                        {t.rent.markReturned}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl max-h-[90vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#111113]">
                {editing ? t.rent.editBooking : t.rent.addBooking}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center text-zinc-500 rounded-xl cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-zinc-700">{t.rent.serviceType}</label>
                  <select
                    value={serviceType}
                    onChange={(e) => setServiceType(e.target.value as RentalServiceType)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-zinc-200 text-sm bg-white"
                  >
                    <option value="rental">{t.rent.types.rental}</option>
                    <option value="decoration">{t.rent.types.decoration}</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-zinc-700">{t.rent.bookingDate}</label>
                  <input
                    type="date"
                    value={bookingDate}
                    onChange={(e) => setBookingDate(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-zinc-200 text-sm font-mono-num"
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-zinc-700">{t.rent.itemName}</label>
                <input
                  type="text"
                  value={itemName}
                  onChange={(e) => setItemName(e.target.value)}
                  maxLength={BLUEPRINT_LIMITS.TITLE_MAX_LEN}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-zinc-200 text-sm"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-zinc-700">{t.rent.customerName}</label>
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    maxLength={BLUEPRINT_LIMITS.NAME_MAX_LEN}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-zinc-200 text-sm"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-zinc-700">{t.rent.customerPhone}</label>
                  <input
                    type="tel"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    maxLength={BLUEPRINT_LIMITS.PHONE_MAX_LEN}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-zinc-200 text-sm font-mono-num"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-zinc-700">{t.rent.rentalDate}</label>
                  <input
                    type="date"
                    value={rentalDate}
                    onChange={(e) => setRentalDate(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-zinc-200 text-sm font-mono-num"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-zinc-700">{t.rent.returnDate}</label>
                  <input
                    type="date"
                    value={returnDate}
                    onChange={(e) => setReturnDate(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-zinc-200 text-sm font-mono-num"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-zinc-700">{t.rent.price}</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-zinc-200 text-sm font-mono-num"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-zinc-700">{t.rent.depositPaid}</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={depositPaid}
                    onChange={(e) => setDepositPaid(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-zinc-200 text-sm font-mono-num"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-zinc-700">{t.rent.paymentStatus}</label>
                  <select
                    value={paymentStatus}
                    onChange={(e) => setPaymentStatus(e.target.value as PaymentStatus)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-zinc-200 text-sm bg-white"
                  >
                    <option value="unpaid">{t.rent.paymentLabels.unpaid}</option>
                    <option value="partial">{t.rent.paymentLabels.partial}</option>
                    <option value="paid">{t.rent.paymentLabels.paid}</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-zinc-700">{t.rent.returnStatus}</label>
                  <select
                    value={returnStatus}
                    onChange={(e) => setReturnStatus(e.target.value as ReturnStatus)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-zinc-200 text-sm bg-white"
                  >
                    <option value="pending">{t.rent.returnLabels.pending}</option>
                    <option value="delivered">{t.rent.returnLabels.delivered}</option>
                    <option value="returned">{t.rent.returnLabels.returned}</option>
                  </select>
                </div>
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
            await deleteRental(deleteTarget.id);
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
