import test from 'node:test';
import assert from 'node:assert/strict';
import { bufferToBase64, base64ToBuffer, classifyBiometricError } from './biometrics';

test('bufferToBase64 and base64ToBuffer correctly encode and decode binary keys', () => {
  const original = new Uint8Array([1, 2, 3, 4, 10, 20, 30, 255, 0, 128]);
  const base64 = bufferToBase64(original);
  assert.equal(typeof base64, 'string');
  assert.ok(base64.length > 0);

  const restored = base64ToBuffer(base64);
  assert.deepEqual(Array.from(restored), Array.from(original));
});

test('handles empty buffers cleanly', () => {
  const empty = new Uint8Array([]);
  const base64 = bufferToBase64(empty);
  assert.equal(base64, '');
  const restored = base64ToBuffer(base64);
  assert.equal(restored.length, 0);
});

test('classifyBiometricError distinguishes iframe security blocks from missing credentials', () => {
  const iframeBlocked = classifyBiometricError('SecurityError', true);
  assert.equal(iframeBlocked.blockedByFrame, true);
  assert.equal(iframeBlocked.shouldRetryEnroll, false);
  assert.match(iframeBlocked.message, /preview|APK/i);

  const missingCred = classifyBiometricError('NotAllowedError', false);
  assert.equal(missingCred.shouldRetryEnroll, true);
  assert.equal(missingCred.blockedByFrame, false);

  const aborted = classifyBiometricError('AbortError', false);
  assert.equal(aborted.shouldRetryEnroll, false);
});
