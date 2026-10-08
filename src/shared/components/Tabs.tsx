import clsx from 'clsx';
import type { FC, ReactNode } from 'react';
import { Button } from '@shared/ui/Button';

export interface TabItem {
  key: string;
  label: ReactNode;
  icon?: ReactNode;
  children?: ReactNode;
  /** Accessible name when `label` is icon-only. */
  ariaLabel?: string;
}

export interface TabsProps {
  items: TabItem[];
  activeKey: string;
  onChange: (key: string) => void;
  /**
   * 'line' – standard workspace tabs (larger, bottom border highlight).
   * 'sub' – compact sub-tab bar (smaller, lightweight).
   * Default 'line'.
   */
  variant?: 'line' | 'sub';
  className?: string;
  /** Extra content pinned to the right of the tab bar. */
  extra?: ReactNode;
}

/* ─── Shared base + variant-specific overrides ─────────────────────────── */

const baseTab =
  'inline-flex items-center gap-1.5 border-b-2 font-semibold transition-colors select-none';

const VARIANT_STYLES = {
  line: {
    bar: 'flex items-center gap-1 border-b border-border-divider px-2',
    tab: `${baseTab} px-4 py-2.5 text-sm`,
    active: 'border-brand text-brand',
    inactive:
      'border-transparent text-text-secondary hover:text-brand hover:border-brand-400 cursor-pointer',
  },
  sub: {
    bar: 'flex items-center gap-2 border-b border-border-divider bg-bg-card px-4 pt-2',
    tab: `${baseTab} px-3 py-1.5 text-xs`,
    active: 'rounded-t-md border-brand bg-white text-brand shadow-xs',
    inactive: 'border-transparent text-text-secondary hover:text-brand hover:border-brand-400 cursor-pointer',
  },
} as const;

export const Tabs: FC<TabsProps> = ({
  items,
  activeKey,
  onChange,
  variant = 'line',
  className,
  extra,
}) => {
  const styles = VARIANT_STYLES[variant];
  const activeItem = items.find((item) => item.key === activeKey);

  // variant="line" uses role="tab" for accessibility (tablist pattern).
  // variant="sub" uses plain buttons (simpler, no tablist role).
  const useTablListRole = variant === 'line';

  return (
    <div className={className}>
      <div className={styles.bar} {...(useTablListRole ? { role: 'tablist' } : undefined)}>
        <div className="flex items-center gap-inherit">
          {items.map((item) => {
            const isActive = item.key === activeKey;
            const accessibleName =
              item.ariaLabel ?? (typeof item.label === 'string' ? item.label : undefined);

            const tabClassName = clsx(styles.tab, isActive ? styles.active : styles.inactive);

            if (useTablListRole) {
              return (
                <Button
                  key={item.key}
                  variant="ghost"
                  size="sm"
                  role="tab"
                  aria-label={accessibleName}
                  aria-selected={isActive}
                  tabIndex={isActive ? 0 : -1}
                  onClick={() => {
                    if (!isActive) onChange(item.key);
                  }}
                  className={clsx(tabClassName, '!h-auto !p-0 !min-w-0 !border-0 bg-transparent shadow-none')}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </Button>
              );
            }

            // sub variant – plain buttons
            return (
              <Button
                key={item.key}
                variant="ghost"
                size="sm"
                aria-label={accessibleName}
                aria-current={isActive ? 'true' : undefined}
                disabled={isActive}
                onClick={() => onChange(item.key)}
                className={clsx(tabClassName, '!h-auto !p-0 !min-w-0 !border-0 bg-transparent shadow-none')}
              >
                {item.icon}
                <span>{item.label}</span>
              </Button>
            );
          })}
        </div>
        {extra ? <div className="ml-auto">{extra}</div> : null}
      </div>

      {/* Panel content */}
      {activeItem?.children != null && (
        <div className="pt-3" {...(useTablListRole ? { role: 'tabpanel' } : undefined)}>
          {activeItem.children}
        </div>
      )}
    </div>
  );
};
