import React from 'react';
import {
  BookOpen,
  BookMarked,
  Library,
  Users,
  BarChart3,
  Settings,
} from 'lucide-react';

export type NavTab = 'catalog' | 'loans' | 'books' | 'members' | 'reports' | 'settings';

interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  bagCount: number;
  overdueCount: number;
  outOfStockCount: number;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  bagCount,
  overdueCount,
  outOfStockCount,
}) => {
  const navItems = [
    {
      id: 'catalog' as NavTab,
      label: 'Katalog',
      icon: BookOpen,
      badge: bagCount > 0 ? String(bagCount) : null,
      badgeClass: 'bg-[#1E3A8A]/10 text-[#1E3A8A] dark:bg-[#3B82F6]/20 dark:text-[#60A5FA]',
      mobileBadgeClass: 'bg-[#1E3A8A] dark:bg-[#3B82F6] text-white',
    },
    {
      id: 'loans' as NavTab,
      label: 'Pinjaman',
      icon: BookMarked,
      badge: overdueCount > 0 ? String(overdueCount) : null,
      badgeClass: 'bg-red-50 text-[#DC2626] dark:bg-red-950/60 dark:text-red-400',
      mobileBadgeClass: 'bg-[#DC2626] text-white',
    },
    {
      id: 'books' as NavTab,
      label: 'Koleksi',
      icon: Library,
      badge: outOfStockCount > 0 ? String(outOfStockCount) : null,
      badgeClass: 'bg-amber-50 text-[#D97706] dark:bg-amber-950/60 dark:text-amber-400',
      mobileBadgeClass: 'bg-[#D97706] text-white',
    },
    {
      id: 'members' as NavTab,
      label: 'Anggota',
      icon: Users,
    },
    {
      id: 'reports' as NavTab,
      label: 'Laporan',
      icon: BarChart3,
    },
    {
      id: 'settings' as NavTab,
      label: 'Pengaturan',
      icon: Settings,
    },
  ];

  return (
    <>
      {/* Desktop Sidebar (240px) */}
      <aside className="hidden md:flex w-60 bg-white dark:bg-[#111827] border-r border-[#E2E8F0] dark:border-[#1E293B] flex-col justify-between py-4 select-none shrink-0 transition-colors">
        <nav aria-label="Navigasi Perpustakaan" className="flex flex-col gap-1 px-3">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`h-9 flex items-center gap-2.5 px-3 rounded-md text-[13px] transition-colors cursor-pointer relative focus:outline-none focus:ring-2 focus:ring-[#2563EB] ${
                  isActive
                    ? 'bg-[#1E3A8A] dark:bg-[#3B82F6] text-white font-semibold'
                    : 'font-medium text-slate-600 dark:text-slate-400 hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B]/60 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
                title={item.label}
              >
                <Icon
                  className={`w-[18px] h-[18px] shrink-0 ${
                    isActive ? 'text-white' : 'text-slate-400 dark:text-slate-500'
                  }`}
                />
                <span className="whitespace-nowrap truncate">{item.label}</span>

                {item.badge && (
                  <span
                    className={`ml-auto text-[11px] px-1.5 py-0.5 rounded font-semibold tabular-nums leading-none ${
                      isActive ? 'bg-white/20 text-white' : item.badgeClass
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="px-4 pt-3 border-t border-[#E2E8F0] dark:border-[#1E293B] flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
          <span>Pindai ISBN cepat</span>
          <kbd className="px-1.5 py-0.5 bg-[#F8FAFC] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] rounded text-[10px] font-mono text-slate-600 dark:text-slate-300">
            F2
          </kbd>
        </div>
      </aside>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Navigasi Utama Ponsel"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 dark:bg-[#111827]/95 backdrop-blur-md border-t border-[#E2E8F0] dark:border-[#1E293B] flex items-center justify-around px-1 pt-1.5 pb-[max(0.45rem,env(safe-area-inset-bottom))] select-none"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`flex-1 flex flex-col items-center justify-center py-1 rounded-md transition-colors cursor-pointer relative ${
                isActive
                  ? 'text-[#1E3A8A] dark:text-[#3B82F6] font-semibold'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <div className="relative">
                <Icon className={`w-[18px] h-[18px] ${isActive ? 'stroke-[2.25]' : 'stroke-[1.75]'}`} />
                {item.badge && (
                  <span
                    className={`absolute -top-1.5 -right-2 min-w-4 h-4 px-1 rounded-full text-[9px] font-semibold tabular-nums flex items-center justify-center ${item.mobileBadgeClass}`}
                  >
                    {item.badge}
                  </span>
                )}
              </div>
              <span className="text-[10px] mt-0.5 leading-tight tracking-tight whitespace-nowrap">
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>
    </>
  );
};