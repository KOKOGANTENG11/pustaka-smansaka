import React, { useState, useEffect, useCallback } from 'react';
import { BorrowBagItem, LibrarySettings, LoanDeliveryMethod, Member } from '../../types';
import { DEFAULT_SETTINGS } from '../../data/initialData';
import { calculateDueDate, formatDateIndo } from '../../utils/library';
import { playSuccessSound } from '../../utils/sound';
import { ModalPortal } from '../ui/ModalPortal';
import {
  X,
  User,
  BookOpen,
  Calendar,
  MapPin,
  Trash2,
  Plus,
  Minus,
  Printer,
  Clock,
  Check,
  Building2,
  Truck,
  Tablet,
} from 'lucide-react';

export interface BorrowConfirmPayload {
  borrowerName: string;
  borrowerClass: string;
  borrowerPhone?: string;
  memberId?: string;
  deliveryMethod: LoanDeliveryMethod;
  durationDays: number;
  loanNote?: string;
}

export interface BorrowModalProps {
  isOpen: boolean;
  onClose: () => void;
  bag: BorrowBagItem[];
  members: Member[];
  settings?: LibrarySettings;
  onRemoveFromBag: (bookId: string) => void;
  onUpdateBagQuantity: (bookId: string, qty: number) => void;
  onConfirmBorrow: (payload: BorrowConfirmPayload) => void;
  onOpenSlip?: () => void;
}

const DELIVERY_OPTIONS: {
  id: LoanDeliveryMethod;
  label: string;
  desc: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  {
    id: 'ambil_perpus',
    label: 'Ambil di Perpus',
    desc: 'Ambil langsung di meja layanan',
    icon: Building2,
  },
  {
    id: 'antar_kelas',
    label: 'Antar ke Kelas',
    desc: 'Diantar petugas saat jam istirahat',
    icon: Truck,
  },
  {
    id: 'baca_digital',
    label: 'Baca Digital',
    desc: 'Akses salinan baca online',
    icon: Tablet,
  },
];

