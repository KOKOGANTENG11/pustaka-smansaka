import type {
  Book,
  LibraryBackupData,
  LibrarySettings,
  LoanRecord,
  Member,
  OperationalNote,
  User,
} from '../types/index.ts';
import { DEFAULT_SETTINGS } from '../data/initialData.ts';
import { formatDateIndo } from './library.ts';

export const AUTO_BACKUP_STORAGE_KEY = 'library_auto_backup_snapshots_v1';
export const LAST_AUTO_BACKUP_DATE_KEY = 'library_last_auto_backup_date_v1';

export interface AutoBackupSnapshot {
  id: string;
  timestamp: string;
  dateKey: string;
  booksCount: number;
  loansCount: number;
  activeLoansCount: number;
  data: LibraryBackupData;
}

export function getJakartaDateKey(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

export function normalizeLibrarySettings(raw?: Partial<LibrarySettings> | null): LibrarySettings {
  const merged = {
    ...DEFAULT_SETTINGS,
    ...(raw && typeof raw === 'object' ? raw : {}),
  };
  return {
    ...merged,
    defaultLoanDays: Math.max(1, Math.min(60, Math.floor(Number(merged.defaultLoanDays) || DEFAULT_SETTINGS.defaultLoanDays))),
    maxBooksPerLoan: Math.max(1, Math.min(20, Math.floor(Number(merged.maxBooksPerLoan) || DEFAULT_SETTINGS.maxBooksPerLoan))),
    maxExtensions: Math.max(0, Math.min(10, Math.floor(Number(merged.maxExtensions ?? DEFAULT_SETTINGS.maxExtensions)))),
    finePerDay: Math.max(0, Math.floor(Number(merged.finePerDay) || 0)),
    splashStyle: merged.splashStyle === 'custom' ? 'custom' : 'default',
    splashBackground: ['vice-sunset', 'neon-midnight'].includes(String(merged.splashBackground || '')) ? '' : merged.splashBackground,
  };
}

/**
 * Validates and migrates a parsed JSON object against LibraryBackupData schema
 * (supports current v3.0.0 as well as legacy v1/v2 backup schemas).
 */
export function validateBackupPayload(parsed: unknown): {
  valid: boolean;
  error?: string;
  data?: LibraryBackupData;
} {
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { valid: false, error: 'File tidak berisi objek JSON cadangan yang valid.' };
  }

  const obj = parsed as Record<string, unknown>;
  if (Object.keys(obj).length === 0) {
    return { valid: false, error: 'Berkas JSON cadangan kosong.' };
  }

  // Require at least version or recognizable library payload fields
  const hasVersion = typeof obj.version === 'string' || typeof obj.version === 'number';
  const hasCoreArrays = Array.isArray(obj.books) && Array.isArray(obj.loans);
  if (!hasVersion && !hasCoreArrays) {
    return { valid: false, error: 'Format berkas tidak dikenali sebagai cadangan Pustaka SMANSAKA.' };
  }

  if (!Array.isArray(obj.books)) {
    return { valid: false, error: 'Data koleksi buku (books) tidak ditemukan atau rusak.' };
  }

  if (!Array.isArray(obj.loans)) {
    return { valid: false, error: 'Data peminjaman (loans) tidak ditemukan atau rusak.' };
  }

  // Validate individual books
  const normalizedBooks: Book[] = [];
  for (let i = 0; i < obj.books.length; i++) {
    const rawBook = obj.books[i];
    if (!rawBook || typeof rawBook !== 'object') {
      return { valid: false, error: `Data buku ke-${i + 1} rusak atau bukan objek.` };
    }
    const b = rawBook as Record<string, unknown>;
    if (typeof b.id !== 'string' || !b.id.trim() || typeof b.title !== 'string' || !b.title.trim()) {
      return { valid: false, error: `Data buku ke-${i + 1} tidak memiliki ID atau judul yang valid.` };
    }
    const totalCopies = Math.max(1, Math.floor(Number(b.totalCopies) || 1));
    const availableCopies = Math.max(0, Math.min(totalCopies, Math.floor(Number(b.availableCopies ?? totalCopies))));
    normalizedBooks.push({
      id: b.id,
      title: b.title.trim(),
      author: typeof b.author === 'string' && b.author.trim() ? b.author.trim() : 'Anonim',
      publisher: typeof b.publisher === 'string' && b.publisher.trim() ? b.publisher.trim() : 'Penerbit Sekolah',
      year: Math.floor(Number(b.year) || new Date().getFullYear()),
      category: typeof b.category === 'string' && b.category.trim() ? b.category.trim() : 'Referensi & Umum',
      isbn: typeof b.isbn === 'string' ? b.isbn.trim() : String(b.isbn || ''),
      shelfCode: typeof b.shelfCode === 'string' && b.shelfCode.trim() ? b.shelfCode.trim() : 'Rak A-01',
      totalCopies,
      availableCopies,
      pages: typeof b.pages === 'number' && b.pages > 0 ? Math.floor(b.pages) : undefined,
      synopsis: typeof b.synopsis === 'string' ? b.synopsis : undefined,
      coverImage: typeof b.coverImage === 'string' ? b.coverImage : undefined,
      coverColor: typeof b.coverColor === 'string' ? b.coverColor : undefined,
    });
  }

  // Validate individual loans
  const normalizedLoans: LoanRecord[] = [];
  for (let i = 0; i < obj.loans.length; i++) {
    const rawLoan = obj.loans[i];
    if (!rawLoan || typeof rawLoan !== 'object') {
      return { valid: false, error: `Catatan pinjaman ke-${i + 1} rusak atau bukan objek.` };
    }
    const l = rawLoan as Record<string, unknown>;
    if (typeof l.id !== 'string' || !l.id.trim() || !Array.isArray(l.items)) {
      return { valid: false, error: `Catatan pinjaman ke-${i + 1} tidak memiliki ID atau daftar buku.` };
    }
    const status =
      l.status === 'dipinjam' || l.status === 'dikembalikan' || l.status === 'dibatalkan'
        ? l.status
        : 'dipinjam';
    normalizedLoans.push({
      ...(rawLoan as LoanRecord),
      status,
      durationDays: Math.max(1, Math.floor(Number(l.durationDays) || 7)),
      extensionsCount: Math.max(0, Math.floor(Number(l.extensionsCount) || 0)),
      lateDays: Math.max(0, Math.floor(Number(l.lateDays) || 0)),
      fineAmount: Math.max(0, Math.floor(Number(l.fineAmount) || 0)),
      totalBooks: Math.max(0, Math.floor(Number(l.totalBooks) || l.items.length)),
    });
  }

  // Optional / legacy arrays (default safely to [] if omitted in older backups)
  const rawMembers = obj.members === undefined ? [] : obj.members;
  if (!Array.isArray(rawMembers)) {
    return { valid: false, error: 'Data anggota (members) rusak atau bukan daftar.' };
  }
  const normalizedMembers = rawMembers.filter(
    (m): m is Member =>
      Boolean(m && typeof m === 'object' && typeof (m as Member).id === 'string' && typeof (m as Member).name === 'string')
  );

  const rawNotes = obj.notes === undefined ? [] : obj.notes;
  if (!Array.isArray(rawNotes)) {
    return { valid: false, error: 'Data catatan (notes) rusak atau bukan daftar.' };
  }
  const normalizedNotes = rawNotes.filter(
    (n): n is OperationalNote =>
      Boolean(n && typeof n === 'object' && typeof (n as OperationalNote).id === 'string' && typeof (n as OperationalNote).title === 'string')
  );

  const rawUsers = obj.users === undefined ? [] : obj.users;
  if (!Array.isArray(rawUsers)) {
    return { valid: false, error: 'Data akun petugas (users) rusak atau bukan daftar.' };
  }
  const normalizedUsers = rawUsers.filter(
    (u): u is User =>
      Boolean(u && typeof u === 'object' && typeof (u as User).id === 'string' && typeof (u as User).username === 'string')
  );

  if (obj.settings !== undefined && (!obj.settings || typeof obj.settings !== 'object' || Array.isArray(obj.settings))) {
    return { valid: false, error: 'Data pengaturan perpustakaan (settings) rusak.' };
  }

  const normalizedData: LibraryBackupData = {
    version: typeof obj.version === 'string' ? obj.version : String(obj.version || '2.0.0'),
    timestamp: typeof obj.timestamp === 'string' ? obj.timestamp : new Date().toISOString(),
    exportedBy: typeof obj.exportedBy === 'string' ? obj.exportedBy : 'Admin Perpustakaan',
    books: normalizedBooks,
    loans: normalizedLoans,
    members: normalizedMembers,
    settings: normalizeLibrarySettings((obj.settings as Partial<LibrarySettings> | undefined) || {}),
    users: normalizedUsers,
    notes: normalizedNotes,
  };

  return {
    valid: true,
    data: normalizedData,
  };
}

