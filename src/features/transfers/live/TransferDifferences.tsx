import { useState, type FormEvent } from 'react';
import { ExclamationCircleOutlined, CheckCircleOutlined } from '@ant-design/icons';
import { Alert, Button, Input, Select, Tag } from '@shared/ui';
import { SectionCard } from '@shared/components';
import { useHasPermission } from '@shared/hooks';
import { useRetryableCommand } from '@shared/hooks/useRetryableCommand';
import {
  type TransferDetail,
  useProposeTransferDifferenceMutation,
  useReviewTransferDifferenceMutation,
} from './api';

export function TransferDifferences({
  transfer,
  refresh,
}: {
  transfer: TransferDetail;
  refresh: () => void;
}) {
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
  const hasDifferences = Boolean(transfer.differences?.length);
  const canCreateDifference = canReport && transfer.status === 'APPROVED';

  if (!hasDifferences && !canCreateDifference) {
    return null;
  }

  const submitDifference = async (event: FormEvent) => {
    event.preventDefault();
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
      setError(
        (cause as { data?: { message?: string } })?.data?.message ||
          'Chưa ghi được hồ sơ; kiểm tra hoặc thử lại.',
      );
    }
  };

  const formContent = (
    <form className="space-y-4 pt-3" onSubmit={submitDifference}>
      <fieldset disabled={state.isLoading || retry.uncertain} className="m-0 min-w-0 border-0 p-0">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="min-w-0">
            <label htmlFor="diff-dispatch-select" className="mb-1.5 block text-xs font-semibold text-text-main">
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
              options={postedDispatches.map((d) => ({
                value: d.id,
                label: d.documentNo,
              }))}
            />
          </div>

          <div className="min-w-0">
            <label htmlFor="diff-line-select" className="mb-1.5 block text-xs font-semibold text-text-main">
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
                label: l.productName,
              }))}
            />
          </div>

          <div className="min-w-0">
            <label htmlFor="diff-qty-input" className="mb-1.5 block text-xs font-semibold text-text-main">
              Lượng chênh lệch chưa nhận <span className="text-text-danger">*</span>
            </label>
            <Input
              id="diff-qty-input"
              aria-label="Lượng chênh lệch chưa nhận"
              className="tabular-nums"
              inputMode="decimal"
              placeholder="Nhập số lượng"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
            />
          </div>

          <div className="min-w-0">
            <label htmlFor="diff-reason-input" className="mb-1.5 block text-xs font-semibold text-text-main">
              Lý do <span className="text-text-danger">*</span>
            </label>
            <Input
              id="diff-reason-input"
              aria-label="Lý do"
              maxLength={2000}
              placeholder="Mô tả chênh lệch…"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>
        </div>
      </fieldset>

      {error && <Alert type="error" showIcon title={error} />}

      <Button
        htmlType="submit"
        variant="primary"
        loading={state.isLoading}
        disabled={state.isLoading}
        className="w-full sm:w-auto"
      >
        {retry.uncertain ? 'Kiểm tra / thử lại' : 'Ghi nhận chênh lệch'}
      </Button>
    </form>
  );

  if (!hasDifferences && canCreateDifference) {
    return (
      <details className="rounded-lg border border-border-divider bg-bg-card p-4">
        <summary className="cursor-pointer text-sm font-semibold text-text-main">
          Báo chênh lệch / thiếu hỏng khi nhận hàng
        </summary>
        <p className="m-0 mt-1 text-xs text-text-secondary">
          Chỉ dùng khi kho đích nhận thiếu hoặc phát sinh chênh lệch so với phiếu đã xuất.
        </p>
        {formContent}
      </details>
    );
  }

  return (
    <SectionCard
      className="mb-0!"
      title={
        <div className="flex items-center gap-2">
          <ExclamationCircleOutlined className="text-status-warning" />
          <div>
            <h2 className="m-0 text-base font-semibold text-text-main">Chênh lệch & đối soát điều chuyển</h2>
            <p className="m-0 mt-0.5 text-xs font-normal text-text-secondary">
              Theo dõi các hồ sơ thiếu/chênh lệch đã ghi nhận trong quá trình giao nhận.
            </p>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        {canCreateDifference && (
          <details className="rounded-lg border border-border-divider bg-bg-surface/60 p-4">
            <summary className="cursor-pointer text-sm font-semibold text-text-main">
              Ghi nhận thêm chênh lệch mới
            </summary>
            {formContent}
          </details>
        )}

        <div className="space-y-3">
          {transfer.differences?.map((d) => (
            <div key={d.id} className="space-y-3 rounded-lg border border-border-divider bg-bg-card p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="m-0 text-sm font-semibold text-text-main">{d.documentNo}</h3>
                <Tag
                  color={d.workflowStatus === 'RESOLVED' ? 'success' : 'warning'}
                  icon={d.workflowStatus === 'RESOLVED' ? <CheckCircleOutlined /> : undefined}
                >
                  {d.workflowStatus === 'RESOLVED' ? 'Đã giải quyết' : 'Chưa giải quyết'}
                </Tag>
              </div>
              {d.note && <p className="m-0 text-sm text-text-secondary">{d.note}</p>}
              {canReview && d.workflowStatus !== 'RESOLVED' && (
                <Review
                  id={d.id}
                  version={d.version}
                  receipts={transfer.receipts.filter((r) => r.status === 'POSTED')}
                  refresh={refresh}
                />
              )}
            </div>
          ))}
        </div>
      </div>
    </SectionCard>
  );
}

