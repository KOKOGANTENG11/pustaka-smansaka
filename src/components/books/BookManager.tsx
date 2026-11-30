import React, { useState, useMemo, useRef } from 'react';
import { Book } from '../../types';
import { generateBarcodeSVG } from '../../utils/barcode';
import { generateBooksCSV, triggerDownload } from '../../utils/backup';
import { computeLibraryStats } from '../../utils/library';
import { playSuccessSound, playTapSound } from '../../utils/sound';
import { ModalPortal } from '../ui/ModalPortal';
import coverSastra from '../../assets/images/cover_sastra_nusantara_1795480422435.jpg';
import coverFilsafat from '../../assets/images/cover_filsafat_modern_1795480421014.jpg';
import coverSains from '../../assets/images/cover_sains_teknologi_1795480422200.jpg';
import coverSejarah from '../../assets/images/cover_sejarah_literasi_1795480423463.jpg';
import coverTeknologi from '../../assets/images/cover_teknologi_informatika_1795483031921.jpg';
import coverSeni from '../../assets/images/cover_seni_bahasa_1795483032009.jpg';
import coverEkonomi from '../../assets/images/cover_ekonomi_sosial_1795483032314.jpg';
import coverEnsiklopedia from '../../assets/images/cover_referensi_ensiklopedia_1795483032442.jpg';
import {
  Library,
  Plus,
  Search,
  Edit3,
  Trash2,
  Printer,
  FileSpreadsheet,
  X,
  BookOpen,
  Upload,
  Link as LinkIcon,
  Database,
} from 'lucide-react';

interface BookManagerProps {
  books: Book[];
  onAddBook: (book: Book) => void;
  onUpdateBook: (book: Book) => void;
  onDeleteBook: (bookId: string) => void;
  onLoadSampleData?: () => void;
}

const PRESET_COVERS = [
  { id: 'sastra', label: 'Sastra', src: coverSastra },
  { id: 'filsafat', label: 'Filsafat', src: coverFilsafat },
  { id: 'sains', label: 'Sains', src: coverSains },
  { id: 'sejarah', label: 'Sejarah', src: coverSejarah },
  { id: 'teknologi', label: 'Teknologi', src: coverTeknologi },
  { id: 'seni', label: 'Seni & Bahasa', src: coverSeni },
  { id: 'ekonomi', label: 'Ekonomi', src: coverEkonomi },
  { id: 'ensiklopedia', label: 'Ensiklopedia', src: coverEnsiklopedia },
];

const MINIMAL_COVER_COLORS = [
  '#065f46',
  '#0f766e',
  '#1e293b',
  '#1d4ed8',
  '#b45309',
  '#9f1239',
  '#6d28d9',
  '#3f3f46',
];

const CATEGORIES = [
  'Sastra & Fiksi',
  'Pengembangan Diri',
  'Sains & Pelajaran',
  'Sejarah & Sosial',
  'Teknologi',
  'Referensi & Umum',
];

