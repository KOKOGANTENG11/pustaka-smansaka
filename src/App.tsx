import React, { useState, useEffect, useMemo, useCallback, useRef, lazy, Suspense } from 'react';
import {
  Book,
  BorrowBagItem,
  LibraryBackupData,
  LibrarySettings,
  LoanRecord,
  Member,
  OperationalNote,
  User,
} from './types';
import {
  DEFAULT_BOOKS,
  DEFAULT_LOANS,
  DEFAULT_MEMBERS,
  DEFAULT_NOTES,
  DEFAULT_SETTINGS,
  DEFAULT_USERS,
} from './data/initialData';
import {
  calculateDueDate,
  calculateLateFine,
  calculateOverdueDays,
  extendLoanRecord,
  generateLoanId,
} from './utils/library';
import { playBeepSound, playTapSound } from './utils/sound';
import { normalizeLibrarySettings, runAutomatedDailyBackup } from './utils/backup';
import {
  createSampleDataset,
  hasSampleRecords,
  isSampleId,
  mergeSampleDataset,
  removeSampleDataset,
} from './utils/sampleData';

import { Navbar } from './components/Navbar';
import { Sidebar, NavTab } from './components/Sidebar';
import { BookCatalog } from './components/catalog/BookCatalog';
import { AuthModal } from './components/auth/AuthModal';
import { SplashScreen } from './components/ui/SplashScreen';
import { LoadingSpinner } from './components/ui/LoadingSpinner';
import type { BorrowConfirmPayload } from './components/loans/BorrowModal';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';

const IsbnScannerModal = lazy(() =>
  import('./components/catalog/IsbnScannerModal').then((m) => ({ default: m.IsbnScannerModal }))
);
const BorrowModal = lazy(() =>
  import('./components/loans/BorrowModal').then((m) => ({ default: m.BorrowModal }))
);
const LoanSlipModal = lazy(() =>
  import('./components/loans/LoanSlipModal').then((m) => ({ default: m.LoanSlipModal }))
);
const LoanHistory = lazy(() =>
  import('./components/loans/LoanHistory').then((m) => ({ default: m.LoanHistory }))
);
const BookManager = lazy(() =>
  import('./components/books/BookManager').then((m) => ({ default: m.BookManager }))
);
const MemberNotesManager = lazy(() =>
  import('./components/members/MemberNotesManager').then((m) => ({ default: m.MemberNotesManager }))
);
const LibraryReport = lazy(() =>
  import('./components/reports/LibraryReport').then((m) => ({ default: m.LibraryReport }))
);
const SettingsBackupManager = lazy(() =>
  import('./components/settings/SettingsBackupManager').then((m) => ({
    default: m.SettingsBackupManager,
  }))
);
const ApkGuideModal = lazy(() =>
  import('./components/apk/ApkGuideModal').then((m) => ({ default: m.ApkGuideModal }))
);

const STORAGE_KEYS = {
  VERSION_FLAG: 'pustaka_smansaka_v3_flag',
  BOOKS: 'pustaka_books_v3',
  LOANS: 'pustaka_loans_v3',
  MEMBERS: 'pustaka_members_v3',
  USERS: 'pustaka_users_v3',
  SETTINGS: 'pustaka_settings_v3',
  NOTES: 'pustaka_notes_v3',
  CURRENT_USER_ID: 'pustaka_current_user_id_v3',
  THEME: 'pustaka_theme_v3',
  LOCAL_UPDATED_AT: 'pustaka_updated_at_v3',
};