function Review({
  id,
  version,
  receipts,
  refresh,
}: {
  id: string;
  version: number;
  receipts: TransferDetail['receipts'];
  refresh: () => void;
}) {
  const [receiptId, setReceipt] = useState('');
  const [decision, setDecision] = useState<'APPROVE' | 'REJECT' | 'REVISE'>('APPROVE');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [send, state] = useReviewTransferDifferenceMutation();
  const retry = useRetryableCommand();

  const submitReview = async (event: FormEvent) => {
    event.preventDefault();
    if (!reason.trim() || (decision === 'APPROVE' && !receiptId)) {
      setError('Vui lòng nhập đầy đủ thông tin quyết định.');
      return;
    }
    try {
      setError('');
      await retry.run(
        id,
        {
          id,
          body: {
            idempotencyKey: crypto.randomUUID(),
            expectedVersion: version,
            decision,
            reason: reason.trim(),
            ...(decision === 'APPROVE' && { receiptId }),
          },
        },
        (p) => send(p).unwrap(),
      );
      refresh();
    } catch (cause) {
      setError(
        (cause as { data?: { message?: string } })?.data?.message ||
          'Không duyệt được; hãy kiểm tra và thử lại.',
      );
    }
  };

  return (
    <form className="space-y-3 border-t border-border-divider pt-3" onSubmit={submitReview}>
      <fieldset disabled={state.isLoading || retry.uncertain} className="m-0 min-w-0 border-0 p-0">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <div className="min-w-0">
            <label className="mb-1 block text-xs font-semibold text-text-main">Quyết định</label>
            <Select
              aria-label="Quyết định"
              className="w-full"
              value={decision}
              onChange={(val) => setDecision(val as typeof decision)}
              options={[
                { value: 'APPROVE', label: 'Duyệt kết quả đối soát' },
                { value: 'REJECT', label: 'Từ chối phương án' },
                { value: 'REVISE', label: 'Yêu cầu bổ sung' },
              ]}
            />
          </div>

          {decision === 'APPROVE' && (
            <div className="min-w-0">
              <label className="mb-1 block text-xs font-semibold text-text-main">
                Phiếu nhận giải quyết <span className="text-text-danger">*</span>
              </label>
              <Select
                aria-label="Phiếu nhận giải quyết"
                className="w-full"
                placeholder="Chọn phiếu nhận đã ghi"
                value={receiptId || undefined}
                onChange={(val) => setReceipt((val as string) ?? '')}
                options={receipts.map((r) => ({
                  value: r.id,
                  label: r.documentNo,
                }))}
              />
            </div>
          )}

          <div className="min-w-0">
            <label className="mb-1 block text-xs font-semibold text-text-main">
              Lý do quyết định <span className="text-text-danger">*</span>
            </label>
            <Input
              aria-label="Lý do quyết định"
              maxLength={2000}
              placeholder="Nhập lý do…"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>
        </div>
      </fieldset>

      {error && <Alert type="error" showIcon title={error} />}

      <Button
        htmlType="submit"
        variant="primary"
        size="sm"
        loading={state.isLoading}
        disabled={state.isLoading}
        className="w-full sm:w-auto"
      >
        {retry.uncertain ? 'Kiểm tra / thử lại' : 'Lưu quyết định'}
      </Button>
    </form>
  );
}
