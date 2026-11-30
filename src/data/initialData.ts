import { Book, LibrarySettings, LoanRecord, Member, OperationalNote, User } from '../types';

export const DEFAULT_SETTINGS: LibrarySettings = {
  libraryName: 'Pustaka SMANSAKA',
  tagline: 'Perpustakaan Digital SMA Negeri 1 Karangmojo',
  address: 'Jl. Karangmojo - Wonosari, Gunungkidul, DIY',
  phone: '',
  logoImage: '',
  defaultLibrarianName: 'Pustakawan SMANSAKA',
  defaultBorrowerName: 'Siswa',
  headerMessage: 'Pinjam buku secara online, ambil di rak atau antar ke kelas.',
  footerMessage: 'Harap kembalikan buku tepat waktu agar dapat dibaca anggota lainnya.',
  defaultLoanDays: 7,
  maxBooksPerLoan: 3,
  maxExtensions: 2,
  finePerDay: 1000,
  enableFingerprintLogin: true,
  enableAutoBackup: true,
  enableSplashScreen: true,
  splashStyle: 'default',
  splashBackground: '',
  splashSubtitle: 'SMA Negeri 1 Karangmojo',
};

// Placeholder TANPA kredensial: hanya agar tipe currentUser selalu terisi.
// Tidak bisa dipakai login; akun admin pertama dibuat lewat layar pendaftaran.
export const DEFAULT_USERS: User[] = [
  {
    id: 'usr-default',
    name: 'Pustakawan SMANSAKA',
    username: 'pustakawan',
    email: 'perpus@smansaka.sch.id',
    password: '',
    pin: '',
    role: 'admin',
    avatarInitials: 'PS',
    birthDate: '2005-08-17',
    securityQuestion: 'Nama sekolah atau perpustakaan favorit Anda?',
    securityAnswer: '',
    hasFingerprint: false,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
];

// Mulai dalam keadaan kosong total — pengguna menambahkan data buku, anggota, pinjaman, dan catatan secara manual
export const DEFAULT_BOOKS: Book[] = [];

export const DEFAULT_MEMBERS: Member[] = [];

export const DEFAULT_LOANS: LoanRecord[] = [];

export const DEFAULT_NOTES: OperationalNote[] = [];
