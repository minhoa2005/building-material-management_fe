import { FilterOutlined } from '@ant-design/icons';
import { useId, useState, type FC, type ReactNode } from 'react';
import clsx from 'clsx';

import { Button } from '@shared/ui';

export interface CollapsibleFiltersProps {
  /** Number of filters in use; shown on the phone button so a hidden filter is never forgotten. */
  activeCount?: number;
  /** Layout classes of the filter row itself (grid / flex). */
  className?: string;
  children: ReactNode;
}

/**
 * Filter row that folds behind one "Bộ lọc" button below the md breakpoint (25/11/2026: on a 375px phone five filters
 * filled the first screen before the list). From md up the filters always show and the button is hidden.
 */
export const CollapsibleFilters: FC<CollapsibleFiltersProps> = ({ activeCount = 0, className, children }) => {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className="space-y-3">
      {/* The wrapper hides the button: antd's own display rule on the button outranks a utility class on it. */}
      <div className="md:hidden">
      <Button
        variant="outline"
        className="w-full"
        leftIcon={<FilterOutlined aria-hidden="true" />}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((value) => !value)}
      >
        {open ? 'Ẩn bộ lọc' : 'Bộ lọc'}{activeCount > 0 ? ` (${activeCount})` : ''}
      </Button>
      </div>
      <div id={id} className={clsx(!open && 'max-md:hidden')}>
        <div className={className}>{children}</div>
      </div>
    </div>
  );
};
