import React, { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { TRANSLATIONS, formatDZD } from '../i18n/translations';
import { downloadCsv } from '../lib/csv';
import { todayIsoDate } from '../lib/validation';
import { Language } from '../types/models';

export function ReportsModule({ lang }: { lang: Language }) {
  const t = TRANSLATIONS[lang];
  const { products, sales, purchases, expenses, rentals } = useStore();

  const [periodType, setPeriodType] = useState<'daily' | 'monthly' | 'yearly'>('monthly');
  const today = todayIsoDate();
  const [dateVal, setDateVal] = useState(today);
  const [monthVal, setMonthVal] = useState(today.slice(0, 7));
  const [yearVal, setYearVal] = useState(today.slice(0, 4));

  const prefix = periodType === 'daily' ? dateVal : periodType === 'monthly' ? monthVal : yearVal;

  const report = useMemo(() => {
    const pSales = sales.filter((s) => s.soldAt.startsWith(prefix));
    const pPurchases = purchases.filter((p) => p.purchasedAt.startsWith(prefix));
    const pExpenses = expenses.filter((e) => e.expenseDate.startsWith(prefix));
    const pRentals = rentals.filter((r) => r.rentalDate.startsWith(prefix));

    const retailRevenue = pSales.reduce((s, x) => s + x.totalAmount, 0);
    const retailProfit = pSales.reduce((s, x) => s + x.profit, 0);
    const rentalRevenue = pRentals.reduce((s, x) => s + x.depositPaid, 0);
    const purchasesTotal = pPurchases.reduce((s, x) => s + x.totalCost, 0);
    const expensesTotal = pExpenses.reduce((s, x) => s + x.amount, 0);
    const netPeriodProfit = retailProfit + rentalRevenue - expensesTotal;

    return {
      pSales,
      pPurchases,
      pExpenses,
      pRentals,
      retailRevenue,
      retailProfit,
      rentalRevenue,
      purchasesTotal,
      expensesTotal,
      netPeriodProfit,
    };
  }, [sales, purchases, expenses, rentals, prefix]);

  const exportSales = () => {
    downloadCsv(
      `pink-box-sales-${prefix}.csv`,
      [t.sale.soldAt, t.sale.product, t.sale.quantity, t.sale.unitPrice, t.sale.totalAmount, t.profit, t.sale.employee, t.sale.customer],
      report.pSales.map((s) => [
        s.soldAt,
        s.productName,
        s.quantity,
        s.unitPrice,
        s.totalAmount,
        s.profit,
        s.employeeName || '',
        s.customerName || '',
      ])
    );
  };

  const exportExpenses = () => {
    downloadCsv(
      `pink-box-expenses-${prefix}.csv`,
      [t.exp.date, t.exp.category, t.exp.expenseTitle, t.exp.amount, t.exp.sharedWithPartner],
      report.pExpenses.map((e) => [
        e.expenseDate,
        t.exp.categories[e.category],
        e.title,
        e.amount,
        e.isSharedPartnerExpense ? 'Yes' : 'No',
      ])
    );
  };

  const exportStock = () => {
    downloadCsv(
      `pink-box-stock-${today}.csv`,
      [t.prod.name, t.prod.category, t.prod.purchasePrice, t.prod.sellingPrice, t.prod.qtyPurchased, t.prod.qtyRemaining],
      products.map((p) => [
        p.name,
        p.category,
        p.purchasePrice,
        p.sellingPrice,
        p.quantityPurchased,
        p.quantityRemaining,
      ])
    );
  };

  const exportRentals = () => {
    downloadCsv(
      `pink-box-rentals-${prefix}.csv`,
      [t.rent.serviceType, t.rent.itemName, t.rent.customerName, t.rent.customerPhone, t.rent.rentalDate, t.rent.returnDate, t.rent.price, t.rent.depositPaid, t.rent.paymentStatus, t.rent.returnStatus],
      report.pRentals.map((r) => [
        t.rent.types[r.serviceType],
        r.itemName,
        r.customerName,
        r.customerPhone,
        r.rentalDate,
        r.returnDate,
        r.price,
        r.depositPaid,
        t.rent.paymentLabels[r.paymentStatus],
        t.rent.returnLabels[r.returnStatus],
      ])
    );
  };

  const exportSummary = () => {
    downloadCsv(
      `pink-box-summary-${prefix}.csv`,
      [t.rep.period, t.rep.retailRevenue, t.rep.retailProfit, t.rep.rentalRevenue, t.rep.purchasesTotal, t.rep.expensesTotal, t.rep.netPeriodProfit],
      [[
        prefix,
        report.retailRevenue,
        report.retailProfit,
        report.rentalRevenue,
        report.purchasesTotal,
        report.expensesTotal,
        report.netPeriodProfit,
      ]]
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl sm:text-2xl font-bold text-[#111113]">{t.rep.title}</h2>
      </div>

      {/* Period Filter */}
      <div className="bg-white border border-zinc-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-zinc-100 rounded-xl self-start">
          {(['daily', 'monthly', 'yearly'] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPeriodType(p)}
              className={`min-h-[38px] px-4 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                periodType === p ? 'bg-[#111113] text-white' : 'text-zinc-600 hover:text-[#111113]'
              }`}
            >
              {t.rep[p]}
            </button>
          ))}
        </div>

        <div>
          {periodType === 'daily' && (
            <input
              type="date"
              value={dateVal}
              onChange={(e) => setDateVal(e.target.value)}
              className="min-h-[44px] px-3.5 rounded-xl border border-zinc-200 text-sm font-mono-num"
            />
          )}
          {periodType === 'monthly' && (
            <input
              type="month"
              value={monthVal}
              onChange={(e) => setMonthVal(e.target.value)}
              className="min-h-[44px] px-3.5 rounded-xl border border-zinc-200 text-sm font-mono-num"
            />
          )}
          {periodType === 'yearly' && (
            <input
              type="number"
              min="2020"
              max="2099"
              value={yearVal}
              onChange={(e) => setYearVal(e.target.value)}
              className="min-h-[44px] w-32 px-3.5 rounded-xl border border-zinc-200 text-sm font-mono-num"
            />
          )}
        </div>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="bg-white border border-zinc-200 rounded-2xl p-5 space-y-1">
          <span className="text-xs text-zinc-500">{t.rep.retailRevenue}</span>
          <div className="text-xl font-bold font-mono-num text-[#111113]">
            {formatDZD(report.retailRevenue, lang)}
          </div>
          <span className="text-xs text-emerald-700 font-mono-num font-semibold">
            {t.rep.retailProfit}: {formatDZD(report.retailProfit, lang)}
          </span>
        </div>

        <div className="bg-white border border-zinc-200 rounded-2xl p-5 space-y-1">
          <span className="text-xs text-zinc-500">{t.rep.rentalRevenue}</span>
          <div className="text-xl font-bold font-mono-num text-[#111113]">
            {formatDZD(report.rentalRevenue, lang)}
          </div>
          <span className="text-xs text-zinc-500 font-mono-num">
            {t.rep.purchasesTotal}: {formatDZD(report.purchasesTotal, lang)}
          </span>
        </div>

        <div className="bg-[#111113] text-white rounded-2xl p-5 space-y-1">
          <span className="text-xs text-zinc-300">{t.rep.netPeriodProfit}</span>
          <div className={`text-xl font-bold font-mono-num ${report.netPeriodProfit >= 0 ? 'text-[#F472B6]' : 'text-rose-400'}`}>
            {formatDZD(report.netPeriodProfit, lang)}
          </div>
          <span className="text-xs text-zinc-400 font-mono-num">
            {t.rep.expensesTotal}: {formatDZD(report.expensesTotal, lang)}
          </span>
        </div>
      </div>

      {/* CSV / Excel Export Actions */}
      <div className="bg-white border border-zinc-200 rounded-2xl p-5 space-y-4">
        <h3 className="text-base font-bold text-[#111113]">CSV / Excel</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {[
            { label: t.rep.exportSummaryCsv, fn: exportSummary },
            { label: t.rep.exportSalesCsv, fn: exportSales },
            { label: t.rep.exportExpensesCsv, fn: exportExpenses },
            { label: t.rep.exportStockCsv, fn: exportStock },
            { label: t.rep.exportRentalsCsv, fn: exportRentals },
          ].map((btn, i) => (
            <button
              key={i}
              type="button"
              onClick={btn.fn}
              className="min-h-[46px] px-4 rounded-xl border border-zinc-200 hover:border-[#D9467A] hover:bg-[#FDF2F8] text-xs font-semibold text-[#111113] flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4 text-[#D9467A]" />
              <span>{btn.label}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
