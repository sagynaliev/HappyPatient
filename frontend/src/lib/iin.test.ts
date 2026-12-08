import { describe, expect, it } from 'vitest';
import { getIinError, isValidIin } from './iin';

describe('IIN validation', () => {
  it.each(['123456789012', '123456789013', '000000000000', '012345678901', '990231300122'])(
    'accepts any twelve-digit identifier: %s', (value) => {
      expect(isValidIin(value)).toBe(true);
      expect(getIinError(value)).toBeNull();
    },
  );
  it.each(['', '12345678901', '1234567890123', '12345678901a', '12345678901 ', ' 123456789012', '１２３４５６７８９０１２'])(
    'rejects values that are not exactly twelve digits: %s', (value) => {
      expect(isValidIin(value)).toBe(false);
      expect(getIinError(value)).toBe('IIN must contain exactly 12 digits.');
    },
  );
});
