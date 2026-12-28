import {
  extractVerificationCode,
  validateCheckupInput,
  validateEmail,
  validatePassword,
} from '../validators';

describe('validators utility functions', () => {
  test('validateEmail accepts valid USTP emails and rejects malformed ones', () => {
    expect(validateEmail('harvey.pagtalunan@ustp.edu.ph').valid).toBe(true);
    expect(validateEmail('').valid).toBe(false);
    expect(validateEmail('not-an-email').valid).toBe(false);
  });

  test('validatePassword enforces minimum length', () => {
    expect(validatePassword('secret12', 8).valid).toBe(true);
    expect(validatePassword('12345', 8).valid).toBe(false);
    expect(validatePassword('').valid).toBe(false);
  });

  test('validateCheckupInput requires symptoms, boarding house, and address', () => {
    expect(
      validateCheckupInput({
        symptoms: ['High Fever'],
        boardingHouse: 'Villa Rosa Rm 4',
        address: 'Purok 2, Looc, Villanueva',
      }).valid
    ).toBe(true);

    expect(
      validateCheckupInput({
        symptoms: [],
        boardingHouse: 'Villa Rosa Rm 4',
        address: 'Purok 2, Looc, Villanueva',
      }).valid
    ).toBe(false);
  });

  test('extractVerificationCode parses both raw codes and full VitaCall QR URLs', () => {
    expect(extractVerificationCode('ustp-vc-98421')).toBe('USTP-VC-98421');
    expect(
      extractVerificationCode(
        'https://vitacall-ustp-villanueva.onrender.com/#verify?code=USTP-VC-98421'
      )
    ).toBe('USTP-VC-98421');
  });
});
