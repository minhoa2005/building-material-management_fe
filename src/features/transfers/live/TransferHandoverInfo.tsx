import type { TransferDoc, TransferHandover } from './api';

const handedOverAt = (value?: string) =>
  value ? new Date(value).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }) : '—';

function fields(handover: TransferHandover) {
  return [
    { label: 'Người giao hàng', value: handover.recipientName || '—' },
    { label: 'Biển số xe', value: handover.vehiclePlate || '—' },
    { label: 'Số điện thoại', value: handover.driverPhone || '—' },
    ...(handover.driverName ? [{ label: 'Tài xế', value: handover.driverName }] : []),
    { label: 'Bàn giao lúc', value: handedOverAt(handover.handedOverAt) },
    { label: 'Phiếu bàn giao', value: handover.documentNo || '—' },
    ...(handover.note ? [{ label: 'Ghi chú', value: handover.note }] : []),
  ];
}

/**
 * "Thông tin người giao" under the goods table (01/12/2026, user request): who carries the goods from the source warehouse,
 * as entered at "Bàn giao". One block per handover; the dispatch number is named only when the transfer has several.
 */
export function TransferHandoverInfo({ dispatches }: { dispatches: TransferDoc[] }) {
  const rows = dispatches.flatMap(dispatch => (dispatch.handovers ?? []).map(handover => ({ dispatch, handover })));
  if (!rows.length) return null;
  return (
    <section aria-labelledby="transfer-handover-heading" className="mt-5 border-t border-border-divider pt-5">
      <h3 id="transfer-handover-heading" className="m-0 mb-3 text-sm font-semibold text-text-main">Thông tin người giao</h3>
      <div className="space-y-4">
        {rows.map(({ dispatch, handover }) => (
          <div key={handover.id} className="min-w-0">
            {rows.length > 1 && <p className="m-0 mb-2 text-xs font-medium text-text-secondary">Phiếu xuất {dispatch.documentNo}</p>}
            <dl className="m-0 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {fields(handover).map(item => (
                <div key={item.label} className="min-w-0">
                  <dt className="text-sm font-medium text-text-secondary">{item.label}</dt>
                  <dd className="m-0 mt-1 wrap-anywhere text-sm font-medium text-text-main">{item.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
      </div>
    </section>
  );
}