export const BorrowModal: React.FC<BorrowModalProps> = ({
  isOpen,
  onClose,
  bag,
  members,
  settings = DEFAULT_SETTINGS,
  onRemoveFromBag,
  onUpdateBagQuantity,
  onConfirmBorrow,
  onOpenSlip,
}) => {
  const [selectedMemberId, setSelectedMemberId] = useState<string>('');
  const [borrowerName, setBorrowerName] = useState<string>('');
  const [borrowerClass, setBorrowerClass] = useState<string>('');
  const [borrowerPhone, setBorrowerPhone] = useState<string>('');
  const [deliveryMethod, setDeliveryMethod] = useState<LoanDeliveryMethod>('ambil_perpus');
  const [durationDays, setDurationDays] = useState<number>(settings.defaultLoanDays || 7);
  const [loanNote, setLoanNote] = useState<string>('');
  const [formError, setFormError] = useState<string | null>(null);

  const [isSuccess, setIsSuccess] = useState<boolean>(false);
  const [snapshotSummary, setSnapshotSummary] = useState<{
    borrowerName: string;
    totalBooks: number;
    dueDateIso: string;
  }>({
    borrowerName: '',
    totalBooks: 0,
    dueDateIso: new Date().toISOString(),
  });

  useEffect(() => {
    if (isOpen) {
      setSelectedMemberId('');
      setBorrowerName('');
      setBorrowerClass('');
      setBorrowerPhone('');
      setDeliveryMethod('ambil_perpus');
      setDurationDays(settings.defaultLoanDays || 7);
      setLoanNote('');
      setFormError(null);
      setIsSuccess(false);
    }
  }, [isOpen, settings.defaultLoanDays]);

  const activeMembers = members.filter((m) => m.status === 'aktif');
  const totalBooks = bag.reduce((sum, item) => sum + item.quantity, 0);
  const previewDueDateIso = calculateDueDate(new Date().toISOString(), durationDays);

  const handleSelectMember = (memberId: string) => {
    setSelectedMemberId(memberId);
    setFormError(null);
    if (!memberId) return;
    const found = members.find((m) => m.id === memberId);
    if (found) {
      setBorrowerName(found.name);
      setBorrowerClass(found.classOrRole);
      setBorrowerPhone(found.phone || '');
    }
  };

  const handleConfirm = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      if (isSuccess || bag.length === 0) return;

      const cleanName = borrowerName.trim();
      const cleanClass = borrowerClass.trim();
      if (!cleanName) {
        setFormError('Masukkan nama peminjam atau pilih anggota terdaftar.');
        return;
      }
      if (!cleanClass) {
        setFormError('Masukkan kelas atau peran peminjam (mis. XI IPA 1 / Guru).');
        return;
      }

      const nowIso = new Date().toISOString();
      setSnapshotSummary({
        borrowerName: cleanName,
        totalBooks,
        dueDateIso: calculateDueDate(nowIso, durationDays),
      });

      onConfirmBorrow({
        borrowerName: cleanName,
        borrowerClass: cleanClass,
        borrowerPhone: borrowerPhone.trim() || undefined,
        memberId: selectedMemberId || undefined,
        deliveryMethod,
        durationDays,
        loanNote: loanNote.trim() || undefined,
      });

      playSuccessSound();
      navigator.vibrate?.([30, 40, 50]);

      setIsSuccess(true);
    },
    [
      isSuccess,
      bag.length,
      borrowerName,
      borrowerClass,
      borrowerPhone,
      selectedMemberId,
      deliveryMethod,
      durationDays,
      loanNote,
      totalBooks,
      onConfirmBorrow,
    ]
  );

  if (!isOpen) return null;

  return (
    <ModalPortal>
      <div className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-4 bg-[#0F172A]/60 backdrop-blur-xs select-none">
        <div className="w-full max-w-lg bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] rounded-lg shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 flex flex-col max-h-[92vh]">
          {isSuccess ? (
            <div className="relative p-7 sm:p-8 flex flex-col items-center justify-center text-center space-y-4 animate-in fade-in zoom-in-95 duration-200">
              <button
                type="button"
                onClick={onClose}
                className="absolute right-3.5 top-3.5 p-1.5 rounded-md text-[#64748B] hover:text-[#0F172A] dark:hover:text-[#F8FAFC] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] transition-colors cursor-pointer"
                title="Tutup"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="w-12 h-12 rounded-full bg-[#ECFDF5] dark:bg-[#059669]/15 border border-[#A7F3D0] dark:border-[#059669]/40 flex items-center justify-center">
                <Check className="w-6 h-6 text-[#059669] dark:text-[#34D399] stroke-[2.5]" />
              </div>

              <div className="space-y-1 w-full">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#059669] dark:text-[#34D399]">
                  Peminjaman Berhasil
                </span>
                <h3 className="text-xl font-semibold text-[#0F172A] dark:text-[#F8FAFC] tracking-tight tabular-nums">
                  {snapshotSummary.totalBooks} Buku Dipinjam
                </h3>
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                  {snapshotSummary.borrowerName} · Jatuh tempo{' '}
                  <strong className="font-mono text-[#0F172A] dark:text-[#F8FAFC] tabular-nums">
                    {formatDateIndo(snapshotSummary.dueDateIso)}
                  </strong>
                </p>
              </div>

              <div className="w-full pt-2 flex gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 h-10 rounded-md border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B] text-[#334155] dark:text-[#CBD5E1] font-medium text-xs cursor-pointer"
                >
                  Tutup
                </button>
                <button
                  type="button"
                  onClick={() => onOpenSlip?.()}
                  className="flex-[2] h-10 px-4 rounded-md bg-[#1E3A8A] hover:bg-[#172554] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white font-semibold text-xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  <span>Lihat Bukti Pinjam</span>
                </button>
              </div>

              <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] flex items-center justify-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                <span>Tersimpan otomatis di menu Pinjaman</span>
              </p>
            </div>
          ) : (
            <form onSubmit={handleConfirm} className="flex flex-col max-h-[92vh]">
              <div className="px-5 py-4 border-b border-[#E2E8F0] dark:border-[#1E293B] flex items-center justify-between shrink-0">
                <div>
                  <h2 className="text-[15px] font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                    Formulir Peminjaman Buku
                  </h2>
                  <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-0.5 tabular-nums">
                    {totalBooks} eksemplar · Maks {settings.maxBooksPerLoan} buku
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  className="p-1.5 rounded-md text-[#64748B] hover:text-[#0F172A] dark:hover:text-[#F8FAFC] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] cursor-pointer"
                  aria-label="Tutup formulir peminjaman"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 space-y-4 overflow-y-auto">
                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]">
                    Daftar Buku di Tas Pinjam
                  </div>
                  {bag.length === 0 ? (
                    <div className="p-4 rounded-lg bg-[#F8FAFC] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] text-center text-xs text-[#64748B] dark:text-[#94A3B8]">
                      Tas pinjam masih kosong. Pilih buku dari katalog terlebih dahulu.
                    </div>
                  ) : (
                    <div className="divide-y divide-[#E2E8F0] dark:divide-[#1E293B] border border-[#E2E8F0] dark:border-[#1E293B] rounded-lg overflow-hidden">
                      {bag.map((item) => (
                        <div
                          key={item.book.id}
                          className="p-3 bg-white dark:bg-[#111827] flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="text-[13px] font-semibold text-[#0F172A] dark:text-[#F8FAFC] truncate">
                              {item.book.title}
                            </div>
                            <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8] flex items-center gap-2 mt-0.5">
                              <span className="truncate">{item.book.author}</span>
                              <span className="font-mono text-[#1E3A8A] dark:text-[#3B82F6] flex items-center gap-0.5 shrink-0 tabular-nums">
                                <MapPin className="w-3 h-3" />
                                {item.book.shelfCode}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                item.quantity <= 1
                                  ? onRemoveFromBag(item.book.id)
                                  : onUpdateBagQuantity(item.book.id, item.quantity - 1)
                              }
                              className="w-7 h-7 rounded-md border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B1120] flex items-center justify-center text-[#334155] dark:text-[#CBD5E1] hover:bg-[#E2E8F0] dark:hover:bg-[#1E293B] cursor-pointer"
                              aria-label={`Kurangi ${item.book.title}`}
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="w-6 text-center text-xs font-mono font-semibold tabular-nums text-[#0F172A] dark:text-[#F8FAFC]">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              disabled={
                                item.quantity >= item.book.availableCopies ||
                                totalBooks >= settings.maxBooksPerLoan
                              }
                              onClick={() => onUpdateBagQuantity(item.book.id, item.quantity + 1)}
                              className="w-7 h-7 rounded-md bg-[#1E3A8A] dark:bg-[#3B82F6] text-white flex items-center justify-center hover:bg-[#172554] dark:hover:bg-[#2563EB] disabled:opacity-40 cursor-pointer"
                              aria-label={`Tambah ${item.book.title}`}
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onRemoveFromBag(item.book.id)}
                              className="w-7 h-7 rounded-md text-[#94A3B8] hover:text-[#DC2626] hover:bg-[#FEF2F2] dark:hover:bg-[#DC2626]/15 flex items-center justify-center cursor-pointer"
                              aria-label={`Hapus ${item.book.title}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {activeMembers.length > 0 && (
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] block">
                      Pilih Anggota Terdaftar (Opsional)
                    </label>
                    <select
                      value={selectedMemberId}
                      onChange={(e) => handleSelectMember(e.target.value)}
                      className="w-full h-10 px-3 bg-[#F8FAFC] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] rounded-md text-[13px] font-medium text-[#0F172A] dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB]"
                    >
                      <option value="">-- Isi Nama Manual / Siswa Umum --</option>
                      {activeMembers.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name} ({m.classOrRole}) · {m.memberCode}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] block mb-1">
                      Nama Peminjam *
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#94A3B8]" />
                      <input
                        type="text"
                        value={borrowerName}
                        onChange={(e) => {
                          setBorrowerName(e.target.value);
                          setFormError(null);
                        }}
                        placeholder="Contoh: Nadia Kusuma"
                        className="w-full h-10 pl-9 pr-3 bg-[#F8FAFC] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] rounded-md text-[13px] text-[#0F172A] dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] block mb-1">
                      Kelas / Peran *
                    </label>
                    <input
                      type="text"
                      value={borrowerClass}
                      onChange={(e) => {
                        setBorrowerClass(e.target.value);
                        setFormError(null);
                      }}
                      placeholder="Contoh: XI IPA 1 / Guru"
                      className="w-full h-10 px-3 bg-[#F8FAFC] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] rounded-md text-[13px] text-[#0F172A] dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] block mb-1">
                      No. WhatsApp (Opsional)
                    </label>
                    <input
                      type="text"
                      value={borrowerPhone}
                      onChange={(e) => setBorrowerPhone(e.target.value)}
                      placeholder="08xx-xxxx-xxxx"
                      className="w-full h-10 px-3 bg-[#F8FAFC] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] rounded-md text-[13px] font-mono tabular-nums text-[#0F172A] dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB]"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] block mb-1">
                      Durasi Pinjam
                    </label>
                    <div className="flex gap-1.5">
                      {[3, 7, 14].map((days) => (
                        <button
                          key={days}
                          type="button"
                          onClick={() => setDurationDays(days)}
                          className={`flex-1 h-10 rounded-md text-xs font-semibold border transition-colors cursor-pointer tabular-nums ${
                            durationDays === days
                              ? 'bg-[#1E3A8A] dark:bg-[#3B82F6] text-white border-[#1E3A8A] dark:border-[#3B82F6]'
                              : 'bg-[#F8FAFC] dark:bg-[#0B1120] text-[#475569] dark:text-[#94A3B8] border-[#E2E8F0] dark:border-[#1E293B] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B]'
                          }`}
                        >
                          {days} Hari
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] block mb-1.5">
                    Metode Pengambilan Buku
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {DELIVERY_OPTIONS.map((opt) => {
                      const Icon = opt.icon;
                      const active = deliveryMethod === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setDeliveryMethod(opt.id)}
                          className={`p-2.5 rounded-md border text-left transition-colors cursor-pointer ${
                            active
                              ? 'border-[#1E3A8A] dark:border-[#3B82F6] bg-[#EFF6FF] dark:bg-[#1E3A8A]/25 text-[#1E3A8A] dark:text-[#93C5FD]'
                              : 'border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B1120] text-[#475569] dark:text-[#94A3B8]'
                          }`}
                        >
                          <Icon
                            className={`w-4 h-4 mb-1 ${
                              active ? 'text-[#1E3A8A] dark:text-[#3B82F6]' : 'text-[#94A3B8]'
                            }`}
                          />
                          <div className="text-[11px] font-semibold leading-tight">{opt.label}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] block mb-1">
                    Catatan Peminjaman (Opsional)
                  </label>
                  <input
                    type="text"
                    value={loanNote}
                    onChange={(e) => setLoanNote(e.target.value)}
                    placeholder="Misal: Untuk tugas kelompok atau praktikum"
                    className="w-full h-10 px-3 bg-[#F8FAFC] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] rounded-md text-[13px] text-[#0F172A] dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB]"
                  />
                </div>

                <div className="px-3.5 py-2.5 rounded-md bg-[#F8FAFC] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5 text-[#475569] dark:text-[#94A3B8] font-medium">
                    <Calendar className="w-4 h-4 text-[#1E3A8A] dark:text-[#3B82F6]" />
                    Batas Pengembalian
                  </span>
                  <span className="font-mono font-semibold text-[#0F172A] dark:text-[#F8FAFC] tabular-nums">
                    {formatDateIndo(previewDueDateIso)}
                  </span>
                </div>

                {formError && (
                  <div className="p-3 rounded-md bg-[#FEF2F2] dark:bg-[#DC2626]/15 border border-[#FECACA] dark:border-[#DC2626]/40 text-xs font-medium text-[#DC2626] dark:text-[#F87171]">
                    {formError}
                  </div>
                )}
              </div>

              <div className="p-4 bg-[#F8FAFC] dark:bg-[#0B1120] border-t border-[#E2E8F0] dark:border-[#1E293B] flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 h-10 px-4 rounded-md border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] font-medium text-xs text-[#334155] dark:text-[#CBD5E1] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={bag.length === 0}
                  className="flex-[2] h-10 px-4 rounded-md bg-[#1E3A8A] hover:bg-[#172554] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] disabled:opacity-40 text-white font-semibold text-xs transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed"
                >
                  <BookOpen className="w-4 h-4" />
                  <span>Konfirmasi Pinjam</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </ModalPortal>
  );
};