function parseStorageArray<T>(key: string, fallback: T[]): T[] {
  try {
    const saved = localStorage.getItem(key);
    if (!saved) return fallback;
    const parsed = JSON.parse(saved);
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  useEffect(() => {
    if (!localStorage.getItem(STORAGE_KEYS.VERSION_FLAG)) {
      localStorage.setItem(STORAGE_KEYS.VERSION_FLAG, 'true');
    }
  }, []);

  const [isDark, setIsDark] = useState<boolean>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.THEME);
    return saved !== null ? saved === 'true' : false;
  });

  useEffect(() => {
    if (isDark) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    localStorage.setItem(STORAGE_KEYS.THEME, String(isDark));
  }, [isDark]);

  // Persistent States (guarded against malformed JSON or non-array payloads)
  const [books, setBooks] = useState<Book[]>(() =>
    parseStorageArray<Book>(STORAGE_KEYS.BOOKS, DEFAULT_BOOKS)
  );

  const [loans, setLoans] = useState<LoanRecord[]>(() =>
    parseStorageArray<LoanRecord>(STORAGE_KEYS.LOANS, DEFAULT_LOANS)
  );

  const [members, setMembers] = useState<Member[]>(() =>
    parseStorageArray<Member>(STORAGE_KEYS.MEMBERS, DEFAULT_MEMBERS)
  );

  const [users, setUsers] = useState<User[]>(() => {
    // Kosong = belum ada akun; layar masuk akan meminta pembuatan admin pertama.
    return parseStorageArray<User>(STORAGE_KEYS.USERS, []);
  });

  const [settings, setSettings] = useState<LibrarySettings>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.SETTINGS);
      if (!saved) return DEFAULT_SETTINGS;
      const parsed = JSON.parse(saved);
      return normalizeLibrarySettings(parsed);
    } catch {
      return DEFAULT_SETTINGS;
    }
  });

  const [notes, setNotes] = useState<OperationalNote[]>(() =>
    parseStorageArray<OperationalNote>(STORAGE_KEYS.NOTES, DEFAULT_NOTES)
  );

  const [currentUser, setCurrentUser] = useState<User>(() => {
    try {
      const savedId = localStorage.getItem(STORAGE_KEYS.CURRENT_USER_ID);
      const found = users.find((u) => u.id === savedId);
      return found || users[0] || DEFAULT_USERS[0];
    } catch {
      return DEFAULT_USERS[0];
    }
  });

  const [activeTab, setActiveTab] = useState<NavTab>('catalog');
  const [borrowBag, setBorrowBag] = useState<BorrowBagItem[]>([]);

  // Lock & Modals
  const [isLocked, setIsLocked] = useState<boolean>(true);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(true);
  const [isScannerOpen, setIsScannerOpen] = useState<boolean>(false);
  const [isBorrowModalOpen, setIsBorrowModalOpen] = useState<boolean>(false);
  const [isSlipModalOpen, setIsSlipModalOpen] = useState<boolean>(false);
  const [isApkGuideOpen, setIsApkGuideOpen] = useState<boolean>(false);
  const [currentSlipLoan, setCurrentSlipLoan] = useState<LoanRecord | null>(null);

  const [isAppLoading, setIsAppLoading] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    const autoSkip = new URLSearchParams(window.location.search).get('autostart') === '1';
    return !autoSkip && settings.enableSplashScreen !== false;
  });
  const [splashPreviewNonce, setSplashPreviewNonce] = useState<number>(0);

  const hasHydratedFromServerRef = useRef<boolean>(false);

  const [appToast, setAppToast] = useState<{
    id: number;
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showAppToast = useCallback((type: 'success' | 'error', message: string) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    const id = Date.now();
    setAppToast({ id, type, message });
    toastTimerRef.current = setTimeout(() => {
      setAppToast((prev) => (prev?.id === id ? null : prev));
    }, 3200);
  }, []);

  const safeSetStorage = useCallback(
    (key: string, value: string) => {
      try {
        localStorage.setItem(key, value);
      } catch (err: unknown) {
        const isQuota =
          err instanceof DOMException &&
          (err.name === 'QuotaExceededError' ||
            err.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
            err.code === 22 ||
            err.code === 1014);
        if (isQuota) {
          showAppToast('error', 'Penyimpanan perangkat penuh');
        }
      }
    },
    [showAppToast]
  );

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const [minuteTick, setMinuteTick] = useState<number>(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setMinuteTick(Date.now()), 60000);
    return () => clearInterval(id);
  }, []);

  const syncSnapshotToServer = useCallback(
    async (payload: {
      books: Book[];
      loans: LoanRecord[];
      members: Member[];
      notes: OperationalNote[];
      settings: LibrarySettings;
    }) => {
      try {
        const res = await fetch('/api/library/sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (res.ok) {
          const json = (await res.json().catch(() => null)) as { updatedAt?: string } | null;
          if (json?.updatedAt) {
            safeSetStorage(STORAGE_KEYS.LOCAL_UPDATED_AT, json.updatedAt);
          }
        } else if (res.status >= 400) {
          showAppToast('error', 'Gagal menyinkronkan data ke server (ukuran atau format tidak sesuai).');
        }
      } catch {
        // Offline / standalone PWA fallback
      }
    },
    [safeSetStorage, showAppToast]
  );

  // Persist locally with quota protection & mark local timestamp
  useEffect(() => {
    safeSetStorage(STORAGE_KEYS.BOOKS, JSON.stringify(books));
    if (hasHydratedFromServerRef.current) {
      safeSetStorage(STORAGE_KEYS.LOCAL_UPDATED_AT, new Date().toISOString());
    }
  }, [books, safeSetStorage]);
  useEffect(() => {
    safeSetStorage(STORAGE_KEYS.LOANS, JSON.stringify(loans));
    if (hasHydratedFromServerRef.current) {
      safeSetStorage(STORAGE_KEYS.LOCAL_UPDATED_AT, new Date().toISOString());
    }
  }, [loans, safeSetStorage]);
  useEffect(() => {
    safeSetStorage(STORAGE_KEYS.MEMBERS, JSON.stringify(members));
    if (hasHydratedFromServerRef.current) {
      safeSetStorage(STORAGE_KEYS.LOCAL_UPDATED_AT, new Date().toISOString());
    }
  }, [members, safeSetStorage]);
  useEffect(() => {
    safeSetStorage(STORAGE_KEYS.USERS, JSON.stringify(users));
  }, [users, safeSetStorage]);
  useEffect(() => {
    safeSetStorage(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
    if (hasHydratedFromServerRef.current) {
      safeSetStorage(STORAGE_KEYS.LOCAL_UPDATED_AT, new Date().toISOString());
    }
  }, [settings, safeSetStorage]);
  useEffect(() => {
    safeSetStorage(STORAGE_KEYS.NOTES, JSON.stringify(notes));
    if (hasHydratedFromServerRef.current) {
      safeSetStorage(STORAGE_KEYS.LOCAL_UPDATED_AT, new Date().toISOString());
    }
  }, [notes, safeSetStorage]);
  useEffect(() => {
    if (currentUser) {
      safeSetStorage(STORAGE_KEYS.CURRENT_USER_ID, currentUser.id);
    }
  }, [currentUser, safeSetStorage]);

  // Initial Online Sync with Express Backend (/api/library/state)
  useEffect(() => {
    let active = true;
    const hydrateOnline = async () => {
      try {
        const res = await fetch('/api/library/state');
        if (!res.ok) return;
        const data = await res.json();
        if (!active) return;

        const localUpdatedRaw = localStorage.getItem(STORAGE_KEYS.LOCAL_UPDATED_AT);
        const localUpdatedMs = localUpdatedRaw ? Date.parse(localUpdatedRaw) : 0;
        const serverUpdatedMs = data?.updatedAt ? Date.parse(data.updatedAt) : 0;

        if (data?.initialized) {
          const shouldPushLocalInstead =
            localUpdatedMs > 0 &&
            !isNaN(localUpdatedMs) &&
            (isNaN(serverUpdatedMs) || localUpdatedMs > serverUpdatedMs + 1500);

          if (shouldPushLocalInstead) {
            await syncSnapshotToServer({ books, loans, members, notes, settings });
          } else {
            if (Array.isArray(data.books)) setBooks(data.books);
            if (Array.isArray(data.loans)) setLoans(data.loans);
            if (Array.isArray(data.members)) setMembers(data.members);
            if (Array.isArray(data.notes)) setNotes(data.notes);
            if (data.settings) setSettings(normalizeLibrarySettings(data.settings));
            if (data.updatedAt) safeSetStorage(STORAGE_KEYS.LOCAL_UPDATED_AT, data.updatedAt);
          }
        } else {
          await syncSnapshotToServer({ books, loans, members, notes, settings });
        }
      } catch {
        // Offline / standalone PWA fallback
      } finally {
        hasHydratedFromServerRef.current = true;
      }
    };
    void hydrateOnline();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Debounced Server Sync on Collection / Member / Settings / Notes changes
  useEffect(() => {
    if (!hasHydratedFromServerRef.current) return;
    const timer = setTimeout(() => {
      void syncSnapshotToServer({ books, loans, members, notes, settings });
    }, 900);
    return () => clearTimeout(timer);
  }, [books, loans, members, notes, settings, syncSnapshotToServer]);

  // Badge counts
  const totalBagBooks = useMemo(
    () => borrowBag.reduce((sum, item) => sum + item.quantity, 0),
    [borrowBag]
  );

  const overdueCount = useMemo(() => {
    const nowIso = new Date(minuteTick).toISOString();
    return loans.filter((l) => l.status === 'dipinjam' && calculateOverdueDays(l.dueDate, nowIso) > 0).length;
  }, [loans, minuteTick]);

  const outOfStockCount = useMemo(
    () => books.filter((b) => b.availableCopies <= 0).length,
    [books]
  );

  const hasSampleData = useMemo(
    () => hasSampleRecords({ books, members, loans, notes }),
    [books, members, loans, notes]
  );

  // Borrow Bag Operations
  const handleAddToBag = useCallback((book: Book) => {
    setBorrowBag((prev) => {
      const existing = prev.find((item) => item.book.id === book.id);
      if (existing) {
        if (existing.quantity >= book.availableCopies) return prev;
        return prev.map((item) =>
          item.book.id === book.id ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      return [...prev, { book, quantity: 1 }];
    });
  }, []);

  const handleUpdateBagQuantity = (bookId: string, qty: number) => {
    if (qty <= 0) {
      handleRemoveFromBag(bookId);
      return;
    }
    const target = books.find((b) => b.id === bookId);
    if (target && qty > target.availableCopies) return;
    setBorrowBag((prev) =>
      prev.map((item) => (item.book.id === bookId ? { ...item, quantity: qty } : item))
    );
  };

  const handleRemoveFromBag = (bookId: string) => {
    setBorrowBag((prev) => prev.filter((item) => item.book.id !== bookId));
  };

  const handleClearBag = () => setBorrowBag([]);

  // Global Keyboard Shortcuts (F2: Scanner, F8: Borrow Form, USB ISBN Scanner)
  useEffect(() => {
    let buffer = '';
    let lastKeyTime = Date.now();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F2') {
        e.preventDefault();
        setIsScannerOpen((prev) => !prev);
        return;
      }

      if (e.key === 'F8' && borrowBag.length > 0 && activeTab === 'catalog') {
        e.preventDefault();
        setIsBorrowModalOpen(true);
        return;
      }

      const target = e.target as HTMLElement;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;

      const now = Date.now();
      if (now - lastKeyTime > 100) buffer = '';
      lastKeyTime = now;

      if (e.key === 'Enter') {
        if (buffer.length >= 3) {
          const matched = books.find(
            (b) =>
              b.isbn.toLowerCase() === buffer.toLowerCase() ||
              b.shelfCode.toLowerCase() === buffer.toLowerCase()
          );
          if (matched && matched.availableCopies > 0) {
            playBeepSound();
            handleAddToBag(matched);
          }
          buffer = '';
        }
      } else if (e.key.length === 1) {
        buffer += e.key;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [books, borrowBag.length, activeTab, handleAddToBag]);

  // Loan Operations
  const handleConfirmBorrow = (payload: BorrowConfirmPayload) => {
    const now = new Date();
    const borrowedAt = now.toISOString();
    const dueDate = calculateDueDate(borrowedAt, payload.durationDays);
    const totalBooks = borrowBag.reduce((sum, item) => sum + item.quantity, 0);

    const newLoan: LoanRecord = {
      id: generateLoanId(now),
      borrowedAt,
      dateFormatted: now.toLocaleDateString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }),
      dueDate,
      librarianId: currentUser.id,
      librarianName: currentUser.name,
      borrowerName: payload.borrowerName,
      borrowerClass: payload.borrowerClass,
      borrowerPhone: payload.borrowerPhone,
      memberId: payload.memberId,
      deliveryMethod: payload.deliveryMethod,
      durationDays: payload.durationDays,
      extensionsCount: 0,
      loanNote: payload.loanNote,
      items: borrowBag.map((it) => ({
        bookId: it.book.id,
        title: it.book.title,
        author: it.book.author,
        isbn: it.book.isbn,
        shelfCode: it.book.shelfCode,
        quantity: it.quantity,
        note: it.note,
      })),
      totalBooks,
      lateDays: 0,
      fineAmount: 0,
      status: 'dipinjam',
    };

    setLoans((prev) => [newLoan, ...prev]);
    setBooks((prev) =>
      prev.map((b) => {
        const bagItem = borrowBag.find((it) => it.book.id === b.id);
        if (!bagItem) return b;
        return {
          ...b,
          availableCopies: Math.max(0, b.availableCopies - bagItem.quantity),
        };
      })
    );
    setCurrentSlipLoan(newLoan);
    setBorrowBag([]);

    void fetch('/api/loans', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ loan: newLoan }),
    }).catch(() => {});
  };

  const handleReturnLoan = (loanId: string) => {
    const target = loans.find((l) => l.id === loanId);
    if (!target || target.status !== 'dipinjam') return;

    const returnedAt = new Date().toISOString();
    const fineInfo = calculateLateFine(target.dueDate, returnedAt, settings.finePerDay);

    setLoans((prev) =>
      prev.map((l) =>
        l.id === loanId
          ? {
              ...l,
              status: 'dikembalikan',
              returnedAt,
              lateDays: fineInfo.lateDays,
              fineAmount: fineInfo.fineAmount,
            }
          : l
      )
    );

    setBooks((prev) =>
      prev.map((b) => {
        const item = target.items.find((it) => it.bookId === b.id);
        if (!item) return b;
        return {
          ...b,
          availableCopies: Math.min(b.totalCopies, b.availableCopies + item.quantity),
        };
      })
    );

    void fetch(`/api/loans/${encodeURIComponent(loanId)}/return`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ finePerDay: settings.finePerDay }),
    }).catch(() => {});
  };

  const handleExtendLoan = (loanId: string) => {
    const target = loans.find((l) => l.id === loanId);
    if (!target) return;
    try {
      const updated = extendLoanRecord(target, 7, settings.maxExtensions ?? 2);
      setLoans((prev) => prev.map((l) => (l.id === loanId ? updated : l)));

      void fetch(`/api/loans/${encodeURIComponent(loanId)}/extend`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ extraDays: 7, maxExtensions: settings.maxExtensions ?? 2 }),
      }).catch(() => {});
    } catch (err: unknown) {
      const error = err as Error;
      showAppToast('error', error.message || 'Pinjaman tidak dapat diperpanjang.');
    }
  };

  const handleCancelLoan = (loanId: string, reason: string) => {
    const target = loans.find((l) => l.id === loanId);
    if (!target || target.status !== 'dipinjam') return;

    setLoans((prev) =>
      prev.map((l) => (l.id === loanId ? { ...l, status: 'dibatalkan', cancelReason: reason } : l))
    );
    setBooks((prev) =>
      prev.map((b) => {
        const item = target.items.find((it) => it.bookId === b.id);
        if (!item) return b;
        return {
          ...b,
          availableCopies: Math.min(b.totalCopies, b.availableCopies + item.quantity),
        };
      })
    );

    void fetch(`/api/loans/${encodeURIComponent(loanId)}/cancel`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason }),
    }).catch(() => {});
  };

  const handleDeleteLoan = (loanId: string, restoreCopies: boolean) => {
    const target = loans.find((l) => l.id === loanId);
    if (!target) return;

    if (restoreCopies && target.status === 'dipinjam') {
      setBooks((prev) =>
        prev.map((b) => {
          const item = target.items.find((it) => it.bookId === b.id);
          if (!item) return b;
          return {
            ...b,
            availableCopies: Math.min(b.totalCopies, b.availableCopies + item.quantity),
          };
        })
      );
    }

    setLoans((prev) => prev.filter((l) => l.id !== loanId));
    if (currentSlipLoan?.id === loanId) {
      setIsSlipModalOpen(false);
      setCurrentSlipLoan(null);
    }

    void fetch(`/api/loans/${encodeURIComponent(loanId)}?restoreCopies=${restoreCopies ? 'true' : 'false'}`, {
      method: 'DELETE',
    }).catch(() => {});
  };

  // User Auth Handlers
  const handleUpdateUser = (updatedUser: User) => {
    setUsers((prev) => {
      const exists = prev.some((u) => u.id === updatedUser.id);
      return exists ? prev.map((u) => (u.id === updatedUser.id ? updatedUser : u)) : [...prev, updatedUser];
    });
    if (currentUser.id === updatedUser.id) {
      setCurrentUser(updatedUser);
    }
  };

  const handleRegisterUser = (newUser: User) => {
    setUsers((prev) => [...prev, newUser]);
    setCurrentUser(newUser);
  };

  // Backup Payload
  const backupPayload: LibraryBackupData = useMemo(
    () => ({
      version: '3.0.0',
      timestamp: new Date().toISOString(),
      exportedBy: currentUser.name,
      books,
      loans,
      members,
      settings,
      users,
      notes,
    }),
    [currentUser.name, books, loans, members, settings, users, notes]
  );

  useEffect(() => {
    if (settings?.enableAutoBackup === false) return;
    const timer = setTimeout(() => {
      runAutomatedDailyBackup(backupPayload);
    }, 1200);
    return () => clearTimeout(timer);
  }, [backupPayload, settings?.enableAutoBackup]);

  // Idle Prefetch
  useEffect(() => {
    const timer = setTimeout(() => {
      void import('./components/loans/BorrowModal');
      void import('./components/loans/LoanSlipModal');
      void import('./components/loans/LoanHistory');
      void import('./components/books/BookManager');
      void import('./components/members/MemberNotesManager');
      void import('./components/reports/LibraryReport');
      void import('./components/settings/SettingsBackupManager');
    }, 900);
    return () => clearTimeout(timer);
  }, []);

  const handleRestoreBackup = (restored: LibraryBackupData) => {
    const nextBooks = restored.books || DEFAULT_BOOKS;
    const nextLoans = restored.loans || DEFAULT_LOANS;
    const nextMembers = restored.members || DEFAULT_MEMBERS;
    const nextNotes = restored.notes || DEFAULT_NOTES;
    const nextSettings = normalizeLibrarySettings(restored.settings);
    const nextUsers = restored.users && restored.users.length > 0 ? restored.users : users;

    setBooks(nextBooks);
    setLoans(nextLoans);
    setMembers(nextMembers);
    setSettings(nextSettings);
    setUsers(nextUsers);
    setNotes(nextNotes);
    setBorrowBag([]);
    setIsSlipModalOpen(false);
    setCurrentSlipLoan(null);
    setCurrentUser((prev) => nextUsers.find((u) => u.id === prev.id) || nextUsers[0] || DEFAULT_USERS[0]);

    void syncSnapshotToServer({
      books: nextBooks,
      loans: nextLoans,
      members: nextMembers,
      notes: nextNotes,
      settings: nextSettings,
    });
  };

  const handleResetFactoryData = () => {
    setBooks(DEFAULT_BOOKS);
    setLoans(DEFAULT_LOANS);
    setMembers(DEFAULT_MEMBERS);
    setNotes(DEFAULT_NOTES);
    setSettings(DEFAULT_SETTINGS);
    setBorrowBag([]);
    setIsSlipModalOpen(false);
    setCurrentSlipLoan(null);

    void syncSnapshotToServer({
      books: DEFAULT_BOOKS,
      loans: DEFAULT_LOANS,
      members: DEFAULT_MEMBERS,
      notes: DEFAULT_NOTES,
      settings: DEFAULT_SETTINGS,
    });
  };

  const handleLoadSampleData = () => {
    const sample = createSampleDataset(new Date(), settings.finePerDay, currentUser.name);
    const merged = mergeSampleDataset({ books, members, loans, notes }, sample);
    setBooks(merged.books);
    setMembers(merged.members);
    setLoans(merged.loans);
    setNotes(merged.notes);
    setBorrowBag((prev) => prev.filter((item) => !isSampleId(item.book.id)));
    void syncSnapshotToServer({
      books: merged.books,
      loans: merged.loans,
      members: merged.members,
      notes: merged.notes,
      settings,
    });
    showAppToast('success', 'Data contoh berhasil dimuat (6 buku, 4 anggota, 5 riwayat pinjaman).');
  };

  const handleRemoveSampleData = () => {
    const cleaned = removeSampleDataset({ books, members, loans, notes });
    setBooks(cleaned.books);
    setMembers(cleaned.members);
    setLoans(cleaned.loans);
    setNotes(cleaned.notes);
    setBorrowBag((prev) => prev.filter((item) => !isSampleId(item.book.id)));
    if (currentSlipLoan && isSampleId(currentSlipLoan.id)) {
      setIsSlipModalOpen(false);
      setCurrentSlipLoan(null);
    }
    void syncSnapshotToServer({
      books: cleaned.books,
      loans: cleaned.loans,
      members: cleaned.members,
      notes: cleaned.notes,
      settings,
    });
    showAppToast('success', 'Seluruh data contoh berhasil dihapus.');
  };

  return (
    <>
      <SplashScreen
        onFinish={() => setIsAppLoading(false)}
        libraryName={settings.libraryName}
        logoImage={settings.logoImage}
        splashStyle={settings.splashStyle || 'default'}
        splashBackground={settings.splashBackground}
        splashSubtitle={settings.splashSubtitle || 'SMA Negeri 1 Karangmojo'}
        enabled={settings.enableSplashScreen !== false}
        previewNonce={splashPreviewNonce}
      />

      <div
        className={`flex flex-col h-[100dvh] w-screen overflow-hidden bg-[#F8FAFC] dark:bg-[#0B1120] text-slate-900 dark:text-slate-100 font-sans select-none transition-opacity duration-200 ${
          isAppLoading ? 'opacity-95' : 'opacity-100'
        } ${isLocked ? 'filter blur-md opacity-50 pointer-events-none select-none' : ''}`}
      >
        <Navbar
          settings={settings}
          activeLibrarian={currentUser}
          onOpenScanner={() => setIsScannerOpen(true)}
          onSwitchLibrarian={() => {
            setIsLocked(false);
            setIsAuthModalOpen(true);
          }}
          onLockApp={() => {
            setIsLocked(true);
            setIsAuthModalOpen(true);
          }}
          isDark={isDark}
          onToggleTheme={() => setIsDark(!isDark)}
        />

        <div className="flex-1 flex overflow-hidden relative">
          <Sidebar
            activeTab={activeTab}
            onSelectTab={(tab) => {
              if (tab !== activeTab) {
                playTapSound();
                setActiveTab(tab);
              }
            }}
            bagCount={totalBagBooks}
            overdueCount={overdueCount}
            outOfStockCount={outOfStockCount}
          />

          <main className="flex-1 flex flex-col h-full overflow-hidden min-w-0">
            <div
              key={activeTab}
              className="flex-1 flex flex-col h-full overflow-hidden min-w-0 animate-tab-enter"
            >
              {activeTab === 'catalog' && (
                <BookCatalog
                  books={books}
                  bag={borrowBag}
                  settings={settings}
                  onAddToBag={handleAddToBag}
                  onUpdateBagQuantity={handleUpdateBagQuantity}
                  onRemoveFromBag={handleRemoveFromBag}
                  onClearBag={handleClearBag}
                  onOpenScanner={() => setIsScannerOpen(true)}
                  onProceedBorrow={() => setIsBorrowModalOpen(true)}
                  onNavigateToBooks={() => setActiveTab('books')}
                  onLoadSampleData={handleLoadSampleData}
                />
              )}

              {activeTab !== 'catalog' && (
                <Suspense
                  fallback={
                    <div className="flex-1 flex items-center justify-center bg-[#F8FAFC] dark:bg-[#0B1120]">
                      <LoadingSpinner size="md" text="Membuka halaman..." />
                    </div>
                  }
                >
                  {activeTab === 'loans' && (
                    <LoanHistory
                      loans={loans}
                      currentUser={currentUser}
                      settings={settings}
                      onOpenSlip={(loan) => {
                        setCurrentSlipLoan(loan);
                        setIsSlipModalOpen(true);
                      }}
                      onReturnLoan={handleReturnLoan}
                      onExtendLoan={handleExtendLoan}
                      onCancelLoan={handleCancelLoan}
                      onDeleteLoan={handleDeleteLoan}
                    />
                  )}

                  {activeTab === 'books' && (
                    <BookManager
                      books={books}
                      onAddBook={(bk) => {
                        setBooks((prev) => [bk, ...prev]);
                        showAppToast('success', `Buku "${bk.title}" berhasil ditambahkan.`);
                      }}
                      onUpdateBook={(bk) => {
                        setBooks((prev) => prev.map((item) => (item.id === bk.id ? bk : item)));
                        showAppToast('success', `Perubahan "${bk.title}" berhasil disimpan.`);
                      }}
                      onDeleteBook={(id) => {
                        setBooks((prev) => prev.filter((item) => item.id !== id));
                        setBorrowBag((prev) => prev.filter((item) => item.book.id !== id));
                        showAppToast('success', 'Buku berhasil dihapus dari koleksi.');
                      }}
                      onLoadSampleData={handleLoadSampleData}
                    />
                  )}

                  {activeTab === 'members' && (
                    <MemberNotesManager
                      members={members}
                      loans={loans}
                      notes={notes}
                      currentUser={currentUser}
                      onAddMember={(mem) => {
                        setMembers((prev) => [mem, ...prev]);
                        showAppToast('success', `Anggota "${mem.name}" berhasil disimpan.`);
                      }}
                      onUpdateMember={(mem) => {
                        setMembers((prev) => prev.map((item) => (item.id === mem.id ? mem : item)));
                        showAppToast('success', `Data anggota "${mem.name}" berhasil diperbarui.`);
                      }}
                      onDeleteMember={(id) => {
                        setMembers((prev) => prev.filter((item) => item.id !== id));
                        showAppToast('success', 'Data anggota berhasil dihapus.');
                      }}
                      onAddNote={(note) => {
                        setNotes((prev) => [note, ...prev]);
                        showAppToast('success', 'Catatan perpustakaan berhasil disimpan.');
                      }}
                      onDeleteNote={(id) => {
                        setNotes((prev) => prev.filter((n) => n.id !== id));
                        showAppToast('success', 'Catatan berhasil dihapus.');
                      }}
                    />
                  )}

                  {activeTab === 'reports' && <LibraryReport loans={loans} books={books} />}

                  {activeTab === 'settings' && (
                    <SettingsBackupManager
                      backupData={backupPayload}
                      currentUser={currentUser}
                      hasSampleData={hasSampleData}
                      onLoadSampleData={handleLoadSampleData}
                      onRemoveSampleData={handleRemoveSampleData}
                      onRestoreBackup={(restored) => {
                        handleRestoreBackup(restored);
                        showAppToast('success', 'Data cadangan berhasil dipulihkan.');
                      }}
                      onUpdateSettings={(nextSettings) => {
                        const normalized = normalizeLibrarySettings(nextSettings);
                        setSettings(normalized);
                        showAppToast('success', 'Pengaturan perpustakaan berhasil disimpan.');
                      }}
                      onResetFactoryData={() => {
                        handleResetFactoryData();
                        showAppToast('success', 'Data perpustakaan dikembalikan ke pengaturan awal.');
                      }}
                      onUpdateUser={(u) => {
                        handleUpdateUser(u);
                        showAppToast('success', 'Pengaturan keamanan akun berhasil disimpan.');
                      }}
                      onOpenApkGuide={() => setIsApkGuideOpen(true)}
                      onPreviewSplash={(previewSettings) => {
                        setSettings(normalizeLibrarySettings(previewSettings));
                        setIsAppLoading(true);
                        setSplashPreviewNonce((n) => n + 1);
                      }}
                    />
                  )}
                </Suspense>
              )}
            </div>
          </main>
        </div>
      </div>

      {/* Supporting Modals */}
      <Suspense fallback={null}>
        {isScannerOpen && (
          <IsbnScannerModal
            isOpen={isScannerOpen}
            onClose={() => setIsScannerOpen(false)}
            books={books}
            onScanBook={(book) => {
              playBeepSound();
              handleAddToBag(book);
            }}
          />
        )}

        {isBorrowModalOpen && (
          <BorrowModal
            isOpen={isBorrowModalOpen}
            onClose={() => setIsBorrowModalOpen(false)}
            bag={borrowBag}
            members={members}
            settings={settings}
            onRemoveFromBag={handleRemoveFromBag}
            onUpdateBagQuantity={handleUpdateBagQuantity}
            onConfirmBorrow={handleConfirmBorrow}
            onOpenSlip={() => {
              setIsBorrowModalOpen(false);
              setIsSlipModalOpen(true);
            }}
          />
        )}

        {isSlipModalOpen && (
          <LoanSlipModal
            isOpen={isSlipModalOpen}
            onClose={() => {
              setIsSlipModalOpen(false);
              setCurrentSlipLoan(null);
            }}
            loan={currentSlipLoan}
            settings={settings}
            currentUser={currentUser}
            onDeleteLoan={handleDeleteLoan}
          />
        )}

        {isApkGuideOpen && (
          <ApkGuideModal isOpen={isApkGuideOpen} onClose={() => setIsApkGuideOpen(false)} />
        )}
      </Suspense>

      <AuthModal
        isOpen={(isLocked || isAuthModalOpen) && !isAppLoading}
        isLockedMode={isLocked}
        onClose={() => {
          if (!isLocked) {
            setIsAuthModalOpen(false);
          }
        }}
        users={users}
        currentUser={currentUser}
        settings={settings}
        onLoginSuccess={(user) => {
          setCurrentUser(user);
          setIsLocked(false);
          setIsAuthModalOpen(false);
        }}
        onRegisterUser={handleRegisterUser}
        onResetPasswordSuccess={handleUpdateUser}
      />

      {/* Global Floating Save / Status Notification Toast */}
      {appToast && (
        <div
          key={appToast.id}
          role="status"
          aria-live="polite"
          data-toast="true"
          className="fixed bottom-20 md:bottom-5 right-4 sm:right-6 z-[60] max-w-[calc(100vw-2rem)] sm:max-w-sm px-3.5 py-2.5 rounded-lg border bg-white dark:bg-[#111827] text-slate-900 dark:text-slate-100 border-[#E2E8F0] dark:border-[#1E293B] shadow-md flex items-center gap-2.5 text-xs font-medium animate-toast-enter"
        >
          {appToast.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-[#DC2626] shrink-0" />
          )}
          <span className="leading-snug">{appToast.message}</span>
          <button
            type="button"
            onClick={() => setAppToast(null)}
            className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1E293B] cursor-pointer shrink-0"
            aria-label="Tutup notifikasi"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </>
  );
}