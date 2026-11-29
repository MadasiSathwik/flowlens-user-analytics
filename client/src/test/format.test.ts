import { describe, expect, it } from 'vitest';
import {
  formatDuration,
  formatUrlPath,
  getDemoStoreRoute,
  shortenSessionId,
} from '@/utils/format';

describe('format utilities', () => {
  it('formats durations into readable short strings', () => {
    expect(formatDuration(0)).toBe('0s');
    expect(formatDuration(8500)).toBe('9s');
    expect(formatDuration(75_000)).toBe('1m 15s');
    expect(formatDuration(3_720_000)).toBe('1h 2m');
  });

  it('shortens long session UUIDs while preserving shorter IDs', () => {
    expect(shortenSessionId('short-id')).toBe('short-id');
    expect(shortenSessionId('9f1c7a10-2e4b-4a91-9b33-0a2e9e112c44')).toBe(
      '9f1c7a10…2c44'
    );
  });

  it('extracts store routes and clean URL paths', () => {
    expect(getDemoStoreRoute('http://localhost:5173/store/products/ridge-ceramic-pour-over')).toBe(
      '/store/products/ridge-ceramic-pour-over'
    );
    expect(getDemoStoreRoute('https://external.example.com/pricing')).toBeNull();
    expect(formatUrlPath('https://example.com/products?cat=lighting')).toBe(
      '/products?cat=lighting'
    );
  });
});

