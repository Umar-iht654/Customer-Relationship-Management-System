import { describe, expect, it } from 'vitest';
import { ApiError } from '../../api/errors.ts';
import { customer } from '../../test/fixtures.ts';
import {
  EMPTY_VALUES,
  errorsFromApi,
  toCreateRequest,
  toUpdateRequest,
  validate,
  validateField,
  valuesFromCustomer,
} from './customerForm.ts';

describe('validateField', () => {
  it('requires first and last names, within 100 characters', () => {
    expect(validateField('firstName', '   ')).toBe('Enter a first name');
    expect(validateField('lastName', '')).toBe('Enter a last name');
    expect(validateField('firstName', 'a'.repeat(101))).toMatch(/100 characters or fewer/);
    expect(validateField('firstName', ' Ada ')).toBeUndefined();
  });

  it.each([
    ['ada@example.com', undefined],
    ['  Ada@Example.CO.UK ', undefined],
    ['', undefined], // optional
    ['ada', 'Enter a valid email address, like name@example.com'],
    ['ada@example', 'Enter a valid email address, like name@example.com'],
    ['ada @example.com', 'Enter a valid email address, like name@example.com'],
    ['ada@@example.com', 'Enter a valid email address, like name@example.com'],
  ])('email %j -> %s', (value, error) => {
    expect(validateField('email', value)).toBe(error);
  });

  it.each([
    ['+44 7700 900123', undefined],
    ['(020) 7946-0018', undefined],
    ['', undefined],
    ['07700 ext 1', 'Use only digits, spaces and + - ( ) .'],
    ['+1 2', 'Enter at least 3 digits'],
  ])('phone %j -> %s', (value, error) => {
    expect(validateField('phone', value)).toBe(error);
  });

  it('limits the company name to 150 characters', () => {
    expect(validateField('company', 'x'.repeat(150))).toBeUndefined();
    expect(validateField('company', 'x'.repeat(151))).toMatch(/150 characters or fewer/);
  });
});

describe('validate', () => {
  it('reports every invalid field at once', () => {
    expect(validate({ ...EMPTY_VALUES, email: 'nope', phone: 'x' })).toEqual({
      firstName: 'Enter a first name',
      lastName: 'Enter a last name',
      email: 'Enter a valid email address, like name@example.com',
      phone: 'Use only digits, spaces and + - ( ) .',
    });
  });
});

describe('toCreateRequest', () => {
  it('trims values, lower-cases the email and leaves out empty optional fields', () => {
    expect(
      toCreateRequest({
        ...EMPTY_VALUES,
        firstName: '  Grace ',
        lastName: 'Hopper',
        email: ' Grace@Navy.MIL ',
        phone: '   ',
        status: 'INTERESTED',
        source: 'REFERRAL',
      }),
    ).toEqual({
      firstName: 'Grace',
      lastName: 'Hopper',
      email: 'grace@navy.mil',
      status: 'INTERESTED',
      source: 'REFERRAL',
    });
  });
});

describe('toUpdateRequest', () => {
  const original = customer({
    firstName: 'Grace',
    lastName: 'Hopper',
    email: 'grace@example.com',
    phone: '+44 7700 900123',
    company: 'Navy Labs',
    status: 'NEW_LEAD',
    source: 'REFERRAL',
  });

  it('is null when nothing changed (whitespace and email case aside)', () => {
    const values = {
      ...valuesFromCustomer(original),
      firstName: ' Grace ',
      email: 'GRACE@example.com',
    };
    expect(toUpdateRequest(values, original)).toBeNull();
  });

  it('sends only the changed fields, and null for a cleared optional field', () => {
    const values = {
      ...valuesFromCustomer(original),
      company: 'Harvard',
      phone: '',
      status: 'WON' as const,
    };
    expect(toUpdateRequest(values, original)).toEqual({
      company: 'Harvard',
      phone: null,
      status: 'WON',
    });
  });
});

describe('errorsFromApi', () => {
  it("maps the API's validation details onto form fields", () => {
    const error = new ApiError(400, {
      code: 'VALIDATION_ERROR',
      message: 'Invalid request',
      details: [
        { path: 'email', message: 'must be a valid email address' },
        { path: 'somethingElse', message: 'ignored' },
      ],
    });
    expect(errorsFromApi(error)).toEqual({ email: 'Must be a valid email address' });
  });

  it('maps the paths the API really sends (body.email), ignoring other request parts', () => {
    const error = new ApiError(400, {
      code: 'VALIDATION_ERROR',
      message: 'Request validation failed',
      details: [
        { path: 'body.email', message: 'must be a valid email address' },
        { path: 'body.email', message: 'second problem, not shown' },
        { path: 'params.id', message: 'Invalid UUID' },
      ],
    });
    expect(errorsFromApi(error)).toEqual({ email: 'Must be a valid email address' });
  });

  it('ignores other errors', () => {
    expect(errorsFromApi(new ApiError(500, { code: 'INTERNAL_ERROR', message: 'x' }))).toEqual({});
    expect(errorsFromApi(new Error('x'))).toEqual({});
  });
});
