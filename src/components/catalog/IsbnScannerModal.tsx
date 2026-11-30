import React, { useState, useEffect, useRef } from 'react';
import { Book } from '../../types';
import { playBeepSound, playErrorSound } from '../../utils/sound';
import { LoadingSpinner } from '../ui/LoadingSpinner';
import { ModalPortal } from '../ui/ModalPortal';
import {
  ScanBarcode,
  Camera,
  X,
  Keyboard,
  Check,
  AlertCircle,
  Zap,
  Usb,
  Flashlight,
  RefreshCw,
} from 'lucide-react';

interface IsbnScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  books: Book[];
  onScanBook: (book: Book) => void;
}

export const IsbnScannerModal: React.FC<IsbnScannerModalProps> = ({
  isOpen,
  onClose,
  books,
  onScanBook,
}) => {
  const [activeMode, setActiveMode] = useState<'usb' | 'camera'>(() => {
    const isMobile = typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    return isMobile ? 'camera' : 'usb';
  });
  const [manualCode, setManualCode] = useState<string>('');
  const [lastScanned, setLastScanned] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [isCameraLoading, setIsCameraLoading] = useState<boolean>(false);
  const [isCameraActive, setIsCameraActive] = useState<boolean>(false);
  const [cameraFacing, setCameraFacing] = useState<'environment' | 'user'>('environment');
  const [hasTorch, setHasTorch] = useState<boolean>(false);
  const [isTorchOn, setIsTorchOn] = useState<boolean>(false);
  const [isContinuousScan, setIsContinuousScan] = useState<boolean>(true);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const scanIntervalRef = useRef<number | null>(null);
  const latestProcessRef = useRef<(code: string) => void>(() => {});
  const lastDetectedRef = useRef<{ code: string; at: number }>({ code: '', at: 0 });

  const stopCamera = () => {
    if (scanIntervalRef.current) {
      clearInterval(scanIntervalRef.current);
      scanIntervalRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsCameraActive(false);
    setIsCameraLoading(false);
    setIsTorchOn(false);
  };

  const handleProcessIsbn = (code: string) => {
    const cleanCode = code.trim();
    if (!cleanCode) return;

    const matched = books.find(
      (b) =>
        b.isbn.toLowerCase() === cleanCode.toLowerCase() ||
        b.shelfCode.toLowerCase() === cleanCode.toLowerCase()
    );

    if (matched) {
      if (matched.availableCopies <= 0) {
        playErrorSound();
        setErrorMessage(`Buku "${matched.title}" sedang habis dipinjam.`);
        setLastScanned(null);
        return;
      }

      playBeepSound();
      navigator.vibrate?.([40, 30, 40]);
      setLastScanned(`${matched.title} (${cleanCode})`);
      setErrorMessage(null);
      setManualCode('');
      onScanBook(matched);

      if (!isContinuousScan) {
        stopCamera();
        onClose();
      }
    } else {
      playErrorSound();
      navigator.vibrate?.(100);
      setErrorMessage(`ISBN "${cleanCode}" tidak ditemukan di koleksi perpustakaan.`);
      setLastScanned(null);
    }
  };

  latestProcessRef.current = handleProcessIsbn;

  const initBarcodeDetector = () => {
    if (scanIntervalRef.current) clearInterval(scanIntervalRef.current);

    if ('BarcodeDetector' in window) {
      try {
        const detector = new (window as unknown as {
          BarcodeDetector: new (opts: { formats: string[] }) => {
            detect: (source: ImageBitmapSource) => Promise<Array<{ rawValue: string }>>;
          };
        }).BarcodeDetector({
          formats: ['ean_13', 'code_128', 'qr_code', 'upc_a', 'code_39', 'ean_8'],
        });

        scanIntervalRef.current = window.setInterval(async () => {
          if (videoRef.current && videoRef.current.readyState >= 2) {
            try {
              const barcodes = await detector.detect(videoRef.current);
              if (barcodes.length > 0 && barcodes[0].rawValue) {
                const rawVal = barcodes[0].rawValue.trim();
                const now = Date.now();
                if (
                  rawVal &&
                  (lastDetectedRef.current.code !== rawVal || now - lastDetectedRef.current.at > 2000)
                ) {
                  lastDetectedRef.current = { code: rawVal, at: now };
                  latestProcessRef.current(rawVal);
                }
              }
            } catch {
              // ignore dropped frame
            }
          }
        }, 350);
      } catch {
        // fallback manual
      }
    }
  };

  const startCamera = async (facing: 'environment' | 'user' = cameraFacing) => {
    stopCamera();
    setIsCameraLoading(true);
    setErrorMessage(null);

    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Kamera tidak didukung di peramban ini.');
      }

      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: facing },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
        });
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({ video: true });
      }

      streamRef.current = stream;
      const track = stream.getVideoTracks()[0];
      const capabilities = track.getCapabilities?.() as { torch?: boolean } | undefined;
      setHasTorch(Boolean(capabilities?.torch));

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.setAttribute('playsinline', 'true');
        videoRef.current.muted = true;
        await videoRef.current.play();
      }

      setIsCameraActive(true);
      setIsCameraLoading(false);
      initBarcodeDetector();
    } catch {
      setIsCameraLoading(false);
      setIsCameraActive(false);
      setErrorMessage('Kamera tidak dapat diakses. Gunakan Mode Scanner USB atau ketik ISBN manual.');
    }
  };

  useEffect(() => {
    if (isOpen) {
      setErrorMessage(null);
      setLastScanned(null);
      lastDetectedRef.current = { code: '', at: 0 };
      if (activeMode === 'usb') {
        stopCamera();
        setTimeout(() => inputRef.current?.focus(), 150);
      } else {
        void startCamera();
      }
    } else {
      stopCamera();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, activeMode]);

  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        stopCamera();
        onClose();
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  useEffect(() => {
    return () => stopCamera();
  }, []);

  const toggleTorch = async () => {
    if (!streamRef.current) return;
    const track = streamRef.current.getVideoTracks()[0];
    try {
      const nextTorch = !isTorchOn;
      // @ts-expect-error torch constraint
      await track.applyConstraints({ advanced: [{ torch: nextTorch }] });
      setIsTorchOn(nextTorch);
    } catch {
      // ignore unsupported
    }
  };

  const switchCameraFacing = () => {
    const next = cameraFacing === 'environment' ? 'user' : 'environment';
    setCameraFacing(next);
    void startCamera(next);
  };

  if (!isOpen) return null;

  return (
    <ModalPortal>
      <div
        className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-4 bg-slate-900/50 dark:bg-black/75 backdrop-blur-xs"
        onClick={() => {
          stopCamera();
          onClose();
        }}
      >
        <div
          className="w-full max-w-lg bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] rounded-lg overflow-hidden animate-in fade-in zoom-in-95 duration-150 flex flex-col max-h-[92vh]"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="px-5 py-3.5 border-b border-[#E2E8F0] dark:border-[#1E293B] flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-md bg-[#1E3A8A] dark:bg-[#3B82F6] flex items-center justify-center text-white">
                <ScanBarcode className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Pindai ISBN / Barcode Buku
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Gunakan scanner USB atau kamera perangkat
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                stopCamera();
                onClose();
              }}
              className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B] cursor-pointer"
              aria-label="Tutup"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="px-5 pt-3.5">
            <div className="grid grid-cols-2 p-1 bg-[#F8FAFC] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] rounded-md gap-1">
              <button
                type="button"
                onClick={() => setActiveMode('usb')}
                className={`py-1.5 px-3 rounded-[4px] text-xs font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                  activeMode === 'usb'
                    ? 'bg-white dark:bg-[#111827] text-[#1E3A8A] dark:text-[#3B82F6] border border-[#E2E8F0] dark:border-[#1E293B]'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <Usb className="w-4 h-4" />
                <span>Scanner USB / Manual</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveMode('camera')}
                className={`py-1.5 px-3 rounded-[4px] text-xs font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                  activeMode === 'camera'
                    ? 'bg-white dark:bg-[#111827] text-[#1E3A8A] dark:text-[#3B82F6] border border-[#E2E8F0] dark:border-[#1E293B]'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <Camera className="w-4 h-4" />
                <span>Kamera HP</span>
              </button>
            </div>
          </div>

          <div className="p-5 space-y-4 overflow-y-auto">
            {activeMode === 'usb' && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleProcessIsbn(manualCode);
                }}
                className="space-y-2"
              >
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300 block">
                  Nomor ISBN atau Kode Rak
                </label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Keyboard className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      ref={inputRef}
                      type="text"
                      value={manualCode}
                      onChange={(e) => setManualCode(e.target.value)}
                      placeholder="Contoh: 9789793062792"
                      className="w-full h-10 pl-9 pr-3 text-xs bg-white dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] rounded-md text-slate-900 dark:text-slate-100 font-mono focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                      autoFocus
                    />
                  </div>
                  <button
                    type="submit"
                    className="h-10 px-4 bg-[#1E3A8A] hover:bg-[#172554] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white font-medium text-xs rounded-md shrink-0 cursor-pointer"
                  >
                    Pilih Buku
                  </button>
                </div>
              </form>
            )}

            {activeMode === 'camera' && (
              <div className="space-y-3">
                <div className="relative w-full h-56 bg-slate-950 rounded-lg overflow-hidden border border-[#1E293B] flex items-center justify-center text-center">
                  <video
                    ref={videoRef}
                    className={`w-full h-full object-cover transition-opacity duration-300 ${
                      isCameraActive ? 'opacity-100' : 'opacity-0'
                    }`}
                    playsInline
                    muted
                    autoPlay
                  />

                  {isCameraLoading && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/90 z-10 gap-3">
                      <LoadingSpinner size="lg" text="Membuka Kamera HP..." />
                    </div>
                  )}

                  {isCameraActive && (
                    <div className="pointer-events-none absolute inset-x-10 h-0.5 bg-[#3B82F6] rounded-full animate-scan-laser" />
                  )}

                  {isCameraActive && (
                    <div className="absolute bottom-3 right-3 flex items-center gap-1.5 z-20">
                      {hasTorch && (
                        <button
                          type="button"
                          onClick={toggleTorch}
                          className={`p-2 rounded-md text-xs backdrop-blur-md cursor-pointer ${
                            isTorchOn ? 'bg-amber-500 text-white' : 'bg-black/60 text-slate-300 hover:text-white'
                          }`}
                          title="Lampu Flash"
                        >
                          <Flashlight className="w-4 h-4" />
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={switchCameraFacing}
                        className="p-2 rounded-md bg-black/60 backdrop-blur-md text-slate-300 hover:text-white cursor-pointer"
                        title="Ganti Kamera"
                      >
                        <RefreshCw className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {lastScanned && (
              <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-md flex items-center gap-2 text-xs text-[#059669] dark:text-emerald-300">
                <Check className="w-4 h-4 shrink-0" />
                <span className="truncate">
                  Berhasil: <strong>{lastScanned}</strong> masuk ke tas pinjam.
                </span>
              </div>
            )}

            {errorMessage && (
              <div className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 rounded-md flex items-center gap-2 text-xs text-[#DC2626] dark:text-red-300">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            <div className="flex items-center justify-between pt-1">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                Mode Pindai Berkelanjutan
              </span>
              <button
                type="button"
                onClick={() => setIsContinuousScan(!isContinuousScan)}
                className={`px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  isContinuousScan
                    ? 'bg-[#1E3A8A] dark:bg-[#3B82F6] text-white'
                    : 'bg-[#F8FAFC] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#1E293B] text-slate-600 dark:text-slate-300'
                }`}
              >
                {isContinuousScan ? 'Aktif' : 'Sekali Pindai'}
              </button>
            </div>

            {books.length > 0 && (
              <div>
                <div className="text-[11px] font-semibold text-[#64748B] uppercase tracking-wider mb-2 flex items-center gap-1">
                  <Zap className="w-3.5 h-3.5 text-[#D97706]" />
                  <span>Uji Cepat ISBN Koleksi</span>
                </div>
                <div className="grid grid-cols-2 gap-1.5 max-h-32 overflow-y-auto p-1.5 bg-[#F8FAFC] dark:bg-[#0B1120] rounded-md border border-[#E2E8F0] dark:border-[#1E293B]">
                  {books.slice(0, 6).map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => handleProcessIsbn(b.isbn)}
                      className="p-2 rounded-md bg-white dark:bg-[#111827] hover:border-[#1E3A8A] dark:hover:border-[#3B82F6] border border-[#E2E8F0] dark:border-[#1E293B] text-left transition-colors cursor-pointer truncate"
                    >
                      <div className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
                        {b.title}
                      </div>
                      <div className="text-[10px] font-mono tabular-nums text-slate-500 truncate">
                        {b.isbn} · Sisa {b.availableCopies}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="px-5 py-3.5 bg-[#F8FAFC] dark:bg-[#0B1120] border-t border-[#E2E8F0] dark:border-[#1E293B] flex items-center justify-between text-xs text-slate-500">
            <span>Otomatis menambah buku ke daftar pinjam</span>
            <button
              type="button"
              onClick={() => {
                stopCamera();
                onClose();
              }}
              className="px-3.5 py-1.5 bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] hover:bg-slate-50 dark:hover:bg-[#1E293B] text-slate-700 dark:text-slate-200 rounded-md font-medium cursor-pointer"
            >
              Tutup
            </button>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
};
