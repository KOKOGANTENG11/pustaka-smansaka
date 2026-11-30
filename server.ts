import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import type { Book, LibrarySettings, LoanRecord, Member, OperationalNote } from './src/types/index.ts';
import { calculateLateFine, calculateDueDate, extendLoanRecord } from './src/utils/library.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'library-db.json');

interface LibraryDatabase {
  initialized: boolean;
  updatedAt: string;
  books: Book[];
  loans: LoanRecord[];
  members: Member[];
  notes: OperationalNote[];
  settings?: LibrarySettings;
}

function normalizeSettings(raw?: LibrarySettings): LibrarySettings | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  return {
    ...raw,
    splashStyle: raw.splashStyle === 'custom' ? 'custom' : 'default',
  };
}

function loadDatabase(): LibraryDatabase {
  try {
    if (fs.existsSync(DB_FILE)) {
      const raw = fs.readFileSync(DB_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as LibraryDatabase;
      return {
        initialized: Boolean(parsed.initialized),
        updatedAt: parsed.updatedAt || new Date().toISOString(),
        books: Array.isArray(parsed.books) ? parsed.books : [],
        loans: Array.isArray(parsed.loans) ? parsed.loans : [],
        members: Array.isArray(parsed.members) ? parsed.members : [],
        notes: Array.isArray(parsed.notes) ? parsed.notes : [],
        settings: normalizeSettings(parsed.settings),
      };
    }
  } catch (err) {
    console.warn('Gagal membaca database perpustakaan, memulai dengan state kosong:', err);
  }
  return {
    initialized: false,
    updatedAt: new Date().toISOString(),
    books: [],
    loans: [],
    members: [],
    notes: [],
  };
}

function saveDatabase(db: LibraryDatabase): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const payload = {
      ...db,
      updatedAt: db.updatedAt || new Date().toISOString(),
    };
    fs.writeFileSync(DB_FILE, JSON.stringify(payload, null, 2), 'utf-8');
  } catch (err) {
    console.warn('Gagal menyimpan database perpustakaan:', err);
  }
}

