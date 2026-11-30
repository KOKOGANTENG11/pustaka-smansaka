import React, { useState, useMemo } from 'react';
import { Book, LoanRecord } from '../../types';
import { computeLibraryStats, formatRupiah } from '../../utils/library';
import {
  BarChart3,
  BookOpen,
  BookMarked,
  Clock,
  Coins,
  ChevronLeft,
  ChevronRight,
  Award,
} from 'lucide-react';

interface LibraryReportProps {
  loans: LoanRecord[];
  books: Book[];
}

type Timeframe = 'all' | 'day' | 'week' | 'month';
type MetricType = 'loans' | 'books' | 'fines';

export const LibraryReport: React.FC<LibraryReportProps> = ({ loans, books }) => {
  const [timeframe, setTimeframe] = useState<Timeframe>('all');
  const [offset, setOffset] = useState<number>(0);
  const [metric, setMetric] = useState<MetricType>('loans');

  const filteredLoans = useMemo(() => {
    const valid = loans.filter((l) => l.status !== 'dibatalkan');
    if (timeframe === 'all') return valid;

    const now = new Date();
    let start: Date;
    let end: Date;

    if (timeframe === 'day') {
      start = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
      end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
    } else if (timeframe === 'week') {
      const dayOfWeek = now.getDay();
      const diffToMon = (dayOfWeek === 0 ? -6 : 1) - dayOfWeek;
      const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diffToMon + offset * 7);
      start = monday;
      end = new Date(monday.getTime() + 7 * 24 * 60 * 60 * 1000);
    } else {
      start = new Date(now.getFullYear(), now.getMonth() + offset, 1);
      end = new Date(now.getFullYear(), now.getMonth() + offset + 1, 1);
    }

    return valid.filter((l) => {
      const d = new Date(l.borrowedAt);
      return d >= start && d < end;
    });
  }, [loans, timeframe, offset]);

  const stats = useMemo(() => {
    const base = computeLibraryStats(books, filteredLoans);
    const totalBooksBorrowed = filteredLoans.reduce((sum, l) => sum + l.totalBooks, 0);
    return { ...base, totalBooksBorrowed };
  }, [books, filteredLoans]);

  const chartSeries = useMemo(() => {
    const map = new Map<string, { loans: number; books: number; fines: number }>();
    filteredLoans.forEach((l) => {
      const d = new Date(l.borrowedAt);
      const label = d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' });
      const prev = map.get(label) || { loans: 0, books: 0, fines: 0 };
      map.set(label, {
        loans: prev.loans + 1,
        books: prev.books + l.totalBooks,
        fines: prev.fines + (l.fineAmount || 0),
      });
    });
    const entries = Array.from(map.entries()).map(([label, vals]) => ({
      label,
      value: vals[metric],
    }));
    const maxVal = Math.max(1, ...entries.map((e) => e.value));
    return { entries: entries.slice(-8), maxVal };
  }, [filteredLoans, metric]);

  const topBooks = useMemo(() => {
    const counts = new Map<string, { title: string; author: string; count: number }>();
    filteredLoans.forEach((l) => {
      l.items.forEach((it) => {
        const cur = counts.get(it.bookId) || { title: it.title, author: it.author, count: 0 };
        counts.set(it.bookId, { ...cur, count: cur.count + it.quantity });
      });
    });
    return Array.from(counts.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
  }, [filteredLoans]);

  const categoryBreakdown = useMemo(() => {
    const catMap = new Map<string, number>();
    books.forEach((b) => {
      catMap.set(b.category, (catMap.get(b.category) || 0) + b.totalCopies);
    });
    const total = Math.max(
      1,
      Array.from(catMap.values()).reduce((s, n) => s + n, 0)
    );
    return Array.from(catMap.entries())
      .map(([name, copies]) => ({
        name,
        copies,
        pct: Math.round((copies / total) * 100),
      }))
      .sort((a, b) => b.copies - a.copies);
  }, [books]);

  return (
    <div className="flex-1 h-full overflow-y-auto p-4 sm:p-6 pb-28 md:pb-8 bg-[#F8FAFC] dark:bg-[#0B1120] space-y-5">
      {/* Header & Period Controls */}
      <div className="max-w-6xl mx-auto w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h2 className="text-[20px] sm:text-[22px] font-semibold tracking-tight text-[#0F172A] dark:text-[#F8FAFC]">
          Laporan Sirkulasi
        </h2>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto max-w-full">
          <div className="flex gap-1 p-1 bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] rounded-md overflow-x-auto max-w-full">
            {[
              { id: 'all', label: 'Semua' },
              { id: 'day', label: 'Hari Ini' },
              { id: 'week', label: 'Minggu' },
              { id: 'month', label: 'Bulan' },
            ].map((tf) => (
              <button
                key={tf.id}
                type="button"
                onClick={() => {
                  setTimeframe(tf.id as Timeframe);
                  setOffset(0);
                }}
                className={`h-7 px-2.5 sm:px-3 rounded text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
                  timeframe === tf.id
                    ? 'bg-[#1E3A8A] dark:bg-[#3B82F6] text-white'
                    : 'text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC]'
                }`}
              >
                {tf.label}
              </button>
            ))}
          </div>

          {timeframe !== 'all' && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setOffset((o) => o - 1)}
                className="h-9 w-9 rounded-md bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B] flex items-center justify-center text-[#334155] dark:text-[#CBD5E1] cursor-pointer"
                aria-label="Periode Sebelumnya"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setOffset((o) => Math.min(0, o + 1))}
                disabled={offset >= 0}
                className="h-9 w-9 rounded-md bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B] disabled:opacity-40 flex items-center justify-center text-[#334155] dark:text-[#CBD5E1] cursor-pointer"
                aria-label="Periode Berikutnya"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Unified 4-KPI Strip */}
      <div className="max-w-6xl mx-auto w-full rounded-lg bg-[#E2E8F0] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#1E293B] grid grid-cols-2 lg:grid-cols-4 gap-px overflow-hidden">
        <div className="p-4 sm:p-5 bg-white dark:bg-[#111827] space-y-1.5">
          <div className="flex items-center justify-between text-[#64748B] dark:text-[#94A3B8]">
            <span className="text-[11px] font-semibold uppercase tracking-wider">Total Pinjaman</span>
            <BookMarked className="w-4 h-4 text-[#1E3A8A] dark:text-[#3B82F6] shrink-0" />
          </div>
          <div className="text-2xl font-semibold text-[#0F172A] dark:text-[#F8FAFC] tabular-nums">
            {stats.totalLoansCount}
          </div>
        </div>

        <div className="p-4 sm:p-5 bg-white dark:bg-[#111827] space-y-1.5">
          <div className="flex items-center justify-between text-[#64748B] dark:text-[#94A3B8]">
            <span className="text-[11px] font-semibold uppercase tracking-wider">Buku Dipinjam</span>
            <BookOpen className="w-4 h-4 text-[#1E3A8A] dark:text-[#3B82F6] shrink-0" />
          </div>
          <div className="text-2xl font-semibold text-[#0F172A] dark:text-[#F8FAFC] tabular-nums">
            {stats.totalBooksBorrowed}
          </div>
        </div>

        <div className="p-4 sm:p-5 bg-white dark:bg-[#111827] space-y-1.5">
          <div className="flex items-center justify-between text-[#64748B] dark:text-[#94A3B8]">
            <span className="text-[11px] font-semibold uppercase tracking-wider">Pinjaman Aktif</span>
            <Clock className="w-4 h-4 text-[#D97706] shrink-0" />
          </div>
          <div className="text-2xl font-semibold tabular-nums text-[#D97706] dark:text-[#FBBF24]">
            {stats.activeLoansCount}
          </div>
        </div>

        <div className="p-4 sm:p-5 bg-white dark:bg-[#111827] space-y-1.5">
          <div className="flex items-center justify-between text-[#64748B] dark:text-[#94A3B8]">
            <span className="text-[11px] font-semibold uppercase tracking-wider">Total Denda</span>
            <Coins className="w-4 h-4 text-[#1E3A8A] dark:text-[#3B82F6] shrink-0" />
          </div>
          <div className="text-lg sm:text-2xl font-semibold text-[#0F172A] dark:text-[#F8FAFC] tabular-nums">
            {formatRupiah(stats.totalFinesCollected)}
          </div>
        </div>
      </div>

      {/* Interactive Chart + Top Books */}
      <div className="max-w-6xl mx-auto w-full grid grid-cols-1 lg:grid-cols-5 gap-4">
        <div className="lg:col-span-3 p-4 sm:p-5 rounded-lg bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-[14px] font-semibold text-[#0F172A] dark:text-[#F8FAFC] flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[#1E3A8A] dark:text-[#3B82F6]" />
              <span>Aktivitas Harian</span>
            </h3>
            <div className="flex gap-1 bg-[#F1F5F9] dark:bg-[#0B1120] p-1 rounded-md border border-[#E2E8F0] dark:border-[#1E293B]">
              {[
                { id: 'loans', label: 'Transaksi' },
                { id: 'books', label: 'Eksemplar' },
                { id: 'fines', label: 'Denda' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMetric(m.id as MetricType)}
                  className={`h-6 px-2.5 rounded text-[11px] font-medium cursor-pointer transition-colors ${
                    metric === m.id
                      ? 'bg-white dark:bg-[#1E293B] text-[#1E3A8A] dark:text-[#93C5FD]'
                      : 'text-[#64748B] dark:text-[#94A3B8]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {chartSeries.entries.length === 0 ? (
            <div className="h-44 flex items-center justify-center text-xs text-[#64748B] dark:text-[#94A3B8]">
              Belum ada aktivitas pada periode ini.
            </div>
          ) : (
            <div className="overflow-x-auto no-scrollbar">
              <div className="h-44 flex items-end gap-2.5 sm:gap-3 pt-4 min-w-[280px]">
                {chartSeries.entries.map((item) => {
                  const heightPct = Math.max(10, Math.round((item.value / chartSeries.maxVal) * 100));
                  const compactLabel =
                    metric === 'fines'
                      ? item.value >= 1000
                        ? `${Math.round(item.value / 1000)}rb`
                        : String(item.value)
                      : String(item.value);

                  return (
                    <div
                      key={item.label}
                      className="flex-1 min-w-[34px] flex flex-col items-center gap-1.5 h-full justify-end"
                      title={metric === 'fines' ? formatRupiah(item.value) : `${item.value}`}
                    >
                      <span className="text-[10px] font-mono font-semibold text-[#475569] dark:text-[#CBD5E1] tabular-nums whitespace-nowrap">
                        {compactLabel}
                      </span>
                      <div
                        className="w-full max-w-[38px] rounded-t bg-[#1E3A8A] hover:bg-[#172554] dark:bg-[#3B82F6] dark:hover:bg-[#60A5FA] transition-all"
                        style={{ height: `${heightPct}%` }}
                      />
                      <span className="text-[10px] text-[#64748B] dark:text-[#94A3B8] truncate max-w-full tabular-nums">
                        {item.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Top 5 Borrowed Books */}
        <div className="lg:col-span-2 p-4 sm:p-5 rounded-lg bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] space-y-3">
          <h3 className="text-[14px] font-semibold text-[#0F172A] dark:text-[#F8FAFC] flex items-center gap-2">
            <Award className="w-4 h-4 text-[#1E3A8A] dark:text-[#3B82F6]" />
            <span>Buku Paling Sering Dipinjam</span>
          </h3>

          {topBooks.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#64748B] dark:text-[#94A3B8]">
              Belum ada data peminjaman.
            </div>
          ) : (
            <div className="divide-y divide-[#E2E8F0] dark:divide-[#1E293B]">
              {topBooks.map((item, idx) => (
                <div
                  key={item.title + idx}
                  className="flex items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-6 h-6 rounded-md bg-[#EFF6FF] dark:bg-[#1E3A8A]/40 border border-[#DBEAFE] dark:border-[#1E3A8A] text-[#1E3A8A] dark:text-[#93C5FD] font-mono text-xs font-semibold flex items-center justify-center shrink-0 tabular-nums">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="text-[13px] font-semibold text-[#0F172A] dark:text-[#F8FAFC] truncate">
                        {item.title}
                      </div>
                      <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8] truncate">
                        {item.author}
                      </div>
                    </div>
                  </div>
                  <span className="font-mono text-xs font-semibold text-[#1E3A8A] dark:text-[#3B82F6] shrink-0 tabular-nums">
                    {item.count}x
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Category Distribution */}
      <div className="max-w-6xl mx-auto w-full p-4 sm:p-5 rounded-lg bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] space-y-3.5">
        <h3 className="text-[14px] font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
          Sebaran Eksemplar per Kategori
        </h3>
        {categoryBreakdown.length === 0 ? (
          <div className="py-4 text-xs text-[#64748B] dark:text-[#94A3B8]">
            Belum ada data kategori koleksi.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {categoryBreakdown.map((cat) => (
              <div key={cat.name} className="space-y-1.5">
                <div className="flex justify-between gap-2 text-xs">
                  <span className="font-medium text-[#0F172A] dark:text-[#F8FAFC] truncate">{cat.name}</span>
                  <span className="font-mono text-[#64748B] dark:text-[#94A3B8] tabular-nums shrink-0">
                    {cat.copies} eks ({cat.pct}%)
                  </span>
                </div>
                <div className="h-2 rounded-sm bg-[#F1F5F9] dark:bg-[#1E293B] overflow-hidden">
                  <div
                    className="h-full bg-[#1E3A8A] dark:bg-[#3B82F6] rounded-sm"
                    style={{ width: `${cat.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
