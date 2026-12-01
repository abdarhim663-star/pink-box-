import React, { useMemo, useState } from 'react';
import { Plus, Trash2, UserPlus, X } from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import { TRANSLATIONS, formatDZD } from '../i18n/translations';
import {
  isValidEmail,
  isValidNonEmptyString,
  parseSafeNonNegNumber,
  todayIsoDate,
} from '../lib/validation';
import {
  BLUEPRINT_LIMITS,
  Language,
  PartnerEntryType,
  PartnerLedgerEntry,
  PartnerSlot,
} from '../types/models';

export function PartnersModule({ lang }: { lang: Language }) {
  const t = TRANSLATIONS[lang];
  const { workspace, user } = useAuth();
  const {
    sales,
    rentals,
    expenses,
    partnerLedger,
    addPartnerEntry,
    deletePartnerEntry,
    updatePartnershipSettings,
    updatePartnerEmails,
  } = useStore();

  const [p1Name, setP1Name] = useState(workspace?.partner1Name || 'Partner 1');
  const [p2Name, setP2Name] = useState(workspace?.partner2Name || 'Partner 2');
  const [p1Share, setP1Share] = useState(String(workspace?.partner1SharePercent ?? 50));
  const [newPartnerEmail, setNewPartnerEmail] = useState('');
  const [entryModal, setEntryModal] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<PartnerLedgerEntry | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const [slot, setSlot] = useState<PartnerSlot>('partner1');
  const [entryType, setEntryType] = useState<PartnerEntryType>('capital');
  const [amount, setAmount] = useState('');
  const [entryDate, setEntryDate] = useState(todayIsoDate());
  const [description, setDescription] = useState('');

  const share1 = Math.min(100, Math.max(0, Number(p1Share) || 0));
  const share2 = 100 - share1;

  const isOwner = workspace?.ownerId === user?.uid || user?.email === workspace?.ownerEmail;

  const summary = useMemo(() => {
    const salesProfit = sales.reduce((s, x) => s + x.profit, 0);
    const rentalCollected = rentals.reduce((s, x) => s + x.depositPaid, 0);
    const totalExpenses = expenses.reduce((s, x) => s + x.amount, 0);
    const sharedLedgerExpenses = partnerLedger
      .filter((e) => e.entryType === 'shared_expense')
      .reduce((s, e) => s + e.amount, 0);

    const netBusinessProfit = salesProfit + rentalCollected - totalExpenses - sharedLedgerExpenses;

    const p1Pct = (workspace?.partner1SharePercent ?? 50) / 100;
    const p2Pct = (workspace?.partner2SharePercent ?? 50) / 100;

    const calcSlot = (target: 'partner1' | 'partner2', pct: number) => {
      const capital = partnerLedger
        .filter((e) => e.partnerSlot === target && e.entryType === 'capital')
        .reduce((s, e) => s + e.amount, 0);
      const withdrawals = partnerLedger
        .filter((e) => e.partnerSlot === target && e.entryType === 'withdrawal')
        .reduce((s, e) => s + e.amount, 0);
      const profitShare = netBusinessProfit * pct;
      return {
        capital,
        withdrawals,
        profitShare,
        netBalance: capital + profitShare - withdrawals,
      };
    };

    return {
      netBusinessProfit,
      p1: calcSlot('partner1', p1Pct),
      p2: calcSlot('partner2', p2Pct),
    };
  }, [sales, rentals, expenses, partnerLedger, workspace]);

  const handleSaveAgreement = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setErrMsg(null);
    if (!isValidNonEmptyString(p1Name, 80) || !isValidNonEmptyString(p2Name, 80)) {
      setErrMsg(t.requiredField);
      return;
    }
    setBusy(true);
    try {
      await updatePartnershipSettings({
        partner1Name: p1Name.trim(),
        partner2Name: p2Name.trim(),
        partner1SharePercent: share1,
        partner2SharePercent: share2,
      });
      setMsg(t.save);
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : t.requiredField);
    } finally {
      setBusy(false);
    }
  };

  const handleAddPartnerEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setErrMsg(null);
    if (!workspace) return;
    if (!isValidEmail(newPartnerEmail)) {
      setErrMsg(t.requiredField);
      return;
    }
    const clean = newPartnerEmail.trim();
    if (workspace.partnerEmails.includes(clean)) {
      setNewPartnerEmail('');
      return;
    }
    if (workspace.partnerEmails.length >= BLUEPRINT_LIMITS.MAX_MEMBERS) {
      setErrMsg('Maximum 5 authorized accounts');
      return;
    }
    setBusy(true);
    try {
      await updatePartnerEmails([...workspace.partnerEmails, clean]);
      setNewPartnerEmail('');
      setMsg(t.save);
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : t.requiredField);
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveEmail = async (emailToRemove: string) => {
    if (!workspace || emailToRemove === workspace.ownerEmail) return;
    setBusy(true);
    try {
      await updatePartnerEmails(workspace.partnerEmails.filter((e) => e !== emailToRemove));
    } finally {
      setBusy(false);
    }
  };

  const handleCreateEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrMsg(null);
    const num = parseSafeNonNegNumber(amount);
    if (num === null || !entryDate || !isValidNonEmptyString(description, BLUEPRINT_LIMITS.DESC_MAX_LEN)) {
      setErrMsg(t.requiredField);
      return;
    }
    const partnerName =
      slot === 'partner1'
        ? workspace?.partner1Name || p1Name
        : slot === 'partner2'
        ? workspace?.partner2Name || p2Name
        : t.part.sharedOption;

    setBusy(true);
    try {
      await addPartnerEntry({
        partnerSlot: slot,
        partnerName,
        entryType,
        amount: num,
        entryDate,
        description: description.trim(),
      });
      setEntryModal(false);
      setAmount('');
      setDescription('');
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : t.requiredField);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-[#111113]">{t.part.title}</h2>
          <p className="text-xs text-zinc-500 mt-1">
            {t.dash.netProfit}: <span className="font-mono-num font-bold text-[#D9467A]">{formatDZD(summary.netBusinessProfit, lang)}</span>
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setErrMsg(null);
            setEntryModal(true);
          }}
          className="min-h-[46px] px-5 rounded-xl bg-[#D9467A] text-white text-sm font-semibold hover:bg-[#9D174D] flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>{t.part.addEntry}</span>
        </button>
      </div>

      {/* Partner Balance Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {[
          {
            name: workspace?.partner1Name || p1Name,
            pct: workspace?.partner1SharePercent ?? 50,
            data: summary.p1,
          },
          {
            name: workspace?.partner2Name || p2Name,
            pct: workspace?.partner2SharePercent ?? 50,
            data: summary.p2,
          },
        ].map((p, idx) => (
          <div key={idx} className="bg-white border border-zinc-200 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#111113]">{p.name}</h3>
              <span className="font-mono-num text-sm font-bold text-[#D9467A]">{p.pct}%</span>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs pt-2 border-t border-zinc-100">
              <div>
                <span className="text-zinc-500 block">{t.part.capital}</span>
                <span className="font-mono-num font-bold text-[#111113]">{formatDZD(p.data.capital, lang)}</span>
              </div>
              <div>
                <span className="text-zinc-500 block">{t.part.profitShare}</span>
                <span className="font-mono-num font-bold text-emerald-700">{formatDZD(p.data.profitShare, lang)}</span>
              </div>
              <div>
                <span className="text-zinc-500 block">{t.part.withdrawal}</span>
                <span className="font-mono-num font-bold text-rose-600">{formatDZD(p.data.withdrawals, lang)}</span>
              </div>
              <div>
                <span className="text-zinc-500 block">{t.part.netBalance}</span>
                <span className="font-mono-num font-bold text-[#111113] text-sm">{formatDZD(p.data.netBalance, lang)}</span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Agreement & Partner Sync Config */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form onSubmit={handleSaveAgreement} className="bg-white border border-zinc-200 rounded-2xl p-5 space-y-4">
          <h3 className="text-base font-bold text-[#111113]">{t.part.agreementTitle}</h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-zinc-700">{t.part.partner1Name}</label>
              <input
                type="text"
                value={p1Name}
                onChange={(e) => setP1Name(e.target.value)}
                disabled={!isOwner}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-zinc-200 text-sm disabled:bg-zinc-50"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-zinc-700">{t.part.partner2Name}</label>
              <input
                type="text"
                value={p2Name}
                onChange={(e) => setP2Name(e.target.value)}
                disabled={!isOwner}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-zinc-200 text-sm disabled:bg-zinc-50"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-zinc-700">{t.part.partner1Share}</label>
              <input
                type="number"
                min="0"
                max="100"
                value={p1Share}
                onChange={(e) => setP1Share(e.target.value)}
                disabled={!isOwner}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-zinc-200 text-sm font-mono-num disabled:bg-zinc-50"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-zinc-700">{t.part.partner2Share}</label>
              <input
                type="number"
                value={share2}
                readOnly
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-zinc-200 text-sm font-mono-num bg-zinc-50"
              />
            </div>
          </div>

          {isOwner && (
            <button
              type="submit"
              disabled={busy}
              className="min-h-[44px] px-5 rounded-xl bg-[#111113] text-white text-xs font-semibold hover:bg-zinc-800 cursor-pointer"
            >
              {t.part.saveAgreement}
            </button>
          )}
        </form>

        {/* Cloud Partner Access */}
        <div className="bg-white border border-zinc-200 rounded-2xl p-5 space-y-4">
          <div className="space-y-1">
            <h3 className="text-base font-bold text-[#111113]">{t.part.partnerAccessTitle}</h3>
            <p className="text-xs text-zinc-500 leading-relaxed">{t.part.partnerAccessDesc}</p>
          </div>

          {isOwner && (
            <form onSubmit={handleAddPartnerEmail} className="flex flex-col sm:flex-row gap-2">
              <input
                type="email"
                value={newPartnerEmail}
                onChange={(e) => setNewPartnerEmail(e.target.value)}
                placeholder={t.part.partnerEmailPlaceholder}
                className="flex-1 min-h-[44px] px-3.5 rounded-xl border border-zinc-200 text-sm focus:outline-none focus:border-[#D9467A]"
              />
              <button
                type="submit"
                disabled={busy}
                className="min-h-[44px] px-4 rounded-xl bg-[#D9467A] text-white text-xs font-semibold hover:bg-[#9D174D] flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <UserPlus className="w-4 h-4" />
                <span>{t.part.addPartnerEmail}</span>
              </button>
            </form>
          )}

          <div className="space-y-2">
            <p className="text-xs font-semibold text-zinc-700">{t.part.authorizedEmails}</p>
            <ul className="divide-y divide-zinc-100 border border-zinc-200 rounded-xl overflow-hidden">
              {(workspace?.partnerEmails || []).map((email) => (
                <li key={email} className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                  <span className="font-mono-num text-[#111113] truncate">{email}</span>
                  {isOwner && email !== workspace?.ownerEmail && (
                    <button
                      type="button"
                      onClick={() => void handleRemoveEmail(email)}
                      className="text-rose-600 hover:underline font-semibold cursor-pointer"
                    >
                      {t.delete}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </div>

          {msg && <p className="text-xs text-emerald-700 font-semibold">{msg}</p>}
          {errMsg && <p className="text-xs text-rose-600 font-semibold">{errMsg}</p>}
        </div>
      </div>

      {/* Partner Ledger Table */}
      <div className="bg-white border border-zinc-200 rounded-2xl overflow-hidden">
        {partnerLedger.length === 0 ? (
          <div className="p-8 text-center text-sm text-zinc-500">{t.noData}</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-zinc-50 border-b border-zinc-200 text-xs text-zinc-500">
                <tr>
                  <th className="text-start py-3.5 px-4 font-semibold">{t.part.partnerSlot}</th>
                  <th className="text-start py-3.5 px-4 font-semibold">{t.part.entryType}</th>
                  <th className="text-start py-3.5 px-4 font-semibold">{t.exp.expenseTitle}</th>
                  <th className="text-start py-3.5 px-4 font-semibold">{t.amount}</th>
                  <th className="text-start py-3.5 px-4 font-semibold">{t.date}</th>
                  <th className="text-end py-3.5 px-4 font-semibold">{t.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {partnerLedger.map((item) => (
                  <tr key={item.id} className="hover:bg-zinc-50/70">
                    <td className="py-3.5 px-4 font-semibold text-[#111113]">{item.partnerName}</td>
                    <td className="py-3.5 px-4 text-zinc-600">{t.part.types[item.entryType]}</td>
                    <td className="py-3.5 px-4 text-zinc-700">{item.description}</td>
                    <td className="py-3.5 px-4 font-mono-num font-bold text-[#111113]">
                      {formatDZD(item.amount, lang)}
                    </td>
                    <td className="py-3.5 px-4 font-mono-num text-xs text-zinc-500">{item.entryDate}</td>
                    <td className="py-3.5 px-4 text-end">
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(item)}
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
        )}
      </div>

      {entryModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#111113]">{t.part.addEntry}</h3>
              <button
                type="button"
                onClick={() => setEntryModal(false)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center text-zinc-500 rounded-xl cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateEntry} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-zinc-700">{t.part.partnerSlot}</label>
                  <select
                    value={slot}
                    onChange={(e) => setSlot(e.target.value as PartnerSlot)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-zinc-200 text-sm bg-white"
                  >
                    <option value="partner1">{workspace?.partner1Name || p1Name}</option>
                    <option value="partner2">{workspace?.partner2Name || p2Name}</option>
                    <option value="shared">{t.part.sharedOption}</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-zinc-700">{t.part.entryType}</label>
                  <select
                    value={entryType}
                    onChange={(e) => setEntryType(e.target.value as PartnerEntryType)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-zinc-200 text-sm bg-white"
                  >
                    <option value="capital">{t.part.types.capital}</option>
                    <option value="withdrawal">{t.part.types.withdrawal}</option>
                    <option value="shared_expense">{t.part.types.shared_expense}</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-zinc-700">{t.amount}</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-zinc-200 text-sm font-mono-num"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-zinc-700">{t.date}</label>
                  <input
                    type="date"
                    value={entryDate}
                    onChange={(e) => setEntryDate(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-zinc-200 text-sm font-mono-num"
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-zinc-700">{t.exp.expenseTitle}</label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  maxLength={BLUEPRINT_LIMITS.DESC_MAX_LEN}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-zinc-200 text-sm"
                  required
                />
              </div>

              <div className="flex gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setEntryModal(false)}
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
            await deletePartnerEntry(deleteTarget.id);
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
