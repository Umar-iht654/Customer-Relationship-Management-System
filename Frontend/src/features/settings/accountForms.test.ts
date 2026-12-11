import { describe, expect, it } from 'vitest';
import { ApiError } from '../../api/errors.ts';
import { testUser } from '../../test/fixtures.ts';
import {
  passwordErrorsFromApi,
  profileChanges,
  profileFromUser,
  timeZoneGroups,
  validatePasswords,
  validateProfile,
} from './accountForms.ts';

const ZONES = ['UTC', 'Europe/London', 'Asia/Tokyo'];

describe('profile form', () => {
  it('requires a name and business name within their limits, and a listed time zone', () => {
    expect(validateProfile({ name: ' ', businessName: '', timezone: 'Mars/Base' }, ZONES)).toEqual({
      name: 'Enter your name',
      businessName: 'Enter your business name',
      timezone: 'Choose a time zone from the list',
    });
    expect(
      validateProfile(
        { name: 'x'.repeat(101), businessName: 'x'.repeat(151), timezone: 'UTC' },
        ZONES,
      ),
    ).toEqual({
      name: 'Use 100 characters or fewer',
      businessName: 'Use 150 characters or fewer',
    });
    expect(validateProfile(profileFromUser(testUser), ZONES)).toEqual({});
  });

  it('sends only the fields that changed, trimmed', () => {
    const values = profileFromUser(testUser);
    expect(profileChanges(values, testUser)).toEqual({});
    expect(profileChanges({ ...values, name: ` ${testUser.name}  ` }, testUser)).toEqual({});
    expect(
      profileChanges({ ...values, businessName: ' New Co ', timezone: 'Asia/Tokyo' }, testUser),
    ).toEqual({
      businessName: 'New Co',
      timezone: 'Asia/Tokyo',
    });
  });
});

describe('password form', () => {
  const ok = {
    currentPassword: 'old one',
    newPassword: 'a long enough passphrase',
    confirmPassword: 'a long enough passphrase',
  };

  it('accepts a long enough, confirmed, different password', () => {
    expect(validatePasswords(ok)).toEqual({});
  });

  it('needs every field, the length policy, a match, and a change', () => {
    expect(
      validatePasswords({ currentPassword: '', newPassword: '', confirmPassword: '' }),
    ).toEqual({
      currentPassword: 'Enter your current password',
      newPassword: 'Enter a new password',
    });
    expect(
      validatePasswords({ ...ok, newPassword: 'short', confirmPassword: 'short' }).newPassword,
    ).toBe('Use at least 15 characters (10 more)');
    expect(
      validatePasswords({ ...ok, newPassword: 'x'.repeat(129), confirmPassword: 'x'.repeat(129) })
        .newPassword,
    ).toBe('Use 128 characters or fewer');
    expect(validatePasswords({ ...ok, confirmPassword: 'something else' })).toEqual({
      confirmPassword: "This doesn't match the new password",
    });
    const same = 'the very same passphrase';
    expect(
      validatePasswords({ currentPassword: same, newPassword: same, confirmPassword: same }),
    ).toEqual({
      newPassword: 'Choose a password different from your current one',
    });
  });

  it("words the API's errors for this form", () => {
    const error = new ApiError(400, {
      code: 'VALIDATION_ERROR',
      message: 'Your current password is incorrect',
      details: [
        { path: 'body.currentPassword', message: 'is incorrect' },
        { path: 'body.newPassword', message: 'must be at least 15 characters' },
      ],
    });
    expect(passwordErrorsFromApi(error)).toEqual({
      currentPassword: "That isn't your current password",
      newPassword: 'Must be at least 15 characters',
    });
  });
});

describe('time zone list', () => {
  it('groups the zones by region, UTC first, each with its current offset', () => {
    const groups = timeZoneGroups(new Date('2026-07-01T12:00:00Z'));
    expect(groups[0]).toEqual({ region: 'UTC', zones: [{ value: 'UTC', label: 'UTC (GMT)' }] });
    const europe = groups.find((g) => g.region === 'Europe')!;
    expect(europe.zones).toContainEqual({ value: 'Europe/London', label: 'London (GMT+1)' });
    const america = groups.find((g) => g.region === 'America')!;
    expect(america.zones.find((z) => z.value === 'America/New_York')?.label).toBe(
      'New York (GMT-4)',
    );
  });
});
