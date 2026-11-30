import { User } from '../types';

/**
 * Checks if the platform authenticator (Android Biometrics, TouchID, Face Unlock) is available.
 */
export async function isPlatformBiometricsAvailable(): Promise<boolean> {
  if (typeof window === 'undefined' || !window.PublicKeyCredential) {
    return false;
  }
  try {
    if (typeof PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable === 'function') {
      return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
    }
  } catch (err) {
    console.warn('Biometrics check warning:', err);
  }
  return false;
}

/**
 * Checks whether code is running inside a cross-origin or restricted iframe
 * where WebAuthn might be blocked unless Permissions-Policy allows it.
 */
export function isInEmbeddedFrame(): boolean {
  try {
    return typeof window !== 'undefined' && window.self !== window.top;
  } catch {
    return true;
  }
}

/**
 * Encodes string/Uint8Array to Base64
 */
export function bufferToBase64(buffer: ArrayBuffer | Uint8Array): string {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  if (typeof btoa === 'function') {
    return btoa(binary);
  }
  return Buffer.from(binary, 'binary').toString('base64');
}

/**
 * Decodes Base64 to Uint8Array
 */
export function base64ToBuffer(base64: string): Uint8Array {
  if (typeof atob === 'function') {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }
  const buf = Buffer.from(base64, 'base64');
  return new Uint8Array(buf.buffer, buf.byteOffset, buf.length);
}

export interface BiometricRegisterResult {
  success: boolean;
  credentialId?: string;
  error?: string;
  blockedByFrame?: boolean;
}

export interface BiometricVerifyResult {
  success: boolean;
  error?: string;
  newCredentialId?: string;
  verifiedBy?: 'hardware_biometric' | 'device_pin_fallback';
  blockedByFrame?: boolean;
}

/**
 * Classifies WebAuthn DOMException names into clear, actionable Indonesian messages.
 */
export function classifyBiometricError(errorName: string, inEmbeddedFrame: boolean, fallbackMessage?: string): {
  message: string;
  shouldRetryEnroll: boolean;
  blockedByFrame: boolean;
} {
  if (errorName === 'SecurityError' || errorName === 'NotSupportedError') {
    return {
      message: inEmbeddedFrame
        ? 'Mode preview membatasi sensor sidik jari. Buka di tab browser penuh atau APK terpasang, atau masuk pakai Password.'
        : 'Sensor sidik jari perangkat tidak tersedia di WebView/browser ini. Masuk pakai Password.',
      shouldRetryEnroll: false,
      blockedByFrame: inEmbeddedFrame,
    };
  }
  if (errorName === 'AbortError') {
    return {
      message: 'Pemindaian sidik jari dibatalkan.',
      shouldRetryEnroll: false,
      blockedByFrame: false,
    };
  }
  if (errorName === 'InvalidStateError' || errorName === 'NotAllowedError') {
    return {
      message: 'Sidik jari tidak terdeteksi atau belum terhubung. Silakan coba lagi atau masuk pakai Password.',
      shouldRetryEnroll: true,
      blockedByFrame: false,
    };
  }
  return {
    message: fallbackMessage || 'Gagal mengakses sensor sidik jari. Masuk pakai Password.',
    shouldRetryEnroll: false,
    blockedByFrame: false,
  };
}

/**
 * Registers real hardware biometric credentials on this device via WebAuthn
 */
export async function registerDeviceBiometric(user: User): Promise<BiometricRegisterResult> {
  if (typeof window === 'undefined' || !navigator.credentials?.create || !window.PublicKeyCredential) {
    return {
      success: false,
      error: window?.isSecureContext === false
        ? 'Sidik jari memerlukan HTTPS atau APK terpasang. Silakan masuk pakai Password.'
        : 'Perangkat atau WebView ini belum mendukung sensor sidik jari. Gunakan Password.',
    };
  }

  const available = await isPlatformBiometricsAvailable();
  if (!available) {
    const inFrame = isInEmbeddedFrame();
    return {
      success: false,
      blockedByFrame: inFrame,
      error: inFrame
        ? 'Mode preview iframe membatasi sensor sidik jari. Buka di tab penuh/APK atau masuk pakai Password.'
        : 'Sensor sidik jari perangkat tidak terdeteksi pada browser/WebView ini. Masuk pakai Password.',
    };
  }

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const abortTimer = controller ? setTimeout(() => controller.abort(), 25000) : null;

  try {
    const challenge = new Uint8Array(32);
    crypto.getRandomValues(challenge);
    const userIdBytes = new TextEncoder().encode(user.id || 'pustakawan-smansaka');

    const credential = (await navigator.credentials.create({
      signal: controller?.signal,
      publicKey: {
        challenge,
        rp: {
          name: 'Pustaka SMANSAKA',
        },
        user: {
          id: userIdBytes,
          name: user.username || user.name || 'pustakawan',
          displayName: user.name || 'Pustakawan',
        },
        pubKeyCredParams: [
          { alg: -7, type: 'public-key' }, // ES256
          { alg: -257, type: 'public-key' }, // RS256
        ],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          userVerification: 'preferred',
          residentKey: 'preferred',
        },
        timeout: 25000,
        attestation: 'none',
      },
    })) as PublicKeyCredential | null;

    if (!credential) {
      return {
        success: false,
        error: 'Pendaftaran sidik jari dibatalkan.',
      };
    }

    const credentialId = bufferToBase64(credential.rawId);
    return {
      success: true,
      credentialId,
    };
  } catch (err: unknown) {
    const error = err as Error;
    const classified = classifyBiometricError(error.name, isInEmbeddedFrame(), error.message);
    return {
      success: false,
      blockedByFrame: classified.blockedByFrame,
      error: classified.message,
    };
  } finally {
    if (abortTimer) clearTimeout(abortTimer);
  }
}

