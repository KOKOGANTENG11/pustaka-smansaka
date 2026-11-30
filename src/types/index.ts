export interface Book {
  id: string;
  title: string;
  author: string;
  publisher: string;
  year: number;
  category: string;
  isbn: string;
  shelfCode: string;
  totalCopies: number;
  availableCopies: number;
  pages?: number;
  synopsis?: string;
  coverImage?: string;
  coverColor?: string;
}

export interface BorrowBagItem {
  book: Book;
  quantity: number;
  note?: string;
}

export type LoanStatus = 'dipinjam' | 'dikembalikan' | 'dibatalkan';
export type LoanDeliveryMethod = 'ambil_perpus' | 'antar_kelas' | 'baca_digital';

export interface LoanItem {
  bookId: string;
  title: string;
  author: string;
  isbn: string;
  shelfCode: string;
  quantity: number;
  note?: string;
}

export interface LoanRecord {
  id: string; // e.g. PJM-20261123-8492
  borrowedAt: string; // ISO timestamp
  dateFormatted: string;
  dueDate: string; // ISO timestamp
  returnedAt?: string; // ISO timestamp
  librarianId: string;
  librarianName: string;
  borrowerName: string;
  borrowerClass: string;
  borrowerPhone?: string;
  memberId?: string;
  deliveryMethod: LoanDeliveryMethod;
  durationDays: number;
  extensionsCount: number;
  loanNote?: string;
  items: LoanItem[];
  totalBooks: number;
  lateDays: number;
  fineAmount: number;
  status: LoanStatus;
  cancelReason?: string;
}

export interface Member {
  id: string;
  memberCode: string;
  name: string;
  classOrRole: string;
  phone?: string;
  email?: string;
  status: 'aktif' | 'ditangguhkan';
  joinedAt: string;
}

export type UserRole = 'admin' | 'librarian';

export interface UserPermissions {
  canAccessCatalog: boolean;
  canManageBooks: boolean;
  canViewReports: boolean;
  canManageUsers: boolean;
  canBackupRestore: boolean;
  canManageSettings: boolean;
  canCancelLoan: boolean;
  canManageMembers: boolean;
}

export interface User {
  id: string;
  name: string;
  username: string;
  email: string;
  password: string;
  pin: string;
  role: UserRole;
  avatarInitials: string;
  birthDate?: string;
  securityQuestion: string;
  securityAnswer: string;
  hasFingerprint?: boolean;
  biometricCredentialId?: string;
  biometricRegisteredAt?: string;
  createdAt: string;
  lastLogin?: string;
}

export type Librarian = User;

export interface LibrarySettings {
  libraryName: string;
  tagline: string;
  address: string;
  phone: string;
  logoImage?: string;
  defaultLibrarianName?: string;
  defaultBorrowerName?: string;
  headerMessage: string;
  footerMessage: string;
  defaultLoanDays: number;
  maxBooksPerLoan: number;
  maxExtensions: number;
  finePerDay: number;
  enableFingerprintLogin?: boolean;
  enableAutoBackup?: boolean;
  enableSplashScreen?: boolean;
  splashStyle?: 'default' | 'custom' | 'minimal';
  splashBackground?: string;
  splashSubtitle?: string;
}

export interface OperationalNote {
  id: string;
  date: string;
  authorName: string;
  title: string;
  content: string;
  category: 'sirkulasi' | 'koleksi' | 'perbaikan' | 'lainnya';
}

export interface LibraryBackupData {
  version: string;
  timestamp: string;
  exportedBy: string;
  books: Book[];
  loans: LoanRecord[];
  members: Member[];
  settings: LibrarySettings;
  users: User[];
  notes: OperationalNote[];
}
