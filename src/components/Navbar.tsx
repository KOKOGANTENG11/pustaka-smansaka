import React from 'react';
import { Librarian, LibrarySettings } from '../types';
import { DEFAULT_SETTINGS } from '../data/initialData';
import { ScanBarcode, Moon, Sun, Lock } from 'lucide-react';

interface NavbarProps {
  settings?: LibrarySettings;
  activeLibrarian: Librarian;
  onOpenScanner: () => void;
  onSwitchLibrarian: () => void;
  onLockApp: () => void;
  isDark: boolean;
  onToggleTheme: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  settings = DEFAULT_SETTINGS,
  activeLibrarian,
  onOpenScanner,
  onSwitchLibrarian,
  onLockApp,
  isDark,
  onToggleTheme,
}) => {
  const resolvedLogo = settings?.logoImage || '/logo-smansaka.png';

  return (
    <header className="h-14 px-3 sm:px-6 bg-white dark:bg-[#111827] border-b border-[#E2E8F0] dark:border-[#1E293B] flex items-center justify-between gap-2 sm:gap-4 select-none shrink-0 transition-colors duration-150 z-20">
      <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
        <div className="w-8 h-8 rounded-md bg-white dark:bg-[#0B1120] p-0.5 border border-[#E2E8F0] dark:border-[#1E293B] shrink-0 flex items-center justify-center overflow-hidden">
          <img
            src={resolvedLogo}
            alt={`Logo ${settings.libraryName}`}
            referrerPolicy="no-referrer"
            className="w-full h-full object-contain rounded-[4px]"
          />
        </div>

        <h1 className="text-[14px] sm:text-[15px] font-semibold tracking-tight text-slate-900 dark:text-slate-100 truncate">
          {settings.libraryName}
        </h1>
      </div>

      <div className="flex items-center gap-1 sm:gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpenScanner}
          className="flex items-center gap-2 px-2 sm:px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-[#F8FAFC] dark:bg-[#0B1120] hover:bg-slate-100 dark:hover:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#1E293B] hover:border-slate-300 dark:hover:border-slate-700 rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
          title="Pindai Barcode / ISBN Buku (Kamera HP atau USB Scanner)"
          aria-label="Scan ISBN Buku"
        >
          <ScanBarcode className="w-4 h-4 text-[#1E3A8A] dark:text-[#3B82F6]" />
          <span className="hidden sm:inline">Scan ISBN</span>
          <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono font-medium bg-white dark:bg-[#111827] text-slate-500 dark:text-slate-400 border border-[#E2E8F0] dark:border-[#1E293B] rounded">
            F2
          </kbd>
        </button>

        <button
          type="button"
          onClick={onLockApp}
          className="flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 bg-white dark:bg-[#111827] hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#1E293B] rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
          title="Kunci Aplikasi Sekarang"
          aria-label="Kunci Aplikasi"
        >
          <Lock className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
          <span className="hidden sm:inline">Kunci</span>
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          className="w-8 h-8 flex items-center justify-center rounded-md text-slate-600 dark:text-slate-300 bg-white dark:bg-[#111827] hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#1E293B] transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
          title={isDark ? 'Ganti ke Mode Terang' : 'Ganti ke Mode Gelap'}
          aria-label="Ubah Tema Terang atau Gelap"
        >
          {isDark ? (
            <Sun className="w-4 h-4 text-amber-400" />
          ) : (
            <Moon className="w-4 h-4 text-slate-600" />
          )}
        </button>

        <button
          type="button"
          onClick={onSwitchLibrarian}
          className="flex items-center gap-2 pl-1.5 pr-1.5 sm:pr-2.5 py-1 bg-white dark:bg-[#111827] hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#1E293B] rounded-md transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
          title="Profil Petugas Perpustakaan"
        >
          <div className="w-6 h-6 rounded-full bg-[#1E3A8A] dark:bg-[#3B82F6] text-white flex items-center justify-center text-[10px] font-semibold shrink-0">
            {activeLibrarian.avatarInitials || 'PS'}
          </div>
          <span className="text-xs font-medium text-slate-700 dark:text-slate-200 hidden md:inline truncate max-w-[180px]">
            {activeLibrarian.name}
          </span>
        </button>
      </div>
    </header>
  );
};