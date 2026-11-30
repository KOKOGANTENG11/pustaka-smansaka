import React, { useState } from 'react';
import {
  Smartphone,
  ExternalLink,
  Copy,
  Check,
  X,
  CheckCircle2,
  FileCode,
  DownloadCloud,
} from 'lucide-react';
import { generateQRISMatrixSVG } from '../../utils/barcode';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { ModalPortal } from '../ui/ModalPortal';

interface ApkGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const MANIFEST_STRING = JSON.stringify(
  {
    id: '/',
    name: 'Pustaka SMANSAKA - Peminjaman Buku Online',
    short_name: 'Pustaka',
    description:
      'Aplikasi peminjaman buku perpustakaan online SMA Negeri 1 Karangmojo dengan katalog ISBN, perpanjangan pinjaman, bukti digital, dan sinkronisasi data.',
    lang: 'id',
    dir: 'ltr',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    display_override: ['standalone', 'window-controls-overlay', 'minimal-ui'],
    orientation: 'any',
    background_color: '#F8FAFC',
    theme_color: '#1E3A8A',
    categories: ['books', 'education', 'productivity', 'utilities'],
    prefer_related_applications: false,
    icons: [
      { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/pwa-maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      { src: '/icon.svg', sizes: '512x512', type: 'image/svg+xml', purpose: 'any' },
    ],
    shortcuts: [
      {
        name: 'Katalog Buku',
        short_name: 'Katalog',
        url: '/',
        description: 'Buka katalog peminjaman buku online',
      },
    ],
  },
  null,
  2
);

export const ApkGuideModal: React.FC<ApkGuideModalProps> = ({ isOpen, onClose }) => {
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedManifest, setCopiedManifest] = useState(false);
  const [activeTab, setActiveTab] = useState<'pwabuilder' | 'direct_install' | 'capacitor'>('pwabuilder');

  const { isInstallable, install } = usePWAInstall();

  if (!isOpen) return null;

  const appUrl =
    typeof window !== 'undefined'
      ? window.location.origin.includes('localhost')
        ? 'https://ais-pre-33cqgtzjbmsyehllzoxxsk-396050432817.asia-southeast1.run.app'
        : window.location.origin
      : 'https://ais-pre-33cqgtzjbmsyehllzoxxsk-396050432817.asia-southeast1.run.app';

  const handleCopyUrl = () => {
    navigator.clipboard?.writeText(appUrl);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 2000);
  };

  const handleCopyManifest = () => {
    navigator.clipboard?.writeText(MANIFEST_STRING);
    setCopiedManifest(true);
    setTimeout(() => setCopiedManifest(false), 2000);
  };

  const handleDownloadManifest = () => {
    const blob = new Blob([MANIFEST_STRING], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'manifest.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <ModalPortal>
      <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-[#0F172A]/60 backdrop-blur-xs overflow-y-auto">
        <div className="w-full max-w-2xl bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] rounded-lg shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 my-auto">
          <div className="px-6 py-4 border-b border-[#E2E8F0] dark:border-[#1E293B] flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-md bg-[#1E3A8A] dark:bg-[#3B82F6] flex items-center justify-center text-white">
                <Smartphone className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-[15px] font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                  Pasang APK Android &amp; PWABuilder
                </h2>
                <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                  Manifest PWA, ikon 192/512px, dan Service Worker siap untuk aplikasi perpustakaan online
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-[#64748B] hover:text-[#0F172A] dark:hover:text-[#F8FAFC] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] rounded-md cursor-pointer"
              aria-label="Tutup"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="px-6 py-3 bg-[#ECFDF5] dark:bg-[#059669]/15 border-b border-[#A7F3D0] dark:border-[#059669]/40 flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-[#059669] dark:text-[#34D399] shrink-0 mt-0.5" />
            <div className="text-xs text-[#065F46] dark:text-[#6EE7B7] leading-snug">
              <strong>Siap APK:</strong> File <code>manifest.json</code>, ikon PNG, dan <code>sw.js</code> telah diperbarui untuk <strong>Pustaka SMANSAKA</strong>.
            </div>
          </div>

          {isInstallable && (
            <div className="px-6 py-3 bg-[#FFFBEB] dark:bg-[#D97706]/15 border-b border-[#FDE68A] dark:border-[#D97706]/40 flex items-center justify-between gap-3">
              <p className="text-xs font-semibold text-[#92400E] dark:text-[#FCD34D]">
                Perangkat mendukung Instalasi 1-Klik sebagai WebAPK.
              </p>
              <button
                type="button"
                onClick={() => install()}
                className="h-8 px-3.5 bg-[#1E3A8A] hover:bg-[#172554] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white font-semibold text-xs rounded-md cursor-pointer flex items-center gap-1.5 shrink-0"
              >
                <DownloadCloud className="w-4 h-4" />
                <span>Pasang ke HP</span>
              </button>
            </div>
          )}

          <div className="px-6 py-3 bg-[#F8FAFC] dark:bg-[#0B1120] border-b border-[#E2E8F0] dark:border-[#1E293B] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="truncate">
              <span className="text-[10px] uppercase font-semibold tracking-wider text-[#64748B] dark:text-[#94A3B8] block">
                URL Aplikasi Online:
              </span>
              <span className="font-mono text-xs font-medium text-[#0F172A] dark:text-[#F8FAFC] truncate block">
                {appUrl}
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopyUrl}
                className="h-8 px-3 rounded-md border border-[#E2E8F0] dark:border-[#1E293B] bg-white hover:bg-[#F1F5F9] dark:bg-[#111827] dark:hover:bg-[#1E293B] text-xs font-medium text-[#0F172A] dark:text-[#F8FAFC] flex items-center gap-1.5 cursor-pointer"
              >
                {copiedUrl ? <Check className="w-3.5 h-3.5 text-[#059669]" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedUrl ? 'Tersalin' : 'Salin URL'}</span>
              </button>

              <a
                href={`https://www.pwabuilder.com?url=${encodeURIComponent(appUrl)}`}
                target="_blank"
                rel="noreferrer"
                className="h-8 px-3 rounded-md bg-[#1E3A8A] hover:bg-[#172554] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white font-medium text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <span>Buka PWABuilder</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>

          <div className="px-6 pt-3 flex gap-1 border-b border-[#E2E8F0] dark:border-[#1E293B]">
            {[
              { id: 'pwabuilder', label: '1. File APK (PWABuilder)' },
              { id: 'direct_install', label: '2. Pasang Instan WebAPK' },
              { id: 'capacitor', label: '3. Android Studio' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as typeof activeTab)}
                className={`pb-2.5 px-3 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
                  activeTab === tab.id
                    ? 'border-[#1E3A8A] dark:border-[#3B82F6] text-[#1E3A8A] dark:text-[#3B82F6]'
                    : 'border-transparent text-[#64748B] dark:text-[#94A3B8]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="p-6 space-y-4 max-h-[50vh] overflow-y-auto text-xs text-[#475569] dark:text-[#CBD5E1]">
            {activeTab === 'pwabuilder' && (
              <div className="space-y-3">
                <p>
                  Salin URL aplikasi publik di atas ke PWABuilder lalu pilih <strong>Package for Android &rarr; Download APK</strong>.
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyManifest}
                    className="h-8 px-3 rounded-md border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B1120] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] font-medium flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedManifest ? <Check className="w-3.5 h-3.5 text-[#059669]" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedManifest ? 'Manifest Tersalin!' : 'Salin JSON Manifest'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadManifest}
                    className="h-8 px-3 rounded-md border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B1120] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] font-medium flex items-center gap-1.5 cursor-pointer"
                  >
                    <FileCode className="w-3.5 h-3.5 text-[#1E3A8A] dark:text-[#3B82F6]" />
                    <span>Unduh manifest.json</span>
                  </button>
                </div>
              </div>
            )}

            {activeTab === 'direct_install' && (
              <div className="flex flex-col sm:flex-row items-center gap-4 p-4 border border-[#E2E8F0] dark:border-[#1E293B] rounded-lg bg-[#F8FAFC] dark:bg-[#0B1120]">
                <div className="p-2 bg-white rounded-md border border-[#E2E8F0] text-[#0F172A] shrink-0">
                  <div dangerouslySetInnerHTML={{ __html: generateQRISMatrixSVG(appUrl, 124) }} />
                </div>
                <ol className="list-decimal pl-4 space-y-1.5 text-[#475569] dark:text-[#94A3B8]">
                  <li>Pindai QR Code di samping dengan kamera HP atau buka di Google Chrome Android.</li>
                  <li>Ketuk ikon menu titik tiga (⋮) di pojok kanan atas Chrome.</li>
                  <li>Pilih <strong>&quot;Tambahkan ke Layar Utama&quot;</strong> / <strong>&quot;Install Aplikasi&quot;</strong>.</li>
                </ol>
              </div>
            )}

            {activeTab === 'capacitor' && (
              <div className="p-3 bg-[#0B1120] text-[#F8FAFC] font-mono rounded-md space-y-1.5 text-[11px] overflow-x-auto select-all border border-[#1E293B]">
                <div>npm install @capacitor/core @capacitor/cli @capacitor/android</div>
                <div>npx cap init &quot;Pustaka SMANSAKA&quot; &quot;com.smansaka.pustaka&quot;</div>
                <div>npm run build &amp;&amp; npx cap add android &amp;&amp; npx cap open android</div>
              </div>
            )}
          </div>

          <div className="px-6 py-3.5 bg-[#F8FAFC] dark:bg-[#0B1120] border-t border-[#E2E8F0] dark:border-[#1E293B] flex items-center justify-end">
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-4 bg-[#1E3A8A] hover:bg-[#172554] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white font-semibold text-xs rounded-md cursor-pointer"
            >
              Tutup
            </button>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
};
