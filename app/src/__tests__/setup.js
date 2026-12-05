import '@testing-library/jest-dom';
import { webcrypto } from 'crypto';

// jsdom does not implement Web Crypto. Patch in Node's implementation so
// PBKDF2 hashing works in all tests without per-test mocks.
if (!window.crypto.subtle) {
  Object.defineProperty(window, 'crypto', {
    value: webcrypto,
    configurable: true,
  });
}
