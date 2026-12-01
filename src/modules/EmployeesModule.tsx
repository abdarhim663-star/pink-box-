import React, { useMemo, useState } from 'react';
import { Edit3, Plus, Trash2, X } from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useStore } from '../context/StoreContext';
import { TRANSLATIONS, formatDZD } from '../i18n/translations';
import { isValidNonEmptyString, parseSafeNonNegNumber, todayIsoDate } from '../lib/validation';
import { BLUEPRINT_LIMITS, Employee, Language } from '../types/models';

export function EmployeesModule({ lang }: { lang: Language }) {
  const t = TRANSLATIONS[lang];
  const { employees, sales, addEmployee, updateEmployee, deleteEmployee } = useStore();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Employee | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Employee | null>(null);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState('');
  const [phone, setPhone] = useState('');
  const [monthlySalary, setMonthlySalary] = useState('');
  const [hireDate, setHireDate] = useState(todayIsoDate());
  const [active, setActive] = useState(true);

  const todayPrefix = todayIsoDate();

  const staffPerf = useMemo(() => {
    const map = new Map<string, { todayTotal: number; totalSales: number; count: number }>();
    sales.forEach((s) => {
      const key = (s.employeeName || '').trim();
      if (!key) return;
      const cur = map.get(key) || { todayTotal: 0, totalSales: 0, count: 0 };
      cur.totalSales += s.totalAmount;
      cur.count += 1;
      if (s.soldAt.startsWith(todayPrefix)) {
        cur.todayTotal += s.totalAmount;
      }
      map.set(key, cur);
    });
    return map;
  }, [sales, todayPrefix]);

  const openCreate = () => {
    setEditing(null);
    setFullName('');
    setRole('');
    setPhone('');
    setMonthlySalary('');
    setHireDate(todayIsoDate());
    setActive(true);
    setErrorMsg(null);
    setModalOpen(true);
  };

  const openEdit = (emp: Employee) => {
    setEditing(emp);
    setFullName(emp.fullName);
    setRole(emp.role);
    setPhone(emp.phone || '');
    setMonthlySalary(String(emp.monthlySalary));
    setHireDate(emp.hireDate);
    setActive(emp.active);
    setErrorMsg(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const sal = parseSafeNonNegNumber(monthlySalary);
    if (!isValidNonEmptyString(fullName, 100) || !isValidNonEmptyString(role, 80) || sal === null || !hireDate) {
      setErrorMsg(t.requiredField);
      return;
    }

    setBusy(true);
    try {
      const payload = {
        fullName: fullName.trim(),
        role: role.trim(),
        phone: phone.trim(),
        monthlySalary: sal,
        active,
        hireDate,
      };
      if (editing) {
        await updateEmployee(editing.id, payload);
      } else {
        await addEmployee(payload);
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
          <h2 className="text-xl sm:text-2xl font-bold text-[#111113]">{t.emp.title}</h2>
          <p className="text-xs text-zinc-500 mt-1">{t.emp.todaySalesByStaff}</p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="min-h-[46px] px-5 rounded-xl bg-[#111113] text-white text-sm font-semibold hover:bg-zinc-800 flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-4 h-4 text-[#F472B6]" />
          <span>{t.emp.addEmployee}</span>
        </button>
      </div>

      {employees.length === 0 ? (
        <div className="bg-white border border-zinc-200 rounded-2xl p-10 text-center">
          <p className="text-sm text-zinc-500">{t.noData}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {employees.map((emp) => {
            const perf = staffPerf.get(emp.fullName) || { todayTotal: 0, totalSales: 0, count: 0 };
            return (
              <div key={emp.id} className="bg-white border border-zinc-200 rounded-2xl p-5 space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold text-[#111113]">{emp.fullName}</h3>
                    <p className="text-xs text-zinc-500">
                      {emp.role} ·{' '}
                      <span className={emp.active ? 'text-emerald-700 font-semibold' : 'text-zinc-400'}>
                        {emp.active ? t.emp.active : t.emp.inactive}
                      </span>
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEdit(emp)}
                      className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg text-zinc-600 hover:bg-zinc-100 cursor-pointer"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(emp)}
                      className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg text-zinc-500 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-3 border-t border-zinc-100 text-xs">
                  <div>
                    <span className="text-zinc-500 block">{t.emp.monthlySalary}</span>
                    <span className="font-mono-num font-bold text-[#111113]">
                      {formatDZD(emp.monthlySalary, lang)}
                    </span>
                  </div>
                  <div>
                    <span className="text-zinc-500 block">{t.emp.salesCount}</span>
                    <span className="font-mono-num font-bold text-[#D9467A]">{perf.count}</span>
                  </div>
                  <div>
                    <span className="text-zinc-500 block">{t.sale.todaySales}</span>
                    <span className="font-mono-num font-bold text-[#111113]">
                      {formatDZD(perf.todayTotal, lang)}
                    </span>
                  </div>
                  <div>
                    <span className="text-zinc-500 block">{t.emp.salesTotal}</span>
                    <span className="font-mono-num font-bold text-emerald-700">
                      {formatDZD(perf.totalSales, lang)}
                    </span>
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
                {editing ? t.emp.editEmployee : t.emp.addEmployee}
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
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-zinc-700">{t.emp.fullName}</label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  maxLength={100}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-zinc-200 text-sm"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-zinc-700">{t.emp.role}</label>
                  <input
                    type="text"
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    maxLength={80}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-zinc-200 text-sm"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-zinc-700">{t.emp.phone}</label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    maxLength={BLUEPRINT_LIMITS.PHONE_MAX_LEN}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-zinc-200 text-sm font-mono-num"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-zinc-700">{t.emp.monthlySalary}</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={monthlySalary}
                    onChange={(e) => setMonthlySalary(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-zinc-200 text-sm font-mono-num"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-zinc-700">{t.emp.hireDate}</label>
                  <input
                    type="date"
                    value={hireDate}
                    onChange={(e) => setHireDate(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-zinc-200 text-sm font-mono-num"
                    required
                  />
                </div>
              </div>

              <label className="flex items-center gap-3 min-h-[44px] cursor-pointer">
                <input
                  type="checkbox"
                  checked={active}
                  onChange={(e) => setActive(e.target.checked)}
                  className="w-4 h-4 accent-[#D9467A]"
                />
                <span className="text-sm font-medium text-[#111113]">{t.emp.active}</span>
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
            await deleteEmployee(deleteTarget.id);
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
