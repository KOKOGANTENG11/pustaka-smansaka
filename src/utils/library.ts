import type { Book, BorrowBagItem, LoanRecord } from '../types/index.ts';

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const JAKARTA_TIMEZONE = 'Asia/Jakarta';
const JAKARTA_OFFSET_MS = 7 * 60 * 60 * 1000;

function getJakartaDateParts(date: Date): { year: number; month: number; day: number } {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: JAKARTA_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const formatted = formatter.format(date); // YYYY-MM-DD
  const [yearStr, monthStr, dayStr] = formatted.split('-');
  return {
    year: Number(yearStr),
    month: Number(monthStr),
    day: Number(dayStr),
  };
}

/**
 * Generates a unique library loan slip ID (e.g. PJM-20261123-4821)
 */
export function generateLoanId(now: Date = new Date()): string {
  const { year, month, day } = getJakartaDateParts(now);
  const yyyy = String(year);
  const mm = String(month).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  const random = Math.floor(1000 + Math.random() * 9000);
  return `PJM-${yyyy}${mm}${dd}-${random}`;
}

/**
 * Calculates ISO due date in Asia/Jakarta by adding durationDays (minimum 1 day)
 * and setting expiration to 23:59:59.999 WIB (16:59:59.999Z) on the due date.
 */
export function calculateDueDate(borrowedAtIso: string, durationDays: number): string {
  const base = new Date(borrowedAtIso);
  const validBase = isNaN(base.getTime()) ? new Date() : base;
  const safeDays = Math.max(1, Math.floor(durationDays));
  const { year, month, day } = getJakartaDateParts(validBase);

  // Target calendar day in WIB ending at 23:59:59.999 WIB (UTC+7)
  const endOfTargetDayUtcMs =
    Date.UTC(year, month - 1, day + safeDays, 23, 59, 59, 999) - JAKARTA_OFFSET_MS;
  return new Date(endOfTargetDayUtcMs).toISOString();
}

/**
 * Computes overdue calendar days between dueDateIso and referenceIso using Asia/Jakarta local midnight.
 * Returns 0 on or before 23:59 WIB of the due date, and transitions to 1 at 00:00 WIB the next day.
 */
export function calculateOverdueDays(
  dueDateIso: string,
  referenceIso: string = new Date().toISOString()
): number {
  const due = new Date(dueDateIso);
  const ref = new Date(referenceIso);
  if (isNaN(due.getTime()) || isNaN(ref.getTime())) return 0;

  const dueParts = getJakartaDateParts(due);
  const refParts = getJakartaDateParts(ref);

  const dueJakartaDay = Date.UTC(dueParts.year, dueParts.month - 1, dueParts.day);
  const refJakartaDay = Date.UTC(refParts.year, refParts.month - 1, refParts.day);

  const diffDays = Math.floor((refJakartaDay - dueJakartaDay) / MS_PER_DAY);
  return diffDays > 0 ? diffDays : 0;
}

/**
 * Computes late days and late fine for a loan
 */
export function calculateLateFine(
  dueDateIso: string,
  referenceIso: string = new Date().toISOString(),
  finePerDay: number = 1000
): { lateDays: number; fineAmount: number } {
  const lateDays = calculateOverdueDays(dueDateIso, referenceIso);
  const safeRate = Math.max(0, Math.floor(finePerDay));
  return {
    lateDays,
    fineAmount: lateDays * safeRate,
  };
}

/**
 * Checks whether a loan can be extended
 */
export function canExtendLoan(
  loan: LoanRecord,
  maxExtensions: number = 2,
  referenceIso: string = new Date().toISOString()
): { allowed: boolean; reason?: string } {
  if (loan.status !== 'dipinjam') {
    return { allowed: false, reason: 'Hanya pinjaman aktif yang bisa diperpanjang.' };
  }
  if (loan.extensionsCount >= maxExtensions) {
    return { allowed: false, reason: `Batas perpanjangan maksimal (${maxExtensions}x) telah tercapai.` };
  }
  const lateDays = calculateOverdueDays(loan.dueDate, referenceIso);
  if (lateDays > 0) {
    return { allowed: false, reason: 'Pinjaman sudah melewati jatuh tempo. Harap kembalikan buku terlebih dahulu.' };
  }
  return { allowed: true };
}

/**
 * Produces an extended LoanRecord with updated dueDate and extensionsCount
 */
export function extendLoanRecord(
  loan: LoanRecord,
  extraDays: number = 7,
  maxExtensions: number = 2,
  referenceIso: string = new Date().toISOString()
): LoanRecord {
  const check = canExtendLoan(loan, maxExtensions, referenceIso);
  if (!check.allowed) {
    throw new Error(check.reason || 'Tidak dapat memperpanjang pinjaman.');
  }
  const newDueDate = calculateDueDate(loan.dueDate, extraDays);
  return {
    ...loan,
    dueDate: newDueDate,
    durationDays: loan.durationDays + Math.max(1, Math.floor(extraDays)),
    extensionsCount: loan.extensionsCount + 1,
  };
}

