import React, { useState, useEffect, useCallback, useRef } from 'react';
import { User, LibrarySettings } from '../../types';
import { DEFAULT_SETTINGS } from '../../data/initialData';
import { generateInitials, hashSecret, isHashedSecret, validateRegistration, verifySecret } from '../../utils/auth';
import {
  isPlatformBiometricsAvailable,
  registerDeviceBiometric,
  verifyDeviceBiometric,
} from '../../utils/biometrics';
import { playUnlockSound, playErrorSound } from '../../utils/sound';
import {
  Fingerprint,
  Calendar,
  HelpCircle,
  X,
  AlertCircle,
  Eye,
  EyeOff,
  Loader2,
} from 'lucide-react';

interface AuthModalProps {
  isOpen: boolean;
  onClose?: () => void;
  users: User[];
  currentUser: User | null;
  settings?: LibrarySettings;
  isLockedMode?: boolean;
  onLoginSuccess: (user: User) => void;
  onRegisterUser: (newUser: User) => void;
  onResetPasswordSuccess?: (updatedUser: User) => void;
}

type AuthView = 'login' | 'register';

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  users,
  currentUser,
  settings = DEFAULT_SETTINGS,
  isLockedMode = true,
  onLoginSuccess,
  onRegisterUser,
  onResetPasswordSuccess,
}) => {
  const [view, setView] = useState<AuthView>('login');
  const [isAuthenticating, setIsAuthenticating] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [isSuccessState, setIsSuccessState] = useState<boolean>(false);
  const [isHardwareBiometricAvailable, setIsHardwareBiometricAvailable] = useState<boolean>(true);

  const [identifier, setIdentifier] = useState<string>('');
  const [enteredPassword, setEnteredPassword] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);

  const [regName, setRegName] = useState<string>(settings?.defaultLibrarianName || 'Pustakawan SMANSAKA');
  const [regBirthDate, setRegBirthDate] = useState<string>('');
  const [regSecurityQ, setRegSecurityQ] = useState<string>('Nama sekolah atau perpustakaan favorit Anda?');
  const [regSecurityA, setRegSecurityA] = useState<string>('');
  const [regPassword, setRegPassword] = useState<string>('');
  const [regPasswordConfirm, setRegPasswordConfirm] = useState<string>('');
  const [regPin, setRegPin] = useState<string>('');
  const [showRegPassword, setShowRegPassword] = useState<boolean>(false);
  const isFirstRun = users.length === 0;

  const [errorMessage, setErrorMessage] = useState<string>('');
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  const scheduleTimeout = useCallback((fn: () => void, ms: number) => {
    const id = setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id);
      fn();
    }, ms);
    timersRef.current.push(id);
  }, []);

  const clearAllTimers = useCallback(() => {
    timersRef.current.forEach((id) => clearTimeout(id));
    timersRef.current = [];
  }, []);

  useEffect(() => {
    return () => clearAllTimers();
  }, [clearAllTimers]);

  const targetUser: User = currentUser || users[0] || {
    id: 'usr-default',
    name: settings?.defaultLibrarianName || 'Pustakawan SMANSAKA',
    username: 'pustakawan',
    email: 'perpus@smansaka.sch.id',
    password: '',
    pin: '',
    role: 'admin',
    avatarInitials: 'PS',
    securityQuestion: '',
    securityAnswer: '',
    hasFingerprint: false,
    createdAt: new Date().toISOString(),
  };

  useEffect(() => {
    isPlatformBiometricsAvailable().then((available) => {
      setIsHardwareBiometricAvailable(available);
    });
  }, []);

  useEffect(() => {
    if (isOpen) {
      setErrorMessage('');
      setIsSuccessState(false);
      setIsSubmitting(false);
      setIsAuthenticating(false);
      setIdentifier(isFirstRun ? '' : targetUser.username || targetUser.email || '');
      setEnteredPassword('');
      setShowPassword(false);
      setView(isFirstRun ? 'register' : 'login');
    } else {
      clearAllTimers();
    }
  }, [isOpen, isFirstRun, targetUser.username, targetUser.email, clearAllTimers]);

  const handleBiometricScan = useCallback(async () => {
    if (!targetUser || isSuccessState || isAuthenticating || isSubmitting) return;
    setIsAuthenticating(true);
    setErrorMessage('');

    try {
      const result = await verifyDeviceBiometric(targetUser, targetUser.biometricCredentialId);
      setIsAuthenticating(false);

      if (result.success) {
        const resolvedUser: User = result.newCredentialId
          ? {
              ...targetUser,
              hasFingerprint: true,
              biometricCredentialId: result.newCredentialId,
              biometricRegisteredAt: new Date().toISOString(),
            }
          : targetUser;

        if (result.newCredentialId && onResetPasswordSuccess) {
          onResetPasswordSuccess(resolvedUser);
        }
        setIsSuccessState(true);
        playUnlockSound();
        navigator.vibrate?.([35, 50, 35]);
        scheduleTimeout(() => {
          onLoginSuccess(resolvedUser);
          onClose?.();
        }, 280);
      } else {
        playErrorSound();
        setErrorMessage(result.error || 'Sidik jari tidak cocok. Silakan masuk dengan password.');
      }
    } catch {
      setIsAuthenticating(false);
      playErrorSound();
      setErrorMessage('Sensor sidik jari tidak tersedia di perangkat ini.');
    }
  }, [targetUser, isSuccessState, isAuthenticating, isSubmitting, onLoginSuccess, onResetPasswordSuccess, onClose, scheduleTimeout]);

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting || isSuccessState) return;
    setErrorMessage('');

    const cleanId = identifier.trim().toLowerCase();
    const cleanPass = enteredPassword.trim();

    if (!cleanId) {
      playErrorSound();
      setErrorMessage('Masukkan username atau email petugas.');
      return;
    }

    if (!cleanPass) {
      playErrorSound();
      setErrorMessage('Masukkan password atau PIN untuk melanjutkan.');
      return;
    }

    const matchedUser =
      users.find(
        (u) =>
          u.username.toLowerCase() === cleanId ||
          u.email.toLowerCase() === cleanId
      ) ||
      (targetUser.username.toLowerCase() === cleanId || targetUser.email.toLowerCase() === cleanId
        ? targetUser
        : null);

    if (!matchedUser) {
      playErrorSound();
      setErrorMessage('Username atau email tidak ditemukan.');
      return;
    }

    setIsSubmitting(true);

    scheduleTimeout(async () => {
      const isMatch =
        (await verifySecret(cleanPass, matchedUser.pin)) ||
        (await verifySecret(cleanPass, matchedUser.password));
      if (isMatch) {
        // Akun lama dengan sandi teks polos otomatis di-upgrade menjadi hash saat login berhasil.
        let loggedInUser = matchedUser;
        if (
          (matchedUser.password && !isHashedSecret(matchedUser.password)) ||
          (matchedUser.pin && !isHashedSecret(matchedUser.pin))
        ) {
          loggedInUser = {
            ...matchedUser,
            password: isHashedSecret(matchedUser.password) ? matchedUser.password : await hashSecret(matchedUser.password),
            pin: isHashedSecret(matchedUser.pin) ? matchedUser.pin : await hashSecret(matchedUser.pin),
          };
          onResetPasswordSuccess?.(loggedInUser);
        }
        setIsSuccessState(true);
        playUnlockSound();
        navigator.vibrate?.([30, 50]);
        scheduleTimeout(() => {
          setIsSubmitting(false);
          onLoginSuccess(loggedInUser);
          onClose?.();
        }, 250);
      } else {
        setIsSubmitting(false);
        playErrorSound();
        navigator.vibrate?.(100);
        setErrorMessage('Username atau password salah.');
      }
    }, 220);
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting || isSuccessState) return;
    setErrorMessage('');

    if (!regName.trim()) {
      setErrorMessage('Nama petugas wajib diisi.');
      return;
    }

    // Pendaftaran hanya dibuka untuk akun admin pertama.
    if (!isFirstRun) {
      setErrorMessage('Akun baru hanya bisa ditambahkan oleh admin.');
      return;
    }

    const username = regName.trim().toLowerCase().replace(/\s+/g, '_');
    const email = `${regName.trim().toLowerCase().replace(/\s+/g, '')}@smansaka.sch.id`;
    const check = validateRegistration({
      name: regName,
      username,
      email,
      password: regPassword,
      pin: regPin,
      existingUsers: users,
    });
    if (!check.valid) {
      playErrorSound();
      setErrorMessage(check.error || 'Data pendaftaran tidak valid.');
      return;
    }
    if (regPassword !== regPasswordConfirm) {
      playErrorSound();
      setErrorMessage('Konfirmasi password tidak cocok.');
      return;
    }

    setIsSubmitting(true);

    const [hashedPassword, hashedPin] = await Promise.all([hashSecret(regPassword), hashSecret(regPin)]);

    const tempUser: User = {
      id: `usr-${Date.now()}`,
      name: regName.trim(),
      username,
      email,
      password: hashedPassword,
      pin: hashedPin,
      role: 'admin',
      avatarInitials: generateInitials(regName),
      birthDate: regBirthDate,
      securityQuestion: regSecurityQ,
      securityAnswer: regSecurityA.trim(),
      hasFingerprint: true,
      createdAt: new Date().toISOString(),
    };

    if (isHardwareBiometricAvailable) {
      try {
        const bioRes = await registerDeviceBiometric(tempUser);
        if (bioRes.success && bioRes.credentialId) {
          tempUser.biometricCredentialId = bioRes.credentialId;
          tempUser.biometricRegisteredAt = new Date().toISOString();
        }
      } catch {
        // fallback gracefully
      }
    }

    onRegisterUser(tempUser);
    setIsSuccessState(true);
    playUnlockSound();
    scheduleTimeout(() => {
      setIsSubmitting(false);
      onLoginSuccess(tempUser);
      onClose?.();
    }, 300);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[999999] flex items-center justify-center p-4 select-none bg-slate-900/45 dark:bg-black/75 backdrop-blur-xs pointer-events-auto transition-opacity duration-150">
      <div className="relative z-[1000000] w-full max-w-[400px] bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] rounded-lg p-6 sm:p-8 animate-in fade-in zoom-in-95 duration-150">
        {!isLockedMode && onClose && (
          <button
            type="button"
            onClick={onClose}
            className="absolute right-4 top-4 p-1.5 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B] cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            aria-label="Tutup"
          >
            <X className="w-4 h-4" />
          </button>
        )}

        {/* Header */}
        <div className="mb-6">
          <div className="w-10 h-10 mb-4 p-1 bg-white dark:bg-[#0B1120] rounded-md border border-[#E2E8F0] dark:border-[#1E293B] flex items-center justify-center overflow-hidden">
            <img
              src={settings?.logoImage || '/logo-smansaka.png'}
              alt={`Logo ${settings?.libraryName || 'Pustaka SMANSAKA'}`}
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain rounded-[4px]"
            />
          </div>

          <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            {view === 'register' ? 'Buat Akun Admin Pertama' : 'Masuk Petugas'}
          </h2>
          <p className="text-[13px] text-slate-500 dark:text-slate-400 mt-1">
            {view === 'register'
              ? 'Belum ada akun. Buat password dan PIN Anda sendiri untuk memulai.'
              : `${settings?.libraryName || 'Pustaka SMANSAKA'} · Layanan Sirkulasi`}
          </p>
        </div>

        {/* Concise Error Message */}
        {errorMessage && (
          <div
            role="alert"
            className="mb-4 px-3 py-2.5 rounded-md bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 flex items-center gap-2 text-xs font-medium text-[#DC2626] dark:text-red-400"
          >
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span className="leading-snug">{errorMessage}</span>
          </div>
        )}

        {view === 'login' && (
          <form onSubmit={handlePasswordSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="auth-identifier-input"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Username atau Email
              </label>
              <input
                id="auth-identifier-input"
                type="text"
                value={identifier}
                onChange={(e) => {
                  setIdentifier(e.target.value);
                  if (errorMessage) setErrorMessage('');
                }}
                placeholder="pustakawan atau email@smansaka.sch.id"
                autoComplete="username"
                className="w-full h-[42px] px-3 rounded-md border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#0B1120] text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB] dark:focus:ring-[#3B82F6]/30 dark:focus:border-[#3B82F6] transition-colors"
              />
            </div>

            <div>
              <label
                htmlFor="auth-password-input"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="auth-password-input"
                  type={showPassword ? 'text' : 'password'}
                  value={enteredPassword}
                  onChange={(e) => {
                    setEnteredPassword(e.target.value);
                    if (errorMessage) setErrorMessage('');
                  }}
                  placeholder="Masukkan password atau PIN"
                  autoComplete="current-password"
                  autoFocus
                  className="w-full h-[42px] pl-3 pr-10 rounded-md border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#0B1120] text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB] dark:focus:ring-[#3B82F6]/30 dark:focus:border-[#3B82F6] transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B] cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                  aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                  title={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting || isSuccessState}
              className="w-full h-[42px] rounded-md bg-[#1E3A8A] hover:bg-[#172554] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white text-sm font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-[#2563EB] focus:ring-offset-2 dark:focus:ring-offset-[#111827]"
            >
              {(isSubmitting || isSuccessState) && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{isSubmitting || isSuccessState ? 'Memproses...' : 'Masuk'}</span>
            </button>

            {settings?.enableFingerprintLogin !== false && (
              <div className="pt-2 space-y-3">
                <div className="relative flex items-center justify-center">
                  <div className="border-t border-[#E2E8F0] dark:border-[#1E293B] w-full" />
                  <span className="px-2.5 bg-white dark:bg-[#111827] text-[11px] text-slate-400 dark:text-slate-500 shrink-0">
                    atau
                  </span>
                  <div className="border-t border-[#E2E8F0] dark:border-[#1E293B] w-full" />
                </div>

                <button
                  type="button"
                  onClick={handleBiometricScan}
                  disabled={isAuthenticating || isSubmitting || isSuccessState}
                  className="w-full h-[40px] rounded-md bg-[#F8FAFC] dark:bg-[#0B1120] hover:bg-slate-100 dark:hover:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#1E293B] text-slate-700 dark:text-slate-200 text-xs font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                >
                  {isAuthenticating ? (
                    <Loader2 className="w-4 h-4 animate-spin text-[#1E3A8A] dark:text-[#3B82F6]" />
                  ) : (
                    <Fingerprint className="w-4 h-4 text-[#1E3A8A] dark:text-[#3B82F6]" />
                  )}
                  <span>{isAuthenticating ? 'Memindai sidik jari...' : 'Masuk dengan Sidik Jari'}</span>
                </button>
              </div>
            )}
          </form>
        )}

        {view === 'register' && (
          <form onSubmit={handleRegister} className="space-y-3.5 max-h-[70vh] overflow-y-auto">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Nama Petugas / Admin
              </label>
              <input
                type="text"
                value={regName}
                onChange={(e) => setRegName(e.target.value)}
                placeholder="Pustakawan SMANSAKA"
                className="w-full h-[42px] px-3 text-sm bg-white dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] rounded-md text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Password (min. 6 karakter)
              </label>
              <div className="relative">
                <input
                  type={showRegPassword ? 'text' : 'password'}
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  autoComplete="new-password"
                  placeholder="Buat password Anda"
                  className="w-full h-[42px] px-3 text-sm bg-white dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] rounded-md text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB] pr-10"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowRegPassword((prev) => !prev)}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                  aria-label={showRegPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                >
                  {showRegPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Ulangi Password
              </label>
              <input
                type={showRegPassword ? 'text' : 'password'}
                value={regPasswordConfirm}
                onChange={(e) => setRegPasswordConfirm(e.target.value)}
                autoComplete="new-password"
                placeholder="Ketik ulang password"
                className="w-full h-[42px] px-3 text-sm bg-white dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] rounded-md text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                PIN (4 angka)
              </label>
              <input
                type={showRegPassword ? 'text' : 'password'}
                inputMode="numeric"
                maxLength={4}
                value={regPin}
                onChange={(e) => setRegPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                autoComplete="off"
                placeholder="Contoh: 4 angka pilihan Anda"
                className="w-full h-[42px] px-3 text-sm bg-white dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] rounded-md text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                <span>Tanggal Lahir</span>
              </label>
              <input
                type="date"
                value={regBirthDate}
                onChange={(e) => setRegBirthDate(e.target.value)}
                className="w-full h-[42px] px-3 text-sm bg-white dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] rounded-md text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
                <HelpCircle className="w-3.5 h-3.5 text-slate-400" />
                <span>Pertanyaan Keamanan</span>
              </label>
              <select
                value={regSecurityQ}
                onChange={(e) => setRegSecurityQ(e.target.value)}
                className="w-full h-[42px] px-3 text-sm bg-white dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] rounded-md text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
              >
                <option value="Nama sekolah atau perpustakaan favorit Anda?">Nama sekolah atau perpustakaan favorit Anda?</option>
                <option value="Nama guru favorit Anda?">Nama guru favorit Anda?</option>
                <option value="Kota tempat Anda dilahirkan?">Kota tempat Anda dilahirkan?</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Jawaban Pertanyaan Keamanan
              </label>
              <input
                type="text"
                value={regSecurityA}
                onChange={(e) => setRegSecurityA(e.target.value)}
                placeholder="Jawaban Anda..."
                className="w-full h-[42px] px-3 text-sm bg-white dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] rounded-md text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                required
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting || isSuccessState}
              className="w-full h-[42px] rounded-md bg-[#1E3A8A] hover:bg-[#172554] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white text-sm font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
            >
              {(isSubmitting || isSuccessState) && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{isSubmitting || isSuccessState ? 'Memproses...' : 'Simpan Akun'}</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
};