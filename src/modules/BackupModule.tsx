import React, { useRef, useState } from 'react';
import { Cloud, Download, Upload } from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import { TRANSLATIONS } from '../i18n/translations';
import { FIREBASE_PROJECT_ID } from '../lib/firebase';
import { todayIsoDate } from '../lib/validation';
import { Language, WorkspaceBackupPayload } from '../types/models';

export function BackupModule({ lang }: { lang: Language }) {
  const t = TRANSLATIONS[lang];
  const { workspace } = useAuth();
  const {
    products,
    sales,
    purchases,
    expenses,
    rentals,
    employees,
    partnerLedger,
    restoreBackup,
  } = useStore();

  const fileRef = useRef<HTMLInputElement>(null);
  const [pendingPayload, setPendingPayload] = useState<WorkspaceBackupPayload | null>(null);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const handleExport = () => {
    const payload: WorkspaceBackupPayload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      projectId: FIREBASE_PROJECT_ID,
      workspace: workspace
        ? {
            businessName: workspace.businessName,
            partner1Name: workspace.partner1Name,
            partner2Name: workspace.partner2Name,
            partner1SharePercent: workspace.partner1SharePercent,
            partner2SharePercent: workspace.partner2SharePercent,
          }
        : {},
      products,
      sales,
      purchases,
      expenses,
      rentals,
      employees,
      partnerLedger,
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pink-box-ain-zerga-backup-${todayIsoDate()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setStatusMsg(null);
    setErrMsg(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as WorkspaceBackupPayload;
      if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.products)) {
        setErrMsg(t.requiredField);
        return;
      }
      setPendingPayload(parsed);
    } catch {
      setErrMsg(t.requiredField);
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const confirmRestore = async () => {
    if (!pendingPayload) return;
    setBusy(true);
    setErrMsg(null);
    try {
      await restoreBackup(pendingPayload);
      setPendingPayload(null);
      setStatusMsg(t.bak.importSuccess);
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : t.requiredField);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <h2 className="text-xl sm:text-2xl font-bold text-[#111113]">{t.bak.title}</h2>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white border border-zinc-200 rounded-2xl p-6 space-y-4 flex flex-col justify-between">
          <div className="space-y-2">
            <h3 className="text-base font-bold text-[#111113]">{t.bak.exportJsonTitle}</h3>
            <p className="text-xs text-zinc-500 leading-relaxed">{t.bak.exportJsonDesc}</p>
          </div>
          <button
            type="button"
            onClick={handleExport}
            className="w-full min-h-[46px] rounded-xl bg-[#111113] text-white text-sm font-semibold hover:bg-zinc-800 flex items-center justify-center gap-2 cursor-pointer"
          >
            <Download className="w-4 h-4 text-[#F472B6]" />
            <span>{t.bak.exportJsonBtn}</span>
          </button>
        </div>

        <div className="bg-white border border-zinc-200 rounded-2xl p-6 space-y-4 flex flex-col justify-between">
          <div className="space-y-2">
            <h3 className="text-base font-bold text-[#111113]">{t.bak.importJsonTitle}</h3>
            <p className="text-xs text-zinc-500 leading-relaxed">{t.bak.importJsonDesc}</p>
          </div>
          <div>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="w-full min-h-[46px] rounded-xl border border-zinc-200 hover:border-[#D9467A] text-[#111113] text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
            >
              <Upload className="w-4 h-4 text-[#D9467A]" />
              <span>{t.bak.importJsonBtn}</span>
            </button>
          </div>
        </div>
      </div>

      {statusMsg && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-700">
          {statusMsg}
        </div>
      )}
      {errMsg && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
          {errMsg}
        </div>
      )}

      <div className="bg-white border border-zinc-200 rounded-2xl p-6 space-y-3">
        <div className="flex items-center gap-2 text-[#111113] font-bold text-base">
          <Cloud className="w-5 h-5 text-[#D9467A]" />
          <h3>{t.bak.cloudInfoTitle}</h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs pt-2">
          <div>
            <span className="text-zinc-500 block">{t.bak.projectIdLabel}</span>
            <span className="font-mono-num font-bold text-[#111113]">{FIREBASE_PROJECT_ID}</span>
          </div>
          <div>
            <span className="text-zinc-500 block">{t.bak.workspaceIdLabel}</span>
            <span className="font-mono-num font-bold text-[#111113]">{workspace?.id}</span>
          </div>
        </div>
        <p className="text-xs text-zinc-500 leading-relaxed pt-1">{t.bak.hostingNote}</p>
      </div>

      <ConfirmDialog
        open={Boolean(pendingPayload)}
        title={t.bak.importJsonTitle}
        message={t.bak.importConfirm}
        confirmLabel={t.confirm}
        cancelLabel={t.cancel}
        busy={busy}
        onConfirm={confirmRestore}
        onCancel={() => setPendingPayload(null)}
      />
    </div>
  );
}
