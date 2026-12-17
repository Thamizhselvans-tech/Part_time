import { AppError } from './AppError';

/**
 * Normalizes a phone number to international E.164 format (defaulting 10-digit Indian numbers to +91)
 * and returns both E.164 (`+919876543210`) and wa.me digits (`919876543210`).
 */
export const normalizeWhatsAppNumber = (raw: string): { e164: string; waDigits: string } => {
  const digits = raw.replace(/[^\d]/g, '');
  let normalizedDigits = digits;
  if (digits.length === 10) {
    normalizedDigits = `91${digits}`;
  } else if (digits.length === 11 && digits.startsWith('0')) {
    normalizedDigits = `91${digits.slice(1)}`;
  }

  if (normalizedDigits.length < 10 || normalizedDigits.length > 15) {
    throw new AppError(400, 'INVALID_PHONE_NUMBER', 'Invalid WhatsApp / phone number format');
  }

  return {
    e164: `+${normalizedDigits}`,
    waDigits: normalizedDigits,
  };
};