/**
 * Validates if a book can be added to the borrow bag
 */
export function canAddBookToBag(
  book: Book,
  bag: BorrowBagItem[],
  maxBooksPerLoan: number = 3
): { allowed: boolean; reason?: string } {
  if (book.availableCopies <= 0) {
    return { allowed: false, reason: 'Stok buku sedang habis dipinjam.' };
  }

  const totalSelected = bag.reduce((sum, item) => sum + item.quantity, 0);
  if (totalSelected >= maxBooksPerLoan) {
    return {
      allowed: false,
      reason: `Maksimal ${maxBooksPerLoan} buku dalam satu kali pengajuan pinjam.`,
    };
  }

  const existing = bag.find((item) => item.book.id === book.id);
  if (existing && existing.quantity >= book.availableCopies) {
    return {
      allowed: false,
      reason: 'Jumlah melebihi eksemplar buku yang tersedia.',
    };
  }

  return { allowed: true };
}

/**
 * Filters catalog books by search query, category, and availability
 */
export function filterCatalogBooks(
  books: Book[],
  query: string,
  category: string,
  onlyAvailable: boolean = false
): Book[] {
  const cleanQ = query.trim().toLowerCase();
  return books.filter((b) => {
    const matchCategory = category === 'Semua' || b.category === category;
    const matchAvail = !onlyAvailable || b.availableCopies > 0;
    if (!cleanQ) return matchCategory && matchAvail;

    const matchText =
      b.title.toLowerCase().includes(cleanQ) ||
      b.author.toLowerCase().includes(cleanQ) ||
      b.isbn.toLowerCase().includes(cleanQ) ||
      b.shelfCode.toLowerCase().includes(cleanQ) ||
      b.publisher.toLowerCase().includes(cleanQ);

    return matchCategory && matchAvail && matchText;
  });
}

/**
 * Formats number to Indonesian Rupiah (used for late fines)
 */
export function formatRupiah(amount: number): string {
  if (isNaN(amount) || amount === null || amount === undefined) {
    return 'Rp 0';
  }
  return 'Rp ' + Math.round(amount).toLocaleString('id-ID');
}

/**
 * Formats ISO date string into clean Indonesian short date (e.g. 23 Nov 2026)
 */
export function formatDateIndo(isoString: string): string {
  const d = new Date(isoString);
  if (isNaN(d.getTime())) return '-';
  return d.toLocaleDateString('id-ID', {
    timeZone: JAKARTA_TIMEZONE,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

/**
 * Parses and clamps book quantity safely
 */
export function parseAndClampCopies(
  raw: string | number,
  maxAvailable: number,
  min: number = 1
): number {
  let num: number;
  if (typeof raw === 'number') {
    num = Math.floor(raw);
  } else {
    const trimmed = String(raw).trim();
    if (trimmed.startsWith('-')) return min;
    const clean = trimmed.replace(/[^0-9]/g, '');
    num = clean ? parseInt(clean, 10) : min;
  }
  if (isNaN(num) || num < min) return min;
  if (maxAvailable > 0 && num > maxAvailable) return maxAvailable;
  return num;
}

/**
 * Computes summary library statistics
 */
export function computeLibraryStats(
  books: Book[],
  loans: LoanRecord[],
  referenceIso: string = new Date().toISOString()
) {
  const totalTitles = books.length;
  const totalCopies = books.reduce((sum, b) => sum + b.totalCopies, 0);
  const availableCopies = books.reduce((sum, b) => sum + b.availableCopies, 0);
  const borrowedCopies = Math.max(0, totalCopies - availableCopies);

  const validLoans = loans.filter((l) => l.status !== 'dibatalkan');
  const activeLoans = validLoans.filter((l) => l.status === 'dipinjam');
  const overdueLoans = activeLoans.filter((l) => calculateOverdueDays(l.dueDate, referenceIso) > 0);
  const returnedLoans = validLoans.filter((l) => l.status === 'dikembalikan');
  const totalFinesCollected = validLoans.reduce((sum, l) => sum + (l.fineAmount || 0), 0);

  return {
    totalTitles,
    totalCopies,
    availableCopies,
    borrowedCopies,
    totalLoansCount: validLoans.length,
    activeLoansCount: activeLoans.length,
    overdueLoansCount: overdueLoans.length,
    returnedLoansCount: returnedLoans.length,
    totalFinesCollected,
  };
}
