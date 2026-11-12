import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PermissionChecklist } from './PermissionChecklist';

describe('permission catalogue integrity', () => {
  it('keeps an existing permission missing from the active catalogue until explicitly removed', () => {
    function Example() {
      const [value, setValue] = useState(['legacy:read']);
      return <PermissionChecklist catalogue={[{ id: 'u', code: 'user:read', name: 'Xem tài khoản' }]} value={value} onChange={setValue} />;
    }
    render(<Example />);
    expect(screen.getByRole('checkbox', { name: 'legacy:read' })).toBeChecked();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Xem tài khoản' }));
    expect(screen.getByText('2 quyền đã chọn')).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'legacy:read' })).toBeChecked();
  });
});
