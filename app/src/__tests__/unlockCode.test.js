import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { hashCode, verifyCode, migrateIfPlainText, STORAGE_KEY } from '../unlockCode.js';

beforeEach(() => window.localStorage.clear());

describe('hashCode / verifyCode', () => {
  it('verifies the correct code', async () => {
    const stored = await hashCode('2468');
    expect(await verifyCode('2468', stored)).toBe(true);
  });

  it('rejects a wrong code', async () => {
    const stored = await hashCode('2468');
    expect(await verifyCode('9999', stored)).toBe(false);
  });

  it('handles leading zeros correctly', async () => {
    const stored = await hashCode('0123');
    expect(await verifyCode('0123', stored)).toBe(true);
    expect(await verifyCode('123',  stored)).toBe(false);
  });

  it('two hashes of the same code differ (random salt)', async () => {
    const a = await hashCode('1111');
    const b = await hashCode('1111');
    expect(a).not.toBe(b);
    expect(await verifyCode('1111', a)).toBe(true);
    expect(await verifyCode('1111', b)).toBe(true);
  });

  it('returns false for null / empty stored value', async () => {
    expect(await verifyCode('1234', null)).toBe(false);
    expect(await verifyCode('1234', '')).toBe(false);
  });

  it('returns false for a plain-text stored value (no prefix)', async () => {
    expect(await verifyCode('1234', '1234')).toBe(false);
  });
});

describe('migrateIfPlainText', () => {
  it('migrates a plain-text code and verifies it afterwards', async () => {
    window.localStorage.setItem(STORAGE_KEY, '5678');
    const stored = await migrateIfPlainText();
    expect(stored.startsWith('pbkdf2:v1:')).toBe(true);
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe(stored);
    expect(await verifyCode('5678', stored)).toBe(true);
  });

  it('migrates a plain-text code with leading zeros', async () => {
    window.localStorage.setItem(STORAGE_KEY, '0042');
    const stored = await migrateIfPlainText();
    expect(await verifyCode('0042', stored)).toBe(true);
    expect(await verifyCode('42',   stored)).toBe(false);
  });

  it('leaves an already-hashed value untouched', async () => {
    const hashed = await hashCode('9999');
    window.localStorage.setItem(STORAGE_KEY, hashed);
    const result = await migrateIfPlainText();
    expect(result).toBe(hashed);
  });

  it('returns empty string when nothing is stored', async () => {
    expect(await migrateIfPlainText()).toBe('');
  });
});

describe('crypto unavailable', () => {
  let originalCrypto;

  beforeEach(() => {
    originalCrypto = window.crypto;
    Object.defineProperty(window, 'crypto', { value: { getRandomValues: () => {} }, configurable: true });
  });

  afterEach(() => {
    Object.defineProperty(window, 'crypto', { value: originalCrypto, configurable: true });
  });

  it('hashCode returns null', async () => {
    expect(await hashCode('1234')).toBeNull();
  });

  it('verifyCode returns false', async () => {
    expect(await verifyCode('1234', 'pbkdf2:v1:aabbcc:ddeeff')).toBe(false);
  });

  it('migrateIfPlainText leaves plain-text value untouched', async () => {
    window.localStorage.setItem(STORAGE_KEY, '1234');
    const result = await migrateIfPlainText();
    expect(result).toBe('1234');
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe('1234');
  });
});
