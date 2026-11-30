import React, { useState, useMemo, useRef, useEffect } from 'react';
import { LibrarySettings, LoanRecord, User } from '../../types';
import { DEFAULT_SETTINGS } from '../../data/initialData';
import {
  calculateLateFine,
  canExtendLoan,
  formatDateIndo,
  formatRupiah,
} from '../../utils/library';
import { playSuccessSound, playTapSound } from '../../utils/sound';
import { DeleteLoanModal } from './DeleteLoanModal';
import { ModalPortal } from '../ui/ModalPortal';
import {
  Search,
  BookMarked,
  Clock,
  CheckCircle2,
  XCircle,
  RotateCcw,
  CalendarPlus,
  Printer,
  Trash2,
  AlertTriangle,
  X,
} from 'lucide-react';

interface LoanHistoryProps {
  loans: LoanRecord[];
  currentUser: User;
  settings?: LibrarySettings;
  onOpenSlip: (loan: LoanRecord) => void;
  onReturnLoan: (loanId: string) => void;
  onExtendLoan: (loanId: string) => void;
  onCancelLoan: (loanId: string, reason: string) => void;
  onDeleteLoan: (loanId: string, restoreCopies: boolean) => void;
}

type LoanFilterTab = 'semua' | 'dipinjam' | 'terlambat' | 'dikembalikan' | 'dibatalkan';

function getRemainingDays(dueDateIso: string, nowIso: string): number {
  const dueMs = new Date(dueDateIso).getTime();
  const nowMs = new Date(nowIso).getTime();
  if (Number.isNaN(dueMs) || Number.isNaN(nowMs)) return 0;
  return Math.max(0, Math.ceil((dueMs - nowMs) / (1000 * 60 * 60 * 24)));
}