export const BookManager: React.FC<BookManagerProps> = ({
  books,
  onAddBook,
  onUpdateBook,
  onDeleteBook,
  onLoadSampleData,
}) => {
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [onlyOutOfStock, setOnlyOutOfStock] = useState<boolean>(false);
  const [editingBook, setEditingBook] = useState<Book | null>(null);
  const [isFormOpen, setIsFormOpen] = useState<boolean>(false);
  const [barcodeBook, setBarcodeBook] = useState<Book | null>(null);
  const [deletingBook, setDeletingBook] = useState<Book | null>(null);

  // Form state
  const [title, setTitle] = useState<string>('');
  const [author, setAuthor] = useState<string>('');
  const [publisher, setPublisher] = useState<string>('');
  const [year, setYear] = useState<string>(String(new Date().getFullYear()));
  const [category, setCategory] = useState<string>(CATEGORIES[0]);
  const [isbn, setIsbn] = useState<string>('');
  const [shelfCode, setShelfCode] = useState<string>('Rak A-01');
  const [totalCopies, setTotalCopies] = useState<string>('3');
  const [availableCopies, setAvailableCopies] = useState<string>('3');
  const [pages, setPages] = useState<string>('');
  const [synopsis, setSynopsis] = useState<string>('');
  const [coverImage, setCoverImage] = useState<string>('');
  const [coverColor, setCoverColor] = useState<string>('#065f46');
  const [coverUrlInput, setCoverUrlInput] = useState<string>('');
  const [formError, setFormError] = useState<string | null>(null);
  const coverFileInputRef = useRef<HTMLInputElement | null>(null);

  const stats = useMemo(() => computeLibraryStats(books, []), [books]);

  const filteredBooks = useMemo(() => {
    const cleanQ = searchQuery.trim().toLowerCase();
    return books.filter((b) => {
      if (onlyOutOfStock && b.availableCopies > 0) return false;
      if (!cleanQ) return true;
      return (
        b.title.toLowerCase().includes(cleanQ) ||
        b.author.toLowerCase().includes(cleanQ) ||
        b.isbn.toLowerCase().includes(cleanQ) ||
        b.shelfCode.toLowerCase().includes(cleanQ)
      );
    });
  }, [books, searchQuery, onlyOutOfStock]);

  const openCreateForm = () => {
    setEditingBook(null);
    setTitle('');
    setAuthor('');
    setPublisher('');
    setYear(String(new Date().getFullYear()));
    setCategory(CATEGORIES[0]);
    setIsbn(`978602${Math.floor(1000000 + Math.random() * 8999999)}`);
    setShelfCode('Rak A-01');
    setTotalCopies('3');
    setAvailableCopies('3');
    setPages('');
    setSynopsis('');
    setCoverImage('');
    setCoverColor('#065f46');
    setCoverUrlInput('');
    setFormError(null);
    setIsFormOpen(true);
  };

  const openEditForm = (book: Book) => {
    setEditingBook(book);
    setTitle(book.title);
    setAuthor(book.author);
    setPublisher(book.publisher);
    setYear(String(book.year));
    setCategory(book.category);
    setIsbn(book.isbn);
    setShelfCode(book.shelfCode);
    setTotalCopies(String(book.totalCopies));
    setAvailableCopies(String(book.availableCopies));
    setPages(book.pages ? String(book.pages) : '');
    setSynopsis(book.synopsis || '');
    setCoverImage(book.coverImage || '');
    setCoverColor(book.coverColor || '#065f46');
    setCoverUrlInput(
      book.coverImage && book.coverImage.startsWith('http') ? book.coverImage : ''
    );
    setFormError(null);
    setIsFormOpen(true);
  };

  const processCoverImageSource = (src: string, onDoneCleanup?: () => void) => {
    const img = new Image();
    img.onload = () => {
      try {
        const maxSide = 480;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          setFormError('Perangkat gagal memproses kanvas gambar.');
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        setCoverImage(canvas.toDataURL('image/jpeg', 0.82));
        setCoverUrlInput('');
        setFormError(null);
      } catch {
        setFormError('Gagal mengonversi foto sampul. Silakan coba gambar lain.');
      } finally {
        onDoneCleanup?.();
      }
    };
    img.onerror = () => {
      onDoneCleanup?.();
      setFormError('Gagal memuat foto dari galeri. Pastikan file berupa gambar JPG, PNG, atau WEBP.');
    };
    img.src = src;
  };

  const handleCoverFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const looksLikeImage =
      file.type.startsWith('image/') ||
      /\.(jpe?g|png|webp|gif|bmp|avif|heic|heif)$/i.test(file.name);
    if (!looksLikeImage) {
      setFormError('Format file tidak didukung. Pilih foto gambar dari galeri (JPG, PNG, WEBP).');
      return;
    }

    setFormError(null);

    if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
      const objectUrl = URL.createObjectURL(file);
      processCoverImageSource(objectUrl, () => URL.revokeObjectURL(objectUrl));
      return;
    }

    const reader = new FileReader();
    reader.onload = (evt) => {
      const rawUrl = evt.target?.result;
      if (typeof rawUrl === 'string') {
        processCoverImageSource(rawUrl);
      } else {
        setFormError('Gagal membaca file foto dari galeri.');
      }
    };
    reader.onerror = () => {
      setFormError('Gagal membaca file foto dari galeri.');
    };
    reader.readAsDataURL(file);
  };

  const handleSaveBook = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    const cleanAuthor = author.trim();
    const cleanIsbn = isbn.trim();
    const cleanUrl = coverUrlInput.trim();
    const currentYear = new Date().getFullYear();

    if (!cleanTitle) {
      setFormError('Judul buku wajib diisi.');
      return;
    }
    if (!cleanAuthor) {
      setFormError('Nama pengarang wajib diisi.');
      return;
    }
    if (!cleanIsbn) {
      setFormError('Nomor ISBN / Barcode wajib diisi.');
      return;
    }
    const duplicateIsbn = books.some(
      (b) => b.id !== editingBook?.id && b.isbn.trim().toLowerCase() === cleanIsbn.toLowerCase()
    );
    if (duplicateIsbn) {
      setFormError(`ISBN "${cleanIsbn}" sudah terdaftar pada buku lain.`);
      return;
    }

    const rawTotal = Number(totalCopies);
    if (!Number.isFinite(rawTotal) || !Number.isInteger(rawTotal) || rawTotal < 1) {
      setFormError('Total eksemplar minimal 1 dan harus berupa angka bulat.');
      return;
    }

    const rawAvail = editingBook ? Number(availableCopies) : rawTotal;
    if (
      editingBook &&
      (!Number.isFinite(rawAvail) || !Number.isInteger(rawAvail) || rawAvail < 0 || rawAvail > rawTotal)
    ) {
      setFormError(`Jumlah tersedia harus antara 0 hingga ${rawTotal} eksemplar.`);
      return;
    }

    const rawYear = Number(year);
    if (!Number.isFinite(rawYear) || rawYear < 1800 || rawYear > currentYear + 1) {
      setFormError(`Tahun terbit tidak valid (1800–${currentYear + 1}).`);
      return;
    }

    let parsedPages: number | undefined;
    if (pages.trim()) {
      const rawPages = Number(pages);
      if (!Number.isFinite(rawPages) || !Number.isInteger(rawPages) || rawPages < 1) {
        setFormError('Jumlah halaman harus berupa angka bulat positif.');
        return;
      }
      parsedPages = rawPages;
    }

    if (cleanUrl && !/^https?:\/\//i.test(cleanUrl)) {
      setFormError('URL sampul harus diawali dengan http:// atau https://.');
      return;
    }

    const payload: Book = {
      id: editingBook ? editingBook.id : `bk-${Date.now()}`,
      title: cleanTitle,
      author: cleanAuthor,
      publisher: publisher.trim() || 'Penerbit Sekolah',
      year: Math.floor(rawYear),
      category,
      isbn: cleanIsbn,
      shelfCode: shelfCode.trim() || 'Rak A-01',
      totalCopies: rawTotal,
      availableCopies: editingBook ? rawAvail : rawTotal,
      pages: parsedPages,
      synopsis: synopsis.trim() || undefined,
      coverImage: coverImage || undefined,
      coverColor,
    };

    if (editingBook) {
      onUpdateBook(payload);
    } else {
      onAddBook(payload);
    }
    playSuccessSound();
    setIsFormOpen(false);
  };

  const handleAdjustAvailable = (book: Book, delta: number) => {
    const nextAvail = Math.max(0, Math.min(book.totalCopies, book.availableCopies + delta));
    if (nextAvail === book.availableCopies) return;
    playTapSound();
    onUpdateBook({ ...book, availableCopies: nextAvail });
  };

  const handleExportCSV = () => {
    const csv = generateBooksCSV(books);
    const dateStr = new Date().toISOString().split('T')[0];
    triggerDownload(csv, `Koleksi-Buku-${dateStr}.csv`, 'text/csv;charset=utf-8;');
  };

  return (
    <div className="flex-1 h-full overflow-y-auto px-4 sm:px-6 py-5 pb-28 md:pb-6 bg-[#F8FAFC] dark:bg-[#0B1120] space-y-4">
      {/* Header */}
      <div className="max-w-5xl mx-auto w-full flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-[20px] sm:text-[22px] font-semibold tracking-tight text-slate-900 dark:text-slate-100">
          Koleksi Buku
        </h2>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportCSV}
            className="px-3 py-2 rounded-md bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#1E293B] flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <FileSpreadsheet className="w-4 h-4 text-slate-500" />
            <span>Ekspor CSV</span>
          </button>

          <button
            type="button"
            onClick={openCreateForm}
            className="px-3.5 py-2 rounded-md bg-[#1E3A8A] hover:bg-[#172554] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Buku</span>
          </button>
        </div>
      </div>

      {/* 4 Summary Metrics Strip */}
      <div className="max-w-5xl mx-auto w-full rounded-lg bg-[#E2E8F0] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#1E293B] grid grid-cols-2 lg:grid-cols-4 gap-px overflow-hidden">
        <div className="p-4 bg-white dark:bg-[#111827]">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
            Total Judul
          </div>
          <div className="mt-1 text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {stats.totalTitles}
          </div>
        </div>
        <div className="p-4 bg-white dark:bg-[#111827]">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
            Total Eksemplar
          </div>
          <div className="mt-1 text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {stats.totalCopies}
          </div>
        </div>
        <div className="p-4 bg-white dark:bg-[#111827]">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
            Sedang Dipinjam
          </div>
          <div className="mt-1 text-2xl font-semibold tabular-nums text-[#D97706] dark:text-amber-400">
            {stats.borrowedCopies}
          </div>
        </div>
        <div className="p-4 bg-white dark:bg-[#111827]">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
            Tersedia di Rak
          </div>
          <div className="mt-1 text-2xl font-semibold tabular-nums text-[#059669] dark:text-emerald-400">
            {stats.availableCopies}
          </div>
        </div>
      </div>

      {/* Search & Filter */}
      <div className="max-w-5xl mx-auto w-full flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari judul, pengarang, ISBN, atau rak..."
            className="w-full h-9 pl-9 pr-3 bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] rounded-md text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
          />
        </div>
        <button
          type="button"
          onClick={() => setOnlyOutOfStock(!onlyOutOfStock)}
          className={`h-9 px-3 rounded-md text-xs font-medium border cursor-pointer tabular-nums transition-colors shrink-0 ${
            onlyOutOfStock
              ? 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-900/60 text-[#DC2626] dark:text-red-400'
              : 'bg-white dark:bg-[#111827] border-[#E2E8F0] dark:border-[#1E293B] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#1E293B]'
          }`}
        >
          Stok Habis ({books.filter((b) => b.availableCopies <= 0).length})
        </button>
      </div>

      {/* Inventory List (Mobile Cards + Desktop Table) */}
      <div className="max-w-5xl mx-auto w-full rounded-lg bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] overflow-hidden">
        {books.length === 0 ? (
          <div className="py-12 px-4 text-center">
            <div className="flex flex-col items-center justify-center space-y-2.5 max-w-sm mx-auto">
              <Library className="w-5 h-5 text-slate-400 dark:text-slate-500" />
              <p className="text-[13px] text-slate-600 dark:text-slate-400">
                Belum ada buku di daftar inventaris.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={openCreateForm}
                  className="h-8 px-3.5 rounded-md bg-[#1E3A8A] hover:bg-[#172554] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Tambah Buku</span>
                </button>
                {onLoadSampleData && (
                  <button
                    type="button"
                    onClick={onLoadSampleData}
                    className="h-8 px-3.5 rounded-md border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] hover:bg-slate-50 dark:hover:bg-[#1E293B] text-slate-700 dark:text-slate-200 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                  >
                    <Database className="w-3.5 h-3.5 text-[#1E3A8A] dark:text-[#3B82F6]" />
                    <span>Muat Data Contoh</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        ) : filteredBooks.length === 0 ? (
          <div className="py-10 px-4 text-center text-xs text-slate-500 dark:text-slate-400">
            Tidak ada buku yang cocok dengan kata kunci atau filter.
          </div>
        ) : (
          <>
            {/* Mobile Compact Inventory List */}
            <div className="md:hidden divide-y divide-[#E2E8F0] dark:divide-[#1E293B]">
              {filteredBooks.map((book) => {
                const isOut = book.availableCopies <= 0;
                return (
                  <div key={book.id} className="p-4 space-y-3">
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-14 rounded-[4px] overflow-hidden bg-slate-100 dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] shrink-0">
                        {book.coverImage ? (
                          <img
                            src={book.coverImage}
                            alt={book.title}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div
                            className="w-full h-full flex items-center justify-center text-white"
                            style={{ backgroundColor: book.coverColor || '#1E3A8A' }}
                          >
                            <BookOpen className="w-4 h-4" />
                          </div>
                        )}
                      </div>

                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-[13.5px] font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                            {book.title}
                          </h3>
                          {isOut ? (
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10.5px] font-semibold bg-red-50 dark:bg-red-950/40 text-[#DC2626] dark:text-red-400 shrink-0">
                              Habis
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10.5px] font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-[#059669] dark:text-emerald-400 shrink-0">
                              Tersedia
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {book.author} · {book.category}
                        </div>
                        <div className="text-[11.5px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                          {book.isbn} · {book.shelfCode}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <div className="inline-flex items-center gap-1 bg-[#F8FAFC] dark:bg-[#0B1120] px-1.5 py-1 rounded-md border border-[#E2E8F0] dark:border-[#1E293B]">
                        <button
                          type="button"
                          onClick={() => handleAdjustAvailable(book, -1)}
                          disabled={book.availableCopies <= 0}
                          aria-label={`Kurangi stok ${book.title}`}
                          className="w-6 h-6 rounded-[4px] bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] text-xs font-medium disabled:opacity-40 cursor-pointer flex items-center justify-center"
                        >
                          -
                        </button>
                        <span className="px-2 text-xs font-medium tabular-nums text-slate-800 dark:text-slate-200">
                          {book.availableCopies}/{book.totalCopies}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleAdjustAvailable(book, 1)}
                          disabled={book.availableCopies >= book.totalCopies}
                          aria-label={`Tambah stok ${book.title}`}
                          className="w-6 h-6 rounded-[4px] bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] text-xs font-medium disabled:opacity-40 cursor-pointer flex items-center justify-center"
                        >
                          +
                        </button>
                      </div>

                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setBarcodeBook(book)}
                          className="h-8 px-2.5 rounded-md border border-[#E2E8F0] dark:border-[#1E293B] text-xs font-medium text-slate-600 dark:text-slate-300 inline-flex items-center gap-1 cursor-pointer"
                          aria-label={`Label ISBN ${book.title}`}
                        >
                          <Printer className="w-3.5 h-3.5" />
                          <span>Label</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditForm(book)}
                          className="h-8 w-8 rounded-md border border-[#E2E8F0] dark:border-[#1E293B] text-slate-600 dark:text-slate-300 hover:text-[#1E3A8A] dark:hover:text-[#3B82F6] inline-flex items-center justify-center cursor-pointer"
                          aria-label={`Edit ${book.title}`}
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingBook(book)}
                          className="h-8 w-8 rounded-md border border-[#E2E8F0] dark:border-[#1E293B] text-slate-400 hover:text-[#DC2626] inline-flex items-center justify-center cursor-pointer"
                          aria-label={`Hapus ${book.title}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Structured Data Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#F8FAFC] dark:bg-[#0B1120]/60 border-b border-[#E2E8F0] dark:border-[#1E293B]">
                    <th className="py-2.5 px-4 text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                      Buku
                    </th>
                    <th className="py-2.5 px-4 text-[11px] font-semibold uppercase tracking-wider text-[#64748B] whitespace-nowrap">
                      ISBN &amp; Rak
                    </th>
                    <th className="py-2.5 px-4 text-[11px] font-semibold uppercase tracking-wider text-[#64748B] whitespace-nowrap">
                      Kategori
                    </th>
                    <th className="py-2.5 px-4 text-[11px] font-semibold uppercase tracking-wider text-[#64748B] whitespace-nowrap">
                      Stok
                    </th>
                    <th className="py-2.5 px-4 text-[11px] font-semibold uppercase tracking-wider text-[#64748B] whitespace-nowrap">
                      Status
                    </th>
                    <th className="py-2.5 px-4 text-[11px] font-semibold uppercase tracking-wider text-[#64748B] text-right whitespace-nowrap">
                      Aksi
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#1E293B]">
                  {filteredBooks.map((book) => {
                    const isOut = book.availableCopies <= 0;
                    return (
                      <tr
                        key={book.id}
                        className="hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B]/50 transition-colors"
                      >
                        <td className="py-3 px-4 min-w-[210px]">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-12 rounded-[4px] overflow-hidden bg-slate-100 dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] shrink-0">
                              {book.coverImage ? (
                                <img
                                  src={book.coverImage}
                                  alt={book.title}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <div
                                  className="w-full h-full flex items-center justify-center text-white"
                                  style={{ backgroundColor: book.coverColor || '#1E3A8A' }}
                                >
                                  <BookOpen className="w-4 h-4" />
                                </div>
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="text-[13.5px] font-medium text-slate-900 dark:text-slate-100 truncate max-w-[220px]">
                                {book.title}
                              </div>
                              <div className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-[220px]">
                                {book.author}
                              </div>
                            </div>
                          </div>
                        </td>

                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="text-xs font-mono tabular-nums text-slate-700 dark:text-slate-300">
                            {book.isbn}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {book.shelfCode}
                          </div>
                        </td>

                        <td className="py-3 px-4 text-[13px] text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {book.category}
                        </td>

                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="inline-flex items-center gap-1 bg-[#F8FAFC] dark:bg-[#0B1120] px-1.5 py-1 rounded-md border border-[#E2E8F0] dark:border-[#1E293B]">
                            <button
                              type="button"
                              onClick={() => handleAdjustAvailable(book, -1)}
                              disabled={book.availableCopies <= 0}
                              aria-label={`Kurangi stok ${book.title}`}
                              className="w-5 h-5 rounded-[4px] bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] text-xs font-medium disabled:opacity-40 cursor-pointer flex items-center justify-center"
                            >
                              -
                            </button>
                            <span className="px-1.5 text-xs font-medium tabular-nums text-slate-800 dark:text-slate-200">
                              {book.availableCopies}/{book.totalCopies}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleAdjustAvailable(book, 1)}
                              disabled={book.availableCopies >= book.totalCopies}
                              aria-label={`Tambah stok ${book.title}`}
                              className="w-5 h-5 rounded-[4px] bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] text-xs font-medium disabled:opacity-40 cursor-pointer flex items-center justify-center"
                            >
                              +
                            </button>
                          </div>
                        </td>

                        <td className="py-3 px-4 whitespace-nowrap">
                          {isOut ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-red-50 dark:bg-red-950/40 text-[#DC2626] dark:text-red-400">
                              Stok Habis
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-emerald-50 dark:bg-emerald-950/40 text-[#059669] dark:text-emerald-400">
                              Tersedia
                            </span>
                          )}
                        </td>

                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setBarcodeBook(book)}
                              className="p-1.5 rounded-md text-slate-500 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-[#1E293B] cursor-pointer transition-colors"
                              title="Cetak Label ISBN"
                              aria-label={`Label ISBN ${book.title}`}
                            >
                              <Printer className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditForm(book)}
                              className="p-1.5 rounded-md text-slate-500 hover:text-[#1E3A8A] dark:hover:text-[#3B82F6] hover:bg-slate-100 dark:hover:bg-[#1E293B] cursor-pointer transition-colors"
                              title="Edit Buku"
                              aria-label={`Edit ${book.title}`}
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingBook(book)}
                              className="p-1.5 rounded-md text-slate-400 hover:text-[#DC2626] hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer transition-colors"
                              title="Hapus Buku"
                              aria-label={`Hapus ${book.title}`}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Add / Edit Book Modal */}
      {isFormOpen && (
        <ModalPortal>
          <div className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-4 bg-slate-900/50 dark:bg-black/75 backdrop-blur-xs">
            <form
              onSubmit={handleSaveBook}
              className="w-full max-w-lg bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] rounded-lg overflow-hidden flex flex-col max-h-[88dvh]"
            >
              <div className="px-5 py-4 border-b border-[#E2E8F0] dark:border-[#1E293B] flex items-center justify-between">
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  {editingBook ? 'Ubah Data Buku' : 'Tambah Koleksi Buku Baru'}
                </h3>
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 space-y-3.5 overflow-y-auto text-xs">
                <div>
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] block mb-1">
                    Judul Buku *
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Contoh: Sang Pemimpi"
                    className="w-full h-9 px-3 bg-white dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] rounded-md text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] block mb-1">
                      Pengarang *
                    </label>
                    <input
                      type="text"
                      value={author}
                      onChange={(e) => setAuthor(e.target.value)}
                      placeholder="Contoh: Andrea Hirata"
                      className="w-full h-9 px-3 bg-white dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] rounded-md text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] block mb-1">
                      Penerbit
                    </label>
                    <input
                      type="text"
                      value={publisher}
                      onChange={(e) => setPublisher(e.target.value)}
                      placeholder="Bentang Pustaka"
                      className="w-full h-9 px-3 bg-white dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] rounded-md text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] block mb-1">
                      Kategori
                    </label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="w-full h-9 px-3 bg-white dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] rounded-md text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                    >
                      {CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] block mb-1">
                      Lokasi Rak
                    </label>
                    <input
                      type="text"
                      value={shelfCode}
                      onChange={(e) => setShelfCode(e.target.value)}
                      placeholder="Rak A-01"
                      className="w-full h-9 px-3 bg-white dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] rounded-md font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] block mb-1">
                      Tahun Terbit
                    </label>
                    <input
                      type="number"
                      value={year}
                      onChange={(e) => setYear(e.target.value)}
                      className="w-full h-9 px-3 bg-white dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] rounded-md font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] block mb-1">
                      ISBN / Barcode *
                    </label>
                    <input
                      type="text"
                      value={isbn}
                      onChange={(e) => setIsbn(e.target.value)}
                      className="w-full h-9 px-3 bg-white dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] rounded-md font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] block mb-1">
                      Total Eksemplar
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={totalCopies}
                      onChange={(e) => setTotalCopies(e.target.value)}
                      className="w-full h-9 px-3 bg-white dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] rounded-md font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                    />
                  </div>
                  {editingBook ? (
                    <div>
                      <label className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] block mb-1">
                        Tersedia
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={availableCopies}
                        onChange={(e) => setAvailableCopies(e.target.value)}
                        className="w-full h-9 px-3 bg-white dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] rounded-md font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                      />
                    </div>
                  ) : (
                    <div>
                      <label className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] block mb-1">
                        Jumlah Halaman
                      </label>
                      <input
                        type="number"
                        value={pages}
                        onChange={(e) => setPages(e.target.value)}
                        placeholder="320"
                        className="w-full h-9 px-3 bg-white dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] rounded-md font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                      />
                    </div>
                  )}
                </div>

                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                      Sampul Buku (Galeri / URL / Preset)
                    </label>
                    <div className="flex items-center gap-1.5">
                      <input
                        ref={coverFileInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handleCoverFileUpload}
                        className="hidden"
                        aria-label="Unggah foto sampul dari galeri"
                      />
                      <button
                        type="button"
                        onClick={() => coverFileInputRef.current?.click()}
                        className="px-3 py-1.5 rounded-md bg-[#1E3A8A] hover:bg-[#172554] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white text-[11px] font-medium flex items-center gap-1.5 cursor-pointer"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>Pilih dari Galeri</span>
                      </button>
                      {coverImage && (
                        <button
                          type="button"
                          onClick={() => {
                            setCoverImage('');
                            setCoverUrlInput('');
                          }}
                          className="px-2.5 py-1.5 rounded-md bg-red-50 dark:bg-red-950/40 hover:bg-red-100 text-[#DC2626] dark:text-red-300 text-[11px] font-medium cursor-pointer"
                        >
                          Hapus Foto
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Live Cover Preview */}
                  <div className="flex items-center gap-3 p-2.5 rounded-md bg-[#F8FAFC] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B]">
                    <div className="w-12 aspect-[3/4] rounded-[4px] overflow-hidden bg-slate-100 dark:bg-[#111827] shrink-0 border border-[#E2E8F0] dark:border-[#1E293B]">
                      {coverImage ? (
                        <img
                          src={coverImage}
                          alt="Pratinjau sampul buku"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div
                          className="w-full h-full flex items-center justify-center p-1 text-center text-[9px] leading-tight font-semibold text-white"
                          style={{ backgroundColor: coverColor }}
                        >
                          {title.trim() || 'Sampul'}
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">
                        {coverImage
                          ? coverImage.startsWith('data:')
                            ? 'Foto Sampul dari Galeri'
                            : coverImage.startsWith('http')
                            ? 'Foto Sampul dari URL'
                            : 'Sampul Preset Pilihan'
                          : 'Sampul Minimalis (Tanpa Foto)'}
                      </div>
                      <div className="text-[11px] text-slate-500 leading-snug">
                        Ketuk Pilih dari Galeri untuk mengunggah foto sampul dari perangkat.
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {PRESET_COVERS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          setCoverImage(preset.src);
                          setCoverUrlInput('');
                          setFormError(null);
                        }}
                        title={preset.label}
                        className={`p-0.5 rounded-md border cursor-pointer transition-all ${
                          coverImage === preset.src
                            ? 'border-[#1E3A8A] dark:border-[#3B82F6] ring-2 ring-[#2563EB]/25'
                            : 'border-[#E2E8F0] dark:border-[#1E293B] opacity-75 hover:opacity-100'
                        }`}
                      >
                        <img src={preset.src} alt={preset.label} className="w-9 h-12 object-cover rounded-[4px]" />
                      </button>
                    ))}

                    <button
                      type="button"
                      onClick={() => {
                        setCoverImage('');
                        setCoverUrlInput('');
                      }}
                      className={`px-3 py-1.5 rounded-md border text-[11px] font-medium cursor-pointer ${
                        !coverImage
                          ? 'border-[#1E3A8A] dark:border-[#3B82F6] bg-[#1E3A8A]/5 dark:bg-[#3B82F6]/15 text-[#1E3A8A] dark:text-[#60A5FA]'
                          : 'border-[#E2E8F0] dark:border-[#1E293B] text-slate-500'
                      }`}
                    >
                      Sampul Minimalis
                    </button>
                  </div>

                  {/* Custom URL Input */}
                  <div className="relative">
                    <LinkIcon className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="url"
                      value={coverUrlInput}
                      onChange={(e) => {
                        const val = e.target.value;
                        setCoverUrlInput(val);
                        const trimmed = val.trim();
                        if (!trimmed) {
                          if (coverImage.startsWith('http')) setCoverImage('');
                        } else if (/^https?:\/\//i.test(trimmed)) {
                          setCoverImage(trimmed);
                        }
                      }}
                      placeholder="Atau tempel URL gambar sampul (https://...)"
                      className="w-full h-9 pl-8 pr-3 bg-white dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] rounded-md text-[11px] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                    />
                  </div>

                  {/* Color Swatches when Minimalist Cover is selected */}
                  {!coverImage && (
                    <div className="flex items-center gap-2 pt-0.5">
                      <span className="text-[11px] text-slate-500 font-medium">Warna:</span>
                      <div className="flex flex-wrap gap-1.5">
                        {MINIMAL_COVER_COLORS.map((clr) => (
                          <button
                            key={clr}
                            type="button"
                            onClick={() => setCoverColor(clr)}
                            aria-label={`Pilih warna sampul ${clr}`}
                            className={`w-5 h-5 rounded-full cursor-pointer transition-transform ${
                              coverColor === clr ? 'ring-2 ring-offset-2 ring-[#2563EB] scale-110' : 'opacity-80 hover:opacity-100'
                            }`}
                            style={{ backgroundColor: clr }}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div>
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] block mb-1">
                    Sinopsis Singkat
                  </label>
                  <textarea
                    rows={2}
                    value={synopsis}
                    onChange={(e) => setSynopsis(e.target.value)}
                    placeholder="Deskripsi singkat isi buku..."
                    className="w-full px-3 py-2 bg-white dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] rounded-md text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                  />
                </div>

                {formError && (
                  <div className="p-2.5 rounded-md bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-[#DC2626] dark:text-red-300 font-medium">
                    {formError}
                  </div>
                )}
              </div>

              <div className="p-4 bg-[#F8FAFC] dark:bg-[#0B1120] border-t border-[#E2E8F0] dark:border-[#1E293B] flex gap-2">
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  className="flex-1 py-2 rounded-md border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-200 font-medium text-xs cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-[2] py-2 rounded-md bg-[#1E3A8A] hover:bg-[#172554] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white font-medium text-xs cursor-pointer"
                >
                  {editingBook ? 'Simpan Perubahan' : 'Simpan Buku Baru'}
                </button>
              </div>
            </form>
          </div>
        </ModalPortal>
      )}

      {/* ISBN Label Preview Modal */}
      {barcodeBook && (
        <ModalPortal>
          <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-900/50 dark:bg-black/75 backdrop-blur-xs">
            <div className="w-full max-w-sm bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] rounded-lg overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#E2E8F0] dark:border-[#1E293B] flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Label Rak &amp; Barcode ISBN
                </h3>
                <button
                  type="button"
                  onClick={() => setBarcodeBook(null)}
                  className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-6 flex flex-col items-center text-center space-y-3">
                <div className="p-4 bg-white text-slate-900 rounded-md border border-[#E2E8F0] w-full flex flex-col items-center space-y-2">
                  <div className="text-[10px] font-semibold uppercase tracking-widest text-slate-500">
                    {barcodeBook.shelfCode} · {barcodeBook.category}
                  </div>
                  <div className="text-xs font-semibold line-clamp-1">{barcodeBook.title}</div>
                  <div
                    dangerouslySetInnerHTML={{
                      __html: generateBarcodeSVG(barcodeBook.isbn, 210, 52),
                    }}
                  />
                  <div className="font-mono text-xs font-semibold tracking-widest tabular-nums">
                    {barcodeBook.isbn}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="w-full py-2 rounded-md bg-[#1E3A8A] hover:bg-[#172554] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white font-medium text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  <span>Cetak Label</span>
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* Delete Confirmation Modal */}
      {deletingBook && (
        <ModalPortal>
          <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-900/50 dark:bg-black/75 backdrop-blur-xs">
            <div className="w-full max-w-sm bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] rounded-lg p-5 space-y-4">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Hapus Buku dari Koleksi?
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Buku <strong>{deletingBook.title}</strong> akan dihapus permanen dari katalog perpustakaan.
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setDeletingBook(null)}
                  className="flex-1 py-2 rounded-md border border-[#E2E8F0] dark:border-[#1E293B] text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDeleteBook(deletingBook.id);
                    setDeletingBook(null);
                  }}
                  className="flex-1 py-2 rounded-md bg-[#DC2626] hover:bg-red-700 text-white text-xs font-medium cursor-pointer"
                >
                  Hapus
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}
    </div>
  );
};
