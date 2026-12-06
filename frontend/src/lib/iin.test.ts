import { describe, expect, it } from 'vitest';
import { isValidIin } from './iin';

describe('IIN validation', () => {
  it('checks the identifier without inferring a birth date', () => {
    expect(isValidIin('123456789013')).toBe(true);
    expect(isValidIin('123456789012')).toBe(false);
  });
  it('requires twelve digits and rejects placeholder identifiers', () => {
    for (const value of ['', '000000000000', '12345678901', '1234567890130', '12345678901a']) {
      expect(isValidIin(value)).toBe(false);
    }
  });
});
