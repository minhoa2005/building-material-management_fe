import { afterEach, describe, expect, it } from 'vitest';

import { getCsrfTokenFromCookie } from './csrf';

describe('getCsrfTokenFromCookie', () => {
  afterEach(() => {
    document.cookie = 'csrf_token=; expires=Thu, 01 Jan 1970 00:00:00 GMT';
  });

  it('returns undefined when no csrf_token cookie is present', () => {
    expect(getCsrfTokenFromCookie()).toBeUndefined();
  });

  it('returns the decoded csrf_token value when present', () => {
    document.cookie = 'csrf_token=abc%2F123';
    expect(getCsrfTokenFromCookie()).toBe('abc/123');
  });
});
