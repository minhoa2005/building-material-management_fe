import { usePackagingUnit } from '@shared/hooks/usePackagingUnit';
import { useState, type FormEvent } from 'react';
import { ExclamationCircleOutlined, CheckCircleOutlined } from '@ant-design/icons';
import { Alert, Button, Input, Select, Tag } from '@shared/ui';
import { SectionCard } from '@shared/components';
import { useHasPermission, getCurrentUser } from '@shared/hooks';
import { useRetryableCommand } from '@shared/hooks/useRetryableCommand';
import {
  type TransferDetail,
  type TransferDifference,
  useProposeTransferDifferenceMutation,
  useReviewTransferDifferenceMutation,
} from './api';

const statusLabels: Record<string, { label: string; color: string }> = {
  OPEN: { label: 'Chờ chủ quyết định', color: 'warning' },
  RESOLVED: { label: 'Đã xử lý', color: 'success' },
  REJECTED: { label: 'Bị từ chối', color: 'default' },
  RETURNED: { label: 'Trả lại để báo lại', color: 'default' },
};
export const liablePartyLabels: Record<string, string> = {
  SOURCE_WAREHOUSE: 'Kho nguồn',
  CARRIER: 'Đơn vị / tài xế vận chuyển',
  DESTINATION_WAREHOUSE: 'Kho đích',
  UNKNOWN: 'Chưa xác định',
};
type Decision = 'RECEIVED' | 'WRITE_OFF' | 'REJECT' | 'REVISE';
const decisionOptions: { value: Decision; label: string; hint: string }[] = [
  { value: 'WRITE_OFF', label: 'Ghi giảm hao hụt vận chuyển', hint: 'Hàng đã mất hoặc vỡ không thu hồi được. Hệ thống trừ lượng đang chuyển và ghi nhận hao hụt.' },
  { value: 'RECEIVED', label: 'Hàng đã về bù đủ', hint: 'Phần thiếu đã được nhận ở một phiếu nhận ghi sau thời điểm báo chênh lệch.' },
  { value: 'REJECT', label: 'Từ chối – hàng vẫn đang chuyển', hint: 'Hồ sơ đóng lại, hàng tiếp tục ở trạng thái đang chuyển chờ kho đích nhận.' },
  { value: 'REVISE', label: 'Trả lại để báo lại', hint: 'Hồ sơ đóng lại; nhân viên kho đích lập hồ sơ mới với số liệu đúng.' },
];

const errorMessage = (cause: unknown, fallback: string) =>
  (cause as { data?: { message?: string } })?.data?.message || fallback;

function DifferenceLines({ difference }: { difference: TransferDifference }) {
  if (!difference.items?.length) return null;
  return (
    <ul className="m-0 list-none space-y-1 p-0 text-sm" aria-label={`Dòng chênh lệch ${difference.documentNo}`}>
      {difference.items.map((item) => (
        <li key={item._id} className="flex flex-wrap justify-between gap-2">
          <span className="text-text-main">
            {item.productNameSnapshot || 'Sản phẩm'}
            {item.lotLabelSnapshot && <span className="text-text-secondary">, Lô {item.lotLabelSnapshot}</span>}
          </span>
          <strong className="tabular-nums text-text-main">
            Thiếu {item.qtyBase} {item.baseUnitSnapshot || 'đơn vị gốc'}
          </strong>
        </li>
      ))}
    </ul>
  );
}

