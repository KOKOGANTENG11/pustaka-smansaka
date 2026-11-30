import React, { useState, useEffect, useRef } from 'react';
import { BookOpen } from 'lucide-react';
import { resolveSplashBackground } from '../../utils/splashAssets';

interface SplashScreenProps {
  onFinish?: () => void;
  libraryName?: string;
  logoImage?: string;
  splashStyle?: 'default' | 'custom' | 'minimal';
  splashBackground?: string;
  splashSubtitle?: string;
  enabled?: boolean;
  previewNonce?: number;
}

const LOADING_STEPS = [
  'Memuat katalog buku dan data rak...',
  'Menyiapkan catatan sirkulasi dan anggota...',
  'Menghubungkan ruang kerja Pustaka SMANSAKA...',
];

export const SplashScreen: React.FC<SplashScreenProps> = ({
  onFinish,
  libraryName = 'Pustaka SMANSAKA',
  logoImage,
  splashStyle = 'default',
  splashBackground,
  splashSubtitle = 'SMA Negeri 1 Karangmojo',
  enabled = true,
  previewNonce = 0,
}) => {
  const skipSplash =
    previewNonce === 0 &&
    ((typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).get('autostart') === '1') ||
      enabled === false);

  const [stage, setStage] = useState<'loading' | 'exiting' | 'hidden'>(
    skipSplash ? 'hidden' : 'loading'
  );
  const [logoError, setLogoError] = useState<boolean>(false);
  const [bgError, setBgError] = useState<boolean>(false);
  const [progress, setProgress] = useState<number>(0);
  const [stepIndex, setStepIndex] = useState<number>(0);

  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;

  const resolvedLogo = logoImage || '/logo-smansaka.png';
  const useCustomBg = splashStyle === 'custom' && Boolean((splashBackground || '').trim());
  const resolvedBg = useCustomBg ? resolveSplashBackground(splashBackground) : '';

  useEffect(() => {
    setLogoError(false);
  }, [resolvedLogo]);

  useEffect(() => {
    setBgError(false);
  }, [resolvedBg]);

  useEffect(() => {
    if (skipSplash) {
      setStage('hidden');
      onFinishRef.current?.();
      return;
    }

    setStage('loading');
    setProgress(0);
    setStepIndex(0);

    const durationMs = splashStyle === 'minimal' ? 850 : 1650;
    const startTime = performance.now();

    const progressTimer = setInterval(() => {
      const elapsed = performance.now() - startTime;
      const pct = Math.min(100, Math.round((elapsed / durationMs) * 100));
      setProgress(pct);
      if (pct >= 66) {
        setStepIndex(2);
      } else if (pct >= 33) {
        setStepIndex(1);
      }
    }, 30);

    const exitTimer = setTimeout(() => {
      setProgress(100);
      setStage('exiting');
    }, durationMs);

    const completeTimer = setTimeout(() => {
      setStage('hidden');
      onFinishRef.current?.();
    }, durationMs + 280);

    return () => {
      clearInterval(progressTimer);
      clearTimeout(exitTimer);
      clearTimeout(completeTimer);
    };
  }, [skipSplash, splashStyle, previewNonce]);

  if (stage === 'hidden') return null;

  return (
    <div
      className={`fixed inset-0 z-[9999999] flex flex-col justify-between overflow-hidden bg-[#0B1120] text-[#F8FAFC] select-none transition-opacity duration-300 ease-out ${
        stage === 'exiting' ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Cohesive Slate/Navy Backdrop (with optional custom photo scrim) */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        {useCustomBg && resolvedBg && !bgError ? (
          <>
            <img
              src={resolvedBg}
              alt="Latar Loading Screen Pustaka SMANSAKA"
              referrerPolicy="no-referrer"
              onError={() => setBgError(true)}
              className="w-full h-full object-cover object-center animate-ken-burns opacity-40"
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  'linear-gradient(180deg, rgba(11,17,32,0.72) 0%, rgba(11,17,32,0.58) 45%, rgba(11,17,32,0.95) 100%)',
              }}
            />
          </>
        ) : (
          <>
            <div
              className="absolute inset-0"
              style={{
                backgroundImage:
                  'linear-gradient(to right, rgba(30,41,59,0.35) 1px, transparent 1px), linear-gradient(to bottom, rgba(30,41,59,0.35) 1px, transparent 1px)',
                backgroundSize: '48px 48px',
              }}
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  'radial-gradient(circle at 50% 38%, rgba(30,58,138,0.36) 0%, rgba(11,17,32,0.85) 58%, #0B1120 100%)',
              }}
            />
          </>
        )}
      </div>

      {/* Top Spacer */}
      <div className="relative z-10 h-10 shrink-0" />

      {/* Center Brand Identity */}
      <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-6 text-center">
        <div className="w-20 h-20 sm:w-24 sm:h-24 mb-5 rounded-xl bg-[#111827] border border-[#1E293B] p-3 flex items-center justify-center overflow-hidden shadow-sm">
          {!logoError ? (
            <img
              src={resolvedLogo}
              alt={`Logo ${libraryName || 'Pustaka SMANSAKA'}`}
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain rounded-md"
              onError={() => setLogoError(true)}
            />
          ) : (
            <BookOpen className="w-9 h-9 text-[#3B82F6]" />
          )}
        </div>

        <p className="text-xs sm:text-[13px] font-medium text-[#94A3B8] tracking-wide mb-1.5">
          {splashSubtitle || 'SMA Negeri 1 Karangmojo'}
        </p>

        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#F8FAFC]">
          {libraryName || 'Pustaka SMANSAKA'}
        </h1>
      </div>

      {/* Bottom Progress Bar */}
      <div className="relative z-10 max-w-md w-full mx-auto px-6 pb-8 sm:pb-10 space-y-2.5">
        <div className="flex items-center justify-between gap-4 text-xs">
          <span className="text-[#94A3B8] truncate">{LOADING_STEPS[stepIndex]}</span>
          <span className="font-mono font-semibold text-[#F8FAFC] tabular-nums shrink-0">
            {progress}%
          </span>
        </div>

        <div className="w-full h-1.5 rounded-full bg-[#1E293B] overflow-hidden">
          <div
            className="h-full rounded-full bg-[#3B82F6] transition-[width] duration-75 ease-out"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>
    </div>
  );
};