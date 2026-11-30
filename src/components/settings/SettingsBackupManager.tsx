import React, { useState, useRef, useEffect } from 'react';
import { LibraryBackupData, LibrarySettings, User } from '../../types';
import {
  validateBackupPayload,
  generateLoansCSV,
  generateBooksCSV,
  triggerDownload,
  getAutoBackupSnapshots,
  AutoBackupSnapshot,
  runAutomatedDailyBackup,
} from '../../utils/backup';
import { registerDeviceBiometric } from '../../utils/biometrics';
import { hashSecret, verifySecret } from '../../utils/auth';
import { playSuccessSound, playErrorSound } from '../../utils/sound';
import { StarPasswordInput } from '../ui/StarPasswordInput';
import { ModalPortal } from '../ui/ModalPortal';
import { resolveSplashBackground } from '../../utils/splashAssets';
import {
  Database,
  Download,
  Upload,
  FileSpreadsheet,
  Settings,
  CheckCircle2,
  AlertCircle,
  RotateCcw,
  Clock,
  Copy,
  Fingerprint,
  Building2,
  Smartphone,
  KeyRound,
  ChevronRight,
  X,
  Monitor,
  Eye,
  Image as ImageIcon,
} from 'lucide-react';

interface SettingsBackupManagerProps {
  backupData: LibraryBackupData;
  currentUser: User;
  hasSampleData?: boolean;
  onLoadSampleData?: () => void;
  onRemoveSampleData?: () => void;
  onRestoreBackup: (restored: LibraryBackupData) => void;
  onUpdateSettings: (settings: LibrarySettings) => void;
  onResetFactoryData: () => void;
  onUpdateUser: (user: User) => void;
  onOpenApkGuide?: () => void;
  onPreviewSplash?: (previewSettings: LibrarySettings) => void;
}