export function TransferDifferences({ transfer, refresh }: { transfer: TransferDetail; refresh: () => void }) {
  const {name: packagingName} = usePackagingUnit();

  const canReport = useHasPermission('stock_transfer:update');
  const canReview = useHasPermission('stock_transfer:approve_variance');
  const [dispatchId, setDispatch] = useState('');
  const [lineId, setLine] = useState('');
  const [quantity, setQuantity] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [send, state] = useProposeTransferDifferenceMutation();
  const retry = useRetryableCommand();
  const dispatch = transfer.dispatches.find((d) => d.id === dispatchId);
  const postedDispatches = transfer.dispatches.filter((d) => d.status === 'POSTED');
  const transitOf = (dispatchKey: string, line: string) =>
    transfer.progress?.find((row) => row.dispatchId === dispatchKey)?.lines.find((row) => row.lineId === line)?.remainingQtyBase ?? '0';
  const differences = transfer.differences ?? [];
  const hasDifferences = differences.length > 0;
  const canCreateDifference =
    canReport && transfer.status === 'APPROVED' && (getCurrentUser()?.role === 'owner' || Boolean(getCurrentUser()?.warehouseIds?.includes(transfer.destinationWarehouseId)));
  if (!hasDifferences && !canCreateDifference) {
    return <p className="m-0 text-sm text-text-secondary">Chưa có hồ sơ chênh lệch.</p>;
  }
  const submitDifference = async (event: FormEvent) => {
    event.preventDefault();
    if (!canCreateDifference) return;
    if (!dispatch || !lineId || !quantity.trim() || !reason.trim()) {
      setError('Vui lòng chọn phiếu xuất, dòng hàng, số lượng và nhập lý do.');
      return;
    }
    try {
      setError('');
      await retry.run(
        'difference',
        {
          id: dispatch.id,
          body: {
            idempotencyKey: crypto.randomUUID(),
            expectedVersion: dispatch.version,
            reason: reason.trim(),
            lines: [{ dispatchLineId: lineId, qtyBase: quantity.trim() }],
          },
        },
        (payload) => send(payload).unwrap(),
      );
      setQuantity('');
      setReason('');
      refresh();
    } catch (cause) {
      setError(errorMessage(cause, 'Chưa ghi được hồ sơ; kiểm tra hoặc thử lại.'));
    }
  };
  const formContent = (
    <form className="space-y-4 pt-3" onSubmit={submitDifference}>
      <fieldset disabled={state.isLoading || retry.uncertain} className="m-0 min-w-0 border-0 p-0">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="min-w-0">
            <label htmlFor="diff-dispatch-select" className="mb-2 block text-xs font-semibold text-text-main">
              Phiếu xuất <span className="text-text-danger">*</span>
            </label>
            <Select
              id="diff-dispatch-select"
              aria-label="Phiếu xuất"
              className="w-full"
              placeholder="Chọn phiếu đã xuất"
              value={dispatchId || undefined}
              onChange={(value) => {
                setDispatch((value as string) ?? '');
                setLine('');
              }}
              options={postedDispatches.map((d) => ({ value: d.id, label: d.documentNo }))}
            />
          </div>
          <div className="min-w-0">
            <label htmlFor="diff-line-select" className="mb-2 block text-xs font-semibold text-text-main">
              Dòng hàng <span className="text-text-danger">*</span>
            </label>
            <Select
              id="diff-line-select"
              aria-label="Dòng hàng"
              className="w-full"
              placeholder="Chọn dòng"
              disabled={!dispatch}
              value={lineId || undefined}
              onChange={(value) => setLine((value as string) ?? '')}
              options={(dispatch?.lines ?? []).map((l) => ({
                value: l.id,
                label: `${l.productName}${l.lotLabel ? `, Lô ${l.lotLabel}` : ''}, đang chuyển ${transitOf(dispatch!.id, l.id)} ${l.baseUnit ?? ''}`,
                disabled: Number(transitOf(dispatch!.id, l.id)) <= 0,
              }))}
            />
          </div>
          <div className="min-w-0">
            <label htmlFor="diff-qty-input" className="mb-2 block text-xs font-semibold text-text-main">
              Lượng thiếu (đơn vị gốc) <span className="text-text-danger">*</span>
            </label>
            <Input
              id="diff-qty-input"
              aria-label="Lượng thiếu"
              className="tabular-nums"
              inputMode="decimal"
              placeholder="Nhập số lượng"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
            />
          </div>
          <div className="min-w-0">
            <label htmlFor="diff-reason-input" className="mb-2 block text-xs font-semibold text-text-main">
              Lý do <span className="text-text-danger">*</span>
            </label>
            <Input
              id="diff-reason-input"
              aria-label="Lý do"
              maxLength={2000}
              placeholder={`Ví dụ: xe giao thiếu 2 ${packagingName.toLocaleLowerCase('vi')}, tài xế xác nhận rơi vỡ trên đường…`}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>
        </div>
      </fieldset>
      {error && <Alert type="error" showIcon title={error} />}
      <Button htmlType="submit" variant="primary" loading={state.isLoading} disabled={state.isLoading} className="w-full sm:w-auto">
        {retry.uncertain ? 'Kiểm tra / thử lại' : 'Ghi nhận chênh lệch'}
      </Button>
    </form>
  );
  return (
    <SectionCard
      className="mb-0!"
      title={
        <div className="flex items-center gap-2">
          <ExclamationCircleOutlined className="text-status-warning" />
          <div>
            <h2 className="m-0 text-base font-semibold text-text-main">Chênh lệch & hao hụt vận chuyển</h2>
            <p className="m-0 mt-0.5 text-xs font-normal text-text-secondary">
              Kho đích báo phần hàng không nhận được. Chủ cửa hàng quyết định: chờ hàng về, ghi giảm hao hụt, hoặc từ chối.
            </p>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        {canCreateDifference &&
          (hasDifferences ? (
            <details className="rounded-md border border-border-divider bg-bg-surface/60 p-4">
              <summary className="cursor-pointer text-sm font-semibold text-text-main">Ghi nhận thêm chênh lệch mới</summary>
              {formContent}
            </details>
          ) : (
            formContent
          ))}
        <div className="space-y-3">
          {differences.map((d) => {
            const status = statusLabels[d.workflowStatus] ?? { label: d.workflowStatus, color: 'default' };
            return (
              <div key={d.id} className="space-y-3 rounded-md border border-border-divider bg-bg-card p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="m-0 text-sm font-semibold text-text-main">{d.documentNo}</h3>
                  <Tag color={status.color} icon={d.workflowStatus === 'RESOLVED' ? <CheckCircleOutlined /> : undefined}>
                    {status.label}
                  </Tag>
                </div>
                {(d.header.reportedAt || d.createdAt) && (
                  <p className="m-0 text-xs text-text-secondary">
                    Báo lúc {new Date(d.header.reportedAt ?? d.createdAt!).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}
                  </p>
                )}
                <DifferenceLines difference={d} />
                {d.note && <p className="m-0 text-sm text-text-secondary">Lý do báo: {d.note}</p>}
                {d.workflowStatus === 'RESOLVED' && (
                  <p className="m-0 text-sm text-text-main">
                    {d.header.resolutionMode === 'WRITE_OFF'
                      ? `Đã ghi giảm hao hụt, Bên chịu trách nhiệm: ${liablePartyLabels[d.header.liableParty ?? 'UNKNOWN']}`
                      : 'Hàng đã về bù đủ theo phiếu nhận.'}
                    {d.resolutionEvents?.[0]?.note && <span className="text-text-secondary">, {d.resolutionEvents[0].note}</span>}
                  </p>
                )}
                {['REJECTED', 'RETURNED'].includes(d.workflowStatus) && (
                  <p className="m-0 text-sm text-text-secondary">
                    Hồ sơ không còn chặn đơn. Nếu hàng thật sự vẫn thiếu, kho đích lập hồ sơ mới.
                  </p>
                )}
                {canReview && d.workflowStatus === 'OPEN' && (
                  <Review
                    id={d.id}
                    version={d.version}
                    receipts={transfer.receipts.filter((r) => r.status === 'POSTED')}
                    refresh={refresh}
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>
    </SectionCard>
  );
}

function Review({ id, version, receipts, refresh }: { id: string; version: number; receipts: TransferDetail['receipts']; refresh: () => void }) {
  const [receiptId, setReceipt] = useState('');
  const [decision, setDecision] = useState<Decision>('WRITE_OFF');
  const [liableParty, setLiableParty] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [send, state] = useReviewTransferDifferenceMutation();
  const retry = useRetryableCommand();
  const submitReview = async (event: FormEvent) => {
    event.preventDefault();
    if (!reason.trim()) return setError('Nhập lý do quyết định.');
    if (decision === 'RECEIVED' && !receiptId) return setError('Chọn phiếu nhận có phần hàng về bù.');
    if (decision === 'WRITE_OFF' && !liableParty) return setError('Chọn bên chịu trách nhiệm hao hụt.');
    const approve = decision === 'RECEIVED' || decision === 'WRITE_OFF';
    try {
      setError('');
      await retry.run(
        id,
        {
          id,
          body: {
            idempotencyKey: crypto.randomUUID(),
            expectedVersion: version,
            decision: approve ? ('APPROVE' as const) : (decision as 'REJECT' | 'REVISE'),
            reason: reason.trim(),
            ...(approve && { resolution: decision }),
            ...(decision === 'RECEIVED' && { receiptId }),
            ...(decision === 'WRITE_OFF' && { liableParty }),
          },
        },
        (p) => send(p).unwrap(),
      );
      refresh();
    } catch (cause) {
      setError(errorMessage(cause, 'Không lưu được quyết định; hãy kiểm tra và thử lại.'));
    }
  };
  const hint = decisionOptions.find((row) => row.value === decision)?.hint;
  return (
    <form className="space-y-3 border-t border-border-divider pt-3" onSubmit={submitReview}>
      <fieldset disabled={state.isLoading || retry.uncertain} className="m-0 min-w-0 border-0 p-0">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <div className="min-w-0">
            <label className="mb-1 block text-xs font-semibold text-text-main">Cách xử lý</label>
            <Select
              aria-label="Cách xử lý"
              className="w-full"
              value={decision}
              onChange={(val) => setDecision(val as Decision)}
              options={decisionOptions.map(({ value, label }) => ({ value, label }))}
            />
          </div>
          {decision === 'RECEIVED' && (
            <div className="min-w-0">
              <label className="mb-1 block text-xs font-semibold text-text-main">
                Phiếu nhận có hàng về bù <span className="text-text-danger">*</span>
              </label>
              <Select
                aria-label="Phiếu nhận có hàng về bù"
                className="w-full"
                placeholder="Chọn phiếu nhận"
                value={receiptId || undefined}
                onChange={(val) => setReceipt((val as string) ?? '')}
                options={receipts.map((r) => ({ value: r.id, label: r.documentNo }))}
              />
            </div>
          )}
          {decision === 'WRITE_OFF' && (
            <div className="min-w-0">
              <label className="mb-1 block text-xs font-semibold text-text-main">
                Bên chịu trách nhiệm <span className="text-text-danger">*</span>
              </label>
              <Select
                aria-label="Bên chịu trách nhiệm"
                className="w-full"
                placeholder="Chọn bên chịu trách nhiệm"
                value={liableParty || undefined}
                onChange={(val) => setLiableParty((val as string) ?? '')}
                options={Object.entries(liablePartyLabels).map(([value, label]) => ({ value, label }))}
              />
            </div>
          )}
          <div className="min-w-0">
            <label className="mb-1 block text-xs font-semibold text-text-main">
              Lý do quyết định <span className="text-text-danger">*</span>
            </label>
            <Input aria-label="Lý do quyết định" maxLength={2000} placeholder="Nhập lý do…" value={reason} onChange={(e) => setReason(e.target.value)} />
          </div>
        </div>
        {hint && <p className="m-0 mt-2 text-xs text-text-secondary">{hint}</p>}
      </fieldset>
      {error && <Alert type="error" showIcon title={error} />}
      <Button htmlType="submit" variant="primary" size="sm" loading={state.isLoading} disabled={state.isLoading} className="w-full sm:w-auto">
        {retry.uncertain ? 'Kiểm tra / thử lại' : 'Lưu quyết định'}
      </Button>
    </form>
  );
}
