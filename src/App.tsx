import React, { useEffect, useMemo, useState } from 'react';
import { AppShell } from './components/AppShell';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginScreen } from './components/LoginScreen';
import { AuthProvider, useAuth } from './context/AuthContext';
import { StoreProvider, useStore } from './context/StoreContext';
import { TRANSLATIONS } from './i18n/translations';
import { BackupModule } from './modules/BackupModule';
import { DashboardModule } from './modules/DashboardModule';
import { EmployeesModule } from './modules/EmployeesModule';
import { ExpensesModule } from './modules/ExpensesModule';
import { PartnersModule } from './modules/PartnersModule';
import { ProductsModule } from './modules/ProductsModule';
import { PurchasesModule } from './modules/PurchasesModule';
import { RentalsModule } from './modules/RentalsModule';
import { ReportsModule } from './modules/ReportsModule';
import { SalesModule } from './modules/SalesModule';
import { Language, ModuleKey } from './types/models';

function MainApp({ lang, onToggleLang }: { lang: Language; onToggleLang: () => void }) {
  const t = TRANSLATIONS[lang];
  const { user, authReady, workspace, workspaceLoading } = useAuth();
  const { products } = useStore();
  const [activeModule, setActiveModule] = useState<ModuleKey>('dashboard');

  const lowStockCount = useMemo(() => {
    const threshold = workspace?.lowStockThreshold ?? 5;
    return products.filter((p) => p.quantityRemaining <= (p.minStockAlert || threshold)).length;
  }, [products, workspace]);

  if (!authReady || (user && user.emailVerified && workspaceLoading)) {
    return (
      <div className="min-h-screen bg-[#FAFAFB] flex flex-col items-center justify-center p-6 gap-4">
        <div className="w-10 h-10 rounded-xl bg-[#111113] text-[#F472B6] font-bold text-xs flex items-center justify-center animate-pulse">
          PB
        </div>
        <p className="text-sm font-medium text-zinc-600">{t.loading}</p>
      </div>
    );
  }

  if (!user || !user.emailVerified || !workspace) {
    return <LoginScreen lang={lang} onToggleLang={onToggleLang} />;
  }

  return (
    <AppShell
      lang={lang}
      onToggleLang={onToggleLang}
      activeModule={activeModule}
      onSelectModule={setActiveModule}
      lowStockCount={lowStockCount}
    >
      {activeModule === 'dashboard' && (
        <DashboardModule lang={lang} onNavigate={setActiveModule} />
      )}
      {activeModule === 'products' && <ProductsModule lang={lang} mode="products" />}
      {activeModule === 'inventory' && <ProductsModule lang={lang} mode="inventory" />}
      {activeModule === 'sales' && <SalesModule lang={lang} />}
      {activeModule === 'purchases' && <PurchasesModule lang={lang} />}
      {activeModule === 'expenses' && <ExpensesModule lang={lang} />}
      {activeModule === 'rentals' && <RentalsModule lang={lang} />}
      {activeModule === 'employees' && <EmployeesModule lang={lang} />}
      {activeModule === 'partners' && <PartnersModule lang={lang} />}
      {activeModule === 'reports' && <ReportsModule lang={lang} />}
      {activeModule === 'backup' && <BackupModule lang={lang} />}
    </AppShell>
  );
}

export default function App() {
  const [lang, setLang] = useState<Language>(() => {
    try {
      const saved = localStorage.getItem('pb_lang');
      return saved === 'fr' ? 'fr' : 'ar';
    } catch {
      return 'ar';
    }
  });

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    try {
      localStorage.setItem('pb_lang', lang);
    } catch {
      // ignore storage errors
    }
  }, [lang]);

  const toggleLang = () => setLang((prev) => (prev === 'ar' ? 'fr' : 'ar'));

  return (
    <ErrorBoundary>
      <AuthProvider>
        <StoreProvider>
          <MainApp lang={lang} onToggleLang={toggleLang} />
        </StoreProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
