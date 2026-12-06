/** Check IIN format and checksum without inferring personal details from its digits.
 * The Ministry of Justice explains that birth-date encoding is not a validity rule:
 * https://www.gov.kz/org/adilet/press/news/details/5179?lang=ru
 */
export function getIinError(value: string): string | null {
  if (!/^\d{12}$/.test(value)) return 'IIN must contain exactly 12 digits.';
  if (value === '000000000000') return 'Enter the IIN printed on your ID document.';
  const digits = [...value].map(Number);
  const weighted = (weights: number[]) => weights.reduce((sum, weight, index) => sum + weight * digits[index], 0) % 11;
  let check = weighted([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  if (check === 10) check = weighted([3, 4, 5, 6, 7, 8, 9, 10, 11, 1, 2]);
  return check !== 10 && check === digits[11] ? null : 'The IIN check digit does not match. Recheck all 12 digits against your ID document.';
}

export function isValidIin(value: string) {
  return getIinError(value) === null;
}

export const isValidPhone = (value: string) => /^\+?[\d\s()-]{7,30}$/.test(value) && value.replace(/\D/g, "").length >= 10;
