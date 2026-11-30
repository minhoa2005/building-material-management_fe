import type { ReactNode } from 'react';
import { Card, Tag } from '@shared/ui';
import type { WorkflowDocument } from '../../api';
import { quantityUnits } from '../../quantity';
import { inspectionStatuses } from '../../inspectionLabels';

export function ReturnInspectionOverview({ doc, warehouse, supplier, quantities, lineCount, confirmed, status, children }: {
  doc: WorkflowDocument;
  warehouse?: string;
  supplier?: boolean;
  quantities: (string | undefined)[];
  lineCount: number;
  confirmed?: boolean;
  status?: keyof typeof inspectionStatuses;
  children?: ReactNode;
}) {
  const entered = quantities.filter(quantity => (quantityUnits(quantity ?? '') ?? 0n) > 0n).length;
  const state = inspectionStatuses[status ?? (confirmed ? 'CONFIRMED' : 'DRAFT')];
  return <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-12">
    <Card title="Thông tin chung" className="min-w-0 rounded-md border-border-divider lg:col-span-8">
      <dl className="m-0 grid gap-4 sm:grid-cols-3">
        <div><dt className="text-sm text-text-secondary">Đề nghị nguồn</dt><dd className="m-0 break-words font-medium">{doc.documentNo}</dd></div>
        <div><dt className="text-sm text-text-secondary">{supplier ? 'Nhà cung cấp' : 'Khách hàng'}</dt><dd className="m-0 break-words">{doc.counterpartyName || '—'}</dd></div>
        <div><dt className="text-sm text-text-secondary">{supplier ? 'Kho xuất' : 'Kho tiếp nhận'}</dt><dd className="m-0 break-words">{warehouse || '—'}</dd></div>
      </dl>
      {supplier && doc.header?.agreementReference && <dl className="m-0 mt-4">
        <dt className="text-sm text-text-secondary">Căn cứ thỏa thuận NCC hiện tại</dt>
        <dd className="m-0 break-words">{doc.header.agreementReference}</dd>
      </dl>}
      {children && <div className="mt-4 border-t border-border-divider pt-4">{children}</div>}
    </Card>
    <Card title="Theo dõi tình trạng" className="min-w-0 rounded-md border-border-divider lg:col-span-4">
      <dl className="m-0 divide-y divide-border-divider text-sm">
        <div className="flex items-center justify-between gap-3 pb-3">
          <dt className="text-text-secondary">Trạng thái</dt>
          <dd className="m-0"><Tag color={state.color}>{state.label}</Tag></dd>
        </div>
        <div className="flex items-center justify-between gap-3 pt-3">
          <dt className="text-text-secondary">Dòng có số lượng thực kiểm</dt>
          <dd className="m-0 font-semibold tabular-nums">{entered} / {lineCount}</dd>
        </div>
      </dl>
    </Card>
  </div>;
}
