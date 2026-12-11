import { describe, expect, it } from 'vitest';
import { ApiError } from '../../api/errors.ts';
import {
  EMPTY_REGISTER,
  isDuplicateAccount,
  registerErrorsFromApi,
  toRegisterRequest,
  validateRegister,
  validateRegisterField,
} from './registerForm.ts';

describe('sign-up validation', () => {
  it('requires every field', () => {
    expect(validateRegister(EMPTY_REGISTER)).toEqual({
      name: 'Enter your name',
      businessName: 'Enter your business name',
      email: 'Enter your email address',
      password: 'Choose a password',
    });
  });

  it("matches the API's password policy: 15 to 128 characters, nothing else", () => {
    expect(validateRegisterField('password', 'short')).toBe('Use at least 15 characters (10 more)');
    expect(validateRegisterField('password', 'a'.repeat(14))).toBe(
      'Use at least 15 characters (1 more)',
    );
    expect(validateRegisterField('password', 'a'.repeat(15))).toBeUndefined();
    expect(validateRegisterField('password', 'correct horse battery staple')).toBeUndefined(); // no symbols needed
    expect(validateRegisterField('password', 'a'.repeat(128))).toBeUndefined();
    expect(validateRegisterField('password', 'a'.repeat(129))).toBe('Use 128 characters or fewer');
  });

  it('counts spaces in the password, as the API does', () => {
    expect(validateRegisterField('password', `   ${'a'.repeat(12)}`)).toBeUndefined(); // 15 with spaces
  });

  it('limits name and business name lengths and checks the email', () => {
    expect(validateRegisterField('name', 'x'.repeat(101))).toMatch(/100 characters or fewer/);
    expect(validateRegisterField('businessName', 'x'.repeat(151))).toMatch(
      /150 characters or fewer/,
    );
    expect(validateRegisterField('email', 'jane@example')).toMatch(/valid email/);
  });
});

describe('toRegisterRequest', () => {
  it('trims names, normalises the email, keeps the password exactly, and adds the time zone', () => {
    expect(
      toRegisterRequest(
        {
          name: ' Jane Doe ',
          businessName: ' Doe Plumbing ',
          email: ' Jane@Doe.CO.UK ',
          password: '  my long passphrase  ',
        },
        'Europe/London',
      ),
    ).toEqual({
      name: 'Jane Doe',
      businessName: 'Doe Plumbing',
      email: 'jane@doe.co.uk',
      password: '  my long passphrase  ',
      timezone: 'Europe/London',
    });
  });

  it('leaves the time zone out when it is unknown (the API then uses UTC)', () => {
    expect(toRegisterRequest({ ...EMPTY_REGISTER, password: 'x' })).not.toHaveProperty('timezone');
  });
});

describe('API errors', () => {
  it('recognises a duplicate account', () => {
    expect(
      isDuplicateAccount(
        new ApiError(409, {
          code: 'CONFLICT',
          message: 'An account with this email already exists',
        }),
      ),
    ).toBe(true);
    expect(isDuplicateAccount(new ApiError(429, { code: 'RATE_LIMITED', message: 'x' }))).toBe(
      false,
    );
  });

  it('maps validation details onto fields', () => {
    const error = new ApiError(400, {
      code: 'VALIDATION_ERROR',
      message: 'Invalid request',
      details: [
        { path: 'password', message: 'must be at least 15 characters' },
        { path: 'timezone', message: 'must be an IANA time zone name' },
      ],
    });
    expect(registerErrorsFromApi(error)).toEqual({ password: 'Must be at least 15 characters' });
  });

  it('maps the paths the API really sends (body.password)', () => {
    const error = new ApiError(400, {
      code: 'VALIDATION_ERROR',
      message: 'Request validation failed',
      details: [
        { path: 'body.name', message: 'too small' },
        { path: 'body.password', message: 'must be at least 15 characters' },
      ],
    });
    expect(registerErrorsFromApi(error)).toEqual({
      name: 'Too small',
      password: 'Must be at least 15 characters',
    });
  });
});
