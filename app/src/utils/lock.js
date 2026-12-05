export const CALC_CODE_KEY = 'calc_pref_v1';
export const PBKDF2_ITERATIONS = 150000;

function bytesToBase64(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin);
}

function base64ToBytes(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

function constantTimeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function derivePbkdf2(code, saltBytes, iterations) {
  const enc = new TextEncoder();
  const keyMaterial = await window.crypto.subtle.importKey(
    'raw',
    enc.encode(code),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );
  const bits = await window.crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBytes,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  return bytesToBase64(new Uint8Array(bits));
}

export async function hashUnlockCode(code) {
  const saltBytes = window.crypto.getRandomValues(new Uint8Array(16));
  const hash = await derivePbkdf2(code, saltBytes, PBKDF2_ITERATIONS);
  return {
    v: 1,
    iter: PBKDF2_ITERATIONS,
    salt: bytesToBase64(saltBytes),
    hash,
  };
}

export async function verifyUnlockCode(candidate, record) {
  if (!candidate || !record?.salt || !record?.hash) return false;
  try {
    const saltBytes = base64ToBytes(record.salt);
    const iter = Number(record.iter) || PBKDF2_ITERATIONS;
    const derived = await derivePbkdf2(candidate, saltBytes, iter);
    return constantTimeEqual(derived, record.hash);
  } catch {
    return false;
  }
}

export function parseStoredLock(raw) {
  if (!raw) return null;
  if (/^\d{4,8}$/.test(raw)) {
    return { plaintext: raw, isPlaintext: true, record: null };
  }
  try {
    const parsed = JSON.parse(raw);
    if (parsed && parsed.v === 1 && typeof parsed.salt === 'string' && typeof parsed.hash === 'string') {
      return { plaintext: null, isPlaintext: false, record: parsed };
    }
  } catch {
    // Ignore malformed value
  }
  return null;
}
