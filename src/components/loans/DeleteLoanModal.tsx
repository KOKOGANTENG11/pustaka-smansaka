import React, { useState, useEffect } from 'react';
import { LoanRecord, User } from '../../types';
import { verifyDeviceBiometric, isPlatformBiometricsAvailable } from '../../utils/biometrics';
import { playErrorSound, playUnlockSound } from '../../utils/sound';
import { ModalPortal } from '../ui/ModalPortal';
import { Trash2, Fingerprint, ShieldAlert, X, Check } from 'lucide-react';

interface DeleteLoanModalProps {
  isOpen: boolean;
  onClose: () => void;
  loan: LoanRecord;
  currentUser: User;
  onConfirmDelete: (loanId: string, restoreCopies: boolean) => void;
}

export const DeleteLoanModal: React.FC<DeleteLoanModalProps> = ({
  isOpen,
  onClose,
  loan,
  currentUser,
  onConfirmDelete,
}) => {
  const [confirmText, setConfirmText] = useState<string>('');
  const [restoreCopies, setRestoreCopies] = useState<boolean>(loan.status === 'dipinjam');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [biometricAvailable, setBiometricAvailable] = useState<boolean>(false);
  const [isVerifyingBio, setIsVerifyingBio] = useState<boolean>(false);

  useEffect(() => {
    if (isOpen) {
      setConfirmText('');
      setRestoreCopies(loan.status === 'dipinjam');
      setErrorMsg(null);
      isPlatformBiometricsAvailable().then(setBiometricAvailable);
    }
  }, [isOpen, loan.status]);

  if (!isOpen) return null;

  const isTextMatched = ['HAPUS', 'DELETE'].includes(confirmText.trim().toUpperCase());

  const handleBiometricVerify = async () => {
    setIsVerifyingBio(true);
    setErrorMsg(null);
    const res = await verifyDeviceBiometric(currentUser);
    setIsVerifyingBio(false);

    if (res.success) {
      playUnlockSound();
      onConfirmDelete(loan.id, restoreCopies);
    } else {
      playErrorSound();
      setErrorMsg(res.error || 'Verifikasi sidik jari gagal. Ketik HAPUS untuk melanjutkan.');
    }
  };

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isTextMatched) {
      playErrorSound();
      setErrorMsg('Ketik kata HAPUS untuk mengonfirmasi penghapusan catatan pinjaman.');
      return;
    }
    onConfirmDelete(loan.id, restoreCopies);
  };

  return (
    <ModalPortal>
      <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-[#0F172A]/60 backdrop-blur-xs">
        <div className="w-full max-w-md bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] rounded-lg shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
          <div className="px-5 py-4 border-b border-[#E2E8F0] dark:border-[#1E293B] flex items-center justify-between">
            <div className="flex items-center gap-2 text-[#DC2626] dark:text-[#F87171]">
              <ShieldAlert className="w-4 h-4" />
              <h3 className="text-[15px] font-semibold">Hapus Catatan Pinjaman</h3>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded-md text-[#64748B] hover:text-[#0F172A] dark:hover:text-[#F8FAFC] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] cursor-pointer"
              aria-label="Tutup"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleConfirm} className="p-5 space-y-4">
            <div className="p-3.5 rounded-lg bg-[#FEF2F2] dark:bg-[#DC2626]/15 border border-[#FECACA] dark:border-[#DC2626]/40 text-xs text-[#991B1B] dark:text-[#FCA5A5] space-y-1">
              <div className="font-semibold font-mono tabular-nums">{loan.id}</div>
              <div>
                Peminjam: <strong>{loan.borrowerName}</strong> ({loan.totalBooks} buku)
              </div>
              <p className="text-[11px] opacity-85 pt-0.5">
                Tindakan ini menghapus riwayat pinjaman secara permanen dari arsip sirkulasi.
              </p>
            </div>

            {loan.status === 'dipinjam' && (
              <label className="flex items-center gap-2.5 p-3 rounded-md bg-[#F8FAFC] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] cursor-pointer">
                <input
                  type="checkbox"
                  checked={restoreCopies}
                  onChange={(e) => setRestoreCopies(e.target.checked)}
                  className="w-4 h-4 accent-[#1E3A8A] dark:accent-[#3B82F6] rounded"
                />
                <span className="text-xs font-medium text-[#0F172A] dark:text-[#F8FAFC]">
                  Kembalikan stok eksemplar buku ke rak tersedia
                </span>
              </label>
            )}

            {biometricAvailable && (
              <button
                type="button"
                onClick={handleBiometricVerify}
                disabled={isVerifyingBio}
                className="w-full h-9 px-4 rounded-md bg-[#1E3A8A] hover:bg-[#172554] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer"
              >
                <Fingerprint className="w-4 h-4" />
                <span>{isVerifyingBio ? 'Memindai Sidik Jari...' : 'Verifikasi Sidik Jari & Hapus'}</span>
              </button>
            )}

            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] block">
                Atau ketik HAPUS untuk konfirmasi
              </label>
              <input
                type="text"
                value={confirmText}
                onChange={(e) => {
                  setConfirmText(e.target.value);
                  setErrorMsg(null);
                }}
                placeholder="Ketik HAPUS"
                className="w-full h-10 px-3 bg-[#F8FAFC] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] rounded-md text-xs font-mono uppercase text-[#0F172A] dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#DC2626]/30 focus:border-[#DC2626]"
              />
            </div>

            {errorMsg && (
              <div className="text-xs font-medium text-[#DC2626] dark:text-[#F87171]">{errorMsg}</div>
            )}

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 h-9 rounded-md border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B] text-xs font-medium text-[#334155] dark:text-[#CBD5E1] cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={!isTextMatched}
                className="flex-1 h-9 rounded-md bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-40 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
              >
                {isTextMatched ? <Check className="w-3.5 h-3.5" /> : <Trash2 className="w-3.5 h-3.5" />}
                <span>Hapus Permanen</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </ModalPortal>
  );
};