let memoryDb: LibraryDatabase = loadDatabase();

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'pustaka-smansaka-api', updatedAt: memoryDb.updatedAt });
  });

  // Ambil state online perpustakaan
  app.get('/api/library/state', (_req, res) => {
    res.json(memoryDb);
  });

  // Sinkronisasi state penuh (saat inisialisasi awal, update koleksi, setting, atau restore backup)
  app.post('/api/library/sync', (req, res) => {
    const body = req.body || {};
    const nowIso = new Date().toISOString();
    memoryDb = {
      initialized: true,
      updatedAt: nowIso,
      books: Array.isArray(body.books) ? body.books : memoryDb.books,
      loans: Array.isArray(body.loans) ? body.loans : memoryDb.loans,
      members: Array.isArray(body.members) ? body.members : memoryDb.members,
      notes: Array.isArray(body.notes) ? body.notes : memoryDb.notes,
      settings:
        body.settings && typeof body.settings === 'object'
          ? normalizeSettings(body.settings)
          : memoryDb.settings,
    };
    saveDatabase(memoryDb);
    res.json({ ok: true, updatedAt: memoryDb.updatedAt });
  });

  // Ajukan peminjaman buku online
  app.post('/api/loans', (req, res) => {
    const loan = (req.body?.loan ?? req.body) as LoanRecord | undefined;
    if (!loan || !Array.isArray(loan.items) || loan.items.length === 0) {
      res.status(400).json({ error: 'Data peminjaman atau daftar buku tidak valid.' });
      return;
    }

    const updatedBooks = memoryDb.books.map((book) => {
      const matchItem = loan.items.find((it) => it.bookId === book.id);
      if (!matchItem) return book;
      return {
        ...book,
        availableCopies: Math.max(0, book.availableCopies - matchItem.quantity),
      };
    });

    const sanitizedLoan: LoanRecord = {
      ...loan,
      dueDate: loan.dueDate || calculateDueDate(loan.borrowedAt || new Date().toISOString(), loan.durationDays || 7),
      status: 'dipinjam',
    };

    memoryDb = {
      ...memoryDb,
      initialized: true,
      updatedAt: new Date().toISOString(),
      books: updatedBooks,
      loans: [sanitizedLoan, ...memoryDb.loans.filter((l) => l.id !== sanitizedLoan.id)],
    };
    saveDatabase(memoryDb);

    res.json({ ok: true, loan: sanitizedLoan, updatedAt: memoryDb.updatedAt });
  });

  // Kembalikan buku pinjaman
  app.post('/api/loans/:id/return', (req, res) => {
    const targetId = req.params.id;
    const finePerDay = Number(req.body?.finePerDay ?? memoryDb.settings?.finePerDay ?? 1000);
    const target = memoryDb.loans.find((l) => l.id === targetId);

    if (!target) {
      res.status(404).json({ error: 'Data peminjaman tidak ditemukan.' });
      return;
    }

    if (target.status !== 'dipinjam') {
      res.status(400).json({ error: 'Peminjaman ini sudah selesai atau dibatalkan.' });
      return;
    }

    const returnedAt = new Date().toISOString();
    const { lateDays, fineAmount } = calculateLateFine(target.dueDate, returnedAt, finePerDay);

    const updatedLoan: LoanRecord = {
      ...target,
      returnedAt,
      lateDays,
      fineAmount,
      status: 'dikembalikan',
    };

    const updatedBooks = memoryDb.books.map((book) => {
      const matchItem = target.items.find((it) => it.bookId === book.id);
      if (!matchItem) return book;
      return {
        ...book,
        availableCopies: Math.min(book.totalCopies, book.availableCopies + matchItem.quantity),
      };
    });

    memoryDb = {
      ...memoryDb,
      updatedAt: returnedAt,
      books: updatedBooks,
      loans: memoryDb.loans.map((l) => (l.id === targetId ? updatedLoan : l)),
    };
    saveDatabase(memoryDb);

    res.json({ ok: true, loan: updatedLoan, updatedAt: memoryDb.updatedAt });
  });

  // Batalkan pinjaman aktif & kembalikan stok buku
  app.post('/api/loans/:id/cancel', (req, res) => {
    const targetId = req.params.id;
    const reason = typeof req.body?.reason === 'string' && req.body.reason.trim()
      ? req.body.reason.trim()
      : 'Dibatalkan oleh pustakawan';
    const target = memoryDb.loans.find((l) => l.id === targetId);

    if (!target) {
      res.status(404).json({ error: 'Data peminjaman tidak ditemukan.' });
      return;
    }
    if (target.status !== 'dipinjam') {
      res.status(400).json({ error: 'Hanya peminjaman aktif yang dapat dibatalkan.' });
      return;
    }

    const updatedLoan: LoanRecord = {
      ...target,
      status: 'dibatalkan',
      cancelReason: reason,
    };

    const updatedBooks = memoryDb.books.map((book) => {
      const matchItem = target.items.find((it) => it.bookId === book.id);
      if (!matchItem) return book;
      return {
        ...book,
        availableCopies: Math.min(book.totalCopies, book.availableCopies + matchItem.quantity),
      };
    });

    memoryDb = {
      ...memoryDb,
      updatedAt: new Date().toISOString(),
      books: updatedBooks,
      loans: memoryDb.loans.map((l) => (l.id === targetId ? updatedLoan : l)),
    };
    saveDatabase(memoryDb);

    res.json({ ok: true, loan: updatedLoan, updatedAt: memoryDb.updatedAt });
  });

  // Hapus riwayat pinjaman
  app.delete('/api/loans/:id', (req, res) => {
    const targetId = req.params.id;
    const restoreCopies = req.query.restoreCopies === 'true' || req.body?.restoreCopies === true;
    const target = memoryDb.loans.find((l) => l.id === targetId);

    if (!target) {
      res.status(404).json({ error: 'Data peminjaman tidak ditemukan.' });
      return;
    }

    const updatedBooks =
      restoreCopies && target.status === 'dipinjam'
        ? memoryDb.books.map((book) => {
            const matchItem = target.items.find((it) => it.bookId === book.id);
            if (!matchItem) return book;
            return {
              ...book,
              availableCopies: Math.min(book.totalCopies, book.availableCopies + matchItem.quantity),
            };
          })
        : memoryDb.books;

    memoryDb = {
      ...memoryDb,
      updatedAt: new Date().toISOString(),
      books: updatedBooks,
      loans: memoryDb.loans.filter((l) => l.id !== targetId),
    };
    saveDatabase(memoryDb);

    res.json({ ok: true, updatedAt: memoryDb.updatedAt });
  });

  // Perpanjang masa pinjam (+7 hari)
  app.post('/api/loans/:id/extend', (req, res) => {
    const targetId = req.params.id;
    const extraDays = Number(req.body?.extraDays ?? 7);
    const maxExtensions = Number(req.body?.maxExtensions ?? memoryDb.settings?.maxExtensions ?? 2);
    const target = memoryDb.loans.find((l) => l.id === targetId);

    if (!target) {
      res.status(404).json({ error: 'Data peminjaman tidak ditemukan.' });
      return;
    }

    try {
      const updatedLoan = extendLoanRecord(target, extraDays, maxExtensions);
      memoryDb = {
        ...memoryDb,
        updatedAt: new Date().toISOString(),
        loans: memoryDb.loans.map((l) => (l.id === targetId ? updatedLoan : l)),
      };
      saveDatabase(memoryDb);
      res.json({ ok: true, loan: updatedLoan, updatedAt: memoryDb.updatedAt });
    } catch (err: unknown) {
      const error = err as Error;
      res.status(400).json({ error: error.message || 'Gagal memperpanjang peminjaman.' });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(
      express.static(distPath, {
        maxAge: '1y',
        immutable: true,
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('.html') || filePath.endsWith('sw.js')) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      })
    );
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Pustaka SMANSAKA Online Server berjalan di http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Gagal menjalankan server:', err);
  process.exit(1);
});
