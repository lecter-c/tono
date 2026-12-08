import { describe, expect, it } from 'vitest';
import { isValidClientId } from './SpotifyConnectModal';

describe('isValidClientId', () => {
  it('accepts a 32-char hex id (with surrounding spaces)', () => {
    expect(isValidClientId('0123456789abcdef0123456789ABCDEF')).toBe(true);
    expect(isValidClientId('  0123456789abcdef0123456789abcdef ')).toBe(true);
  });
  it('rejects wrong length or characters', () => {
    expect(isValidClientId('')).toBe(false);
    expect(isValidClientId('abc')).toBe(false);
    expect(isValidClientId('0123456789abcdef0123456789abcdeg')).toBe(false);
  });
});
