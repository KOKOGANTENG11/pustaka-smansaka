import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SAMPLE_ID_PREFIX,
  isSampleId,
  hasSampleRecords,
  createSampleDataset,
  mergeSampleDataset,
  removeSampleDataset,
} from './sampleData';
import { calculateLateFine } from './library';

test('createSampleDataset produces realistic books, members, active/overdue/returned loans, and notes', () => {
  const now = new Date('2026-11-24T08:00:00.000Z');
  const sample = createSampleDataset(now, 1500, 'Bu Sari');

  assert.equal(sample.books.length, 6);
  assert.equal(sample.members.length, 4);
  assert.equal(sample.loans.length, 5);
  assert.equal(sample.notes.length, 2);

  // All generated IDs must use sample prefix so removal never touches user data
  assert.ok(sample.books.every((b) => b.id.startsWith(SAMPLE_ID_PREFIX)));
  assert.ok(sample.members.every((m) => m.id.startsWith(SAMPLE_ID_PREFIX)));
  assert.ok(sample.loans.every((l) => l.id.startsWith(SAMPLE_ID_PREFIX)));
  assert.ok(sample.notes.every((n) => n.id.startsWith(SAMPLE_ID_PREFIX)));

  // Ensure both active overdue and active on-time loans exist
  const activeLoans = sample.loans.filter((l) => l.status === 'dipinjam');
  const overdueLoans = activeLoans.filter(
    (l) => calculateLateFine(l.dueDate, now.toISOString(), 1500).lateDays > 0
  );
  const returnedLoans = sample.loans.filter((l) => l.status === 'dikembalikan');

  assert.equal(activeLoans.length, 3);
  assert.equal(overdueLoans.length, 2);
  assert.equal(returnedLoans.length, 2);
});

test('mergeSampleDataset preserves user records and avoids duplicate sample IDs', () => {
  const now = new Date('2026-11-24T08:00:00.000Z');
  const sample = createSampleDataset(now, 1000);

  const userDataset = {
    books: [
      {
        id: 'bk-user-1',
        title: 'UGET UGET',
        author: 'Penulis Lokal',
        publisher: 'Mandiri',
        year: 2025,
        category: 'Sastra & Fiksi',
        isbn: '9781111111111',
        shelfCode: 'Rak Z-01',
        totalCopies: 2,
        availableCopies: 2,
      },
      // Old sample record to confirm deduplication on reload
      { ...sample.books[0], title: 'Old Copy' },
    ],
    members: [],
    loans: [],
    notes: [],
  };

  const merged = mergeSampleDataset(userDataset, sample);
  assert.equal(merged.books.length, 7);
  assert.ok(merged.books.some((b) => b.id === 'bk-user-1' && b.title === 'UGET UGET'));
  assert.equal(hasSampleRecords(merged), true);
  assert.equal(isSampleId('bk-user-1'), false);
  assert.equal(isSampleId('smp-bk-1'), true);
});

test('removeSampleDataset deletes only sample records and preserves user records', () => {
  const now = new Date('2026-11-24T08:00:00.000Z');
  const sample = createSampleDataset(now, 1000);
  const userBook = {
    id: 'bk-user-1',
    title: 'UGET UGET',
    author: 'Penulis Lokal',
    publisher: 'Mandiri',
    year: 2025,
    category: 'Sastra & Fiksi',
    isbn: '9781111111111',
    shelfCode: 'Rak Z-01',
    totalCopies: 2,
    availableCopies: 2,
  };

  const merged = mergeSampleDataset(
    { books: [userBook], members: [], loans: [], notes: [] },
    sample
  );
  const cleaned = removeSampleDataset(merged);

  assert.equal(cleaned.books.length, 1);
  assert.equal(cleaned.books[0].id, 'bk-user-1');
  assert.equal(cleaned.members.length, 0);
  assert.equal(cleaned.loans.length, 0);
  assert.equal(cleaned.notes.length, 0);
  assert.equal(hasSampleRecords(cleaned), false);
});
