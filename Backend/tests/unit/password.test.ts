import { describe, expect, it } from 'vitest';
import { hashPassword, passwordNeedsRehash, verifyPassword } from '../../src/lib/password.js';

describe('password hashing', () => {
  it('hashes with argon2id using the configured cost', async () => {
    const hash = await hashPassword('correct horse battery staple');

    expect(hash).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
    expect(passwordNeedsRehash(hash)).toBe(false);
  });

  it('salts every hash', async () => {
    expect(await hashPassword('same')).not.toBe(await hashPassword('same'));
  });

  it('verifies the right password and rejects the wrong one', async () => {
    const hash = await hashPassword('s3cret!');

    expect(await verifyPassword(hash, 's3cret!')).toBe(true);
    expect(await verifyPassword(hash, 'S3cret!')).toBe(false);
  });

  it('returns false instead of throwing for a malformed hash', async () => {
    expect(await verifyPassword('not-a-hash', 'anything')).toBe(false);
  });
});
