import { User, UserPermissions, UserRole } from '../types';

export const ROLE_PERMISSIONS: Record<UserRole, UserPermissions> = {
  admin: {
    canAccessCatalog: true,
    canManageBooks: true,
    canViewReports: true,
    canManageUsers: true,
    canBackupRestore: true,
    canManageSettings: true,
    canCancelLoan: true,
    canManageMembers: true,
  },
  librarian: {
    canAccessCatalog: true,
    canManageBooks: false,
    canViewReports: false,
    canManageUsers: false,
    canBackupRestore: false,
    canManageSettings: false,
    canCancelLoan: false,
    canManageMembers: true,
  },
};

const HASH_PREFIX = 'pbkdf2';
const HASH_ITERATIONS = 150_000;

function bytesToB64(bytes: Uint8Array): string {
  let bin = '';
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin);
}

function b64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function derive(plain: string, salt: Uint8Array, iterations: number): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(plain), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations },
    key,
    256
  );
  return new Uint8Array(bits);
}

/** True bila nilai tersimpan sudah berupa hash (bukan teks polos lama). */
export function isHashedSecret(stored?: string): boolean {
  return typeof stored === 'string' && stored.startsWith(HASH_PREFIX + '$');
}

/** Hash password/PIN dengan PBKDF2-SHA256 + salt acak. Format: pbkdf2$iterasi$salt$hash */
export async function hashSecret(plain: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await derive(plain, salt, HASH_ITERATIONS);
  return `${HASH_PREFIX}$${HASH_ITERATIONS}$${bytesToB64(salt)}$${bytesToB64(hash)}`;
}

/** Cocokkan input dengan nilai tersimpan. Data lama (teks polos) tetap bisa diverifikasi lalu di-upgrade. */
export async function verifySecret(plain: string, stored?: string): Promise<boolean> {
  if (!plain || !stored) return false;
  if (!isHashedSecret(stored)) return plain === stored;
  const [, iterRaw, saltB64, hashB64] = stored.split('$');
  const iterations = Number(iterRaw);
  if (!iterations || !saltB64 || !hashB64) return false;
  const expected = b64ToBytes(hashB64);
  const actual = await derive(plain, b64ToBytes(saltB64), iterations);
  if (expected.length !== actual.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected[i] ^ actual[i];
  return diff === 0;
}

export function hasPermission(role: UserRole, permission: keyof UserPermissions): boolean {
  const permissions = ROLE_PERMISSIONS[role];
  return Boolean(permissions && permissions[permission]);
}

export function generateInitials(name: string): string {
  if (!name) return 'PS';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) {
    return parts[0].substring(0, 2).toUpperCase();
  }
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function validateRegistration(data: {
  name: string;
  username: string;
  email: string;
  password: string;
  pin: string;
  existingUsers: User[];
}): { valid: boolean; error?: string } {
  if (!data.name || data.name.trim().length < 2) {
    return { valid: false, error: 'Nama lengkap minimal 2 karakter.' };
  }

  const cleanUsername = data.username.trim().toLowerCase();
  if (!cleanUsername || cleanUsername.length < 3) {
    return { valid: false, error: 'Username minimal 3 karakter tanpa spasi.' };
  }

  if (/\s/.test(cleanUsername)) {
    return { valid: false, error: 'Username tidak boleh mengandung spasi.' };
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!data.email || !emailRegex.test(data.email.trim())) {
    return { valid: false, error: 'Format email tidak valid.' };
  }

  const usernameTaken = data.existingUsers.some(
    (u) => u.username.toLowerCase() === cleanUsername
  );
  if (usernameTaken) {
    return { valid: false, error: 'Username sudah digunakan oleh petugas lain.' };
  }

  const emailTaken = data.existingUsers.some(
    (u) => u.email.toLowerCase() === data.email.trim().toLowerCase()
  );
  if (emailTaken) {
    return { valid: false, error: 'Email sudah terdaftar.' };
  }

  if (!data.password || data.password.length < 6) {
    return { valid: false, error: 'Password minimal 6 karakter.' };
  }

  if (!data.pin || !/^\d{4}$/.test(data.pin)) {
    return { valid: false, error: 'PIN petugas harus tepat 4 angka.' };
  }

  return { valid: true };
}

export function validatePasswordReset(data: {
  user: User;
  securityAnswer: string;
  newPassword: string;
  newPin: string;
}): { valid: boolean; error?: string } {
  if (!data.user) {
    return { valid: false, error: 'Pengguna tidak ditemukan.' };
  }

  const normalizedAnswer = data.securityAnswer.trim().toLowerCase();
  const correctAnswer = data.user.securityAnswer.trim().toLowerCase();

  if (normalizedAnswer !== correctAnswer) {
    return { valid: false, error: 'Jawaban pertanyaan keamanan salah.' };
  }

  if (!data.newPassword || data.newPassword.length < 6) {
    return { valid: false, error: 'Password baru minimal 6 karakter.' };
  }

  if (!data.newPin || !/^\d{4}$/.test(data.newPin)) {
    return { valid: false, error: 'PIN baru harus 4 angka.' };
  }

  return { valid: true };
}

export async function authenticateWithPassword(
  users: User[],
  identifier: string,
  password: string
): Promise<User | null> {
  const cleanId = identifier.trim().toLowerCase();
  const user = users.find(
    (u) =>
      u.username.toLowerCase() === cleanId ||
      u.email.toLowerCase() === cleanId
  );

  if (!user) return null;
  if (!(await verifySecret(password, user.password))) return null;
  return user;
}

export async function authenticateWithPin(
  users: User[],
  userId: string,
  pin: string
): Promise<User | null> {
  const user = users.find((u) => u.id === userId);
  if (!user) return null;
  if (!(await verifySecret(pin, user.pin))) return null;
  return user;
}
