import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  Boxes,
  DollarSign,
  Plus,
  ShoppingBag,
  Sparkles,
  TrendingUp,
  Truck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import { TRANSLATIONS, formatDZD, formatNumber } from '../i18n/translations';
import { Language, ModuleKey } from '../types/models';

interface DashboardModuleProps {
  lang: Language;
  onNavigate: (mod: ModuleKey) => void;
}

export function DashboardModule({ lang, onNavigate }: DashboardModuleProps) {
  const t = TRANSLATIONS[lang];
  const { workspace } = useAuth();
  const { products, sales, purchases, expenses, rentals, loading } = useStore();
  const [period, setPeriod] = useState<'month' | 'all'>('month');

  const currentMonth = new Date().toISOString().slice(0, 7);

  const stats = useMemo(() => {
    const inPeriod = (dateStr: string) => period === 'all' || dateStr.startsWith(currentMonth);

    const periodSales = sales.filter((s) => inPeriod(s.soldAt));
    const periodPurchases = purchases.filter((p) => inPeriod(p.purchasedAt));
    const periodExpenses = expenses.filter((e) => inPeriod(e.expenseDate));
    const periodRentals = rentals.filter((r) => inPeriod(r.rentalDate));

    const totalSalesAmount = periodSales.reduce((sum, s) => sum + s.totalAmount, 0);
    const totalSalesProfit = periodSales.reduce((sum, s) => sum + s.profit, 0);
    const totalPurchasesAmount = periodPurchases.reduce((sum, p) => sum + p.totalCost, 0);
    const totalExpensesAmount = periodExpenses.reduce((sum, e) => sum + e.amount, 0);

    const rentalCollected = periodRentals.reduce((sum, r) => sum + r.depositPaid, 0);
    const rentalContracted = periodRentals.reduce((sum, r) => sum + r.price, 0);
    const rentalOutstanding = Math.max(0, rentalContracted - rentalCollected);

    const netProfit = totalSalesProfit + rentalCollected - totalExpensesAmount;

    const stockCostValue = products.reduce(
      (sum, p) => sum + p.quantityRemaining * p.purchasePrice,
      0
    );
    const stockRetailValue = products.reduce(
      (sum, p) => sum + p.quantityRemaining * p.sellingPrice,
      0
    );

    const threshold = workspace?.lowStockThreshold ?? 5;
    const lowStockItems = products.filter(
      (p) => p.quantityRemaining <= (p.minStockAlert || threshold)
    );

    const activeRentals = rentals.filter((r) => r.returnStatus !== 'returned');

    // Last 6 months chart series
    const months: Array<{ key: string; label: string; revenue: number; expenses: number; profit: number }> = [];
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString(lang === 'ar' ? 'ar-DZ' : 'fr-FR', { month: 'short' });
      const mSales = sales.filter((s) => s.soldAt.startsWith(key));
      const mRentals = rentals.filter((r) => r.rentalDate.startsWith(key));
      const mExpenses = expenses.filter((e) => e.expenseDate.startsWith(key));
      const rev =
        mSales.reduce((s, x) => s + x.totalAmount, 0) +
        mRentals.reduce((s, x) => s + x.depositPaid, 0);
      const exp = mExpenses.reduce((s, x) => s + x.amount, 0);
      const prof =
        mSales.reduce((s, x) => s + x.profit, 0) +
        mRentals.reduce((s, x) => s + x.depositPaid, 0) -
        exp;
      months.push({ key, label, revenue: rev, expenses: exp, profit: prof });
    }

    return {
      totalSalesAmount,
      totalSalesProfit,
      totalPurchasesAmount,
      totalExpensesAmount,
      rentalCollected,
      rentalOutstanding,
      netProfit,
      stockCostValue,
      stockRetailValue,
      lowStockItems,
      activeRentals,
      months,
    };
  }, [products, sales, purchases, expenses, rentals, period, currentMonth, workspace, lang]);

  const maxChartVal = Math.max(
    1,
    ...stats.months.flatMap((m) => [m.revenue, m.expenses, Math.abs(m.profit)])
  );

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-24 bg-white border border-zinc-200 rounded-2xl" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 bg-white border border-zinc-200 rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header & Period Switch */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-[#111113]">{t.dash.title}</h2>
          <p className="text-xs sm:text-sm text-zinc-500 mt-0.5">{t.dash.subtitle}</p>
        </div>

        <div className="inline-flex items-center p-1 bg-white border border-zinc-200 rounded-xl self-start">
          <button
            type="button"
            onClick={() => setPeriod('month')}
            className={`min-h-[38px] px-4 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              period === 'month' ? 'bg-[#111113] text-white' : 'text-zinc-600 hover:text-[#111113]'
            }`}
          >
            {t.dash.thisMonth}
          </button>
          <button
            type="button"
            onClick={() => setPeriod('all')}
            className={`min-h-[38px] px-4 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              period === 'all' ? 'bg-[#111113] text-white' : 'text-zinc-600 hover:text-[#111113]'
            }`}
          >
            {t.dash.allTime}
          </button>
        </div>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-zinc-200 rounded-2xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-zinc-500">
            <span>{t.dash.totalSales}</span>
            <DollarSign className="w-4 h-4 text-[#D9467A]" />
          </div>
          <div className="text-2xl font-bold font-mono-num text-[#111113]">
            {formatDZD(stats.totalSalesAmount, lang)}
          </div>
          <div className="text-xs text-zinc-500">
            {t.dash.grossMargin}: <span className="font-mono-num font-semibold text-emerald-700">{formatDZD(stats.totalSalesProfit, lang)}</span>
          </div>
        </div>

        <div className="bg-white border border-zinc-200 rounded-2xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-zinc-500">
            <span>{t.dash.rentalIncome}</span>
            <Sparkles className="w-4 h-4 text-[#D9467A]" />
          </div>
          <div className="text-2xl font-bold font-mono-num text-[#111113]">
            {formatDZD(stats.rentalCollected, lang)}
          </div>
          <div className="text-xs text-zinc-500">
            {t.dash.outstandingRentals}: <span className="font-mono-num font-semibold text-amber-700">{formatDZD(stats.rentalOutstanding, lang)}</span>
          </div>
        </div>

        <div className="bg-white border border-zinc-200 rounded-2xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-zinc-500">
            <span>{t.dash.monthlyExpenses}</span>
            <ShoppingBag className="w-4 h-4 text-zinc-700" />
          </div>
          <div className="text-2xl font-bold font-mono-num text-[#111113]">
            {formatDZD(stats.totalExpensesAmount, lang)}
          </div>
          <div className="text-xs text-zinc-500">
            {t.dash.totalPurchases}: <span className="font-mono-num font-semibold text-[#111113]">{formatDZD(stats.totalPurchasesAmount, lang)}</span>
          </div>
        </div>

        <div className="bg-[#111113] text-white rounded-2xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-zinc-300">
            <span>{t.dash.netProfit}</span>
            <TrendingUp className="w-4 h-4 text-[#F472B6]" />
          </div>
          <div className={`text-2xl font-bold font-mono-num ${stats.netProfit >= 0 ? 'text-[#F472B6]' : 'text-rose-400'}`}>
            {formatDZD(stats.netProfit, lang)}
          </div>
          <div className="text-xs text-zinc-400">
            {t.dash.stockValue}: <span className="font-mono-num text-white">{formatDZD(stats.stockCostValue, lang)}</span>
          </div>
        </div>
      </div>

      {/* Quick Action Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => onNavigate('sales')}
          className="min-h-[48px] px-4 rounded-xl bg-[#D9467A] text-white text-xs sm:text-sm font-semibold hover:bg-[#9D174D] flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4 shrink-0" />
          <span className="truncate">{t.dash.newSale}</span>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('purchases')}
          className="min-h-[48px] px-4 rounded-xl bg-white border border-zinc-200 text-[#111113] text-xs sm:text-sm font-semibold hover:bg-zinc-50 flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <Truck className="w-4 h-4 shrink-0 text-[#D9467A]" />
          <span className="truncate">{t.dash.newPurchase}</span>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('rentals')}
          className="min-h-[48px] px-4 rounded-xl bg-white border border-zinc-200 text-[#111113] text-xs sm:text-sm font-semibold hover:bg-zinc-50 flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <Sparkles className="w-4 h-4 shrink-0 text-[#D9467A]" />
          <span className="truncate">{t.dash.newRental}</span>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('expenses')}
          className="min-h-[48px] px-4 rounded-xl bg-white border border-zinc-200 text-[#111113] text-xs sm:text-sm font-semibold hover:bg-zinc-50 flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <ShoppingBag className="w-4 h-4 shrink-0 text-[#111113]" />
          <span className="truncate">{t.dash.newExpense}</span>
        </button>
      </div>

      {/* Financial Summary Chart & Stock Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white border border-zinc-200 rounded-2xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-[#111113]">{t.dash.monthlySummary}</h3>
              <p className="text-xs text-zinc-500">{t.dash.salesVsExpenses}</p>
            </div>
            <div className="flex items-center gap-4 text-xs text-zinc-600">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#D9467A]" />
                {t.dash.totalSales}
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#111113]" />
                {t.dash.monthlyExpenses}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-6 gap-2 sm:gap-4 items-end h-52 pt-4 border-b border-zinc-100 pb-2">
            {stats.months.map((m) => {
              const revH = Math.max(4, Math.round((m.revenue / maxChartVal) * 140));
              const expH = Math.max(4, Math.round((m.expenses / maxChartVal) * 140));
              return (
                <div key={m.key} className="flex flex-col items-center gap-2 h-full justify-end">
                  <div className="flex items-end gap-1 sm:gap-1.5 h-40">
                    <div
                      style={{ height: `${revH}px` }}
                      className="w-3 sm:w-5 bg-[#D9467A] rounded-t-md transition-all"
                      title={`${m.label}: ${formatDZD(m.revenue, lang)}`}
                    />
                    <div
                      style={{ height: `${expH}px` }}
                      className="w-3 sm:w-5 bg-[#111113] rounded-t-md transition-all"
                      title={`${m.label}: ${formatDZD(m.expenses, lang)}`}
                    />
                  </div>
                  <div className="text-[11px] font-medium text-zinc-600 truncate max-w-full">
                    {m.label}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-3 gap-3 text-xs pt-1">
            <div>
              <span className="text-zinc-500 block">{t.prod.stockValuation}</span>
              <span className="font-mono-num font-bold text-[#111113] text-sm">
                {formatDZD(stats.stockCostValue, lang)}
              </span>
            </div>
            <div>
              <span className="text-zinc-500 block">{t.prod.retailValuation}</span>
              <span className="font-mono-num font-bold text-[#D9467A] text-sm">
                {formatDZD(stats.stockRetailValue, lang)}
              </span>
            </div>
            <div>
              <span className="text-zinc-500 block">{t.dash.activeRentals}</span>
              <span className="font-mono-num font-bold text-[#111113] text-sm">
                {formatNumber(stats.activeRentals.length)}
              </span>
            </div>
          </div>
        </div>

        {/* Low Stock Alerts */}
        <div className="bg-white border border-zinc-200 rounded-2xl p-5 sm:p-6 flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-[#D9467A]" />
                <h3 className="text-base font-bold text-[#111113]">{t.dash.lowStockAlerts}</h3>
              </div>
              <span className="font-mono-num text-xs font-bold text-[#D9467A]">
                {stats.lowStockItems.length}
              </span>
            </div>

            {stats.lowStockItems.length === 0 ? (
              <div className="py-8 text-center space-y-2">
                <Boxes className="w-7 h-7 text-zinc-300 mx-auto" />
                <p className="text-xs text-zinc-500">{t.dash.noLowStock}</p>
              </div>
            ) : (
              <ul className="divide-y divide-zinc-100 max-h-60 overflow-y-auto">
                {stats.lowStockItems.slice(0, 6).map((item) => (
                  <li key={item.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#111113] truncate">{item.name}</p>
                      <p className="text-xs text-zinc-500 truncate">{item.category}</p>
                    </div>
                    <span
                      className={`font-mono-num text-xs font-bold shrink-0 ${
                        item.quantityRemaining === 0 ? 'text-rose-600' : 'text-amber-700'
                      }`}
                    >
                      {item.quantityRemaining} / {item.minStockAlert}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <button
            type="button"
            onClick={() => onNavigate('inventory')}
            className="w-full min-h-[44px] rounded-xl border border-zinc-200 text-xs font-semibold text-[#111113] hover:bg-zinc-50 flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>{t.nav.inventory}</span>
            <ArrowUpRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
