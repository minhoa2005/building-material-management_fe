import { describe, expect, it, vi } from 'vitest';

import { triggerDownload } from './download';

describe('triggerDownload', () => {
  it('clicks a temporary link with the file name and releases the url', () => {
    // Patch only the static method — stubbing the whole `URL` global via
    // `{ ...URL, revokeObjectURL }` drops URL's non-enumerable statics
    // (createObjectURL etc.), same pitfall as contractsApi.test.ts.
    const originalRevokeObjectURL = URL.revokeObjectURL;
    const revoke = vi.fn();
    URL.revokeObjectURL = revoke;
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    try {
      triggerDownload('blob:x', 'ds-xe.xlsx');

      expect(click).toHaveBeenCalledOnce();
      expect(revoke).toHaveBeenCalledWith('blob:x');
    } finally {
      URL.revokeObjectURL = originalRevokeObjectURL;
      click.mockRestore();
    }
  });
});
