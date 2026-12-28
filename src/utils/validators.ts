export interface ValidationResult {
  valid: boolean;
  error?: string;
}

export function validateEmail(email: string): ValidationResult {
  const trimmed = email.trim();
  if (!trimmed) {
    return { valid: false, error: 'Email address is required.' };
  }
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(trimmed)) {
    return { valid: false, error: 'Please enter a valid email address.' };
  }
  return { valid: true };
}

export function validatePassword(password: string, minLength = 6): ValidationResult {
  if (!password) {
    return { valid: false, error: 'Password is required.' };
  }
  if (password.length < minLength) {
    return { valid: false, error: `Password must be at least ${minLength} characters.` };
  }
  return { valid: true };
}

export function validateCheckupInput(params: {
  symptoms: string[];
  boardingHouse: string;
  address: string;
}): ValidationResult {
  if (params.symptoms.length === 0) {
    return { valid: false, error: 'Please select at least one symptom.' };
  }
  if (!params.boardingHouse.trim()) {
    return { valid: false, error: 'Boarding house name and room number are required.' };
  }
  if (!params.address.trim()) {
    return { valid: false, error: 'Complete boarding house address is required.' };
  }
  return { valid: true };
}

/**
 * Extracts a VitaCall certificate verification code from either a raw code
 * (e.g. "USTP-VC-98421") or a full QR URL ("https://.../#verify?code=USTP-VC-98421").
 */
export function extractVerificationCode(rawInput: string): string {
  const trimmed = rawInput.trim();
  if (!trimmed) return '';
  const match = trimmed.match(/[?&]code=([A-Za-z0-9-]+)/i);
  if (match && match[1]) {
    return match[1].toUpperCase();
  }
  return trimmed.toUpperCase();
}