export const LoanHistory: React.FC<LoanHistoryProps> = ({
  loans,
  currentUser,
  settings = DEFAULT_SETTINGS,
  onOpenSlip,
  onReturnLoan,
  onExtendLoan,
  onCancelLoan,
  onDeleteLoan,
}) => {
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [filterTab, setFilterTab] = useState<LoanFilterTab>('semua');
  const [returningLoan, setReturningLoan] = useState<LoanRecord | null>(null);
  const [cancelingLoan, setCancelingLoan] = useState<LoanRecord | null>(null);
  const [cancelReason, setCancelReason] = useState<string>('');
  const [deletingLoan, setDeletingLoan] = useState<LoanRecord | null>(null);
  const [bannerMessage, setBannerMessage] = useState<string | null>(null);
  const [minuteTick, setMinuteTick] = useState<number>(0);
  const bannerTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => {
      setMinuteTick((prev) => prev + 1);
    }, 60000);
    return () => {
      window.clearInterval(id);
      if (bannerTimerRef.current !== null) {
        window.clearTimeout(bannerTimerRef.current);
      }
    };
  }, []);

  const nowIso = useMemo(() => new Date().toISOString(), [minuteTick, loans]);

  const { counts, overdueStats } = useMemo(() => {
    const active = loans.filter((l) => l.status === 'dipinjam');
    let overdueCount = 0;
    let totalEstimatedFine = 0;

    for (const loan of active) {
      const fine = calculateLateFine(loan.dueDate, nowIso, settings.finePerDay);
      if (fine.lateDays > 0) {
        overdueCount += 1;
        totalEstimatedFine += fine.fineAmount;
      }
    }

    return {
      counts: {
        semua: loans.length,
        dipinjam: active.length,
        terlambat: overdueCount,
        dikembalikan: loans.filter((l) => l.status === 'dikembalikan').length,
        dibatalkan: loans.filter((l) => l.status === 'dibatalkan').length,
      },
      overdueStats: {
        count: overdueCount,
        totalEstimatedFine,
      },
    };
  }, [loans, nowIso, settings.finePerDay]);

  const filteredLoans = useMemo(() => {
    const cleanQ = searchQuery.trim().toLowerCase();
    return loans.filter((l) => {
      const fineInfo = calculateLateFine(l.dueDate, nowIso, settings.finePerDay);
      const isOverdue = l.status === 'dipinjam' && fineInfo.lateDays > 0;

      if (filterTab === 'dipinjam' && l.status !== 'dipinjam') return false;
      if (filterTab === 'terlambat' && !isOverdue) return false;
      if (filterTab === 'dikembalikan' && l.status !== 'dikembalikan') return false;
      if (filterTab === 'dibatalkan' && l.status !== 'dibatalkan') return false;

      if (!cleanQ) return true;
      const itemMatch = l.items.some((it) => it.title.toLowerCase().includes(cleanQ));
      return (
        l.id.toLowerCase().includes(cleanQ) ||
        l.borrowerName.toLowerCase().includes(cleanQ) ||
        l.borrowerClass.toLowerCase().includes(cleanQ) ||
        itemMatch
      );
    });
  }, [loans, searchQuery, filterTab, nowIso, settings.finePerDay]);

  const showBanner = (msg: string) => {
    if (bannerTimerRef.current !== null) {
      window.clearTimeout(bannerTimerRef.current);
    }
    setBannerMessage(msg);
    bannerTimerRef.current = window.setTimeout(() => {
      setBannerMessage((prev) => (prev === msg ? null : prev));
      bannerTimerRef.current = null;
    }, 3000);
  };

  const handleConfirmReturn = () => {
    if (!returningLoan) return;
    onReturnLoan(returningLoan.id);
    playSuccessSound();
    showBanner(`Buku dari ${returningLoan.borrowerName} telah dikembalikan.`);
    setReturningLoan(null);
  };

  const handleConfirmCancel = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelingLoan) return;
    onCancelLoan(cancelingLoan.id, cancelReason.trim() || 'Dibatalkan oleh pustakawan');
    playTapSound();
    showBanner(`Pinjaman ${cancelingLoan.id} dibatalkan dan stok buku dikembalikan.`);
    setCancelingLoan(null);
    setCancelReason('');
  };

  return (
    <div className="flex-1 h-full overflow-y-auto p-4 sm:p-6 pb-28 md:pb-8 bg-[#F8FAFC] dark:bg-[#0B1120] space-y-5">
      {/* Header */}
      <div className="max-w-6xl mx-auto w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-baseline gap-2.5 flex-wrap">
          <h2 className="text-[20px] sm:text-[22px] font-semibold tracking-tight text-[#0F172A] dark:text-[#F8FAFC]">
            Pinjaman &amp; Sirkulasi
          </h2>
          <span className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8] tabular-nums">
            {counts.semua} transaksi
          </span>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B] dark:text-[#94A3B8]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari no. pinjam, nama, judul..."
            aria-label="Cari pinjaman"
            className="w-full h-9 pl-9 pr-3 bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] rounded-md text-[13px] text-[#0F172A] dark:text-[#F8FAFC] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB]"
          />
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="max-w-6xl mx-auto w-full flex gap-1.5 overflow-x-auto no-scrollbar">
        {[
          { id: 'semua', label: 'Semua', count: counts.semua },
          { id: 'dipinjam', label: 'Dipinjam', count: counts.dipinjam },
          { id: 'terlambat', label: 'Terlambat', count: counts.terlambat },
          { id: 'dikembalikan', label: 'Dikembalikan', count: counts.dikembalikan },
          { id: 'dibatalkan', label: 'Dibatalkan', count: counts.dibatalkan },
        ].map((tab) => {
          const active = filterTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterTab(tab.id as LoanFilterTab)}
              className={`h-8 px-3 rounded-md text-xs font-medium whitespace-nowrap transition-colors cursor-pointer flex items-center gap-1.5 tabular-nums ${
                active
                  ? 'bg-[#1E3A8A] dark:bg-[#3B82F6] text-white'
                  : 'bg-white dark:bg-[#111827] text-[#475569] dark:text-[#94A3B8] border border-[#E2E8F0] dark:border-[#1E293B] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B]'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`text-[11px] ${
                  active ? 'text-white/80' : 'text-[#94A3B8] dark:text-[#64748B]'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {overdueStats.count > 0 && (
        <div className="max-w-6xl mx-auto w-full px-3.5 py-2.5 rounded-lg bg-[#FEF2F2] dark:bg-[#DC2626]/12 border border-[#FECACA] dark:border-[#DC2626]/40 flex flex-wrap items-center justify-between gap-2.5 text-xs">
          <div className="flex items-center gap-2 text-[#991B1B] dark:text-[#FCA5A5]">
            <AlertTriangle className="w-4 h-4 text-[#DC2626] dark:text-[#F87171] shrink-0" />
            <span className="tabular-nums leading-snug">
              <strong>{overdueStats.count}</strong> peminjaman terlambat · Estimasi denda{' '}
              <strong className="font-mono">{formatRupiah(overdueStats.totalEstimatedFine)}</strong>
            </span>
          </div>
          {filterTab !== 'terlambat' ? (
            <button
              type="button"
              onClick={() => setFilterTab('terlambat')}
              className="h-7 px-2.5 rounded-md bg-[#DC2626] hover:bg-[#B91C1C] text-white text-[11px] font-semibold cursor-pointer transition-colors shrink-0"
            >
              Filter Terlambat ({overdueStats.count})
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setFilterTab('semua')}
              className="h-7 px-2.5 rounded-md border border-[#FECACA] dark:border-[#DC2626]/40 bg-white dark:bg-[#111827] hover:bg-[#FEF2F2] text-[#991B1B] dark:text-[#FCA5A5] text-[11px] font-medium cursor-pointer transition-colors shrink-0"
            >
              Tampilkan Semua
            </button>
          )}
        </div>
      )}

      {bannerMessage && (
        <div className="max-w-6xl mx-auto w-full px-3.5 py-2.5 rounded-lg bg-[#ECFDF5] dark:bg-[#059669]/15 border border-[#A7F3D0] dark:border-[#059669]/40 text-xs font-medium text-[#065F46] dark:text-[#6EE7B7] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0" />
          <span>{bannerMessage}</span>
        </div>
      )}

      {/* Loan List (Mobile Cards + Desktop Table) */}
      <div className="max-w-6xl mx-auto w-full rounded-lg bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] overflow-hidden">
        {filteredLoans.length === 0 ? (
          <div className="py-12 px-4 text-center">
            <div className="flex flex-col items-center gap-2 max-w-sm mx-auto">
              <BookMarked className="w-5 h-5 text-[#94A3B8] dark:text-[#64748B]" />
              <p className="text-[13px] font-medium text-[#475569] dark:text-[#94A3B8]">
                {loans.length === 0
                  ? 'Belum ada transaksi peminjaman tercatat.'
                  : 'Tidak ada transaksi yang sesuai filter.'}
              </p>
              {(searchQuery || filterTab !== 'semua') && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setFilterTab('semua');
                  }}
                  className="mt-1 h-8 px-3 rounded-md border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B] text-xs font-medium text-[#0F172A] dark:text-[#F8FAFC] cursor-pointer"
                >
                  Reset Filter
                </button>
              )}
            </div>
          </div>
        ) : (
          <>
            {/* Mobile Compact Card List */}
            <div className="md:hidden divide-y divide-[#E2E8F0] dark:divide-[#1E293B]">
              {filteredLoans.map((loan) => {
                const liveFine =
                  loan.status === 'dipinjam'
                    ? calculateLateFine(loan.dueDate, nowIso, settings.finePerDay)
                    : { lateDays: loan.lateDays, fineAmount: loan.fineAmount };
                const isOverdue = loan.status === 'dipinjam' && liveFine.lateDays > 0;
                const extendCheck = canExtendLoan(loan, settings.maxExtensions, nowIso);

                return (
                  <div key={loan.id} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[14px] font-semibold text-[#0F172A] dark:text-[#F8FAFC] leading-snug">
                          {loan.borrowerName}
                        </div>
                        <div className="text-[11.5px] text-[#64748B] dark:text-[#94A3B8] tabular-nums mt-0.5">
                          <span className="font-mono font-medium text-[#1E3A8A] dark:text-[#60A5FA]">
                            {loan.id}
                          </span>{' '}
                          · {loan.borrowerClass}
                        </div>
                      </div>

                      {loan.status === 'dipinjam' && isOverdue && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#FEF2F2] dark:bg-[#DC2626]/15 border border-[#FECACA] dark:border-[#DC2626]/40 text-[11px] font-semibold text-[#DC2626] dark:text-[#F87171] shrink-0">
                          <AlertTriangle className="w-3 h-3" />
                          Terlambat
                        </span>
                      )}
                      {loan.status === 'dipinjam' && !isOverdue && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#FFFBEB] dark:bg-[#D97706]/15 border border-[#FDE68A] dark:border-[#D97706]/40 text-[11px] font-semibold text-[#B45309] dark:text-[#FBBF24] shrink-0">
                          <Clock className="w-3 h-3" />
                          Dipinjam
                        </span>
                      )}
                      {loan.status === 'dikembalikan' && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#ECFDF5] dark:bg-[#059669]/15 border border-[#A7F3D0] dark:border-[#059669]/40 text-[11px] font-semibold text-[#059669] dark:text-[#34D399] shrink-0">
                          <CheckCircle2 className="w-3 h-3" />
                          Dikembalikan
                        </span>
                      )}
                      {loan.status === 'dibatalkan' && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#F1F5F9] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] text-[11px] font-semibold text-[#64748B] dark:text-[#94A3B8] shrink-0">
                          <XCircle className="w-3 h-3" />
                          Dibatalkan
                        </span>
                      )}
                    </div>

                    <div className="space-y-1 text-[12.5px] bg-[#F8FAFC] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] rounded-md p-2.5">
                      {loan.items.map((it, idx) => (
                        <div key={idx} className="leading-snug text-[#0F172A] dark:text-[#F8FAFC]">
                          <span className="font-medium">{it.title}</span>{' '}
                          <span className="text-[#64748B] dark:text-[#94A3B8] text-[11.5px] tabular-nums">
                            ({it.quantity}x · {it.shelfCode})
                          </span>
                        </div>
                      ))}
                      {loan.loanNote && (
                        <div className="text-[11.5px] text-[#64748B] dark:text-[#94A3B8]">
                          Catatan: {loan.loanNote}
                        </div>
                      )}
                      {loan.cancelReason && (
                        <div className="text-[11.5px] text-[#DC2626] dark:text-[#F87171]">
                          Alasan batal: {loan.cancelReason}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] tabular-nums">
                      <span className="text-[#64748B] dark:text-[#94A3B8]">
                        Pinjam {formatDateIndo(loan.borrowedAt)} · Tempo{' '}
                        <strong
                          className={
                            isOverdue
                              ? 'text-[#DC2626] dark:text-[#F87171]'
                              : 'text-[#0F172A] dark:text-[#F8FAFC]'
                          }
                        >
                          {formatDateIndo(loan.dueDate)}
                        </strong>
                      </span>

                      {liveFine.fineAmount > 0 ? (
                        <span className="font-semibold text-[#DC2626] dark:text-[#F87171] font-mono">
                          {liveFine.lateDays} hr · {formatRupiah(liveFine.fineAmount)}
                        </span>
                      ) : loan.status === 'dipinjam' ? (
                        <span className="text-[#64748B] dark:text-[#94A3B8]">
                          {(() => {
                            const rem = getRemainingDays(loan.dueDate, nowIso);
                            return rem === 0 ? 'Jatuh tempo hari ini' : `Sisa ${rem} hr`;
                          })()}
                        </span>
                      ) : loan.status === 'dikembalikan' ? (
                        <span className="text-[#059669] dark:text-[#34D399]">
                          {loan.returnedAt ? `Kembali ${formatDateIndo(loan.returnedAt)}` : 'Tepat waktu'}
                        </span>
                      ) : null}
                    </div>

                    <div className="flex items-center gap-1.5 pt-0.5">
                      {loan.status === 'dipinjam' && (
                        <>
                          <button
                            type="button"
                            onClick={() => setReturningLoan(loan)}
                            className="h-8 px-2.5 rounded-md bg-[#1E3A8A] hover:bg-[#172554] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white text-[11.5px] font-medium inline-flex items-center gap-1 cursor-pointer shrink-0"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Kembalikan</span>
                          </button>

                          <button
                            type="button"
                            disabled={!extendCheck.allowed}
                            title={extendCheck.reason || 'Perpanjang jatuh tempo +7 hari'}
                            onClick={() => {
                              onExtendLoan(loan.id);
                              playSuccessSound();
                              showBanner(`Jatuh tempo ${loan.id} diperpanjang +7 hari.`);
                            }}
                            className="h-8 px-2 rounded-md border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] disabled:opacity-40 text-[#334155] dark:text-[#CBD5E1] text-[11.5px] font-medium inline-flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed shrink-0"
                          >
                            <CalendarPlus className="w-3.5 h-3.5 text-[#1E3A8A] dark:text-[#3B82F6]" />
                            <span>+7 Hr</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setCancelingLoan(loan)}
                            className="h-8 px-2 rounded-md border border-[#E2E8F0] dark:border-[#1E293B] text-[#475569] dark:text-[#94A3B8] hover:text-[#DC2626] text-[11.5px] font-medium cursor-pointer shrink-0"
                          >
                            Batal
                          </button>
                        </>
                      )}

                      <button
                        type="button"
                        onClick={() => onOpenSlip(loan)}
                        className="h-8 px-2 rounded-md border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] text-[#334155] dark:text-[#CBD5E1] text-[11.5px] font-medium inline-flex items-center gap-1 cursor-pointer ml-auto shrink-0"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>Bukti</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setDeletingLoan(loan)}
                        className="h-8 w-8 rounded-md border border-[#E2E8F0] dark:border-[#1E293B] text-[#94A3B8] hover:text-[#DC2626] inline-flex items-center justify-center cursor-pointer shrink-0"
                        aria-label={`Hapus pinjaman ${loan.id}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B1120]/60">
                    <th className="py-3 px-4 text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] whitespace-nowrap">
                      No. Pinjam &amp; Tgl
                    </th>
                    <th className="py-3 px-4 text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] whitespace-nowrap">
                      Peminjam
                    </th>
                    <th className="py-3 px-4 text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]">
                      Buku
                    </th>
                    <th className="py-3 px-4 text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] whitespace-nowrap">
                      Jatuh Tempo &amp; Denda
                    </th>
                    <th className="py-3 px-4 text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] whitespace-nowrap">
                      Status
                    </th>
                    <th className="py-3 px-4 text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] text-right whitespace-nowrap">
                      Aksi
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#1E293B]">
                  {filteredLoans.map((loan) => {
                    const liveFine =
                      loan.status === 'dipinjam'
                        ? calculateLateFine(loan.dueDate, nowIso, settings.finePerDay)
                        : { lateDays: loan.lateDays, fineAmount: loan.fineAmount };
                    const isOverdue = loan.status === 'dipinjam' && liveFine.lateDays > 0;
                    const extendCheck = canExtendLoan(loan, settings.maxExtensions, nowIso);

                    return (
                      <tr
                        key={loan.id}
                        className="hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B]/50 transition-colors align-top"
                      >
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="font-mono text-[13px] font-semibold text-[#0F172A] dark:text-[#F8FAFC] tabular-nums">
                            {loan.id}
                          </div>
                          <div className="text-[12px] text-[#64748B] dark:text-[#94A3B8] tabular-nums mt-0.5">
                            {formatDateIndo(loan.borrowedAt)}
                          </div>
                        </td>

                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="text-[13.5px] font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                            {loan.borrowerName}
                          </div>
                          <div className="text-[12px] text-[#64748B] dark:text-[#94A3B8] mt-0.5">
                            {loan.borrowerClass}
                          </div>
                        </td>

                        <td className="py-3.5 px-4 min-w-[220px]">
                          <div className="space-y-1">
                            {loan.items.map((it, idx) => (
                              <div key={idx} className="text-[13px] leading-snug">
                                <span className="font-medium text-[#0F172A] dark:text-[#F8FAFC]">
                                  {it.title}
                                </span>
                                <span className="text-[#64748B] dark:text-[#94A3B8] ml-1.5 text-[12px] tabular-nums">
                                  ({it.quantity}x · {it.shelfCode})
                                </span>
                              </div>
                            ))}
                            {loan.loanNote && (
                              <div className="text-[12px] text-[#64748B] dark:text-[#94A3B8]">
                                Catatan: {loan.loanNote}
                              </div>
                            )}
                            {loan.cancelReason && (
                              <div className="text-[12px] text-[#DC2626] dark:text-[#F87171]">
                                Alasan batal: {loan.cancelReason}
                              </div>
                            )}
                          </div>
                        </td>

                        <td className="py-3.5 px-4 whitespace-nowrap tabular-nums">
                          <div
                            className={`text-[13px] font-medium ${
                              isOverdue
                                ? 'text-[#DC2626] dark:text-[#F87171]'
                                : 'text-[#0F172A] dark:text-[#F8FAFC]'
                            }`}
                          >
                            {formatDateIndo(loan.dueDate)}
                          </div>
                          {liveFine.fineAmount > 0 ? (
                            <div className="text-[12px] font-semibold text-[#DC2626] dark:text-[#F87171] mt-0.5">
                              {isOverdue ? `Terlambat ${liveFine.lateDays} hr · ` : `Telat ${liveFine.lateDays} hr · `}
                              Denda {formatRupiah(liveFine.fineAmount)}
                            </div>
                          ) : loan.status === 'dipinjam' ? (
                            <div className="text-[12px] text-[#64748B] dark:text-[#94A3B8] mt-0.5">
                              {(() => {
                                const rem = getRemainingDays(loan.dueDate, nowIso);
                                const base = rem === 0 ? 'Jatuh tempo hari ini' : `Sisa ${rem} hr`;
                                return loan.extensionsCount > 0
                                  ? `${base} · Perpanjang ${loan.extensionsCount}x`
                                  : `${base} · Durasi ${loan.durationDays} hr`;
                              })()}
                            </div>
                          ) : loan.status === 'dikembalikan' ? (
                            <div className="text-[12px] text-[#059669] dark:text-[#34D399] mt-0.5">
                              {loan.returnedAt
                                ? `Kembali ${formatDateIndo(loan.returnedAt)}`
                                : 'Tepat waktu'}
                            </div>
                          ) : (
                            <div className="text-[12px] text-[#64748B] dark:text-[#94A3B8] mt-0.5">
                              {loan.totalBooks} eks · Dibatalkan
                            </div>
                          )}
                        </td>

                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {loan.status === 'dipinjam' && isOverdue && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#FEF2F2] dark:bg-[#DC2626]/15 border border-[#FECACA] dark:border-[#DC2626]/40 text-[11px] font-semibold text-[#DC2626] dark:text-[#F87171]">
                              <AlertTriangle className="w-3 h-3" />
                              Terlambat
                            </span>
                          )}
                          {loan.status === 'dipinjam' && !isOverdue && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#FFFBEB] dark:bg-[#D97706]/15 border border-[#FDE68A] dark:border-[#D97706]/40 text-[11px] font-semibold text-[#B45309] dark:text-[#FBBF24]">
                              <Clock className="w-3 h-3" />
                              Dipinjam
                            </span>
                          )}
                          {loan.status === 'dikembalikan' && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#ECFDF5] dark:bg-[#059669]/15 border border-[#A7F3D0] dark:border-[#059669]/40 text-[11px] font-semibold text-[#059669] dark:text-[#34D399]">
                              <CheckCircle2 className="w-3 h-3" />
                              Dikembalikan
                            </span>
                          )}
                          {loan.status === 'dibatalkan' && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#F1F5F9] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] text-[11px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                              <XCircle className="w-3 h-3" />
                              Dibatalkan
                            </span>
                          )}
                        </td>

                        <td className="py-3.5 px-4 whitespace-nowrap text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {loan.status === 'dipinjam' && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => setReturningLoan(loan)}
                                  className="h-8 px-2.5 rounded-md bg-[#1E3A8A] hover:bg-[#172554] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white text-xs font-medium inline-flex items-center gap-1 cursor-pointer transition-colors"
                                >
                                  <RotateCcw className="w-3.5 h-3.5" />
                                  <span>Kembalikan</span>
                                </button>

                                <button
                                  type="button"
                                  disabled={!extendCheck.allowed}
                                  title={extendCheck.reason || 'Perpanjang jatuh tempo +7 hari'}
                                  onClick={() => {
                                    onExtendLoan(loan.id);
                                    playSuccessSound();
                                    showBanner(`Jatuh tempo ${loan.id} diperpanjang +7 hari.`);
                                  }}
                                  className="h-8 px-2.5 rounded-md border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B] disabled:opacity-40 text-[#334155] dark:text-[#CBD5E1] text-xs font-medium inline-flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed transition-colors"
                                >
                                  <CalendarPlus className="w-3.5 h-3.5 text-[#1E3A8A] dark:text-[#3B82F6]" />
                                  <span className="hidden xl:inline">+7 Hr</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => setCancelingLoan(loan)}
                                  className="h-8 px-2.5 rounded-md border border-[#E2E8F0] dark:border-[#1E293B] hover:bg-[#FEF2F2] dark:hover:bg-[#DC2626]/15 hover:border-[#FECACA] text-[#475569] dark:text-[#94A3B8] hover:text-[#DC2626] text-xs font-medium cursor-pointer transition-colors"
                                >
                                  Batal
                                </button>
                              </>
                            )}

                            <button
                              type="button"
                              onClick={() => onOpenSlip(loan)}
                              className="h-8 px-2.5 rounded-md border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B] text-[#334155] dark:text-[#CBD5E1] text-xs font-medium inline-flex items-center gap-1 cursor-pointer transition-colors"
                              aria-label={`Lihat bukti pinjaman ${loan.id}`}
                            >
                              <Printer className="w-3.5 h-3.5" />
                              <span>Bukti</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => setDeletingLoan(loan)}
                              className="h-8 w-8 rounded-md text-[#94A3B8] hover:text-[#DC2626] hover:bg-[#FEF2F2] dark:hover:bg-[#DC2626]/15 inline-flex items-center justify-center cursor-pointer transition-colors"
                              aria-label={`Hapus pinjaman ${loan.id}`}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Return Confirmation Modal */}
      {returningLoan && (
        <ModalPortal>
          <div className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-4 bg-[#0F172A]/60 backdrop-blur-xs">
            <div className="w-full max-w-md bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] rounded-lg shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
              <div className="px-5 py-4 border-b border-[#E2E8F0] dark:border-[#1E293B] flex items-center justify-between">
                <h3 className="text-[15px] font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                  Konfirmasi Pengembalian Buku
                </h3>
                <button
                  type="button"
                  onClick={() => setReturningLoan(null)}
                  className="p-1 rounded-md text-[#64748B] hover:text-[#0F172A] dark:hover:text-[#F8FAFC] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] cursor-pointer"
                  aria-label="Tutup"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-5 space-y-3.5 text-xs">
                <div className="p-3.5 rounded-lg bg-[#F8FAFC] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] space-y-1">
                  <div className="font-mono font-semibold text-[#0F172A] dark:text-[#F8FAFC] tabular-nums">
                    {returningLoan.id} · {returningLoan.borrowerName}
                  </div>
                  <div className="text-[#64748B] dark:text-[#94A3B8]">
                    {returningLoan.items.map((it) => `${it.title} (${it.quantity}x)`).join(', ')}
                  </div>
                </div>

                {(() => {
                  const fine = calculateLateFine(returningLoan.dueDate, nowIso, settings.finePerDay);
                  if (fine.lateDays > 0) {
                    return (
                      <div className="p-3.5 rounded-lg bg-[#FEF2F2] dark:bg-[#DC2626]/15 border border-[#FECACA] dark:border-[#DC2626]/40 text-[#991B1B] dark:text-[#FCA5A5] space-y-1">
                        <div className="font-semibold tabular-nums">
                          Terlambat {fine.lateDays} hari
                        </div>
                        <div className="font-mono text-sm font-bold tabular-nums">
                          Denda Tercatat: {formatRupiah(fine.fineAmount)}
                        </div>
                      </div>
                    );
                  }
                  return (
                    <div className="p-3.5 rounded-lg bg-[#ECFDF5] dark:bg-[#059669]/15 border border-[#A7F3D0] dark:border-[#059669]/40 text-[#065F46] dark:text-[#6EE7B7] font-medium">
                      Dikembalikan tepat waktu (bebas denda).
                    </div>
                  );
                })()}

                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setReturningLoan(null)}
                    className="flex-1 h-9 rounded-md border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B] font-medium text-[#334155] dark:text-[#CBD5E1] cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmReturn}
                    className="flex-1 h-9 rounded-md bg-[#1E3A8A] hover:bg-[#172554] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white font-semibold cursor-pointer"
                  >
                    Terima Pengembalian
                  </button>
                </div>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* Cancel Loan Modal */}
      {cancelingLoan && (
        <ModalPortal>
          <div className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-4 bg-[#0F172A]/60 backdrop-blur-xs">
            <form
              onSubmit={handleConfirmCancel}
              className="w-full max-w-md bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] rounded-lg shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150"
            >
              <div className="px-5 py-4 border-b border-[#E2E8F0] dark:border-[#1E293B] flex items-center justify-between">
                <h3 className="text-[15px] font-semibold text-[#0F172A] dark:text-[#F8FAFC] tabular-nums">
                  Batalkan Pinjaman {cancelingLoan.id}
                </h3>
                <button
                  type="button"
                  onClick={() => setCancelingLoan(null)}
                  className="p-1 rounded-md text-[#64748B] hover:text-[#0F172A] dark:hover:text-[#F8FAFC] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] cursor-pointer"
                  aria-label="Tutup"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-5 space-y-3.5 text-xs">
                <p className="text-[#64748B] dark:text-[#94A3B8]">
                  Stok buku yang dipinjam akan otomatis dikembalikan ke rak katalog.
                </p>
                <input
                  type="text"
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="Alasan pembatalan (opsional)"
                  className="w-full h-10 px-3 bg-[#F8FAFC] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] rounded-md text-[13px] text-[#0F172A] dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB]"
                />
                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setCancelingLoan(null)}
                    className="flex-1 h-9 rounded-md border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B] font-medium text-[#334155] dark:text-[#CBD5E1] cursor-pointer"
                  >
                    Kembali
                  </button>
                  <button
                    type="submit"
                    className="flex-1 h-9 rounded-md bg-[#DC2626] hover:bg-[#B91C1C] text-white font-semibold cursor-pointer"
                  >
                    Konfirmasi Batal
                  </button>
                </div>
              </div>
            </form>
          </div>
        </ModalPortal>
      )}

      {deletingLoan && (
        <DeleteLoanModal
          isOpen={Boolean(deletingLoan)}
          onClose={() => setDeletingLoan(null)}
          loan={deletingLoan}
          currentUser={currentUser}
          onConfirmDelete={(id, restoreCopies) => {
            onDeleteLoan(id, restoreCopies);
            setDeletingLoan(null);
            showBanner(`Catatan pinjaman ${id} telah dihapus.`);
          }}
        />
      )}
    </div>
  );
};
