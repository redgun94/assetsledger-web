import {FormControl} from '@angular/forms';
import {normalizePhone, phoneValidator} from './phone';

describe('normalizePhone', () => {
  it('keeps a plain 10-digit number', () => {
    expect(normalizePhone('5550000000')).toBe('5550000000');
  });

  it('strips formatting characters', () => {
    expect(normalizePhone('(555) 000-0000')).toBe('5550000000');
  });

  it('strips the +1 country code', () => {
    expect(normalizePhone('+1 (555) 000-0000')).toBe('5550000000');
    expect(normalizePhone('15550000000')).toBe('5550000000');
  });

  it('rejects numbers that are not 10 digits after normalizing', () => {
    expect(normalizePhone('555000000')).toBeNull();
    expect(normalizePhone('25550000000')).toBeNull();
    expect(normalizePhone('+44 20 7946 0958')).toBeNull();
  });
});

describe('phoneValidator', () => {
  it('accepts empty values (left to required)', () => {
    expect(phoneValidator(new FormControl(''))).toBeNull();
  });

  it('accepts formatted US numbers', () => {
    expect(phoneValidator(new FormControl('+1 (555) 000-0000'))).toBeNull();
  });

  it('flags invalid numbers', () => {
    expect(phoneValidator(new FormControl('25550000000'))).toEqual({phone: true});
  });
});
