import type { Book, LoanRecord, Member, OperationalNote } from '../types/index.ts';
import { calculateDueDate } from './library.ts';

export const SAMPLE_ID_PREFIX = 'smp-';

export interface SampleDataset {
  books: Book[];
  members: Member[];
  loans: LoanRecord[];
  notes: OperationalNote[];
}

export function isSampleId(id: string | undefined | null): boolean {
  return typeof id === 'string' && id.startsWith(SAMPLE_ID_PREFIX);
}

export function hasSampleRecords(dataset: {
  books: Book[];
  members: Member[];
  loans: LoanRecord[];
  notes: OperationalNote[];
}): boolean {
  return (
    dataset.books.some((b) => isSampleId(b.id)) ||
    dataset.members.some((m) => isSampleId(m.id)) ||
    dataset.loans.some((l) => isSampleId(l.id)) ||
    dataset.notes.some((n) => isSampleId(n.id))
  );
}

function isoDaysAgo(now: Date, days: number, hourUtc: number = 3): string {
  const d = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
  d.setUTCHours(hourUtc, 0, 0, 0);
  return d.toISOString();
}

function formatShortIndo(iso: string): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '-';
  return d.toLocaleDateString('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

/**
 * Generates deterministic, realistic Indonesian school library sample data
 * including active, overdue, and returned loans for immediate testing.
 */
export function createSampleDataset(
  now: Date = new Date(),
  finePerDay: number = 1000,
  librarianName: string = 'Pustakawan SMANSAKA'
): SampleDataset {
  const safeRate = Math.max(0, Math.floor(finePerDay));

  const books: Book[] = [
    {
      id: 'smp-bk-1',
      title: 'Laskar Pelangi',
      author: 'Andrea Hirata',
      publisher: 'Bentang Pustaka',
      year: 2005,
      category: 'Sastra & Fiksi',
      isbn: '9789793062792',
      shelfCode: 'Rak A-01',
      totalCopies: 5,
      availableCopies: 4,
      pages: 529,
      synopsis: 'Kisah persahabatan sepuluh anak Belitung yang berjuang meraih pendidikan di SD Muhammadiyah.',
      coverColor: '#1E3A8A',
    },
    {
      id: 'smp-bk-2',
      title: 'Bumi Manusia',
      author: 'Pramoedya Ananta Toer',
      publisher: 'Lentera Dipantara',
      year: 2005,
      category: 'Sastra & Fiksi',
      isbn: '9789799731234',
      shelfCode: 'Rak A-02',
      totalCopies: 4,
      availableCopies: 3,
      pages: 535,
      synopsis: 'Roman sejarah Tetralogi Buru tentang Minke dan perjuangan kemanusiaan di era kolonial.',
      coverColor: '#0F766E',
    },
    {
      id: 'smp-bk-3',
      title: 'Fisika SMA Kelas XI',
      author: 'Marthen Kanginan',
      publisher: 'Erlangga',
      year: 2023,
      category: 'Sains & Pelajaran',
      isbn: '9786024861110',
      shelfCode: 'Rak B-01',
      totalCopies: 6,
      availableCopies: 5,
      pages: 412,
      synopsis: 'Buku teks pelajaran Fisika Kurikulum Merdeka lengkap dengan latihan soal dan praktikum.',
      coverColor: '#0369A1',
    },
    {
      id: 'smp-bk-4',
      title: 'Informatika & Algoritma Python',
      author: 'Budi Raharjo',
      publisher: 'Informatika Bandung',
      year: 2024,
      category: 'Teknologi',
      isbn: '9786237131588',
      shelfCode: 'Rak C-02',
      totalCopies: 4,
      availableCopies: 4,
      pages: 340,
      synopsis: 'Panduan pemrograman dasar, struktur data, dan berpikir komputasional untuk siswa SMA.',
      coverColor: '#1E293B',
    },
    {
      id: 'smp-bk-5',
      title: 'Sejarah Nasional Indonesia',
      author: 'Marwati Djoened Poesponegoro',
      publisher: 'Balai Pustaka',
      year: 2019,
      category: 'Sejarah & Sosial',
      isbn: '9789794074077',
      shelfCode: 'Rak D-01',
      totalCopies: 3,
      availableCopies: 2,
      pages: 480,
      synopsis: 'Referensi sejarah Nusantara dari masa kerajaan hingga pergerakan kemerdekaan Indonesia.',
      coverColor: '#9F1239',
    },
    {
      id: 'smp-bk-6',
      title: 'Filosofi Teras',
      author: 'Henry Manampiring',
      publisher: 'Kompas Media',
      year: 2018,
      category: 'Pengembangan Diri',
      isbn: '9786024125189',
      shelfCode: 'Rak E-03',
      totalCopies: 3,
      availableCopies: 3,
      pages: 346,
      synopsis: 'Pengantar filsafat Stoa untuk mengelola emosi dan kecemasan di kehidupan pelajar modern.',
      coverColor: '#B45309',
    },
  ];

  const members: Member[] = [
    {
      id: 'smp-mem-1',
      memberCode: 'ANG-2026-901',
      name: 'Nadia Kusuma Wardani',
      classOrRole: 'XI IPA 1',
      phone: '0812-2700-1101',
      email: 'nadia.xi1@smansaka.sch.id',
      status: 'aktif',
      joinedAt: isoDaysAgo(now, 60),
    },
    {
      id: 'smp-mem-2',
      memberCode: 'ANG-2026-902',
      name: 'Rafi Pratama Putra',
      classOrRole: 'XI IPS 2',
      phone: '0813-2800-2202',
      email: 'rafi.xi2@smansaka.sch.id',
      status: 'aktif',
      joinedAt: isoDaysAgo(now, 45),
    },
    {
      id: 'smp-mem-3',
      memberCode: 'ANG-2026-903',
      name: 'Aisyah Maharani',
      classOrRole: 'X Merdeka 3',
      phone: '0856-4100-3303',
      status: 'aktif',
      joinedAt: isoDaysAgo(now, 30),
    },
    {
      id: 'smp-mem-4',
      memberCode: 'ANG-2026-904',
      name: 'Drs. Hendro Wibowo',
      classOrRole: 'Guru Sejarah',
      phone: '0811-2600-4404',
      status: 'aktif',
      joinedAt: isoDaysAgo(now, 90),
    },
  ];

  // 1. Active OVERDUE loan (borrowed 10 days ago, 7 days duration -> 3 days overdue)
  const overdueBorrowedAt1 = isoDaysAgo(now, 10);
  const overdueDueDate1 = calculateDueDate(overdueBorrowedAt1, 7);

  // 2. Active OVERDUE loan (borrowed 8 days ago, 7 days duration -> 1 day overdue)
  const overdueBorrowedAt2 = isoDaysAgo(now, 8);
  const overdueDueDate2 = calculateDueDate(overdueBorrowedAt2, 7);

  // 3. Active ON-TIME loan (borrowed 2 days ago, 7 days duration -> 5 days remaining)
  const activeBorrowedAt = isoDaysAgo(now, 2);
  const activeDueDate = calculateDueDate(activeBorrowedAt, 7);

  // 4. Returned loan with late fine (borrowed 18 days ago, due 7 days later, returned 2 days late)
  const returnedLateBorrowedAt = isoDaysAgo(now, 18);
  const returnedLateDueDate = calculateDueDate(returnedLateBorrowedAt, 7);
  const returnedLateReturnedAt = isoDaysAgo(now, 9, 8);

  // 5. Returned on-time loan (borrowed 5 days ago, returned 1 day ago)
  const returnedOkBorrowedAt = isoDaysAgo(now, 5);
  const returnedOkDueDate = calculateDueDate(returnedOkBorrowedAt, 7);
  const returnedOkReturnedAt = isoDaysAgo(now, 1, 7);

  const loans: LoanRecord[] = [
    {
      id: 'smp-PJM-DEMO-001',
      borrowedAt: overdueBorrowedAt1,
      dateFormatted: formatShortIndo(overdueBorrowedAt1),
      dueDate: overdueDueDate1,
      librarianId: 'usr-default',
      librarianName,
      borrowerName: members[0].name,
      borrowerClass: members[0].classOrRole,
      borrowerPhone: members[0].phone,
      memberId: members[0].id,
      deliveryMethod: 'ambil_perpus',
      durationDays: 7,
      extensionsCount: 0,
      loanNote: 'Tugas resensi sastra Indonesia',
      items: [
        {
          bookId: books[0].id,
          title: books[0].title,
          author: books[0].author,
          isbn: books[0].isbn,
          shelfCode: books[0].shelfCode,
          quantity: 1,
        },
      ],
      totalBooks: 1,
      lateDays: 0,
      fineAmount: 0,
      status: 'dipinjam',
    },
    {
      id: 'smp-PJM-DEMO-002',
      borrowedAt: overdueBorrowedAt2,
      dateFormatted: formatShortIndo(overdueBorrowedAt2),
      dueDate: overdueDueDate2,
      librarianId: 'usr-default',
      librarianName,
      borrowerName: members[1].name,
      borrowerClass: members[1].classOrRole,
      borrowerPhone: members[1].phone,
      memberId: members[1].id,
      deliveryMethod: 'antar_kelas',
      durationDays: 7,
      extensionsCount: 0,
      loanNote: 'Bahan diskusi sejarah kolonial',
      items: [
        {
          bookId: books[4].id,
          title: books[4].title,
          author: books[4].author,
          isbn: books[4].isbn,
          shelfCode: books[4].shelfCode,
          quantity: 1,
        },
      ],
      totalBooks: 1,
      lateDays: 0,
      fineAmount: 0,
      status: 'dipinjam',
    },
    {
      id: 'smp-PJM-DEMO-003',
      borrowedAt: activeBorrowedAt,
      dateFormatted: formatShortIndo(activeBorrowedAt),
      dueDate: activeDueDate,
      librarianId: 'usr-default',
      librarianName,
      borrowerName: members[2].name,
      borrowerClass: members[2].classOrRole,
      borrowerPhone: members[2].phone,
      memberId: members[2].id,
      deliveryMethod: 'ambil_perpus',
      durationDays: 7,
      extensionsCount: 0,
      items: [
        {
          bookId: books[1].id,
          title: books[1].title,
          author: books[1].author,
          isbn: books[1].isbn,
          shelfCode: books[1].shelfCode,
          quantity: 1,
        },
        {
          bookId: books[2].id,
          title: books[2].title,
          author: books[2].author,
          isbn: books[2].isbn,
          shelfCode: books[2].shelfCode,
          quantity: 1,
        },
      ],
      totalBooks: 2,
      lateDays: 0,
      fineAmount: 0,
      status: 'dipinjam',
    },
    {
      id: 'smp-PJM-DEMO-004',
      borrowedAt: returnedLateBorrowedAt,
      dateFormatted: formatShortIndo(returnedLateBorrowedAt),
      dueDate: returnedLateDueDate,
      returnedAt: returnedLateReturnedAt,
      librarianId: 'usr-default',
      librarianName,
      borrowerName: members[1].name,
      borrowerClass: members[1].classOrRole,
      borrowerPhone: members[1].phone,
      memberId: members[1].id,
      deliveryMethod: 'ambil_perpus',
      durationDays: 7,
      extensionsCount: 0,
      items: [
        {
          bookId: books[5].id,
          title: books[5].title,
          author: books[5].author,
          isbn: books[5].isbn,
          shelfCode: books[5].shelfCode,
          quantity: 1,
        },
      ],
      totalBooks: 1,
      lateDays: 2,
      fineAmount: 2 * safeRate,
      status: 'dikembalikan',
    },
    {
      id: 'smp-PJM-DEMO-005',
      borrowedAt: returnedOkBorrowedAt,
      dateFormatted: formatShortIndo(returnedOkBorrowedAt),
      dueDate: returnedOkDueDate,
      returnedAt: returnedOkReturnedAt,
      librarianId: 'usr-default',
      librarianName,
      borrowerName: members[3].name,
      borrowerClass: members[3].classOrRole,
      borrowerPhone: members[3].phone,
      memberId: members[3].id,
      deliveryMethod: 'ambil_perpus',
      durationDays: 7,
      extensionsCount: 0,
      items: [
        {
          bookId: books[3].id,
          title: books[3].title,
          author: books[3].author,
          isbn: books[3].isbn,
          shelfCode: books[3].shelfCode,
          quantity: 1,
        },
      ],
      totalBooks: 1,
      lateDays: 0,
      fineAmount: 0,
      status: 'dikembalikan',
    },
  ];

  const notes: OperationalNote[] = [
    {
      id: 'smp-note-1',
      date: formatShortIndo(isoDaysAgo(now, 1)),
      authorName: librarianName,
      title: 'Penataan Ulang Rak Sastra & Sejarah',
      content: 'Rak A-01 s.d. Rak A-05 dan Rak D-01 telah dirapikan dan diberi label kode baru.',
      category: 'koleksi',
    },
    {
      id: 'smp-note-2',
      date: formatShortIndo(now.toISOString()),
      authorName: librarianName,
      title: 'Pengingat Pengembalian Siswa Kelas XI',
      content: 'Dua transaksi pinjaman contoh melewati jatuh tempo dan perlu ditindaklanjuti.',
      category: 'sirkulasi',
    },
  ];

  return { books, members, loans, notes };
}

/**
 * Merges sample records into current data without duplicating sample IDs
 * and without deleting user-created records.
 */
export function mergeSampleDataset(
  current: SampleDataset,
  sample: SampleDataset
): SampleDataset {
  const userBooks = current.books.filter((b) => !isSampleId(b.id));
  const userMembers = current.members.filter((m) => !isSampleId(m.id));
  const userLoans = current.loans.filter((l) => !isSampleId(l.id));
  const userNotes = current.notes.filter((n) => !isSampleId(n.id));

  return {
    books: [...sample.books, ...userBooks],
    members: [...sample.members, ...userMembers],
    loans: [...sample.loans, ...userLoans],
    notes: [...sample.notes, ...userNotes],
  };
}

/**
 * Removes all sample records while keeping user-created records untouched.
 */
export function removeSampleDataset(current: SampleDataset): SampleDataset {
  return {
    books: current.books.filter((b) => !isSampleId(b.id)),
    members: current.members.filter((m) => !isSampleId(m.id)),
    loans: current.loans.filter((l) => !isSampleId(l.id)),
    notes: current.notes.filter((n) => !isSampleId(n.id)),
  };
}
