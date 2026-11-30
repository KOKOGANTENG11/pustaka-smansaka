import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validateBackupPayload,
  generateLoansCSV,
  generateBooksCSV,
  normalizeLibrarySettings,
} from './backup';
import { Book, LibraryBackupData, LoanRecord } from '../types';

test('validateBackupPayload validates compliant library backup schema', () => {
  const validData: LibraryBackupData = {
    version: '3.0.0',
    timestamp: new Date().toISOString(),
    exportedBy: 'Admin Perpustakaan',
    books: [],
    loans: [],
    members: [],
    settings: {
      libraryName: 'Pustaka SMANSAKA',
      tagline: 'Perpustakaan Digital SMA Negeri 1 Karangmojo',
      address: 'Jl. Karangmojo, Gunungkidul',
      phone: '081234567890',
      headerMessage: 'Selamat Membaca',
      footerMessage: 'Harap kembalikan buku tepat waktu.',
      defaultLoanDays: 7,
      maxBooksPerLoan: 3,
      maxExtensions: 2,
      finePerDay: 1000,
    },
    users: [],
    notes: [],
  };

  const res = validateBackupPayload(validData);
  assert.equal(res.valid, true);
  assert.equal(res.data?.version, '3.0.0');
});

test('validateBackupPayload rejects invalid, empty, or corrupted payloads', () => {
  assert.equal(validateBackupPayload(null).valid, false);
  assert.equal(validateBackupPayload([]).valid, false);
  assert.equal(validateBackupPayload({}).valid, false);
  assert.equal(validateBackupPayload({ version: '3.0.0' }).valid, false);
  assert.equal(
    validateBackupPayload({
      version: '3.0.0',
      books: [{ title: 'Tanpa ID' }],
      loans: [],
    }).valid,
    false
  );
});

test('validateBackupPayload migrates legacy v1/v2 backup without members/notes/settings', () => {
  const legacyPayload = {
    version: '1.0.0',
    books: [
      {
        id: 'bk-legacy-1',
        title: 'Buku Kurikulum Lama',
        isbn: '9781234567890',
        totalCopies: 3,
        availableCopies: 5, // clamped to totalCopies
      },
    ],
    loans: [
      {
        id: 'PJM-LEGACY-1',
        borrowedAt: '2025-01-10T08:00:00.000Z',
        dueDate: '2025-01-17T08:00:00.000Z',
        items: [],
      },
    ],
  };

  const res = validateBackupPayload(legacyPayload);
  assert.equal(res.valid, true);
  assert.ok(res.data);
  assert.equal(res.data.books[0].availableCopies, 3);
  assert.deepEqual(res.data.members, []);
  assert.deepEqual(res.data.notes, []);
  assert.equal(res.data.settings.defaultLoanDays, 7);
});

test('normalizeLibrarySettings clamps negative/out-of-range fields and splashStyle', () => {
  const normalized = normalizeLibrarySettings({
    defaultLoanDays: -5,
    maxBooksPerLoan: 99,
    maxExtensions: -1,
    finePerDay: -1000,
    splashStyle: 'custom',
  });
  assert.equal(normalized.defaultLoanDays, 1);
  assert.equal(normalized.maxBooksPerLoan, 20);
  assert.equal(normalized.maxExtensions, 0);
  assert.equal(normalized.finePerDay, 0);
  assert.equal(normalized.splashStyle, 'custom');
});

test('generateLoansCSV outputs properly quoted headers and loan rows', () => {
  const sampleLoans: LoanRecord[] = [
    {
      id: 'PJM-20261123-001',
      borrowedAt: '2026-11-23T08:00:00.000Z',
      dateFormatted: '23 Nov 2026',
      dueDate: '2026-11-30T08:00:00.000Z',
      librarianId: 'u1',
      librarianName: 'Bu Rina',
      borrowerName: 'Ahmad Yani',
      borrowerClass: 'XI IPA 1',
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
      loanNote: 'Tugas resensi sastra',
    },
  ];

  const csv = generateLoansCSV(sampleLoans);
  assert.match(csv, /ID Pinjam,Tanggal Pinjam,Jatuh Tempo/);
  assert.match(csv, /"PJM-20261123-001"/);
  assert.match(csv, /"Ahmad Yani"/);
  assert.match(csv, /"Laskar Pelangi \(1x\)"/);
  assert.match(csv, /"Tugas resensi sastra"/);
});

test('generateBooksCSV outputs catalog inventory and shelf locations', () => {
  const sampleBooks: Book[] = [
    {
      id: 'bk-1',
      title: 'Bumi Manusia',
      author: 'Pramoedya Ananta Toer',
      publisher: 'Lentera Dipantara',
      year: 2005,
      category: 'Sastra & Fiksi',
      isbn: '9789799731234',
      shelfCode: 'Rak A-02',
      totalCopies: 4,
      availableCopies: 2,
    },
  ];

  const csv = generateBooksCSV(sampleBooks);
  assert.match(csv, /ISBN \/ Barcode,Judul Buku,Pengarang/);
  assert.match(csv, /"9789799731234"/);
  assert.match(csv, /"Bumi Manusia"/);
  assert.match(csv, /"Rak A-02"/);
  assert.match(csv, /"TERSEDIA"/);
});
