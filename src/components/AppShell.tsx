import React, { useState } from 'react';
import {
  Archive,
  BarChart3,
  Boxes,
  DollarSign,
  Globe,
  Handshake,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  ShoppingBag,
  Sparkles,
  Truck,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { OWNER_DISPLAY_USERNAME, TRANSLATIONS } from '../i18n/translations';
import { Language, ModuleKey } from '../types/models';

interface AppShellProps {
  lang: Language;
  onToggleLang: () => void;
  activeModule: ModuleKey;
  onSelectModule: (mod: ModuleKey) => void;
  lowStockCount: number;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{ key: ModuleKey; icon: React.ComponentType<{ className?: string }> }> = [
  { key: 'dashboard', icon: LayoutDashboard },
  { key: 'sales', icon: DollarSign },
  { key: 'products', icon: Package },
  { key: 'inventory', icon: Boxes },
  { key: 'purchases', icon: Truck },
  { key: 'expenses', icon: ShoppingBag },
  { key: 'rentals', icon: Sparkles },
  { key: 'employees', icon: Users },
  { key: 'partners', icon: Handshake },
  { key: 'reports', icon: BarChart3 },
  { key: 'backup', icon: Archive },
];

const MOBILE_PRIMARY: ModuleKey[] = ['dashboard', 'sales', 'products', 'rentals'];

export function AppShell({
  lang,
  onToggleLang,
  activeModule,
  onSelectModule,
  lowStockCount,
  children,
}: AppShellProps) {
  const t = TRANSLATIONS[lang];
  const { user, workspace, logout } = useAuth();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [emblemOk, setEmblemOk] = useState(true);

  const handleNav = (key: ModuleKey) => {
    onSelectModule(key);
    setDrawerOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#FAFAFB] text-[#111113] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 lg:start-0 bg-white border-e border-zinc-200 z-30">
        <div className="h-16 px-5 border-b border-zinc-200 flex items-center gap-3">
          {emblemOk ? (
            <img
              src="/src/assets/images/pink_box_emblem_1796166769962.jpg"
              alt="Pink Box"
              referrerPolicy="no-referrer"
              onError={() => setEmblemOk(false)}
              className="w-9 h-9 rounded-xl object-cover border border-zinc-200 shrink-0"
            />
          ) : (
            <div className="w-9 h-9 rounded-xl bg-[#111113] text-[#F472B6] font-bold text-xs flex items-center justify-center shrink-0">
              PB
            </div>
          )}
          <span className="text-sm font-bold tracking-tight text-[#111113] truncate">
            {t.brandName}
          </span>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          {NAV_ITEMS.map(({ key, icon: Icon }) => {
            const active = activeModule === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => handleNav(key)}
                className={`w-full min-h-[44px] px-3.5 rounded-xl text-sm font-semibold flex items-center justify-between gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#111113] text-white'
                    : 'text-zinc-700 hover:bg-[#FDF2F8] hover:text-[#9D174D]'
                }`}
              >
                <span className="flex items-center gap-3 truncate">
                  <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#F472B6]' : ''}`} />
                  <span className="truncate">{t.nav[key]}</span>
                </span>
                {key === 'inventory' && lowStockCount > 0 && (
                  <span
                    className={`text-xs font-mono-num font-bold ${
                      active ? 'text-[#F472B6]' : 'text-[#D9467A]'
                    }`}
                  >
                    {lowStockCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-zinc-200 space-y-3">
          <div className="text-xs text-zinc-500 space-y-0.5">
            <div className="font-semibold text-[#111113] truncate">
              {OWNER_DISPLAY_USERNAME} · {workspace?.id}
            </div>
            <div className="truncate">{user?.email}</div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleLang}
              className="flex-1 min-h-[42px] px-3 rounded-xl border border-zinc-200 text-xs font-semibold text-[#111113] hover:bg-zinc-50 flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>{t.switchLang}</span>
            </button>
            <button
              type="button"
              onClick={() => void logout()}
              className="min-h-[42px] min-w-[42px] px-3 rounded-xl border border-zinc-200 text-zinc-600 hover:text-rose-600 hover:border-rose-200 flex items-center justify-center cursor-pointer"
              title={t.signOut}
              aria-label={t.signOut}
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Compact Top Bar (52px) */}
      <header className="lg:hidden sticky top-0 z-30 h-[52px] bg-white/95 backdrop-blur-md border-b border-zinc-200 px-4 flex items-center justify-between gap-4">
        <span className="text-sm font-bold tracking-tight text-[#111113] truncate whitespace-nowrap">
          {t.brandName}
        </span>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleLang}
            className="min-h-[40px] px-3 rounded-xl border border-zinc-200 text-xs font-semibold text-[#111113] whitespace-nowrap cursor-pointer"
          >
            {t.switchLang}
          </button>
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="min-h-[40px] min-w-[40px] rounded-xl bg-[#111113] text-white flex items-center justify-center cursor-pointer"
            aria-label="Menu"
          >
            <Menu className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Main Content Viewport */}
      <main className="flex-1 lg:ps-64 pb-20 lg:pb-10">
        {/* Desktop 3-Zone Top Bar */}
        <div className="hidden lg:flex h-16 bg-white border-b border-zinc-200 px-8 items-center justify-between gap-8">
          <h1 className="text-lg font-bold text-[#111113] whitespace-nowrap">
            {t.nav[activeModule]}
          </h1>

          <div className="flex items-center gap-6 text-xs text-zinc-500">
            <span>{t.syncLive}</span>
            <span aria-hidden="true">·</span>
            <span>DZD (DA)</span>
          </div>

          <button
            type="button"
            onClick={() => handleNav('sales')}
            className="px-4 py-2 min-h-[40px] rounded-xl bg-[#D9467A] text-white text-xs font-semibold hover:bg-[#9D174D] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t.dash.newSale}
          </button>
        </div>

        <div className="max-w-7xl mx-auto p-4 sm:p-6 lg:p-8">{children}</div>
      </main>

      {/* Mobile Fixed Bottom Navigation Bar (56px) */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-[56px] pb-safe bg-white/95 backdrop-blur-md border-t border-zinc-200 grid grid-cols-5">
        {MOBILE_PRIMARY.map((key) => {
          const item = NAV_ITEMS.find((n) => n.key === key)!;
          const Icon = item.icon;
          const active = activeModule === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => handleNav(key)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold cursor-pointer ${
                active ? 'text-[#D9467A]' : 'text-zinc-500'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="truncate max-w-[64px]">{t.nav[key]}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold cursor-pointer ${
            !MOBILE_PRIMARY.includes(activeModule) ? 'text-[#D9467A]' : 'text-zinc-500'
          }`}
        >
          <Menu className="w-5 h-5" />
          <span>{lang === 'ar' ? 'المزيد' : 'Plus'}</span>
        </button>
      </nav>

      {/* Mobile Full Modules Drawer Sheet */}
      {drawerOpen && (
        <div className="lg:hidden fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end">
          <div className="w-full bg-white rounded-t-3xl max-h-[85vh] overflow-y-auto p-5 space-y-4">
            <div className="w-10 h-1.5 bg-zinc-300 rounded-full mx-auto" />
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-[#111113]">{t.brandName}</h2>
                <p className="text-xs text-zinc-500">{user?.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-zinc-500 hover:text-[#111113]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {NAV_ITEMS.map(({ key, icon: Icon }) => {
                const active = activeModule === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => handleNav(key)}
                    className={`min-h-[48px] px-3.5 rounded-xl border text-xs font-semibold flex items-center gap-2.5 cursor-pointer ${
                      active
                        ? 'bg-[#111113] border-[#111113] text-white'
                        : 'bg-white border-zinc-200 text-[#111113]'
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#F472B6]' : 'text-[#D9467A]'}`} />
                    <span className="truncate">{t.nav[key]}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => void logout()}
              className="w-full min-h-[48px] rounded-xl border border-rose-200 text-rose-600 text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>{t.signOut}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
