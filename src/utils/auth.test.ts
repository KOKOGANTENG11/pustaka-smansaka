import test from 'node:test';
import assert from 'node:assert/strict';
import {
  hasPermission,
  generateInitials,
  validateRegistration,
  validatePasswordReset,
  authenticateWithPassword,
  authenticateWithPin,
} from './auth';
import { User } from '../types';
import { hashSecret, verifySecret, isHashedSecret } from './auth';

const sampleUsers: User[] = [
  {
    id: 'user-1',
    name: 'Budi Santoso',
    username: 'admin',
    email: 'budi@pustaka.sch.id',
    password: 'password123',
    pin: '1234',
    role: 'admin',
    avatarInitials: 'BS',
    securityQuestion: 'Nama kota kelahiran Anda?',
    securityAnswer: 'Surabaya',
    createdAt: '2026-01-01',
  },
  {
    id: 'user-2',
    name: 'Siti Rahma',
    username: 'siti',
    email: 'siti@pustaka.sch.id',
    password: 'password456',
    pin: '1111',
    role: 'librarian',
    avatarInitials: 'SR',
    securityQuestion: 'Nama hewan peliharaan pertama?',
    securityAnswer: 'Mimi',
    createdAt: '2026-01-01',
  },
];

test('RBAC permissions grant correct capabilities to admin and librarian', () => {
  assert.equal(hasPermission('admin', 'canAccessCatalog'), true);
  assert.equal(hasPermission('admin', 'canManageBooks'), true);
  assert.equal(hasPermission('admin', 'canManageUsers'), true);
  assert.equal(hasPermission('admin', 'canBackupRestore'), true);
  assert.equal(hasPermission('admin', 'canViewReports'), true);

  assert.equal(hasPermission('librarian', 'canAccessCatalog'), true);
  assert.equal(hasPermission('librarian', 'canManageMembers'), true);
  assert.equal(hasPermission('librarian', 'canManageBooks'), false);
  assert.equal(hasPermission('librarian', 'canManageUsers'), false);
  assert.equal(hasPermission('librarian', 'canBackupRestore'), false);
  assert.equal(hasPermission('librarian', 'canViewReports'), false);
});

test('generateInitials creates clean 2-letter uppercase initials', () => {
  assert.equal(generateInitials('Budi Santoso'), 'BS');
  assert.equal(generateInitials('Siti'), 'SI');
  assert.equal(generateInitials('Ahmad Yani Pratama'), 'AP');
});

test('validateRegistration enforces uniqueness, email, PIN and password rules', () => {
  const dupUser = validateRegistration({
    name: 'Test Staff',
    username: 'admin',
    email: 'new@pustaka.sch.id',
    password: 'securePassword',
    pin: '5555',
    existingUsers: sampleUsers,
  });
  assert.equal(dupUser.valid, false);
  assert.match(dupUser.error || '', /Username sudah digunakan/);

  const invalidPin = validateRegistration({
    name: 'Test Staff',
    username: 'staff1',
    email: 'staff@pustaka.sch.id',
    password: 'securePassword',
    pin: '123',
    existingUsers: sampleUsers,
  });
  assert.equal(invalidPin.valid, false);
  assert.match(invalidPin.error || '', /PIN petugas harus tepat 4 angka/);

  const valid = validateRegistration({
    name: 'Rian Wijaya',
    username: 'rian',
    email: 'rian@pustaka.sch.id',
    password: 'securePassword123',
    pin: '8888',
    existingUsers: sampleUsers,
  });
  assert.equal(valid.valid, true);
});

test('authenticateWithPassword and authenticateWithPin work accurately', async () => {
  const u1 = await authenticateWithPassword(sampleUsers, 'admin', 'password123');
  assert.ok(u1);
  assert.equal(u1?.name, 'Budi Santoso');

  const u2 = await authenticateWithPassword(sampleUsers, 'siti@pustaka.sch.id', 'password456');
  assert.ok(u2);
  assert.equal(u2?.name, 'Siti Rahma');

  const fail = await authenticateWithPassword(sampleUsers, 'admin', 'wrongpass');
  assert.equal(fail, null);

  const p1 = await authenticateWithPin(sampleUsers, 'user-2', '1111');
  assert.ok(p1);
  assert.equal(p1?.name, 'Siti Rahma');

  const pFail = await authenticateWithPin(sampleUsers, 'user-2', '0000');
  assert.equal(pFail, null);
});

test('validatePasswordReset checks security answer and new credentials', () => {
  const user = sampleUsers[1];

  const wrongAns = validatePasswordReset({
    user,
    securityAnswer: 'WrongCat',
    newPassword: 'newPassword123',
    newPin: '9999',
  });
  assert.equal(wrongAns.valid, false);
  assert.match(wrongAns.error || '', /Jawaban pertanyaan keamanan salah/);

  const success = validatePasswordReset({
    user,
    securityAnswer: 'mimi',
    newPassword: 'newPassword123',
    newPin: '9999',
  });
  assert.equal(success.valid, true);
});

test('hashSecret stores salted hashes and verifySecret checks them', async () => {
  const h1 = await hashSecret('rahasia-saya');
  const h2 = await hashSecret('rahasia-saya');
  assert.ok(isHashedSecret(h1));
  assert.notEqual(h1, h2, 'salt acak harus membuat hash berbeda');
  assert.ok(!h1.includes('rahasia-saya'));
  assert.equal(await verifySecret('rahasia-saya', h1), true);
  assert.equal(await verifySecret('salah', h1), false);
  assert.equal(await verifySecret('', h1), false);
  assert.equal(await verifySecret('apa-saja', ''), false);
  assert.equal(await verifySecret('lama123', 'lama123'), true, 'data teks polos lama tetap bisa login');
  assert.equal(isHashedSecret('lama123'), false);
});
