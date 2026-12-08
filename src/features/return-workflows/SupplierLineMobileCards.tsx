import type { Key, ReactNode } from 'react';
import { EmptyState } from '@shared/ui';

export type SupplierLineColumn<Row> = {
  title: string;
  width?: number;
  align?: 'right';
  render: (value: unknown, row: Row, index: number) => ReactNode;
};

export function SupplierLineMobileCards<Row extends { key: Key }>({ rows, columns, numbered, emptyText }: {
  rows: Row[];
  columns: SupplierLineColumn<Row>[];
  numbered?: boolean;
  emptyText: string;
}) {
  if (!rows.length) return <EmptyState description={emptyText} />;
  const [product, ...fields] = numbered ? columns.slice(1) : columns;
  return <div className="space-y-4">
    {rows.map((row, index) => <article key={row.key} className="min-w-0 space-y-3 rounded-lg border border-border-divider bg-bg-card p-3.5">
      <div className="flex min-w-0 items-start gap-3">
        {numbered && <span className="shrink-0 text-sm text-text-secondary">{index + 1}</span>}
        <div className="min-w-0">{product.render(undefined, row, index)}</div>
      </div>
      <dl className="m-0 grid grid-cols-2 gap-3 rounded-md bg-bg-app p-2.5 text-sm">
        {fields.map(column => <div key={column.title} className="col-span-2 min-w-0 break-words min-[400px]:col-span-1">
          <dt className="mb-1 text-text-secondary">{column.title}</dt>
          <dd className="m-0">{column.render(undefined, row, index)}</dd>
        </div>)}
      </dl>
    </article>)}
  </div>;
}
