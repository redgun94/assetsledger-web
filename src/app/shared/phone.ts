import {AbstractControl, ValidationErrors, ValidatorFn} from '@angular/forms';

/**
 * Normalizes a US phone number to its 10 digits, the format the backend stores.
 * Strips formatting ("+1 (555) 000-0000" → "5550000000") and the leading country code 1.
 * Returns null when the input is not a valid 10-digit number.
 */
export function normalizePhone(value: string): string | null {
  const digits = value.replace(/\D/g, '');
  if (digits.length === 10) {
    return digits;
  }
  if (digits.length === 11 && digits.startsWith('1')) {
    return digits.slice(1);
  }
  return null;
}

/** Sets `phone` when the value cannot be normalized to 10 digits. Empty values are left to `required`. */
export const phoneValidator: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const value: string = control.value ?? '';
  return value === '' || normalizePhone(value) !== null ? null : {phone: true};
};

/** Formats the stored 10 digits as "(305) 555-1234". */
export function formatPhone(phone: string): string {
  return /^\d{10}$/.test(phone) ? `(${phone.slice(0, 3)}) ${phone.slice(3, 6)}-${phone.slice(6)}` : phone;
}
