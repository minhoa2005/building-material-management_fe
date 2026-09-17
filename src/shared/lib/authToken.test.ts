import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { clearAccessToken, getAccessToken, setAccessToken } from './authToken';

describe('authToken', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('returns null when no token is stored', () => {
    expect(getAccessToken()).toBeNull();
  });

  it('saves and retrieves an access token', () => {
    setAccessToken('sample-token-123');
    expect(getAccessToken()).toBe('sample-token-123');
  });

  it('clears token when setAccessToken(null) or clearAccessToken() is called', () => {
    setAccessToken('token-abc');
    expect(getAccessToken()).toBe('token-abc');

    clearAccessToken();
    expect(getAccessToken()).toBeNull();

    setAccessToken('token-xyz');
    setAccessToken(null);
    expect(getAccessToken()).toBeNull();
  });
});
