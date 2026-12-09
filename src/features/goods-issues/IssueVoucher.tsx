import { VoucherExport } from '@shared/components/VoucherExport';
import type { GoodsIssue } from './api';
import { issueStatuses } from './presentation';

export function IssueVoucher({ doc }: { doc: GoodsIssue }) {
  const posted = doc.workflowStatus === 'POSTED';
  return <VoucherExport data={{
    number: doc.documentNo, date: doc.postedAt || doc.createdAt, status: issueStatuses[doc.workflowStatus] || doc.workflowStatus,
    party: doc.header.customerName || doc.supplierName || doc.header.recipientName,
    partyLabel: doc.header.issueKind === 'SALE' ? 'Bên mua' : 'Bên nhận',
    note: doc.note, lines: doc.items.map(item => ({
      id: item._id, name: item.productNameSnapshot, quantity: posted ? item.issuedQtyBase : item.qtyBase,
      unit: item.baseUnitName || item.baseUnitSnapshot, note: item.note,
    })),
  }}/>;
}