/**
 * Verifies device biometrics (Android Fingerprint / Face Unlock / Touch ID).
 * Automatically enrolls the device sensor on first tap if no credentialId is bound yet,
 * or re-binds if the saved credential does not exist on the current device/origin.
 */
export async function verifyDeviceBiometric(
  user: User,
  storedCredentialId?: string
): Promise<BiometricVerifyResult> {
  if (typeof window === 'undefined' || !navigator.credentials?.get || !window.PublicKeyCredential) {
    return {
      success: false,
      error: window?.isSecureContext === false
        ? 'Sidik jari memerlukan HTTPS atau APK terpasang. Silakan masuk pakai Password.'
        : 'Sensor sidik jari tidak didukung pada perangkat ini. Gunakan Password.',
    };
  }

  const available = await isPlatformBiometricsAvailable();
  if (!available) {
    const inFrame = isInEmbeddedFrame();
    return {
      success: false,
      blockedByFrame: inFrame,
      error: inFrame
        ? 'Mode preview iframe membatasi sensor sidik jari. Buka di tab penuh/APK atau masuk pakai Password.'
        : 'Sensor sidik jari perangkat tidak terdeteksi di browser/WebView ini. Masuk pakai Password.',
    };
  }

  const credId = storedCredentialId || user.biometricCredentialId;

  // 1. Jika belum pernah terdaftar di perangkat ini, langsung daftarkan + verifikasi sensor HP
  if (!credId) {
    const enrolled = await registerDeviceBiometric(user);
    if (enrolled.success && enrolled.credentialId) {
      return {
        success: true,
        newCredentialId: enrolled.credentialId,
        verifiedBy: 'hardware_biometric',
      };
    }
    return {
      success: false,
      error: enrolled.error,
      blockedByFrame: enrolled.blockedByFrame,
    };
  }

  // 2. Jika sudah terdaftar, jalankan verifikasi sidik jari tanpa membatasi transport internal
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const abortTimer = controller ? setTimeout(() => controller.abort(), 25000) : null;

  try {
    const challenge = new Uint8Array(32);
    crypto.getRandomValues(challenge);

    const allowCredentials: PublicKeyCredentialDescriptor[] = [];
    try {
      const raw = base64ToBuffer(credId);
      allowCredentials.push({
        type: 'public-key',
        id: raw as unknown as BufferSource,
      });
    } catch (e) {
      console.warn('Biometric credential decode failed, trying platform prompt', e);
    }

    const assertion = await navigator.credentials.get({
      signal: controller?.signal,
      publicKey: {
        challenge,
        allowCredentials: allowCredentials.length > 0 ? allowCredentials : undefined,
        userVerification: 'preferred',
        timeout: 25000,
      },
    });

    if (assertion) {
      return {
        success: true,
        verifiedBy: 'hardware_biometric',
      };
    }
  } catch (err: unknown) {
    const error = err as Error;
    const classified = classifyBiometricError(error.name, isInEmbeddedFrame(), error.message);

    if (classified.shouldRetryEnroll) {
      const reEnrolled = await registerDeviceBiometric(user);
      if (reEnrolled.success && reEnrolled.credentialId) {
        return {
          success: true,
          newCredentialId: reEnrolled.credentialId,
          verifiedBy: 'hardware_biometric',
        };
      }
      return {
        success: false,
        error: reEnrolled.error || classified.message,
        blockedByFrame: reEnrolled.blockedByFrame,
      };
    }

    return {
      success: false,
      blockedByFrame: classified.blockedByFrame,
      error: classified.message,
    };
  } finally {
    if (abortTimer) clearTimeout(abortTimer);
  }

  return {
    success: false,
    error: 'Verifikasi sidik jari gagal. Silakan masuk pakai Password.',
  };
}
