/** Validate IIN input as exactly twelve digits. */
export function getIinError(value: string): string | null {
  return /^\d{12}$/.test(value) ? null : 'IIN must contain exactly 12 digits.';
}

export function isValidIin(value: string) {
  return getIinError(value) === null;
}

export const isValidPhone = (value: string) => /^\+?[\d\s()-]{7,30}$/.test(value) && value.replace(/\D/g, "").length >= 10;
