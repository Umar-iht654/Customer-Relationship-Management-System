/**
 * The add/edit customer form: its values, validation and conversion to API requests.
 *
 * The rules mirror the API's (Backend/src/modules/customers/customer.schemas.ts) so most
 * mistakes are caught before a round trip; the API still validates everything, and its
 * field errors are mapped back onto the form by `errorsFromApi`.
 */
import { ApiError } from '../../api/errors.ts';
import type {
  CreateCustomerRequest,
  Customer,
  CustomerSource,
  CustomerStatus,
  UpdateCustomerRequest,
} from '../../api/types.ts';

export interface CustomerFormValues {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  company: string;
  status: CustomerStatus;
  source: CustomerSource;
}
export type FieldName = keyof CustomerFormValues;
export type FieldErrors = Partial<Record<FieldName, string>>;

/** Maximum lengths (the database column sizes). */
export const LIMITS = { name: 100, email: 254, phone: 50, company: 150 } as const;

export const EMPTY_VALUES: CustomerFormValues = {
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  company: '',
  status: 'NEW_LEAD', // the API's defaults
  source: 'OTHER',
};

export function valuesFromCustomer(customer: Customer): CustomerFormValues {
  return {
    firstName: customer.firstName,
    lastName: customer.lastName,
    email: customer.email ?? '',
    phone: customer.phone ?? '',
    company: customer.company ?? '',
    status: customer.status,
    source: customer.source,
  };
}

/** Emails are stored trimmed and lower-cased; compare and search them the same way. */
export const normalizeEmail = (email: string) => email.trim().toLowerCase();

// One "@", something before it, and a dot-separated domain ending in 2+ letters.
// Looser than the API's check, which has the final say.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)*\.[a-z]{2,}$/i;
export const isValidEmail = (email: string) =>
  email.length <= LIMITS.email && EMAIL_PATTERN.test(email);

const PHONE_CHARACTERS = /^[+\d\s().-]+$/;

/** The error for one field, or undefined if it's valid. */
export function validateField(name: FieldName, raw: string): string | undefined {
  const value = raw.trim();
  switch (name) {
    case 'firstName':
    case 'lastName': {
      const label = name === 'firstName' ? 'first name' : 'last name';
      if (!value) return `Enter a ${label}`;
      if (value.length > LIMITS.name)
        return `Keep the ${label} to ${LIMITS.name} characters or fewer`;
      return undefined;
    }
    case 'email':
      if (!value) return undefined;
      if (value.length > LIMITS.email)
        return `Keep the email to ${LIMITS.email} characters or fewer`;
      return isValidEmail(value) ? undefined : 'Enter a valid email address, like name@example.com';
    case 'phone':
      if (!value) return undefined;
      if (value.length > LIMITS.phone)
        return `Keep the phone number to ${LIMITS.phone} characters or fewer`;
      if (!PHONE_CHARACTERS.test(value)) return 'Use only digits, spaces and + - ( ) .';
      if ((value.match(/\d/g)?.length ?? 0) < 3) return 'Enter at least 3 digits';
      return undefined;
    case 'company':
      return value.length > LIMITS.company
        ? `Keep the company name to ${LIMITS.company} characters or fewer`
        : undefined;
    case 'status':
    case 'source':
      return undefined; // chosen from a fixed list
  }
}

export function validate(values: CustomerFormValues): FieldErrors {
  const errors: FieldErrors = {};
  for (const name of Object.keys(values) as FieldName[]) {
    const error = validateField(name, values[name]);
    if (error) errors[name] = error;
  }
  return errors;
}

const optional = (value: string) => value.trim() || null;

/** A create request: trimmed, with empty optional fields left out. */
export function toCreateRequest(values: CustomerFormValues): CreateCustomerRequest {
  const email = optional(normalizeEmail(values.email));
  const phone = optional(values.phone);
  const company = optional(values.company);
  return {
    firstName: values.firstName.trim(),
    lastName: values.lastName.trim(),
    ...(email && { email }),
    ...(phone && { phone }),
    ...(company && { company }),
    status: values.status,
    source: values.source,
  };
}

/**
 * An update request with only the fields that changed (a cleared optional field is sent as
 * null), or null if nothing changed.
 */
export function toUpdateRequest(
  values: CustomerFormValues,
  original: Customer,
): UpdateCustomerRequest | null {
  const next = {
    firstName: values.firstName.trim(),
    lastName: values.lastName.trim(),
    email: optional(normalizeEmail(values.email)),
    phone: optional(values.phone),
    company: optional(values.company),
    status: values.status,
    source: values.source,
  };
  const changes: UpdateCustomerRequest = {};
  for (const key of Object.keys(next) as (keyof typeof next)[]) {
    if (next[key] !== original[key]) Object.assign(changes, { [key]: next[key] });
  }
  return Object.keys(changes).length > 0 ? changes : null;
}

/** The API's validation errors for form fields (its `details[].path` is the field name). */
export function errorsFromApi(error: unknown): FieldErrors {
  if (!(error instanceof ApiError) || error.code !== 'VALIDATION_ERROR' || !error.details)
    return {};
  const errors: FieldErrors = {};
  for (const { path, message } of error.details) {
    if (path in EMPTY_VALUES) {
      const field = path as FieldName;
      errors[field] ??= message.charAt(0).toUpperCase() + message.slice(1);
    }
  }
  return errors;
}
