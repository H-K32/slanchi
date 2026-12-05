// Unlock-code hashing — Web Crypto PBKDF2, never stores the plain code.
//
// Stored format:  pbkdf2:v1:<16-byte hex salt>:<32-byte hex hash>
// If window.crypto.subtle is unavailable (plain HTTP on some browsers) the
// functions return null / false.  The caller must treat that as "no code set"
// and keep the app working as a normal tracker — no error, no plain-text
// fallback.

const STORAGE_KEY = 'calc_pref_v1';
const PREFIX      = 'pbkdf2:v1:';
const ITERATIONS  = 100_000;

function subtle() {
  return window.crypto?.subtle ?? null;
}

function hexOf(buf) {
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
}

function fromHex(hex) {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return bytes;
}

async function pbkdf2(code, saltBytes) {
  const s = subtle();
  if (!s) return null;
  const key = await s.importKey(
    'raw', new TextEncoder().encode(code),
    { name: 'PBKDF2' }, false, ['deriveBits'],
  );
  const bits = await s.deriveBits(
    { name: 'PBKDF2', salt: saltBytes, iterations: ITERATIONS, hash: 'SHA-256' },
    key, 256,
  );
  return hexOf(bits);
}

// Hash a plain code string.  Returns the stored string, or null if crypto unavailable.
export async function hashCode(code) {
  const s = subtle();
  if (!s) return null;
  const saltBytes = new Uint8Array(16);
  window.crypto.getRandomValues(saltBytes);
  const hash = await pbkdf2(code, saltBytes);
  if (!hash) return null;
  return PREFIX + hexOf(saltBytes.buffer) + ':' + hash;
}

// Verify a candidate code against a stored string.
// Returns true only on exact match.  Returns false for wrong code, bad format,
// or unavailable crypto — all silently.
export async function verifyCode(candidate, stored) {
  if (!stored?.startsWith(PREFIX)) return false;
  const parts = stored.slice(PREFIX.length).split(':');
  if (parts.length !== 2) return false;
  const [saltHex, expectedHash] = parts;
  try {
    const hash = await pbkdf2(candidate, fromHex(saltHex));
    return hash === expectedHash;
  } catch {
    return false;
  }
}

// Call once on startup.  If the stored value looks like a plain-text code
// (4–8 digits, no prefix), hash it in place so the user's code keeps working.
// If crypto is unavailable, leaves the value untouched and returns it as-is
// (caller must treat it as "no usable code").
export async function migrateIfPlainText() {
  let stored;
  try { stored = window.localStorage.getItem(STORAGE_KEY) ?? ''; } catch { return ''; }
  if (!stored || stored.startsWith(PREFIX)) return stored;
  if (!/^\d{4,8}$/.test(stored)) return stored; // unknown format — leave alone
  const hashed = await hashCode(stored);
  if (!hashed) return stored; // crypto unavailable — leave plain, caller handles
  try { window.localStorage.setItem(STORAGE_KEY, hashed); } catch {}
  return hashed;
}

export { STORAGE_KEY };
