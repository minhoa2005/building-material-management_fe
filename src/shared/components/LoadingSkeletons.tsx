import type { FC, ReactNode } from 'react';
import clsx from 'clsx';

import { Card } from '@shared/ui';

import { PageContainer } from './PageContainer';
import { PageHeader } from './PageHeader';

const ROW_WIDTHS = ['w-28', 'w-44', 'w-32', 'w-24', 'w-20', 'w-24', 'w-16'] as const;

export interface TableSkeletonProps {
  rows?: number;
  columns?: number;
  ariaLabel?: string;
  className?: string;
}

/**
 * Flat structural skeleton for operational tables during initial load.
 * Keeps column alignment and row pitch without shimmer gradients or layout shift.
 */
export const TableSkeleton: FC<TableSkeletonProps> = ({
  rows = 5,
  columns = 5,
  ariaLabel = 'Đang tải dữ liệu bảng',
  className,
}) => {
  const colCount = Math.max(1, Math.min(columns, ROW_WIDTHS.length));
  const rowCount = Math.max(1, rows);

  return (
    <div
      role="status"
      aria-label={ariaLabel}
      className={clsx(
        'w-full overflow-hidden rounded-md border border-border-divider bg-card-bg',
        className,
      )}
    >
      <span className="sr-only">{ariaLabel}</span>
      <div className="grid grid-cols-1 gap-4 border-b border-border-divider bg-table-header-bg px-4 py-3 sm:grid-flow-col sm:auto-cols-fr">
        {Array.from({ length: colCount }, (_, colIdx) => (
          <div
            key={colIdx}
            className={clsx('h-3.5 rounded-sm bg-bg-surface', ROW_WIDTHS[colIdx])}
          />
        ))}
      </div>
      <div className="divide-y divide-border-divider">
        {Array.from({ length: rowCount }, (_, rowIdx) => (
          <div
            key={rowIdx}
            className="grid grid-cols-1 gap-4 px-4 py-4 sm:grid-flow-col sm:auto-cols-fr"
          >
            {Array.from({ length: colCount }, (_, colIdx) => (
              <div
                key={colIdx}
                className={clsx(
                  'h-4 rounded-sm bg-bg-surface',
                  ROW_WIDTHS[(colIdx + rowIdx) % colCount],
                )}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
};

export interface InlineValueSkeletonProps {
  ariaLabel?: string;
  className?: string;
}

/**
 * Compact inline bar for single KPI or metadata values waiting on secondary queries.
 */
export const InlineValueSkeleton: FC<InlineValueSkeletonProps> = ({
  ariaLabel = 'Đang tải giá trị',
  className,
}) => (
  <span
    role="status"
    aria-label={ariaLabel}
    className={clsx('inline-block h-4 w-16 rounded-sm bg-bg-surface align-middle', className)}
  >
    <span className="sr-only">{ariaLabel}</span>
  </span>
);

export interface PageSkeletonProps {
  ariaLabel?: string;
}

/**
 * Whole-page placeholder used while a screen's code or first data is loading (25/11/2026). It is top-aligned like a real
 * page (header bar, then a table), so the title no longer starts mid-screen and jumps up once the page renders.
 */
export const PageSkeleton: FC<PageSkeletonProps> = ({ ariaLabel = 'Đang tải trang' }) => (
  <PageContainer>
    <div role="status" aria-label={ariaLabel} className="w-full min-w-0 space-y-6">
      <span className="sr-only">{ariaLabel}</span>
      <div className="flex flex-col gap-2 border-b border-border-divider pb-5">
        <div className="h-4 w-40 rounded-sm bg-bg-surface" />
        <div className="h-7 w-64 rounded-sm bg-bg-surface" />
        <div className="h-4 w-80 max-w-full rounded-sm bg-bg-surface" />
      </div>
      <TableSkeleton rows={6} columns={5} ariaLabel="Đang tải nội dung" />
    </div>
  </PageContainer>
);

export interface DetailPageSkeletonProps {
  title?: ReactNode;
  breadcrumbItems?: (string | { title: ReactNode; path?: string })[];
  ariaLabel?: string;
  showSummaryCard?: boolean;
  tableRows?: number;
  tableColumns?: number;
  compact?: boolean;
}

/**
 * Structural skeleton matching the standard 8:4 detail/form layout and line-item table.
 */
export const DetailPageSkeleton: FC<DetailPageSkeletonProps> = ({
  title,
  breadcrumbItems,
  ariaLabel = 'Đang tải dữ liệu chi tiết',
  showSummaryCard = true,
  tableRows = 4,
  tableColumns = 5,
  compact = false,
}) => {
  const body = (
    <div role="status" aria-label={ariaLabel} className="w-full min-w-0 space-y-6">
      <span className="sr-only">{ariaLabel}</span>

      {!compact && (
        <>
          {title ? (
            <PageHeader title={title} breadcrumbItems={breadcrumbItems} />
          ) : (
            <div className="flex flex-col gap-2 border-b border-border-divider pb-5">
              <div className="h-7 w-64 rounded-sm bg-bg-surface" />
              <div className="h-4 w-48 rounded-sm bg-bg-surface" />
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="h-9 w-24 rounded-md bg-bg-surface" />
            <div className="flex items-center gap-2">
              <div className="h-9 w-28 rounded-md bg-bg-surface" />
            </div>
          </div>
        </>
      )}

      {showSummaryCard && (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-8">
            <div className="space-y-4">
              <div className="h-5 w-36 rounded-sm bg-bg-surface" />
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {Array.from({ length: 6 }, (_, idx) => (
                  <div key={idx} className="space-y-2">
                    <div className="h-3.5 w-24 rounded-sm bg-bg-surface" />
                    <div className="h-4 w-36 rounded-sm bg-bg-surface" />
                  </div>
                ))}
              </div>
            </div>
          </Card>

          <Card className="lg:col-span-4">
            <div className="space-y-4">
              <div className="h-5 w-36 rounded-sm bg-bg-surface" />
              <div className="space-y-3">
                {Array.from({ length: 3 }, (_, idx) => (
                  <div key={idx} className="flex items-center justify-between gap-4">
                    <div className="h-4 w-28 rounded-sm bg-bg-surface" />
                    <div className="h-4 w-16 rounded-sm bg-bg-surface" />
                  </div>
                ))}
              </div>
            </div>
          </Card>
        </div>
      )}

      <Card>
        <div className="space-y-4">
          <div className="h-5 w-40 rounded-sm bg-bg-surface" />
          <TableSkeleton rows={tableRows} columns={tableColumns} ariaLabel={ariaLabel} />
        </div>
      </Card>
    </div>
  );

  if (compact) return body;
  return <PageContainer>{body}</PageContainer>;
};
