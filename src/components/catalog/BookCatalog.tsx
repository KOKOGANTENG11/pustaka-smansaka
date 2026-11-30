import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Book, BorrowBagItem, LibrarySettings } from '../../types';
import { DEFAULT_SETTINGS } from '../../data/initialData';
import { canAddBookToBag, filterCatalogBooks } from '../../utils/library';
import { playBeepSound, playErrorSound } from '../../utils/sound';
import { ModalPortal } from '../ui/ModalPortal';
import {
  Search,
  ScanBarcode,
  BookOpen,
  Plus,
  Minus,
  ArrowRight,
  Trash2,
  X,
  BookMarked,
  MapPin,
  Database,
} from 'lucide-react';

interface BookCatalogProps {
  books: Book[];
  bag: BorrowBagItem[];
  settings?: LibrarySettings;
  onAddToBag: (book: Book) => void;
  onUpdateBagQuantity: (bookId: string, qty: number) => void;
  onRemoveFromBag: (bookId: string) => void;
  onClearBag: () => void;
  onOpenScanner: () => void;
  onProceedBorrow: () => void;
  onNavigateToBooks?: () => void;
  onLoadSampleData?: () => void;
}

export const BookCatalog: React.FC<BookCatalogProps> = ({
  books,
  bag,
  settings = DEFAULT_SETTINGS,
  onAddToBag,
  onUpdateBagQuantity,
  onRemoveFromBag,
  onClearBag,
  onOpenScanner,
  onProceedBorrow,
  onNavigateToBooks,
  onLoadSampleData,
}) => {
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('Semua');
  const [onlyAvailable, setOnlyAvailable] = useState<boolean>(false);
  const [selectedBook, setSelectedBook] = useState<Book | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const categories = useMemo(() => {
    const set = new Set<string>();
    books.forEach((b) => {
      if (b.category) set.add(b.category);
    });
    return ['Semua', ...Array.from(set)];
  }, [books]);

  const filteredBooks = useMemo(() => {
    return filterCatalogBooks(books, searchQuery, selectedCategory, onlyAvailable);
  }, [books, searchQuery, selectedCategory, onlyAvailable]);

  const totalBooksInBag = useMemo(() => {
    return bag.reduce((sum, item) => sum + item.quantity, 0);
  }, [bag]);

  const showNotice = (msg: string) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToastMessage(msg);
    toastTimerRef.current = setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 2600);
  };

  const handleBorrowAdd = (book: Book) => {
    const check = canAddBookToBag(book, bag, settings.maxBooksPerLoan);
    if (!check.allowed) {
      playErrorSound();
      showNotice(check.reason || 'Buku tidak dapat ditambahkan.');
      return;
    }
    playBeepSound();
    navigator.vibrate?.(20);
    onAddToBag(book);
  };

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-[#F8FAFC] dark:bg-[#0B1120] relative">
      <div className="flex-1 flex flex-col h-full overflow-hidden px-4 sm:px-6 pt-5 pb-0 min-w-0">
        {/* Page Header */}
        <div className="max-w-5xl mx-auto w-full flex flex-wrap items-center justify-between gap-3 mb-4 shrink-0">
          <div className="flex items-baseline gap-2.5">
            <h2 className="text-[20px] sm:text-[22px] font-semibold tracking-tight text-slate-900 dark:text-slate-100">
              Katalog Buku
            </h2>
            {books.length > 0 && (
              <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {filteredBooks.length} dari {books.length} judul
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setOnlyAvailable(!onlyAvailable)}
              className={`h-9 px-3 rounded-md text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap focus:outline-none focus:ring-2 focus:ring-[#2563EB] ${
                onlyAvailable
                  ? 'bg-[#1E3A8A]/10 dark:bg-[#3B82F6]/15 text-[#1E3A8A] dark:text-[#60A5FA] border-[#1E3A8A]/30 dark:border-[#3B82F6]/40'
                  : 'bg-white dark:bg-[#111827] text-slate-600 dark:text-slate-300 border-[#E2E8F0] dark:border-[#1E293B] hover:bg-slate-50 dark:hover:bg-[#1E293B]'
              }`}
            >
              Tersedia Saja
            </button>

            <button
              type="button"
              onClick={onOpenScanner}
              className="h-9 flex items-center gap-1.5 px-3.5 bg-[#1E3A8A] hover:bg-[#172554] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white rounded-md text-xs font-medium transition-colors shrink-0 cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              title="Pindai ISBN buku via kamera atau scanner USB"
            >
              <ScanBarcode className="w-4 h-4" />
              <span>Scan ISBN</span>
            </button>
          </div>
        </div>

        {/* Search & Category Row */}
        <div className="max-w-5xl mx-auto w-full space-y-2.5 mb-4 shrink-0">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari judul, pengarang, ISBN, atau rak..."
              className="w-full h-10 pl-9 pr-14 bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] rounded-md text-[13px] sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB] dark:focus:border-[#3B82F6] transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 font-medium cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>

          {categories.length > 1 && (
            <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`h-8 px-3 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    selectedCategory === cat
                      ? 'bg-[#1E3A8A] dark:bg-[#3B82F6] text-white'
                      : 'bg-white dark:bg-[#111827] text-slate-600 dark:text-slate-400 border border-[#E2E8F0] dark:border-[#1E293B] hover:bg-slate-50 dark:hover:bg-[#1E293B]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Limit / Stock Toast Feedback */}
        {toastMessage && (
          <div className="max-w-5xl mx-auto w-full mb-3 px-3.5 py-2 bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 rounded-md text-xs font-medium text-[#D97706] dark:text-amber-300 shrink-0">
            {toastMessage}
          </div>
        )}

        {/* Books Grid */}
        <div className="flex-1 overflow-y-auto pr-0.5 pb-44 md:pb-24 max-w-5xl mx-auto w-full">
          {books.length === 0 ? (
            <div className="py-12 px-2 sm:px-4 border-t border-[#E2E8F0] dark:border-[#1E293B] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Katalog buku masih kosong
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md">
                  Input judul baru di menu Koleksi atau muat contoh data untuk mencoba proses peminjaman.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {onNavigateToBooks && (
                  <button
                    type="button"
                    onClick={onNavigateToBooks}
                    className="h-9 px-3.5 bg-[#1E3A8A] hover:bg-[#172554] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white font-medium text-xs rounded-md flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <BookOpen className="w-4 h-4" />
                    <span>Input Buku</span>
                  </button>
                )}
                {onLoadSampleData && (
                  <button
                    type="button"
                    onClick={onLoadSampleData}
                    className="h-9 px-3.5 bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] hover:bg-slate-50 dark:hover:bg-[#1E293B] text-slate-700 dark:text-slate-200 font-medium text-xs rounded-md flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Database className="w-3.5 h-3.5 text-[#1E3A8A] dark:text-[#3B82F6]" />
                    <span>Muat Data Contoh</span>
                  </button>
                )}
              </div>
            </div>
          ) : filteredBooks.length === 0 ? (
            <div className="py-10 border-t border-[#E2E8F0] dark:border-[#1E293B] flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Tidak ada buku yang cocok dengan kata kunci atau filter aktif.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory('Semua');
                  setOnlyAvailable(false);
                }}
                className="h-8 px-3 rounded-md border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                Tampilkan Semua
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
              {filteredBooks.map((book) => {
                const isOut = book.availableCopies <= 0;
                const inBag = bag.find((it) => it.book.id === book.id);
                const qtyInBag = inBag ? inBag.quantity : 0;

                return (
                  <article
                    key={book.id}
                    className={`rounded-lg border bg-white dark:bg-[#111827] overflow-hidden flex flex-col justify-between transition-colors duration-150 ${
                      isOut
                        ? 'border-[#E2E8F0] dark:border-[#1E293B] opacity-75'
                        : inBag
                        ? 'border-[#1E3A8A] dark:border-[#3B82F6] ring-1 ring-[#1E3A8A]/20 dark:ring-[#3B82F6]/30'
                        : 'border-[#E2E8F0] dark:border-[#1E293B] hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    {/* Clickable Cover & Metadata Area -> Opens Detail Modal */}
                    <button
                      type="button"
                      onClick={() => setSelectedBook(book)}
                      className="text-left flex flex-col flex-1 cursor-pointer group focus:outline-none"
                    >
                      <div className="relative w-full aspect-[3/4] bg-slate-100 dark:bg-[#0B1120] overflow-hidden border-b border-[#E2E8F0] dark:border-[#1E293B]">
                        {book.coverImage ? (
                          <img
                            src={book.coverImage}
                            alt={`Sampul buku ${book.title}`}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                          />
                        ) : (
                          <div
                            className="w-full h-full flex flex-col justify-between p-3.5 sm:p-4 text-white"
                            style={{ backgroundColor: book.coverColor || '#1E3A8A' }}
                          >
                            <span className="text-[10px] font-mono uppercase tracking-wider opacity-85">
                              {book.shelfCode}
                            </span>
                            <div className="font-semibold text-sm leading-snug line-clamp-3">
                              {book.title}
                            </div>
                            <span className="text-[11px] opacity-85 truncate">{book.author}</span>
                          </div>
                        )}
                      </div>

                      <div className="p-2.5 sm:p-3 flex-1 flex flex-col justify-between gap-1.5">
                        <div>
                          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
                            {book.category} · {book.shelfCode}
                          </div>
                          <h3 className="mt-1 font-semibold text-[13px] sm:text-sm text-slate-900 dark:text-slate-100 line-clamp-2 leading-snug">
                            {book.title}
                          </h3>
                          <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                            {book.author}
                          </p>
                        </div>

                        <div className="pt-1 text-xs tabular-nums font-medium">
                          {isOut ? (
                            <span className="text-[#DC2626] dark:text-red-400">Stok habis</span>
                          ) : (
                            <span className="text-[#059669] dark:text-emerald-400">
                              Tersedia {book.availableCopies}/{book.totalCopies}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>

                    {/* Card Action Bar */}
                    <div className="px-2.5 sm:px-3 py-2 border-t border-[#E2E8F0] dark:border-[#1E293B] flex items-center justify-between gap-2">
                      <span className="text-[11px] font-mono tabular-nums text-slate-400 dark:text-slate-500 truncate min-w-0">
                        {book.isbn}
                      </span>

                      {qtyInBag > 0 ? (
                        <div className="flex items-center gap-1 bg-[#F8FAFC] dark:bg-[#0B1120] rounded-md p-0.5 border border-[#E2E8F0] dark:border-[#1E293B] shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              qtyInBag <= 1
                                ? onRemoveFromBag(book.id)
                                : onUpdateBagQuantity(book.id, qtyInBag - 1)
                            }
                            aria-label={`Kurangi ${book.title}`}
                            className="w-7 h-7 rounded-[4px] bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] text-slate-700 dark:text-slate-200 flex items-center justify-center hover:bg-slate-50 cursor-pointer"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="w-5 text-center text-xs font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                            {qtyInBag}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleBorrowAdd(book)}
                            disabled={qtyInBag >= book.availableCopies || totalBooksInBag >= settings.maxBooksPerLoan}
                            aria-label={`Tambah ${book.title}`}
                            className="w-7 h-7 rounded-[4px] bg-[#1E3A8A] dark:bg-[#3B82F6] text-white flex items-center justify-center hover:bg-[#172554] dark:hover:bg-[#2563EB] cursor-pointer disabled:opacity-40"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleBorrowAdd(book)}
                          disabled={isOut}
                          className="h-8 px-2.5 rounded-md bg-[#1E3A8A] hover:bg-[#172554] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] disabled:bg-slate-100 dark:disabled:bg-[#1E293B] text-white disabled:text-slate-400 text-xs font-medium flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed transition-colors shrink-0"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Pinjam</span>
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>

        {/* Bottom Floating Borrow Bag Bar */}
        {bag.length > 0 && (
          <div className="fixed bottom-[74px] md:bottom-6 inset-x-3 md:inset-x-auto md:right-6 z-50 max-w-md md:w-96 mx-auto animate-in slide-in-from-bottom-4 duration-200">
            <div className="bg-slate-900 dark:bg-[#111827] text-white rounded-lg p-3 shadow-md border border-slate-800 dark:border-[#1E293B] flex items-center justify-between gap-3">
              <div className="pl-1 min-w-0">
                <div className="text-[11px] text-slate-400 font-medium tabular-nums">
                  Tas Pinjam · Maks {settings.maxBooksPerLoan} buku
                </div>
                <div className="text-sm font-semibold text-white tabular-nums truncate">
                  {totalBooksInBag} Buku Dipilih ({bag.length} Judul)
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={onClearBag}
                  className="p-2 rounded-md bg-slate-800 hover:bg-red-950 text-slate-300 hover:text-red-400 cursor-pointer transition-colors"
                  title="Kosongkan Tas Pinjam"
                  aria-label="Kosongkan Tas Pinjam"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onProceedBorrow}
                  className="py-2 px-3.5 bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-md font-medium text-xs sm:text-sm flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <span>Ajukan Pinjam</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* BOOK DETAIL MODAL */}
      {selectedBook && (
        <ModalPortal>
          <div
            className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-4 bg-slate-900/50 dark:bg-black/75 backdrop-blur-xs animate-in fade-in duration-150"
            onClick={() => setSelectedBook(null)}
          >
            <div
              className="w-full max-w-lg bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] rounded-lg overflow-hidden flex flex-col max-h-[88dvh]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-5 py-3.5 border-b border-[#E2E8F0] dark:border-[#1E293B] flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {selectedBook.category} · {selectedBook.shelfCode}
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedBook(null)}
                  className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B] cursor-pointer"
                  aria-label="Tutup detail buku"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 overflow-y-auto space-y-4">
                <div className="flex flex-col sm:flex-row gap-4">
                  <div className="w-32 sm:w-36 aspect-[3/4] rounded-md overflow-hidden bg-slate-100 dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] shrink-0 mx-auto sm:mx-0">
                    {selectedBook.coverImage ? (
                      <img
                        src={selectedBook.coverImage}
                        alt={`Sampul ${selectedBook.title}`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div
                        className="w-full h-full flex items-center justify-center p-3 text-center text-white font-semibold text-sm"
                        style={{ backgroundColor: selectedBook.coverColor || '#1E3A8A' }}
                      >
                        {selectedBook.title}
                      </div>
                    )}
                  </div>

                  <div className="flex-1 space-y-2">
                    <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                      {selectedBook.title}
                    </h2>
                    <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
                      Oleh {selectedBook.author}
                    </p>

                    <div className="pt-2 space-y-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      <div>
                        Penerbit: {selectedBook.publisher} ({selectedBook.year})
                      </div>
                      <div>
                        ISBN: <span className="font-mono">{selectedBook.isbn}</span>
                      </div>
                      {selectedBook.pages && <div>Tebal: {selectedBook.pages} halaman</div>}
                      <div className="flex items-center gap-1.5 text-[#059669] dark:text-emerald-400 font-medium pt-1">
                        <MapPin className="w-3.5 h-3.5" />
                        <span>
                          Lokasi: {selectedBook.shelfCode} · Tersedia {selectedBook.availableCopies} dari{' '}
                          {selectedBook.totalCopies} eksemplar
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {selectedBook.synopsis && (
                  <div className="pt-3 border-t border-[#E2E8F0] dark:border-[#1E293B]">
                    <h4 className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] mb-1.5">
                      Ringkasan Buku
                    </h4>
                    <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                      {selectedBook.synopsis}
                    </p>
                  </div>
                )}
              </div>

              <div className="p-4 bg-[#F8FAFC] dark:bg-[#0B1120] border-t border-[#E2E8F0] dark:border-[#1E293B] flex items-center justify-between gap-3">
                <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  Durasi standar{' '}
                  <strong className="text-slate-800 dark:text-slate-200">
                    {settings.defaultLoanDays} hari
                  </strong>
                </div>
                <button
                  type="button"
                  disabled={selectedBook.availableCopies <= 0}
                  onClick={() => {
                    handleBorrowAdd(selectedBook);
                    setSelectedBook(null);
                  }}
                  className="px-4 py-2 bg-[#1E3A8A] hover:bg-[#172554] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] disabled:bg-slate-200 dark:disabled:bg-[#1E293B] text-white disabled:text-slate-400 font-medium text-xs rounded-md flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed transition-colors"
                >
                  <BookMarked className="w-4 h-4" />
                  <span>
                    {selectedBook.availableCopies <= 0 ? 'Stok Habis' : 'Tambah ke Tas Pinjam'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}
    </div>
  );
};