/**
 * Creates an automated daily backup snapshot if not already created today (Asia/Jakarta)
 */
export function runAutomatedDailyBackup(
  backupData: LibraryBackupData
): { created: boolean; snapshot?: AutoBackupSnapshot } {
  if (typeof window === 'undefined') return { created: false };

  const todayKey = getJakartaDateKey();
  const lastBackupDate = localStorage.getItem(LAST_AUTO_BACKUP_DATE_KEY);

  if (lastBackupDate === todayKey) {
    return { created: false };
  }

  const activeLoansCount = backupData.loans.filter((l) => l.status === 'dipinjam').length;

  const snapshot: AutoBackupSnapshot = {
    id: `auto-${Date.now()}`,
    timestamp: new Date().toISOString(),
    dateKey: todayKey,
    booksCount: backupData.books.length,
    loansCount: backupData.loans.length,
    activeLoansCount,
    data: backupData,
  };

  try {
    const existingSnapshots = getAutoBackupSnapshots();
    const updated = [snapshot, ...existingSnapshots.filter((s) => s.dateKey !== todayKey)].slice(0, 14);
    localStorage.setItem(AUTO_BACKUP_STORAGE_KEY, JSON.stringify(updated));
    localStorage.setItem(LAST_AUTO_BACKUP_DATE_KEY, todayKey);
    return { created: true, snapshot };
  } catch {
    return { created: false };
  }
}

