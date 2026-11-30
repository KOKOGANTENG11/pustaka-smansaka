import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateLoanId,
  calculateDueDate,
  calculateOverdueDays,
  calculateLateFine,
  canExtendLoan,
  extendLoanRecord,
  canAddBookToBag,
  filterCatalogBooks,
  formatRupiah,
  computeLibraryStats,
} from './library';
import { Book, BorrowBagItem, LoanRecord } from '../types';

const sampleBookA: Book = {
  id: 'bk-1',
  title: 'Laskar Pelangi',
  author: 'Andrea Hirata',
  publisher: 'Bentang Pustaka',
  year: 2005,
  category: 'Sastra & Fiksi',
  isbn: '9789793062792',
  shelfCode: 'Rak A-01',
  totalCopies: 5,
  availableCopies: 3,
};

const sampleBookOut: Book = {
  id: 'bk-2',
  title: 'Fisika Kuantum Dasar',
  author: 'Dr. Hendra Wijaya',
  publisher: 'Erlangga',
  year: 2022,
  category: 'Sains & Pelajaran',
  isbn: '9786024861110',
  shelfCode: 'Rak B-04',
  totalCopies: 2,
  availableCopies: 0,
};

test('generateLoanId produces PJM-YYYYMMDD-XXXX format', () => {
  const fixedDate = new Date('2026-11-23T08:00:00Z');
  const id = generateLoanId(fixedDate);
  assert.match(id, /^PJM-\d{8}-\d{4}$/);
});

test('calculateDueDate adds exact number of days in Asia/Jakarta ending at 23:59 WIB', () => {
  // 2026-11-01T10:00:00.000Z = 2026-11-01 17:00 WIB -> +7 days = 2026-11-08 23:59:59.999 WIB (16:59:59.999Z)
  const borrowedAt = '2026-11-01T10:00:00.000Z';
  const due7 = calculateDueDate(borrowedAt, 7);
  assert.equal(due7, '2026-11-08T16:59:59.999Z');

  // Clamps minimum to 1 day -> 2026-11-02 23:59:59.999 WIB
  const dueMin = calculateDueDate(borrowedAt, 0);
  assert.equal(dueMin, '2026-11-02T16:59:59.999Z');

  // Early morning WIB (01:00 WIB on Nov 2 = Nov 1 18:00Z) should base on Nov 2 Jakarta date -> Nov 9 23:59 WIB
  const dueEarlyWib = calculateDueDate('2026-11-01T18:00:00.000Z', 7);
  assert.equal(dueEarlyWib, '2026-11-09T16:59:59.999Z');
});

test('calculateOverdueDays and calculateLateFine flip at 00:00 WIB (Asia/Jakarta) after 23:59 WIB due boundary', () => {
  // Due: 10 Nov 2026 23:59:59.999 WIB (10 Nov 16:59:59.999Z)
  const due = calculateDueDate('2026-11-03T10:00:00.000Z', 7);
  assert.equal(due, '2026-11-10T16:59:59.999Z');

  // At 23:59:00 WIB on due day (16:59:00Z) -> still 0 days overdue
  assert.equal(calculateOverdueDays(due, '2026-11-10T16:59:00.000Z'), 0);

  // At 23:59:59.999 WIB on due day (16:59:59.999Z) -> still 0 days overdue
  assert.equal(calculateOverdueDays(due, '2026-11-10T16:59:59.999Z'), 0);

  // Right at 00:00:00 WIB next day (10 Nov 17:00:00Z) -> 1 day overdue (NOT waiting for 07:00 WIB / UTC midnight)
  assert.equal(calculateOverdueDays(due, '2026-11-10T17:00:00.000Z'), 1);

  // At 06:30 WIB on Nov 11 (10 Nov 23:30Z) -> still 1 day overdue
  assert.equal(calculateOverdueDays(due, '2026-11-10T23:30:00.000Z'), 1);

  // Before due date -> 0 overdue
  assert.equal(calculateOverdueDays(due, '2026-11-08T08:00:00.000Z'), 0);

  // 3 days late -> fine = 3 * 1000 = 3000 (13 Nov 09:00 WIB = 13 Nov 02:00Z)
  const fine = calculateLateFine(due, '2026-11-13T02:00:00.000Z', 1000);
  assert.equal(fine.lateDays, 3);
  assert.equal(fine.fineAmount, 3000);
});

