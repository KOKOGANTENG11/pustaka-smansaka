export interface SplashPreset {
  id: string;
  label: string;
  description: string;
  src: string;
}

// Tidak ada preset bawaan; latar kustom diunggah/ditempel sendiri oleh admin.
export const SPLASH_PRESETS: SplashPreset[] = [];

// ID preset lama (versi sebelumnya) dianggap kosong agar tidak jadi gambar rusak.
const LEGACY_PRESET_IDS = new Set(['vice-sunset', 'neon-midnight']);

export function resolveSplashBackground(background?: string): string {
  const val = (background || '').trim();
  if (!val || LEGACY_PRESET_IDS.has(val)) return '';
  return val;
}
