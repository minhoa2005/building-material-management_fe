import { describe, expect, it } from 'vitest';

import { branding } from './branding';

describe('branding', () => {
  it('uses neutral Name placeholders, not a2 PJICO branding', () => {
    expect(branding.productName).toBe('Name');
    expect(branding.productName).not.toMatch(/PJICO/i);
    expect(branding.authHeadline).not.toMatch(/PJICO|Bảo Việt/i);
  });
});