test('canExtendLoan and extendLoanRecord enforce limits and overdue blocks', () => {
  const activeLoan: LoanRecord = {
    id: 'PJM-20261101-1111',
    borrowedAt: '2026-11-01T08:00:00.000Z',
    dateFormatted: '01 Nov 2026',
    dueDate: '2026-11-08T16:59:59.999Z',
    librarianId: 'usr-1',
    librarianName: 'Admin Perpus',
    borrowerName: 'Rafi Pratama',
    borrowerClass: 'XI IPA 2',
    deliveryMethod: 'ambil_perpus',
    durationDays: 7,
    extensionsCount: 0,
    items: [
      {
        bookId: 'bk-1',
        title: 'Laskar Pelangi',
        author: 'Andrea Hirata',
        isbn: '9789793062792',
        shelfCode: 'Rak A-01',
        quantity: 1,
      },
    ],
    totalBooks: 1,
    lateDays: 0,
    fineAmount: 0,
    status: 'dipinjam',
  };

  // On-time extension succeeds (even at 23:59 WIB on Nov 8)
  const checkOk = canExtendLoan(activeLoan, 2, '2026-11-08T16:59:00.000Z');
  assert.equal(checkOk.allowed, true);

  const extended = extendLoanRecord(activeLoan, 7, 2, '2026-11-06T10:00:00.000Z');
  assert.equal(extended.extensionsCount, 1);
  assert.equal(extended.durationDays, 14);
  assert.equal(extended.dueDate, '2026-11-15T16:59:59.999Z');

  // Overdue loan (00:00 WIB on Nov 9 = Nov 8 17:00Z) cannot be extended
  const checkOverdue = canExtendLoan(activeLoan, 2, '2026-11-08T17:00:00.000Z');
  assert.equal(checkOverdue.allowed, false);
  assert.match(checkOverdue.reason || '', /jatuh tempo/);

  // Max extensions reached
  const maxedLoan = { ...activeLoan, extensionsCount: 2 };
  const checkMax = canExtendLoan(maxedLoan, 2, '2026-11-06T10:00:00.000Z');
  assert.equal(checkMax.allowed, false);
});

test('canAddBookToBag checks stock availability and max bag limit', () => {
  const outRes = canAddBookToBag(sampleBookOut, [], 3);
  assert.equal(outRes.allowed, false);
  assert.match(outRes.reason || '', /habis/);

  const bagFull: BorrowBagItem[] = [{ book: sampleBookA, quantity: 3 }];
  const limitRes = canAddBookToBag(sampleBookA, bagFull, 3);
  assert.equal(limitRes.allowed, false);
  assert.match(limitRes.reason || '', /Maksimal 3 buku/);

  const okRes = canAddBookToBag(sampleBookA, [], 3);
  assert.equal(okRes.allowed, true);
});

test('filterCatalogBooks filters by text, author, ISBN, category, and availability', () => {
  const books = [sampleBookA, sampleBookOut];

  assert.equal(filterCatalogBooks(books, 'andrea', 'Semua').length, 1);
  assert.equal(filterCatalogBooks(books, '9786024861110', 'Semua').length, 1);
  assert.equal(filterCatalogBooks(books, '', 'Sains & Pelajaran').length, 1);
  assert.equal(filterCatalogBooks(books, '', 'Semua', true).length, 1);
});

test('formatRupiah and computeLibraryStats aggregate library data cleanly', () => {
  assert.equal(formatRupiah(5000), 'Rp 5.000');

  const loans: LoanRecord[] = [
    {
      id: 'PJM-1',
      borrowedAt: '2026-11-01T08:00:00.000Z',
      dateFormatted: '01 Nov 2026',
      dueDate: '2026-11-05T08:00:00.000Z',
      librarianId: 'u1',
      librarianName: 'Admin',
      borrowerName: 'Siti',
      borrowerClass: 'X IPS 1',
      deliveryMethod: 'ambil_perpus',
      durationDays: 4,
      extensionsCount: 0,
      items: [],
      totalBooks: 1,
      lateDays: 0,
      fineAmount: 0,
      status: 'dipinjam',
    },
    {
      id: 'PJM-2',
      borrowedAt: '2026-10-20T08:00:00.000Z',
      dateFormatted: '20 Okt 2026',
      dueDate: '2026-10-27T08:00:00.000Z',
      returnedAt: '2026-10-29T08:00:00.000Z',
      librarianId: 'u1',
      librarianName: 'Admin',
      borrowerName: 'Budi',
      borrowerClass: 'XII IPA 1',
      deliveryMethod: 'antar_kelas',
      durationDays: 7,
      extensionsCount: 0,
      items: [],
      totalBooks: 1,
      lateDays: 2,
      fineAmount: 2000,
      status: 'dikembalikan',
    },
  ];

  const stats = computeLibraryStats([sampleBookA, sampleBookOut], loans, '2026-11-08T08:00:00.000Z');
  assert.equal(stats.totalTitles, 2);
  assert.equal(stats.totalCopies, 7);
  assert.equal(stats.availableCopies, 3);
  assert.equal(stats.borrowedCopies, 4);
  assert.equal(stats.activeLoansCount, 1);
  assert.equal(stats.overdueLoansCount, 1);
  assert.equal(stats.returnedLoansCount, 1);
  assert.equal(stats.totalFinesCollected, 2000);
});
