// Shared client-side helpers for the order forms (product/landing + cart).
export type GeoLocation = { latitude: number; longitude: number; accuracy: number | null };

/** Accept 05/06/07…, +2135… and 002135… (spaces/dashes ignored); return local 0X form. */
export function normalizePhone(raw: string): string {
  let digits = (raw || '').replace(/\D/g, '');
  if (digits.startsWith('00213')) digits = '0' + digits.slice(5);
  else if (digits.startsWith('213') && digits.length === 12) digits = '0' + digits.slice(3);
  return digits;
}

export const isValidAlgerianPhone = (raw: string) => /^0[567][0-9]{8}$/.test(normalizePhone(raw));

export const PHONE_ERROR = 'Numéro invalide : 10 chiffres commençant par 05, 06 ou 07 (ex. 0553 18 66 50), ou +213 suivi du numéro sans le 0.';
export const STORE_PHONE = '0553 18 66 50';
