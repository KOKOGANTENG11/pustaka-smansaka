import React, { useState, useRef, useEffect } from 'react';
import { LibrarySettings, LoanRecord, User } from '../../types';
import { DEFAULT_SETTINGS } from '../../data/initialData';
import { calculateLateFine, formatDateIndo, formatRupiah } from '../../utils/library';
import { DeleteLoanModal } from './DeleteLoanModal';
import { ModalPortal } from '../ui/ModalPortal';
import {
  Printer,
  Share2,
  ImageIcon,
  CheckCircle2,
  X,
  Check,
  Copy,
  Trash2,
} from 'lucide-react';

interface LoanSlipModalProps {
  isOpen: boolean;
  onClose: () => void;
  loan: LoanRecord | null;
  settings?: LibrarySettings;
  currentUser?: User;
  onDeleteLoan?: (loanId: string, restoreCopies: boolean) => void;
}

const DELIVERY_LABELS: Record<string, string> = {
  ambil_perpus: 'Ambil di Perpustakaan',
  antar_kelas: 'Antar ke Kelas',
  baca_digital: 'Baca Digital Online',
};

export const LoanSlipModal: React.FC<LoanSlipModalProps> = ({
  isOpen,
  onClose,
  loan,
  settings = DEFAULT_SETTINGS,
  currentUser,
  onDeleteLoan,
}) => {
  const [showDeleteModal, setShowDeleteModal] = useState<boolean>(false);
  const [isCopied, setIsCopied] = useState<boolean>(false);
  const [isDownloadingImage, setIsDownloadingImage] = useState<boolean>(false);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const nowIso = new Date().toISOString();
  const fineInfo = loan
    ? loan.status === 'dipinjam'
      ? calculateLateFine(loan.dueDate, nowIso, settings.finePerDay)
      : { lateDays: loan.lateDays, fineAmount: loan.fineAmount }
    : { lateDays: 0, fineAmount: 0 };

  const statusLabel = loan
    ? loan.status === 'dipinjam'
      ? fineInfo.lateDays > 0
        ? `TERLAMBAT (${fineInfo.lateDays} HARI)`
        : 'DIPINJAM'
      : loan.status === 'dikembalikan'
      ? 'DIKEMBALIKAN'
      : 'DIBATALKAN'
    : '';

  const slipSummaryText = loan
    ? `
*${settings.libraryName}* - ${settings.address}
${settings.phone ? `Telp: ${settings.phone}\n` : ''}---------------------------------
No. Pinjam  : ${loan.id}
Tgl Pinjam  : ${formatDateIndo(loan.borrowedAt)}
Jatuh Tempo : ${formatDateIndo(loan.dueDate)}
${loan.returnedAt ? `Tgl Kembali : ${formatDateIndo(loan.returnedAt)}\n` : ''}Peminjam    : ${loan.borrowerName} (${loan.borrowerClass})
Metode      : ${DELIVERY_LABELS[loan.deliveryMethod] || loan.deliveryMethod}
Status      : ${statusLabel}
${loan.extensionsCount > 0 ? `Perpanjang  : ${loan.extensionsCount}x\n` : ''}${loan.loanNote ? `Catatan     : ${loan.loanNote}\n` : ''}---------------------------------
${loan.items.map((it) => `• ${it.title} (${it.quantity}x) [${it.shelfCode}]`).join('\n')}
---------------------------------
Total Buku  : ${loan.totalBooks} eksemplar
Denda Telat : ${formatRupiah(settings.finePerDay)} / hari
${
  fineInfo.fineAmount > 0
    ? `Denda (${fineInfo.lateDays} hr): ${formatRupiah(fineInfo.fineAmount)}\n`
    : ''
}${settings.footerMessage}
`.trim()
    : '';

  const handlePrint = () => {
    window.print();
  };

  const handleCopyText = () => {
    setFeedbackError(null);
    if (!navigator.clipboard?.writeText) {
      setFeedbackError('Browser tidak mendukung penyalinan otomatis ke clipboard.');
      return;
    }
    navigator.clipboard
      .writeText(slipSummaryText)
      .then(() => {
        setIsCopied(true);
        if (copyTimerRef.current !== null) {
          window.clearTimeout(copyTimerRef.current);
        }
        copyTimerRef.current = window.setTimeout(() => {
          setIsCopied(false);
          copyTimerRef.current = null;
        }, 2000);
      })
      .catch(() => {
        setFeedbackError('Gagal menyalin teks ke clipboard.');
      });
  };

  const handleDownloadImage = () => {
    if (!loan) return;
    setIsDownloadingImage(true);
    setFeedbackError(null);
    try {
      const extraMetaLines =
        (loan.returnedAt ? 1 : 0) + (loan.extensionsCount > 0 ? 1 : 0) + (fineInfo.fineAmount > 0 ? 1 : 0);
      const canvas = document.createElement('canvas');
      const width = 480;
      const height = 430 + extraMetaLines * 22 + loan.items.length * 46;
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        setIsDownloadingImage(false);
        return;
      }

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);
      ctx.strokeStyle = '#e5e7eb';
      ctx.lineWidth = 4;
      ctx.strokeRect(10, 10, width - 20, height - 20);

      ctx.fillStyle = '#111827';
      ctx.textAlign = 'center';
      ctx.font = 'bold 20px sans-serif';
      ctx.fillText(settings.libraryName, width / 2, 50);

      ctx.font = '12px sans-serif';
      ctx.fillStyle = '#4b5563';
      ctx.fillText('BUKTI PEMINJAMAN BUKU', width / 2, 72);
      ctx.fillText(settings.address, width / 2, 92);

      ctx.strokeStyle = '#9ca3af';
      ctx.beginPath();
      ctx.moveTo(30, 110);
      ctx.lineTo(width - 30, 110);
      ctx.stroke();

      let metaY = 136;
      ctx.textAlign = 'left';
      ctx.font = '12px monospace';
      ctx.fillStyle = '#111827';
      ctx.fillText(`No. Pinjam  : ${loan.id}`, 30, metaY);
      metaY += 22;
      ctx.fillText(`Tgl Pinjam  : ${formatDateIndo(loan.borrowedAt)}`, 30, metaY);
      metaY += 22;
      ctx.fillText(`Jatuh Tempo : ${formatDateIndo(loan.dueDate)}`, 30, metaY);
      metaY += 22;
      if (loan.returnedAt) {
        ctx.fillText(`Tgl Kembali : ${formatDateIndo(loan.returnedAt)}`, 30, metaY);
        metaY += 22;
      }
      ctx.fillText(`Peminjam    : ${loan.borrowerName}`, 30, metaY);
      metaY += 22;
      ctx.fillText(`Kelas/Peran : ${loan.borrowerClass}`, 30, metaY);
      metaY += 22;
      ctx.fillText(`Metode      : ${DELIVERY_LABELS[loan.deliveryMethod] || loan.deliveryMethod}`, 30, metaY);
      metaY += 22;
      ctx.fillStyle = fineInfo.lateDays > 0 && loan.status === 'dipinjam' ? '#dc2626' : '#111827';
      ctx.fillText(`Status      : ${statusLabel}`, 30, metaY);
      metaY += 22;
      if (loan.extensionsCount > 0) {
        ctx.fillStyle = '#111827';
        ctx.fillText(`Perpanjang  : ${loan.extensionsCount}x`, 30, metaY);
        metaY += 22;
      }

      ctx.strokeStyle = '#9ca3af';
      ctx.beginPath();
      ctx.moveTo(30, metaY - 6);
      ctx.lineTo(width - 30, metaY - 6);
      ctx.stroke();

      let y = metaY + 20;
      loan.items.forEach((it) => {
        ctx.font = 'bold 13px sans-serif';
        ctx.fillStyle = '#111827';
        ctx.fillText(`${it.title} (${it.quantity}x)`, 30, y, width - 60);

        ctx.font = '11px monospace';
        ctx.fillStyle = '#059669';
        ctx.fillText(`${it.shelfCode} · ISBN ${it.isbn}`, 30, y + 18, width - 60);
        y += 46;
      });

      ctx.beginPath();
      ctx.moveTo(30, y - 4);
      ctx.lineTo(width - 30, y - 4);
      ctx.stroke();

      y += 22;
      ctx.font = 'bold 13px monospace';
      ctx.fillStyle = '#111827';
      ctx.fillText(`Total Dipinjam: ${loan.totalBooks} eksemplar`, 30, y);

      y += 22;
      ctx.font = '12px monospace';
      ctx.fillStyle = '#4b5563';
      ctx.fillText(`Ketentuan Denda: ${formatRupiah(settings.finePerDay)}/hari`, 30, y);

      if (fineInfo.fineAmount > 0) {
        y += 22;
        ctx.font = 'bold 12px monospace';
        ctx.fillStyle = '#dc2626';
        ctx.fillText(`Denda (${fineInfo.lateDays} hr): ${formatRupiah(fineInfo.fineAmount)}`, 30, y);
      }

      y += 38;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#4b5563';
      ctx.font = 'italic 11px sans-serif';
      ctx.fillText(settings.footerMessage, width / 2, y, width - 60);

      const dataUrl = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `BuktiPinjam-${loan.id}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch {
      setFeedbackError('Gagal membuat gambar bukti peminjaman.');
    } finally {
      setIsDownloadingImage(false);
    }
  };

  if (!isOpen || !loan) return null;

  return (
    <ModalPortal>
      <div
        data-print-root="loan-slip"
        className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-[#0F172A]/60 backdrop-blur-xs overflow-y-auto"
      >
        <div
          data-print-card="loan-slip"
          className="w-full max-w-md bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] rounded-lg shadow-xl overflow-hidden my-auto animate-in fade-in zoom-in-95 duration-100 flex flex-col max-h-[95vh] relative"
        >
          <div className="print:hidden px-5 py-3.5 border-b border-[#E2E8F0] dark:border-[#1E293B] flex items-center justify-between bg-[#F8FAFC] dark:bg-[#0B1120] shrink-0">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
              <CheckCircle2 className="w-4 h-4 text-[#059669]" />
              <span>Bukti Peminjaman Buku</span>
            </div>
            <div className="flex items-center gap-1.5">
              {onDeleteLoan && currentUser && (
                <button
                  type="button"
                  onClick={() => setShowDeleteModal(true)}
                  className="h-7 px-2.5 rounded-md text-[#64748B] hover:text-[#DC2626] hover:bg-[#FEF2F2] dark:hover:bg-[#DC2626]/15 cursor-pointer transition-colors flex items-center gap-1 text-xs font-medium border border-[#E2E8F0] dark:border-[#1E293B]"
                >
                  <Trash2 className="w-3.5 h-3.5 text-[#DC2626]" />
                  <span>Hapus</span>
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-md text-[#64748B] hover:text-[#0F172A] dark:hover:text-[#F8FAFC] hover:bg-[#E2E8F0]/60 dark:hover:bg-[#1E293B] cursor-pointer"
                aria-label="Tutup bukti peminjaman"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div
            data-print-body="loan-slip"
            className="p-4 sm:p-5 bg-[#F8FAFC] dark:bg-[#0B1120] flex flex-col items-center overflow-y-auto space-y-3"
          >
            {feedbackError && (
              <div className="print:hidden w-full max-w-[340px] p-2.5 rounded-md bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#DC2626]">
                {feedbackError}
              </div>
            )}

            <div
              id="loan-slip-print"
              className="w-full max-w-[340px] bg-white text-[#0F172A] p-5 rounded-lg font-mono text-[11px] leading-relaxed border border-[#E2E8F0] relative select-text tabular-nums"
            >
              <div className="text-center pb-3 border-b border-dashed border-[#CBD5E1]">
                <h3 className="font-bold text-sm tracking-tight uppercase">{settings.libraryName}</h3>
                <p className="text-[10px] text-[#475569]">{settings.address}</p>
                {settings.phone && <p className="text-[10px] text-[#475569]">Telp: {settings.phone}</p>}
              </div>

              <div className="py-2.5 border-b border-dashed border-[#CBD5E1] space-y-1 text-[10px]">
                <div className="flex justify-between gap-2">
                  <span>No. Pinjam</span>
                  <span className="font-bold">{loan.id}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Status</span>
                  <span
                    className={`font-bold ${
                      loan.status === 'dipinjam' && fineInfo.lateDays > 0
                        ? 'text-[#DC2626]'
                        : loan.status === 'dikembalikan'
                        ? 'text-[#059669]'
                        : loan.status === 'dibatalkan'
                        ? 'text-[#64748B]'
                        : 'text-[#1E3A8A]'
                    }`}
                  >
                    {statusLabel}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Tgl Pinjam</span>
                  <span>{formatDateIndo(loan.borrowedAt)}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Jatuh Tempo</span>
                  <span className="font-bold text-[#1E3A8A]">{formatDateIndo(loan.dueDate)}</span>
                </div>
                {loan.returnedAt && (
                  <div className="flex justify-between gap-2">
                    <span>Tgl Kembali</span>
                    <span>{formatDateIndo(loan.returnedAt)}</span>
                  </div>
                )}
                {loan.extensionsCount > 0 && (
                  <div className="flex justify-between gap-2">
                    <span>Perpanjangan</span>
                    <span>{loan.extensionsCount}x</span>
                  </div>
                )}
                <div className="flex justify-between gap-2">
                  <span>Peminjam</span>
                  <span className="font-bold text-right">{loan.borrowerName}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Kelas / Peran</span>
                  <span>{loan.borrowerClass}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Pengambilan</span>
                  <span>{DELIVERY_LABELS[loan.deliveryMethod] || loan.deliveryMethod}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Petugas</span>
                  <span>{loan.librarianName}</span>
                </div>
                {loan.loanNote && (
                  <div className="pt-1 text-[#1E3A8A] font-semibold border-t border-[#F1F5F9] mt-1">
                    Catatan: {loan.loanNote}
                  </div>
                )}
                {loan.cancelReason && (
                  <div className="pt-1 text-[#DC2626] font-semibold border-t border-[#F1F5F9] mt-1">
                    Alasan Batal: {loan.cancelReason}
                  </div>
                )}
              </div>

              <div className="py-2.5 border-b border-dashed border-[#CBD5E1] space-y-2">
                {loan.items.map((it, idx) => (
                  <div key={idx} className="space-y-0.5">
                    <div className="flex justify-between font-bold gap-2">
                      <span>{it.title}</span>
                      <span>{it.quantity}x</span>
                    </div>
                    <div className="text-[10px] text-[#64748B] flex justify-between">
                      <span>{it.author}</span>
                      <span>{it.shelfCode}</span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="py-2.5 border-b border-dashed border-[#CBD5E1] space-y-1 text-[10px]">
                <div className="flex justify-between font-bold">
                  <span>Total Buku</span>
                  <span>{loan.totalBooks} eksemplar</span>
                </div>
                <div className="flex justify-between text-[#475569]">
                  <span>Tarif Denda Telat</span>
                  <span>{formatRupiah(settings.finePerDay)}/hari</span>
                </div>
                {fineInfo.fineAmount > 0 && (
                  <div className="flex justify-between font-bold text-[#DC2626]">
                    <span>Denda ({fineInfo.lateDays} hari)</span>
                    <span>{formatRupiah(fineInfo.fineAmount)}</span>
                  </div>
                )}
              </div>

              <div className="pt-2 border-t border-dashed border-[#CBD5E1] text-center text-[10px] text-[#64748B] italic">
                {settings.footerMessage}
              </div>
            </div>
          </div>

          <div className="print:hidden p-4 bg-white dark:bg-[#111827] border-t border-[#E2E8F0] dark:border-[#1E293B] flex flex-wrap items-center justify-between gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyText}
              className="flex-1 min-w-[80px] h-9 px-3 border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] hover:bg-[#F1F5F9] dark:bg-[#0B1120] dark:hover:bg-[#1E293B] text-[#334155] dark:text-[#CBD5E1] font-medium text-xs rounded-md flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {isCopied ? <Check className="w-4 h-4 text-[#059669]" /> : <Copy className="w-4 h-4" />}
              <span>{isCopied ? 'Tersalin' : 'Salin'}</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadImage}
              disabled={isDownloadingImage}
              className="flex-1 min-w-[80px] h-9 px-3 border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] hover:bg-[#F1F5F9] dark:bg-[#0B1120] dark:hover:bg-[#1E293B] text-[#334155] dark:text-[#CBD5E1] font-medium text-xs rounded-md flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <ImageIcon className="w-4 h-4 text-[#2563EB]" />
              <span>{isDownloadingImage ? 'Membuat...' : 'Gambar'}</span>
            </button>

            <a
              href={`https://wa.me/?text=${encodeURIComponent(slipSummaryText)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 min-w-[80px] h-9 px-3 bg-[#ECFDF5] hover:bg-[#D1FAE5] dark:bg-[#059669]/15 dark:hover:bg-[#059669]/25 text-[#065F46] dark:text-[#6EE7B7] font-medium text-xs rounded-md flex items-center justify-center gap-1.5 border border-[#A7F3D0] dark:border-[#059669]/40 cursor-pointer"
            >
              <Share2 className="w-4 h-4 text-[#059669]" />
              <span>WhatsApp</span>
            </a>

            <button
              type="button"
              onClick={handlePrint}
              className="w-full sm:w-auto h-9 px-4 bg-[#1E3A8A] hover:bg-[#172554] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white font-semibold text-xs rounded-md flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Cetak Bukti</span>
            </button>
          </div>
        </div>

        {showDeleteModal && loan && onDeleteLoan && currentUser && (
          <DeleteLoanModal
            isOpen={showDeleteModal}
            onClose={() => setShowDeleteModal(false)}
            loan={loan}
            currentUser={currentUser}
            onConfirmDelete={(loanId, restoreCopies) => {
              onDeleteLoan(loanId, restoreCopies);
              setShowDeleteModal(false);
              onClose();
            }}
          />
        )}
      </div>
    </ModalPortal>
  );
};