export const SettingsBackupManager: React.FC<SettingsBackupManagerProps> = ({
  backupData,
  currentUser,
  hasSampleData = false,
  onLoadSampleData,
  onRemoveSampleData,
  onRestoreBackup,
  onUpdateSettings,
  onResetFactoryData,
  onUpdateUser,
  onOpenApkGuide,
  onPreviewSplash,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'settings' | 'security' | 'backup' | 'auto_history'>('settings');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [autoSnapshots, setAutoSnapshots] = useState<AutoBackupSnapshot[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const splashBgInputRef = useRef<HTMLInputElement | null>(null);

  const [settingsForm, setSettingsForm] = useState<LibrarySettings>(backupData.settings);
  const [loanDaysInput, setLoanDaysInput] = useState<string>(String(backupData.settings.defaultLoanDays));
  const [maxBooksInput, setMaxBooksInput] = useState<string>(String(backupData.settings.maxBooksPerLoan));
  const [maxExtInput, setMaxExtInput] = useState<string>(String(backupData.settings.maxExtensions));
  const [fineInput, setFineInput] = useState<string>(String(backupData.settings.finePerDay));

  // Security password state
  const [oldCredential, setOldCredential] = useState<string>('');
  const [newCredential, setNewCredential] = useState<string>('');
  const [confirmCredential, setConfirmCredential] = useState<string>('');
  const [isRegisteringBio, setIsRegisteringBio] = useState<boolean>(false);

  // Confirm modals (replacing window.confirm)
  const [pendingRestore, setPendingRestore] = useState<LibraryBackupData | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState<boolean>(false);
  const [confirmRemoveSampleOpen, setConfirmRemoveSampleOpen] = useState<boolean>(false);

  useEffect(() => {
    setAutoSnapshots(getAutoBackupSnapshots());
    setSettingsForm(backupData.settings);
    setLoanDaysInput(String(backupData.settings.defaultLoanDays));
    setMaxBooksInput(String(backupData.settings.maxBooksPerLoan));
    setMaxExtInput(String(backupData.settings.maxExtensions));
    setFineInput(String(backupData.settings.finePerDay));
  }, [backupData.settings]);

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = settingsForm.libraryName.trim();
    if (!cleanName) {
      playErrorSound();
      setFeedback({ type: 'error', message: 'Nama perpustakaan tidak boleh kosong.' });
      return;
    }

    const parsedDays = Number(loanDaysInput);
    const parsedMaxBooks = Number(maxBooksInput);
    const parsedMaxExt = Number(maxExtInput);
    const parsedFine = Number(fineInput);

    if (!Number.isInteger(parsedDays) || parsedDays < 1 || parsedDays > 60) {
      playErrorSound();
      setFeedback({ type: 'error', message: 'Durasi peminjaman default harus berupa bilangan bulat 1–60 hari.' });
      return;
    }
    if (!Number.isInteger(parsedMaxBooks) || parsedMaxBooks < 1 || parsedMaxBooks > 20) {
      playErrorSound();
      setFeedback({ type: 'error', message: 'Maksimal buku per transaksi harus antara 1–20 eksemplar.' });
      return;
    }
    if (!Number.isInteger(parsedMaxExt) || parsedMaxExt < 0 || parsedMaxExt > 10) {
      playErrorSound();
      setFeedback({ type: 'error', message: 'Maksimal perpanjangan harus antara 0–10 kali.' });
      return;
    }
    if (!Number.isInteger(parsedFine) || parsedFine < 0 || parsedFine > 1000000) {
      playErrorSound();
      setFeedback({ type: 'error', message: 'Tarif denda per hari harus berupa angka >= 0 (maks Rp 1.000.000).' });
      return;
    }

    const validated: LibrarySettings = {
      ...settingsForm,
      libraryName: cleanName,
      tagline: settingsForm.tagline.trim(),
      address: settingsForm.address.trim(),
      phone: settingsForm.phone.trim(),
      footerMessage: settingsForm.footerMessage.trim(),
      splashSubtitle: (settingsForm.splashSubtitle ?? 'SMA Negeri 1 Karangmojo').trim(),
      defaultLoanDays: parsedDays,
      maxBooksPerLoan: parsedMaxBooks,
      maxExtensions: parsedMaxExt,
      finePerDay: parsedFine,
    };

    setSettingsForm(validated);
    onUpdateSettings(validated);
    playSuccessSound();
    setFeedback({
      type: 'success',
      message: 'Profil perpustakaan & aturan peminjaman berhasil disimpan.',
    });
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      playErrorSound();
      setFeedback({ type: 'error', message: 'Berkas logo harus berupa gambar (PNG, JPG, WebP).' });
      e.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => {
      playErrorSound();
      setFeedback({ type: 'error', message: 'Gagal membaca berkas gambar logo dari perangkat.' });
    };
    reader.onload = (evt) => {
      const rawUrl = evt.target?.result as string;
      const img = new Image();
      img.onerror = () => {
        playErrorSound();
        setFeedback({ type: 'error', message: 'Format gambar logo rusak atau tidak didukung.' });
      };
      img.onload = () => {
        const maxSide = 256;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const optimized = canvas.toDataURL('image/png');
          const updated = { ...settingsForm, logoImage: optimized };
          setSettingsForm(updated);
          onUpdateSettings(updated);
          playSuccessSound();
          setFeedback({
            type: 'success',
            message: 'Logo perpustakaan berhasil diperbarui.',
          });
        }
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSplashBgUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      playErrorSound();
      setFeedback({ type: 'error', message: 'Berkas latar loading screen harus berupa gambar.' });
      e.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => {
      playErrorSound();
      setFeedback({ type: 'error', message: 'Gagal membaca berkas gambar latar dari perangkat.' });
    };
    reader.onload = (evt) => {
      const rawUrl = evt.target?.result as string;
      const img = new Image();
      img.onerror = () => {
        playErrorSound();
        setFeedback({ type: 'error', message: 'Gambar latar rusak atau format tidak didukung.' });
      };
      img.onload = () => {
        const maxSide = 1280;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const optimized = canvas.toDataURL('image/jpeg', 0.82);
          const updated: LibrarySettings = {
            ...settingsForm,
            splashBackground: optimized,
            splashStyle: 'custom',
          };
          setSettingsForm(updated);
          onUpdateSettings(updated);
          playSuccessSound();
          setFeedback({
            type: 'success',
            message: 'Gambar latar Loading Screen berhasil diperbarui.',
          });
        }
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleEnableFingerprint = async () => {
    setIsRegisteringBio(true);
    setFeedback(null);
    const result = await registerDeviceBiometric(currentUser);
    setIsRegisteringBio(false);

    if (result.success && result.credentialId) {
      onUpdateUser({
        ...currentUser,
        hasFingerprint: true,
        biometricCredentialId: result.credentialId,
        biometricRegisteredAt: new Date().toISOString(),
      });
      const updated = { ...settingsForm, enableFingerprintLogin: true };
      setSettingsForm(updated);
      onUpdateSettings(updated);
      playSuccessSound();
      setFeedback({
        type: 'success',
        message: 'Sidik jari perangkat berhasil terhubung ke akun pustakawan.',
      });
    } else {
      playErrorSound();
      setFeedback({
        type: 'error',
        message: result.error || 'Gagal menghubungkan sensor sidik jari perangkat.',
      });
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanOld = oldCredential.trim();
    const cleanNew = newCredential.trim();
    const cleanConfirm = confirmCredential.trim();

    if (!cleanOld) {
      playErrorSound();
      setFeedback({ type: 'error', message: 'Masukkan password / PIN lama terlebih dahulu.' });
      return;
    }

    const isOldValid =
      (await verifySecret(cleanOld, currentUser.pin)) || (await verifySecret(cleanOld, currentUser.password));
    if (!isOldValid) {
      playErrorSound();
      setFeedback({ type: 'error', message: 'Password / PIN lama salah. Perubahan ditolak.' });
      return;
    }

    if (cleanNew.length < 4) {
      playErrorSound();
      setFeedback({ type: 'error', message: 'Password / PIN baru minimal 4 karakter.' });
      return;
    }

    if (cleanNew !== cleanConfirm) {
      playErrorSound();
      setFeedback({ type: 'error', message: 'Konfirmasi password baru tidak cocok.' });
      return;
    }

    const hashedNew = await hashSecret(cleanNew);
    onUpdateUser({
      ...currentUser,
      pin: hashedNew,
      password: hashedNew,
    });
    setOldCredential('');
    setNewCredential('');
    setConfirmCredential('');
    playSuccessSound();
    setFeedback({
      type: 'success',
      message: `Password baru untuk ${currentUser.name} berhasil disimpan.`,
    });
  };

  const handleExportJSON = () => {
    const jsonString = JSON.stringify(backupData, null, 2);
    const dateStr = new Date().toISOString().split('T')[0];
    triggerDownload(jsonString, `Pustaka-Smansaka-Backup-${dateStr}.json`, 'application/json');
    setFeedback({
      type: 'success',
      message: 'Berkas cadangan JSON berhasil diunduh.',
    });
  };

  const handleCopyClipboard = () => {
    const jsonString = JSON.stringify(backupData, null, 2);
    navigator.clipboard
      ?.writeText(jsonString)
      .then(() => {
        setFeedback({ type: 'success', message: 'Data backup JSON disalin ke clipboard.' });
      })
      .catch(() => {
        setFeedback({ type: 'error', message: 'Gagal menyalin ke clipboard.' });
      });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size === 0) {
      playErrorSound();
      setFeedback({
        type: 'error',
        message: 'Berkas backup JSON kosong (0 byte). Pilih file cadangan yang valid.',
      });
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => {
      playErrorSound();
      setFeedback({
        type: 'error',
        message: 'Gagal membaca berkas JSON dari perangkat.',
      });
    };
    reader.onload = (event) => {
      const rawText = typeof event.target?.result === 'string' ? event.target.result : '';
      if (!rawText.trim()) {
        playErrorSound();
        setFeedback({
          type: 'error',
          message: 'Isi berkas backup JSON kosong. Pastikan file cadangan valid.',
        });
        return;
      }

      try {
        const parsed = JSON.parse(rawText);
        const validation = validateBackupPayload(parsed);
        if (!validation.valid || !validation.data) {
          playErrorSound();
          setFeedback({
            type: 'error',
            message: validation.error || 'Format berkas backup tidak valid.',
          });
          return;
        }
        setPendingRestore(validation.data);
      } catch {
        playErrorSound();
        setFeedback({
          type: 'error',
          message: 'Gagal membaca berkas JSON. Pastikan format file tidak rusak.',
        });
      }
    };
    reader.readAsText(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleExportLoansCSV = () => {
    const csv = generateLoansCSV(backupData.loans);
    const dateStr = new Date().toISOString().split('T')[0];
    triggerDownload(csv, `Laporan-Peminjaman-${dateStr}.csv`, 'text/csv;charset=utf-8;');
  };

  const handleExportBooksCSV = () => {
    const csv = generateBooksCSV(backupData.books);
    const dateStr = new Date().toISOString().split('T')[0];
    triggerDownload(csv, `Koleksi-Perpustakaan-${dateStr}.csv`, 'text/csv;charset=utf-8;');
  };

  const handleManualSnapshotNow = () => {
    localStorage.removeItem('library_last_auto_backup_date_v1');
    const res = runAutomatedDailyBackup(backupData);
    setAutoSnapshots(getAutoBackupSnapshots());
    if (res.created) {
      playSuccessSound();
      setFeedback({ type: 'success', message: 'Snapshot cadangan harian baru berhasil dibuat.' });
    }
  };

  return (
    <div className="flex-1 h-full overflow-y-auto p-4 sm:p-6 pb-28 md:pb-8 bg-[#F8FAFC] dark:bg-[#0B1120] space-y-5">
      {/* Header & Sub-tabs */}
      <div className="max-w-5xl mx-auto w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h2 className="text-[20px] sm:text-[22px] font-semibold tracking-tight text-[#0F172A] dark:text-[#F8FAFC]">
          Pengaturan
        </h2>

        <div className="flex flex-wrap gap-1 p-1 bg-white dark:bg-[#111827] rounded-md border border-[#E2E8F0] dark:border-[#1E293B] self-start sm:self-auto max-w-full">
          {[
            { id: 'settings', label: 'Profil Perpus', icon: Building2 },
            { id: 'security', label: 'Ganti Password', icon: KeyRound },
            { id: 'backup', label: 'Backup Data', icon: Database },
            { id: 'auto_history', label: 'Riwayat Auto', icon: Clock },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeSubTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveSubTab(tab.id as typeof activeSubTab);
                  setFeedback(null);
                }}
                className={`h-7 px-3 rounded text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'bg-[#1E3A8A] dark:bg-[#3B82F6] text-white'
                    : 'text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`max-w-5xl mx-auto w-full px-3.5 py-2.5 rounded-lg border flex items-center gap-2 text-xs font-medium ${
            feedback.type === 'success'
              ? 'bg-[#ECFDF5] dark:bg-[#059669]/15 border-[#A7F3D0] dark:border-[#059669]/40 text-[#065F46] dark:text-[#6EE7B7]'
              : 'bg-[#FEF2F2] dark:bg-[#DC2626]/15 border-[#FECACA] dark:border-[#DC2626]/40 text-[#991B1B] dark:text-[#FCA5A5]'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 text-[#059669]" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 text-[#DC2626]" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* SUB-TAB 1: PROFIL PERPUSTAKAAN (Horizontal Two-Column Sections) */}
      {activeSubTab === 'settings' && (
        <div key="sub-settings" className="max-w-5xl mx-auto w-full animate-tab-enter">
          <form
            onSubmit={handleSaveSettings}
            className="rounded-lg bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] divide-y divide-[#E2E8F0] dark:divide-[#1E293B]"
          >
            {/* Section 1: Logo & Identitas */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-5 sm:p-6">
              <div className="md:col-span-1 space-y-1">
                <h3 className="text-[13.5px] font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                  Logo &amp; Identitas
                </h3>
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                  Ditampilkan di navigasi, loading screen, dan bukti peminjaman.
                </p>
              </div>
              <div className="md:col-span-2 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-lg bg-[#F8FAFC] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] p-1.5 flex items-center justify-center overflow-hidden shrink-0">
                      <img
                        src={settingsForm.logoImage || '/logo-smansaka.png'}
                        alt="Logo Perpustakaan"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-contain rounded"
                      />
                    </div>
                    <div className="text-xs font-medium text-[#475569] dark:text-[#94A3B8]">
                      Logo Sekolah Aktif
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <input
                      ref={logoInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleLogoUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => logoInputRef.current?.click()}
                      className="h-8 px-3 rounded-md border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B] text-xs font-medium text-[#0F172A] dark:text-[#F8FAFC] cursor-pointer"
                    >
                      Ubah Logo
                    </button>
                    {settingsForm.logoImage && (
                      <button
                        type="button"
                        onClick={() => {
                          const updated = { ...settingsForm, logoImage: '' };
                          setSettingsForm(updated);
                          onUpdateSettings(updated);
                        }}
                        className="h-8 px-3 rounded-md text-xs font-medium text-[#DC2626] hover:bg-[#FEF2F2] dark:hover:bg-[#DC2626]/15 cursor-pointer"
                      >
                        Reset Default
                      </button>
                    )}
                  </div>
                </div>
                <div>
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] block mb-1">
                    URL Logo Kustom (Opsional)
                  </label>
                  <input
                    type="url"
                    value={settingsForm.logoImage?.startsWith('data:') ? '' : settingsForm.logoImage || ''}
                    onChange={(e) => setSettingsForm({ ...settingsForm, logoImage: e.target.value })}
                    placeholder={
                      settingsForm.logoImage?.startsWith('data:')
                        ? 'Menggunakan logo hasil unggahan perangkat'
                        : 'https://.../logo-smansaka.png'
                    }
                    className="w-full h-9 px-3 bg-[#F8FAFC] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] rounded-md text-[13px] text-[#0F172A] dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB]"
                  />
                </div>
              </div>
            </div>

            {/* Section 2: Informasi Perpustakaan */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-5 sm:p-6">
              <div className="md:col-span-1 space-y-1">
                <h3 className="text-[13.5px] font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                  Informasi Perpustakaan
                </h3>
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                  Nama instansi, alamat, kontak layanan, dan catatan kaki bukti pinjam.
                </p>
              </div>
              <div className="md:col-span-2 space-y-3.5 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] block mb-1">
                      Nama Perpustakaan
                    </label>
                    <input
                      type="text"
                      value={settingsForm.libraryName}
                      onChange={(e) => setSettingsForm({ ...settingsForm, libraryName: e.target.value })}
                      className="w-full h-9 px-3 bg-[#F8FAFC] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] rounded-md text-[13px] text-[#0F172A] dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB]"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] block mb-1">
                      Tagline / Subjudul
                    </label>
                    <input
                      type="text"
                      value={settingsForm.tagline}
                      onChange={(e) => setSettingsForm({ ...settingsForm, tagline: e.target.value })}
                      className="w-full h-9 px-3 bg-[#F8FAFC] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] rounded-md text-[13px] text-[#0F172A] dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB]"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] block mb-1">
                      Alamat Sekolah
                    </label>
                    <input
                      type="text"
                      value={settingsForm.address}
                      onChange={(e) => setSettingsForm({ ...settingsForm, address: e.target.value })}
                      className="w-full h-9 px-3 bg-[#F8FAFC] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] rounded-md text-[13px] text-[#0F172A] dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB]"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] block mb-1">
                      No. Telepon Layanan
                    </label>
                    <input
                      type="text"
                      value={settingsForm.phone}
                      onChange={(e) => setSettingsForm({ ...settingsForm, phone: e.target.value })}
                      className="w-full h-9 px-3 bg-[#F8FAFC] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] rounded-md text-[13px] font-mono tabular-nums text-[#0F172A] dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB]"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] block mb-1">
                    Pesan Footer Bukti Pinjam
                  </label>
                  <input
                    type="text"
                    value={settingsForm.footerMessage}
                    onChange={(e) => setSettingsForm({ ...settingsForm, footerMessage: e.target.value })}
                    className="w-full h-9 px-3 bg-[#F8FAFC] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] rounded-md text-[13px] text-[#0F172A] dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB]"
                  />
                </div>
              </div>
            </div>

            {/* Section 3: Aturan Peminjaman & Denda */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-5 sm:p-6">
              <div className="md:col-span-1 space-y-1">
                <h3 className="text-[13.5px] font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                  Aturan Peminjaman &amp; Denda
                </h3>
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                  Batas hari peminjaman standar, kuota buku, batas perpanjangan, dan denda harian.
                </p>
              </div>
              <div className="md:col-span-2 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 text-xs">
                <div>
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] block mb-1">
                    Durasi Default (Hr)
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="60"
                    value={loanDaysInput}
                    onChange={(e) => setLoanDaysInput(e.target.value)}
                    className="w-full h-9 px-3 bg-[#F8FAFC] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] rounded-md text-[13px] font-mono tabular-nums text-[#0F172A] dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB]"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] block mb-1">
                    Maks Buku / Pinjam
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="20"
                    value={maxBooksInput}
                    onChange={(e) => setMaxBooksInput(e.target.value)}
                    className="w-full h-9 px-3 bg-[#F8FAFC] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] rounded-md text-[13px] font-mono tabular-nums text-[#0F172A] dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB]"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] block mb-1">
                    Maks Perpanjang
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="10"
                    value={maxExtInput}
                    onChange={(e) => setMaxExtInput(e.target.value)}
                    className="w-full h-9 px-3 bg-[#F8FAFC] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] rounded-md text-[13px] font-mono tabular-nums text-[#0F172A] dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB]"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] block mb-1">
                    Denda / Hari (Rp)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="500"
                    value={fineInput}
                    onChange={(e) => setFineInput(e.target.value)}
                    className="w-full h-9 px-3 bg-[#F8FAFC] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] rounded-md text-[13px] font-mono tabular-nums text-[#0F172A] dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB]"
                  />
                </div>
              </div>
            </div>

            {/* Section 4: Keamanan & Backup Otomatis */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-5 sm:p-6">
              <div className="md:col-span-1 space-y-1">
                <h3 className="text-[13.5px] font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                  Keamanan &amp; Backup
                </h3>
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                  Akses biometrik perangkat dan snapshot cadangan otomatis harian.
                </p>
              </div>
              <div className="md:col-span-2 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-md bg-[#F8FAFC] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B]">
                  <div className="flex items-center gap-3">
                    <Fingerprint className="w-4 h-4 text-[#1E3A8A] dark:text-[#3B82F6] shrink-0" />
                    <div>
                      <div className="text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                        Login Sidik Jari Perangkat
                      </div>
                      <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                        Hubungkan sensor biometrik untuk membuka kunci layar
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleEnableFingerprint}
                    disabled={isRegisteringBio}
                    className="h-8 px-3 rounded-md bg-[#1E3A8A] hover:bg-[#172554] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white text-xs font-medium cursor-pointer"
                  >
                    {isRegisteringBio ? 'Mendaftarkan...' : 'Aktifkan Sidik Jari'}
                  </button>
                </div>

                <label className="flex items-center justify-between p-3.5 rounded-md bg-[#F8FAFC] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] cursor-pointer">
                  <div>
                    <div className="text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                      Snapshot Backup Harian Otomatis
                    </div>
                    <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                      Simpan salinan katalog dan pinjaman di memori lokal setiap hari
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={settingsForm.enableAutoBackup !== false}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, enableAutoBackup: e.target.checked })
                    }
                    className="w-4 h-4 accent-[#1E3A8A] dark:accent-[#3B82F6]"
                  />
                </label>
              </div>
            </div>

            {/* Section 5: Loading Screen Pembuka */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-5 sm:p-6">
              <div className="md:col-span-1 space-y-2">
                <div className="space-y-1">
                  <h3 className="text-[13.5px] font-semibold text-[#0F172A] dark:text-[#F8FAFC] flex items-center gap-1.5">
                    <Monitor className="w-4 h-4 text-[#1E3A8A] dark:text-[#3B82F6]" />
                    <span>Layar Pembuka</span>
                  </h3>
                  <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                    Atur tampilan layar pembuka, nama sekolah, atau gambar latar opsional.
                  </p>
                </div>
                {onPreviewSplash && (
                  <button
                    type="button"
                    onClick={() => onPreviewSplash(settingsForm)}
                    className="h-8 px-3 rounded-md border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B] text-[#0F172A] dark:text-[#F8FAFC] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5 text-[#1E3A8A] dark:text-[#3B82F6]" />
                    <span>Pratinjau</span>
                  </button>
                )}
              </div>

              <div className="md:col-span-2 space-y-3.5">
                <label className="flex items-center justify-between p-3.5 rounded-md bg-[#F8FAFC] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] cursor-pointer">
                  <div>
                    <div className="text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                      Tampilkan Layar Pembuka saat Aplikasi Dibuka
                    </div>
                    <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                      Logo {settingsForm.splashSubtitle || 'SMA Negeri 1 Karangmojo'}
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={settingsForm.enableSplashScreen !== false}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, enableSplashScreen: e.target.checked })
                    }
                    className="w-4 h-4 accent-[#1E3A8A] dark:accent-[#3B82F6]"
                  />
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] block mb-1.5">
                      Mode Tampilan
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setSettingsForm({ ...settingsForm, splashStyle: 'default' })}
                        className={`p-2.5 rounded-md border text-left transition-colors cursor-pointer ${
                          settingsForm.splashStyle !== 'custom'
                            ? 'border-[#1E3A8A] dark:border-[#3B82F6] bg-[#EFF6FF] dark:bg-[#1E3A8A]/25 text-[#1E3A8A] dark:text-[#93C5FD]'
                            : 'border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B1120] text-[#475569] dark:text-[#94A3B8]'
                        }`}
                      >
                        <div className="font-semibold text-xs">Tema Pustaka</div>
                        <div className="text-[10px] opacity-80 mt-0.5">Latar slate &amp; navy</div>
                      </button>
                      <button
                        type="button"
                        onClick={() => setSettingsForm({ ...settingsForm, splashStyle: 'custom' })}
                        className={`p-2.5 rounded-md border text-left transition-colors cursor-pointer ${
                          settingsForm.splashStyle === 'custom'
                            ? 'border-[#1E3A8A] dark:border-[#3B82F6] bg-[#EFF6FF] dark:bg-[#1E3A8A]/25 text-[#1E3A8A] dark:text-[#93C5FD]'
                            : 'border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B1120] text-[#475569] dark:text-[#94A3B8]'
                        }`}
                      >
                        <div className="font-semibold text-xs">Gambar Latar</div>
                        <div className="text-[10px] opacity-80 mt-0.5">Pilih / unggah foto</div>
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] block mb-1.5">
                      Subjudul / Nama Sekolah
                    </label>
                    <input
                      type="text"
                      value={settingsForm.splashSubtitle ?? 'SMA Negeri 1 Karangmojo'}
                      onChange={(e) => setSettingsForm({ ...settingsForm, splashSubtitle: e.target.value })}
                      placeholder="SMA Negeri 1 Karangmojo"
                      className="w-full h-10 px-3 bg-[#F8FAFC] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] rounded-md text-[13px] text-[#0F172A] dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB]"
                    />
                  </div>
                </div>

                {settingsForm.splashStyle === 'custom' && (
                  <div className="space-y-2.5 p-3.5 rounded-md bg-[#F8FAFC] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] flex items-center gap-1.5">
                        <ImageIcon className="w-3.5 h-3.5 text-[#1E3A8A] dark:text-[#3B82F6]" />
                        <span>Latar Belakang Loading Screen</span>
                      </span>
                      <div className="flex items-center gap-2">
                        <input
                          ref={splashBgInputRef}
                          type="file"
                          accept="image/*"
                          onChange={handleSplashBgUpload}
                          className="hidden"
                        />
                        <button
                          type="button"
                          onClick={() => splashBgInputRef.current?.click()}
                          className="h-7 px-2.5 rounded bg-white dark:bg-[#111827] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#1E293B] text-[11px] font-medium flex items-center gap-1 cursor-pointer"
                        >
                          <Upload className="w-3 h-3 text-[#1E3A8A] dark:text-[#3B82F6]" />
                          <span>Unggah Gambar</span>
                        </button>
                        {settingsForm.splashBackground && (
                          <button
                            type="button"
                            onClick={() =>
                              setSettingsForm({ ...settingsForm, splashBackground: '' })
                            }
                            className="h-7 px-2.5 rounded text-[11px] font-medium text-[#DC2626] hover:bg-[#FEF2F2] dark:hover:bg-[#DC2626]/15 cursor-pointer"
                          >
                            Reset Default
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      {settingsForm.splashBackground && (
                          <div className="relative rounded-md overflow-hidden border border-[#1E3A8A] dark:border-[#3B82F6] ring-2 ring-[#2563EB]/25 bg-[#0B1120]">
                            <img
                              src={resolveSplashBackground(settingsForm.splashBackground)}
                              alt="Latar Kustom"
                              referrerPolicy="no-referrer"
                              className="w-full h-16 object-cover"
                            />
                            <div className="p-1.5 bg-white dark:bg-[#111827]">
                              <div className="text-[11px] font-medium truncate text-[#0F172A] dark:text-[#F8FAFC]">
                                Latar Kustom Aktif
                              </div>
                            </div>
                          </div>
                        )}
                    </div>

                    <input
                      type="url"
                      value={
                        settingsForm.splashBackground &&
                        !settingsForm.splashBackground.startsWith('data:')
                          ? settingsForm.splashBackground
                          : ''
                      }
                      onChange={(e) =>
                        setSettingsForm({
                          ...settingsForm,
                          splashBackground: e.target.value,
                        })
                      }
                      placeholder="Atau tempel URL gambar latar loading screen (https://...)"
                      className="w-full h-9 px-3 text-xs bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] rounded-md text-[#0F172A] dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB]"
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Footer Save Bar */}
            <div className="px-5 sm:px-6 py-4 bg-[#F8FAFC] dark:bg-[#0B1120] flex flex-wrap items-center justify-between gap-2">
              {onOpenApkGuide && (
                <button
                  type="button"
                  onClick={onOpenApkGuide}
                  className="h-9 px-3.5 rounded-md border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] text-xs font-medium text-[#0F172A] dark:text-[#F8FAFC] flex items-center gap-1.5 cursor-pointer"
                >
                  <Smartphone className="w-4 h-4 text-[#1E3A8A] dark:text-[#3B82F6]" />
                  <span>Panduan APK Android</span>
                  <ChevronRight className="w-3.5 h-3.5 text-[#64748B]" />
                </button>
              )}

              <button
                type="submit"
                className="ml-auto h-9 px-4 rounded-md bg-[#1E3A8A] hover:bg-[#172554] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white text-xs font-semibold cursor-pointer transition-colors"
              >
                Simpan Pengaturan
              </button>
            </div>
          </form>
        </div>
      )}

      {/* SUB-TAB 2: GANTI PASSWORD */}
      {activeSubTab === 'security' && (
        <div key="sub-security" className="max-w-lg mx-auto w-full animate-tab-enter">
          <form
            onSubmit={handleChangePassword}
            className="p-6 rounded-lg bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] space-y-4"
          >
            <div className="flex items-center gap-2.5 pb-3.5 border-b border-[#E2E8F0] dark:border-[#1E293B]">
              <KeyRound className="w-4 h-4 text-[#1E3A8A] dark:text-[#3B82F6]" />
              <div>
                <h3 className="text-[14px] font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                  Ganti Password &amp; PIN Petugas
                </h3>
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                  Verifikasi password atau PIN lama sebelum menyimpan kredensial baru.
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] block">
                Password / PIN Lama *
              </label>
              <StarPasswordInput
                value={oldCredential}
                onChange={setOldCredential}
                placeholder="Masukkan password atau PIN lama"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] block">
                Password Baru (Min 4 Karakter) *
              </label>
              <StarPasswordInput
                value={newCredential}
                onChange={setNewCredential}
                placeholder="Buat password baru"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] block">
                Konfirmasi Password Baru *
              </label>
              <StarPasswordInput
                value={confirmCredential}
                onChange={setConfirmCredential}
                placeholder="Ulangi password baru"
              />
            </div>

            <button
              type="submit"
              className="w-full h-10 rounded-md bg-[#1E3A8A] hover:bg-[#172554] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white text-xs font-semibold cursor-pointer transition-colors"
            >
              Simpan Password Baru
            </button>
          </form>
        </div>
      )}

      {/* SUB-TAB 3: BACKUP & RESTORE */}
      {activeSubTab === 'backup' && (
        <div key="sub-backup" className="max-w-5xl mx-auto w-full grid grid-cols-1 md:grid-cols-2 gap-4 animate-tab-enter">
          <div className="p-5 rounded-lg bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] space-y-3.5">
            <div>
              <h3 className="text-[14px] font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                Ekspor &amp; Cadangkan Data
              </h3>
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-1">
                Unduh seluruh katalog buku, riwayat peminjaman, daftar anggota, dan pengaturan.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={handleExportJSON}
                className="flex-1 h-9 px-3 rounded-md bg-[#1E3A8A] hover:bg-[#172554] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Unduh JSON</span>
              </button>
              <button
                type="button"
                onClick={handleCopyClipboard}
                className="flex-1 h-9 px-3 rounded-md border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B1120] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] text-xs font-medium text-[#0F172A] dark:text-[#F8FAFC] flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Copy className="w-4 h-4" />
                <span>Salin JSON</span>
              </button>
            </div>

            <div className="pt-3 border-t border-[#E2E8F0] dark:border-[#1E293B] flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleExportLoansCSV}
                className="flex-1 h-9 px-3 rounded-md border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B] text-xs font-medium text-[#334155] dark:text-[#CBD5E1] flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <FileSpreadsheet className="w-4 h-4 text-[#059669]" />
                <span>CSV Pinjaman</span>
              </button>
              <button
                type="button"
                onClick={handleExportBooksCSV}
                className="flex-1 h-9 px-3 rounded-md border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B] text-xs font-medium text-[#334155] dark:text-[#CBD5E1] flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <FileSpreadsheet className="w-4 h-4 text-[#059669]" />
                <span>CSV Buku</span>
              </button>
            </div>
          </div>

          <div className="p-5 rounded-lg bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] space-y-3.5">
            <div>
              <h3 className="text-[14px] font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                Pulihkan &amp; Reset Data
              </h3>
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-1">
                Impor file backup JSON sebelumnya atau kosongkan seluruh data perpustakaan.
              </p>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleFileChange}
              className="hidden"
            />
            <div className="flex flex-col gap-2 pt-1">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full h-9 px-4 rounded-md bg-[#0F172A] hover:bg-[#1E293B] dark:bg-[#F8FAFC] dark:hover:bg-[#E2E8F0] text-white dark:text-[#0F172A] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Upload className="w-4 h-4" />
                <span>Pilih File Backup (.json)</span>
              </button>
              <button
                type="button"
                onClick={() => setConfirmResetOpen(true)}
                className="w-full h-9 px-4 rounded-md border border-[#FECACA] dark:border-[#DC2626]/40 text-[#DC2626] dark:text-[#F87171] hover:bg-[#FEF2F2] dark:hover:bg-[#DC2626]/15 text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Kosongkan &amp; Reset Data</span>
              </button>
            </div>
          </div>

          {(onLoadSampleData || onRemoveSampleData) && (
            <div className="md:col-span-2 p-5 rounded-lg bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <h3 className="text-[14px] font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                    Data Contoh (Simulasi)
                  </h3>
                  {hasSampleData && (
                    <span className="px-2 py-0.5 rounded bg-[#EFF6FF] dark:bg-[#1E3A8A]/30 border border-[#BFDBFE] dark:border-[#3B82F6]/40 text-[10.5px] font-semibold text-[#1E3A8A] dark:text-[#93C5FD]">
                      Aktif
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                  Tambahkan 6 buku, 4 anggota, 5 transaksi pinjaman, dan 2 catatan untuk uji coba tanpa menimpa data asli.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {onLoadSampleData && (
                  <button
                    type="button"
                    onClick={() => {
                      onLoadSampleData();
                      playSuccessSound();
                      setFeedback({
                        type: 'success',
                        message: 'Data contoh dimuat ke Katalog, Pinjaman, Anggota, dan Laporan.',
                      });
                    }}
                    className="h-9 px-3.5 rounded-md bg-[#1E3A8A] hover:bg-[#172554] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Database className="w-3.5 h-3.5" />
                    <span>Muat Data Contoh</span>
                  </button>
                )}
                {onRemoveSampleData && (
                  <button
                    type="button"
                    disabled={!hasSampleData}
                    onClick={() => setConfirmRemoveSampleOpen(true)}
                    className="h-9 px-3.5 rounded-md border border-[#FECACA] dark:border-[#DC2626]/40 text-[#DC2626] dark:text-[#F87171] hover:bg-[#FEF2F2] dark:hover:bg-[#DC2626]/15 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-medium cursor-pointer"
                  >
                    Hapus Data Contoh
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 4: AUTO BACKUP SNAPSHOTS */}
      {activeSubTab === 'auto_history' && (
        <div key="sub-auto-history" className="max-w-5xl mx-auto w-full space-y-3.5 animate-tab-enter">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">
              Menyimpan hingga 14 snapshot harian terakhir di perangkat
            </span>
            <button
              type="button"
              onClick={handleManualSnapshotNow}
              className="h-9 px-3.5 rounded-md bg-[#1E3A8A] hover:bg-[#172554] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white text-xs font-semibold cursor-pointer"
            >
              Buat Snapshot Sekarang
            </button>
          </div>

          {autoSnapshots.length === 0 ? (
            <div className="py-10 px-4 rounded-lg bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] text-center text-xs text-[#64748B] dark:text-[#94A3B8]">
              Belum ada riwayat snapshot otomatis.
            </div>
          ) : (
            <div className="rounded-lg bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] divide-y divide-[#E2E8F0] dark:divide-[#1E293B]">
              {autoSnapshots.map((snap) => (
                <div
                  key={snap.id}
                  className="p-4 flex items-center justify-between gap-3 hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B]/50 transition-colors"
                >
                  <div>
                    <div className="font-mono text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC] tabular-nums">
                      {snap.dateKey}
                    </div>
                    <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8] tabular-nums mt-0.5">
                      {snap.booksCount} judul · {snap.loansCount} riwayat ({snap.activeLoansCount} aktif)
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPendingRestore(snap.data)}
                    className="h-8 px-3 rounded-md border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] text-xs font-medium text-[#0F172A] dark:text-[#F8FAFC] cursor-pointer"
                  >
                    Pulihkan
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Confirm Restore Modal */}
      {pendingRestore && (
        <ModalPortal>
          <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-[#0F172A]/60 backdrop-blur-xs">
            <div className="w-full max-w-sm bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] rounded-lg shadow-xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-[15px] font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                  Pulihkan Data Cadangan?
                </h3>
                <button
                  type="button"
                  onClick={() => setPendingRestore(null)}
                  className="p-1 rounded-md text-[#64748B] hover:text-[#0F172A] dark:hover:text-[#F8FAFC] cursor-pointer"
                  aria-label="Tutup"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                Data saat ini akan diganti dengan cadangan berisi{' '}
                <strong className="text-[#0F172A] dark:text-[#F8FAFC]">
                  {pendingRestore.books.length} judul buku
                </strong>{' '}
                dan{' '}
                <strong className="text-[#0F172A] dark:text-[#F8FAFC]">
                  {pendingRestore.loans.length} catatan pinjaman
                </strong>
                .
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setPendingRestore(null)}
                  className="flex-1 h-9 rounded-md border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B] text-xs font-medium text-[#334155] dark:text-[#CBD5E1] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onRestoreBackup(pendingRestore);
                    setPendingRestore(null);
                    playSuccessSound();
                    setFeedback({ type: 'success', message: 'Data cadangan berhasil dipulihkan.' });
                  }}
                  className="flex-1 h-9 rounded-md bg-[#1E3A8A] hover:bg-[#172554] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white text-xs font-semibold cursor-pointer"
                >
                  Pulihkan
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* Confirm Reset Modal */}
      {confirmResetOpen && (
        <ModalPortal>
          <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-[#0F172A]/60 backdrop-blur-xs">
            <div className="w-full max-w-sm bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] rounded-lg shadow-xl p-5 space-y-4">
              <h3 className="text-[15px] font-semibold text-[#DC2626] dark:text-[#F87171]">
                Reset &amp; Kosongkan Data Perpustakaan?
              </h3>
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                Seluruh data buku, riwayat peminjaman, anggota, dan catatan akan dikosongkan ke kondisi baru.
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmResetOpen(false)}
                  className="flex-1 h-9 rounded-md border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B] text-xs font-medium text-[#334155] dark:text-[#CBD5E1] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onResetFactoryData();
                    setConfirmResetOpen(false);
                    setFeedback({ type: 'success', message: 'Seluruh data perpustakaan berhasil dikosongkan ke kondisi baru.' });
                  }}
                  className="flex-1 h-9 rounded-md bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-semibold cursor-pointer"
                >
                  Ya, Reset Data
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* Confirm Remove Sample Data Modal */}
      {confirmRemoveSampleOpen && onRemoveSampleData && (
        <ModalPortal>
          <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-[#0F172A]/60 backdrop-blur-xs">
            <div className="w-full max-w-sm bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] rounded-lg shadow-xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-[15px] font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                  Hapus Data Contoh?
                </h3>
                <button
                  type="button"
                  onClick={() => setConfirmRemoveSampleOpen(false)}
                  className="p-1 rounded-md text-[#64748B] hover:text-[#0F172A] dark:hover:text-[#F8FAFC] cursor-pointer"
                  aria-label="Tutup"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                Hanya buku, anggota, pinjaman, dan catatan contoh simulasi yang akan dihapus. Data perpustakaan yang Anda tambahkan sendiri tetap aman.
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmRemoveSampleOpen(false)}
                  className="flex-1 h-9 rounded-md border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B] text-xs font-medium text-[#334155] dark:text-[#CBD5E1] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onRemoveSampleData();
                    setConfirmRemoveSampleOpen(false);
                    playSuccessSound();
                    setFeedback({ type: 'success', message: 'Seluruh data contoh berhasil dihapus.' });
                  }}
                  className="flex-1 h-9 rounded-md bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-semibold cursor-pointer"
                >
                  Hapus Data Contoh
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}
    </div>
  );
};