export function getAutoBackupSnapshots(): AutoBackupSnapshot[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(AUTO_BACKUP_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

const escapeCSV = (val: unknown) => {
  if (val === null || val === undefined) return '""';
  const str = String(val).replace(/"/g, '""');
  return `"${str}"`;
};

/**
 * Generates CSV report of loan records
 */
export function generateLoansCSV(loans: LoanRecord[]): string {
  const headers = [
    'ID Pinjam',
    'Tanggal Pinjam',
    'Jatuh Tempo',
    'Tanggal Kembali',
    'Peminjam',
    'Kelas / Peran',
    'Metode',
    'Jumlah Buku',
    'Judul Buku',
    'Status',
    'Denda (Rp)',
    'Catatan',
  ];

  const rows = loans.map((l) => [
    escapeCSV(l.id),
    escapeCSV(formatDateIndo(l.borrowedAt)),
    escapeCSV(formatDateIndo(l.dueDate)),
    escapeCSV(l.returnedAt ? formatDateIndo(l.returnedAt) : '-'),
    escapeCSV(l.borrowerName),
    escapeCSV(l.borrowerClass || '-'),
    escapeCSV(l.deliveryMethod),
    escapeCSV(l.totalBooks),
    escapeCSV(l.items.map((it) => `${it.title} (${it.quantity}x)`).join('; ')),
    escapeCSV(l.status.toUpperCase()),
    escapeCSV(l.fineAmount || 0),
    escapeCSV(l.loanNote || '-'),
  ]);

  return [headers.join(','), ...rows.map((r) => r.join(','))].join('\r\n');
}

/**
 * Generates CSV report of library book inventory
 */
export function generateBooksCSV(books: Book[]): string {
  const headers = [
    'ISBN / Barcode',
    'Judul Buku',
    'Pengarang',
    'Penerbit',
    'Tahun',
    'Kategori',
    'Lokasi Rak',
    'Total Eksemplar',
    'Tersedia',
    'Status',
  ];

  const rows = books.map((b) => {
    const status = b.availableCopies <= 0 ? 'HABIS DIPINJAM' : 'TERSEDIA';
    return [
      escapeCSV(b.isbn),
      escapeCSV(b.title),
      escapeCSV(b.author),
      escapeCSV(b.publisher),
      escapeCSV(b.year),
      escapeCSV(b.category),
      escapeCSV(b.shelfCode),
      escapeCSV(b.totalCopies),
      escapeCSV(b.availableCopies),
      escapeCSV(status),
    ];
  });

  return [headers.join(','), ...rows.map((r) => r.join(','))].join('\r\n');
}

export function triggerDownload(content: string, filename: string, mimeType: string = 'application/json') {
  if (typeof window === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
