import { describe, expect, it } from 'vitest';
import { isAllowedEmail, isManagerEmail } from '../worker/auth/identity';

describe('isAllowedEmail', () => {
  it('accepts company addresses only', () => {
    expect(isAllowedEmail('jane.doe@maptiler.com', 'maptiler.com')).toBe(true);
    expect(isAllowedEmail('Jane.Doe@MapTiler.com', 'maptiler.com')).toBe(true);
  });
  it('rejects look-alikes and other domains', () => {
    for (const e of ['jane@maptiler.com.evil.io', 'jane@evilmaptiler.com', 'jane@sub.maptiler.com', 'a@b@maptiler.com', '@maptiler.com', 'jane@gmail.com', '', null]) {
      expect(isAllowedEmail(e, 'maptiler.com')).toBe(false);
    }
  });
});

describe('isManagerEmail', () => {
  it('reads the comma-separated secret', () => {
    const env = { MANAGER_EMAILS: ' a@maptiler.com, B@maptiler.com ' };
    expect(isManagerEmail('b@maptiler.com', env)).toBe(true);
    expect(isManagerEmail('c@maptiler.com', env)).toBe(false);
    expect(isManagerEmail('a@maptiler.com', {})).toBe(false);
  });
});
