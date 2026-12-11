/**
 * The Settings forms as plain values and rules, mirroring the API
 * (Backend/src/modules/auth/auth.schemas.ts). The API checks everything again; these give
 * answers before sending.
 */
import { fieldErrorsFromApi } from '../../api/errors.ts';
import type { ChangePasswordRequest, UpdateProfileRequest, User } from '../../api/types.ts';
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from '../auth/registerForm.ts';

// ---------------------------------------------------------------------------
// Profile
// ---------------------------------------------------------------------------

export interface ProfileValues {
  name: string;
  businessName: string;
  timezone: string;
}
export type ProfileField = keyof ProfileValues;
export type ProfileErrors = Partial<Record<ProfileField, string>>;

export const PROFILE_LIMITS = { name: 100, businessName: 150 } as const;
const PROFILE_FIELDS: ProfileField[] = ['name', 'businessName', 'timezone'];

export const profileFromUser = (user: User): ProfileValues => ({
  name: user.name,
  businessName: user.businessName,
  timezone: user.timezone,
});

export function validateProfile(values: ProfileValues, zones: readonly string[]): ProfileErrors {
  const errors: ProfileErrors = {};
  const name = values.name.trim();
  const business = values.businessName.trim();
  if (!name) errors.name = 'Enter your name';
  else if (name.length > PROFILE_LIMITS.name)
    errors.name = `Use ${PROFILE_LIMITS.name} characters or fewer`;
  if (!business) errors.businessName = 'Enter your business name';
  else if (business.length > PROFILE_LIMITS.businessName)
    errors.businessName = `Use ${PROFILE_LIMITS.businessName} characters or fewer`;
  if (!zones.includes(values.timezone)) errors.timezone = 'Choose a time zone from the list';
  return errors;
}

/** Only what changed (an empty object if nothing did). */
export function profileChanges(values: ProfileValues, user: User): UpdateProfileRequest {
  const changes: UpdateProfileRequest = {};
  if (values.name.trim() !== user.name) changes.name = values.name.trim();
  if (values.businessName.trim() !== user.businessName)
    changes.businessName = values.businessName.trim();
  if (values.timezone !== user.timezone) changes.timezone = values.timezone;
  return changes;
}

export const profileErrorsFromApi = (error: unknown): ProfileErrors =>
  fieldErrorsFromApi(error, PROFILE_FIELDS);

// ---------------------------------------------------------------------------
// Password
// ---------------------------------------------------------------------------

export interface PasswordValues {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}
export type PasswordField = keyof PasswordValues;
export type PasswordErrors = Partial<Record<PasswordField, string>>;

export const EMPTY_PASSWORDS: PasswordValues = {
  currentPassword: '',
  newPassword: '',
  confirmPassword: '',
};

/** Same policy as sign-up: length is what matters, no forced character types. */
export function validatePasswords(values: PasswordValues): PasswordErrors {
  const errors: PasswordErrors = {};
  const { currentPassword, newPassword, confirmPassword } = values;
  if (!currentPassword) errors.currentPassword = 'Enter your current password';
  if (!newPassword) errors.newPassword = 'Enter a new password';
  else if (newPassword.length < PASSWORD_MIN_LENGTH)
    errors.newPassword = `Use at least ${PASSWORD_MIN_LENGTH} characters (${PASSWORD_MIN_LENGTH - newPassword.length} more)`;
  else if (newPassword.length > PASSWORD_MAX_LENGTH)
    errors.newPassword = `Use ${PASSWORD_MAX_LENGTH} characters or fewer`;
  else if (newPassword === currentPassword)
    errors.newPassword = 'Choose a password different from your current one';
  if (!errors.newPassword && confirmPassword !== newPassword)
    errors.confirmPassword = "This doesn't match the new password";
  return errors;
}

export const toChangePassword = (values: PasswordValues): ChangePasswordRequest => ({
  currentPassword: values.currentPassword,
  newPassword: values.newPassword,
});

/** The API's field errors, worded for this form ("is incorrect" needs its subject). */
export function passwordErrorsFromApi(error: unknown): PasswordErrors {
  const errors: PasswordErrors = fieldErrorsFromApi(error, ['currentPassword', 'newPassword']);
  if (errors.currentPassword === 'Is incorrect') {
    errors.currentPassword = "That isn't your current password";
  }
  return errors;
}

// ---------------------------------------------------------------------------
// Time zones
// ---------------------------------------------------------------------------

export interface ZoneOption {
  value: string;
  /** "London (GMT+1)": the place, and its offset right now. */
  label: string;
}

/** IANA zones by region ("Europe", "America"...), as the API accepts them, plus UTC. */
export function timeZoneGroups(now = new Date()): { region: string; zones: ZoneOption[] }[] {
  const names =
    typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : [];
  const groups = new Map<string, ZoneOption[]>([['UTC', [{ value: 'UTC', label: 'UTC (GMT)' }]]]);
  for (const name of names) {
    if (name === 'UTC') continue;
    const slash = name.indexOf('/');
    const region = slash > 0 ? name.slice(0, slash) : 'Other';
    const place = (slash > 0 ? name.slice(slash + 1) : name)
      .replaceAll('_', ' ')
      .replaceAll('/', ' – ');
    const list = groups.get(region) ?? [];
    list.push({ value: name, label: `${place} (${offsetLabel(name, now)})` });
    groups.set(region, list);
  }
  return [...groups].map(([region, zones]) => ({ region, zones }));
}

function offsetLabel(timeZone: string, now: Date): string {
  try {
    return (
      new Intl.DateTimeFormat('en-GB', { timeZone, timeZoneName: 'shortOffset' })
        .formatToParts(now)
        .find((part) => part.type === 'timeZoneName')?.value ?? ''
    );
  } catch {
    return '';
  }
}
