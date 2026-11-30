import { useState } from 'react';
import { CloseCircleOutlined } from '@ant-design/icons';
import { Alert, Button, Dialog, Input } from '@shared/ui';
import { useRetryableCommand } from '@shared/hooks/useRetryableCommand';
import { useCancelDraftDispatchMutation } from './api';

type DraftDispatch = { id: string; documentNo: string; version: number };

const messageOf = (cause: unknown) =>
  (cause as { data?: { message?: string } })?.data?.message || 'Chưa xác định được kết quả. Thử lại đúng thao tác đã gửi.';

/**
 * Cancel a draft transfer dispatch with a required reason (30/11/2026). Used from the transfer's "Nhiệm vụ" panel and
 * from the dispatch detail page under "Phiếu xuất kho", the only two places a draft dispatch can be cancelled.
 */
export function CancelDispatchDialog({ dispatch, onClose, onDone }: { dispatch: DraftDispatch | null; onClose: () => void; onDone: () => void }) {
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState('');
  const [error, setError] = useState('');
  const [cancel, state] = useCancelDraftDispatchMutation();
  const retry = useRetryableCommand();
  const busy = state.isLoading;

  const close = () => { if (busy) return; setReason(''); setReasonError(''); setError(''); onClose(); };
  const submit = async () => {
    if (!dispatch) return;
    if (!reason.trim() && !retry.uncertain) { setReasonError('Nhập lý do hủy phiếu.'); return; }
    setError('');
    try {
      await retry.run('cancel-dispatch', { id: dispatch.id, body: { idempotencyKey: crypto.randomUUID(), expectedVersion: dispatch.version, reason: reason.trim() } },
        payload => cancel(payload).unwrap());
      setReason('');
      onDone();
    } catch (cause) {
      setError(messageOf(cause));
    }
  };

  return (
    <Dialog
      open={!!dispatch}
      onClose={close}
      title={`Hủy phiếu ${dispatch?.documentNo ?? ''}?`}
      icon={<CloseCircleOutlined aria-hidden="true" />}
      destroyOnHidden
      footer={(
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="outline" disabled={busy} onClick={close}>Đóng</Button>
          <Button variant="danger" loading={busy} onClick={() => void submit()}>{retry.uncertain ? 'Kiểm tra / thử lại' : 'Hủy đơn'}</Button>
        </div>
      )}
    >
      <div className="space-y-3 pt-3">
        <p className="m-0 text-sm text-text-secondary">Phiếu xuất nháp bị hủy và phần hàng đang giữ được trả lại kho nguồn. Lý do được lưu vào lịch sử.</p>
        <label htmlFor="dispatch-cancel-reason" className="block text-xs font-semibold text-text-main">
          Lý do hủy <span className="text-text-danger">*</span>
        </label>
        <Input.TextArea
          id="dispatch-cancel-reason"
          rows={3}
          value={reason}
          maxLength={2000}
          disabled={busy || retry.uncertain}
          status={reasonError ? 'error' : undefined}
          onChange={(event) => { setReason(event.target.value); setReasonError(''); }}
          placeholder="Nhập lý do hủy phiếu…"
        />
        {reasonError && <p role="alert" className="m-0 text-sm font-medium text-text-danger">{reasonError}</p>}
        {error && <Alert type="error" title={error} />}
        {retry.uncertain && <Alert type="warning" title="Chưa rõ kết quả. Thử lại sẽ kiểm tra đúng lần hủy đã gửi." />}
      </div>
    </Dialog>
  );
}
