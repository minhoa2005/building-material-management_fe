import { useState } from 'react';
import { ArrowRightOutlined, CheckCircleOutlined, CloseCircleOutlined } from '@ant-design/icons';
import { Alert, Button, Dialog, Input, Tag } from '@shared/ui';
import { CartonQtyInput, SectionCard } from '@shared/components';
import { formatQuantity } from '@shared/lib/format';
import { useRetryableCommand } from '@shared/hooks/useRetryableCommand';
import { useConfirmLiveLocationMoveMutation, useCancelLiveLocationMoveMutation, type LocationMoveDetail } from './api';

const lineLabel = (line: LocationMoveDetail['lines'][number]) =>
  `${line.productName}${line.packagingState==='SEALED'?' · Thùng nguyên':line.packagingState==='LOOSE'?' · Hàng rời':''} · Lô ${line.lot?.manufacturerLot || '—'} · ${line.fromLocationLabel} → ${line.toLocationLabel}`;

export function MoveActions({
  doc,
  canConfirm,
  canCancel,
  onDone,
  open,
  onClose,
}: {
  doc: LocationMoveDetail;
  canConfirm: boolean;
  canCancel: boolean;
  onDone: () => void;
  open?: boolean;
  onClose?: () => void;
}) {
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [review, setReview] = useState<'confirm' | 'cancel' | null>(null);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [confirm, confirmState] = useConfirmLiveLocationMoveMutation();
  const [cancel, cancelState] = useCancelLiveLocationMoveMutation();
  const retry = useRetryableCommand();

  const busy = confirmState.isLoading || cancelState.isLoading;
  const locked = busy || retry.uncertain;
  const remaining = doc.lines.filter((line) => line.remainingQtyBase !== '0');
  const lines = remaining
    .filter((line) => quantities[line.id]?.trim())
    .map((line) => ({ lineId: line.id, actualQtyBase: quantities[line.id].trim() }));

  const resetForm = () => {
    setQuantities({});
    setErrors({});
    setReview(null);
    setReason('');
    setError('');
  };

  const handleClose = () => {
    if (locked) return;
    resetForm();
    onClose?.();
  };

  const prepare = () => {
    const next: Record<string, string> = {};
    for (const line of remaining) {
      const value = quantities[line.id]?.trim();
      if (value && (!/^\d{1,14}$/.test(value) || BigInt(value) <= 0n || BigInt(value) > BigInt(line.remainingQtyBase))) {
        next[line.id] = `Nhập số nguyên lớn hơn 0, tối đa ${line.remainingQtyBase} ${line.baseUnit}.`;
      } else if(value&&line.packagingState==='SEALED'&&line.perCarton&&/^[1-9]\d*$/.test(line.perCarton)&&BigInt(value)%BigInt(line.perCarton)!==0n){
        next[line.id]='Phần thùng nguyên phải chuyển đủ số viên mỗi thùng.';
      }
    }
    if (!remaining.length) return;
    if (!lines.length) next[remaining[0].id] = 'Nhập lượng vừa chuyển cho ít nhất một dòng.';
    setErrors(next);
    setError('');
    if (!Object.keys(next).length) setReview('confirm');
    else document.getElementById('move-line-' + Object.keys(next)[0])?.querySelector('input')?.focus();
  };

  const submit = async () => {
    if (review === 'cancel' && !reason.trim()) {
      setError('Nhập lý do hủy phần còn lại.');
      return;
    }
    setError('');
    try {
      if (review === 'confirm') {
        await retry.run(
          'confirm',
          { id: doc.id, body: { expectedVersion: doc.version, idempotencyKey: crypto.randomUUID(), lines } },
          (payload) => confirm(payload).unwrap(),
        );
      } else {
        await retry.run(
          'cancel',
          { id: doc.id, body: { expectedVersion: doc.version, idempotencyKey: crypto.randomUUID(), reason: reason.trim() } },
          (payload) => cancel(payload).unwrap(),
        );
      }
      resetForm();
      onDone();
      onClose?.();
    } catch (cause) {
      setError(
        (cause as { data?: { message?: string } })?.data?.message ||
          'Chưa xác định được kết quả. Thử lại đúng thao tác đã gửi.',
      );
    }
  };

  const lineCards = canConfirm ? (
    <div className="space-y-3">
      {remaining.map((line) => (
        <fieldset
          key={line.id}
          id={`move-line-${line.id}`}
          className="m-0 min-w-0 space-y-3 rounded-lg border border-border-divider bg-bg-surface/50 p-4"
          aria-describedby={errors[line.id] ? `move-error-${line.id}` : undefined}
        >
          <legend className="sr-only">{lineLabel(line)}</legend>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-text-main">{line.productName}</span>
              <Tag className="m-0">Lô {line.lot?.manufacturerLot || '—'}</Tag>
              {line.packagingState&&<Tag className="m-0">{line.packagingState==='SEALED'?'Thùng nguyên':'Hàng rời'}</Tag>}
            </div>
            <div className="inline-flex flex-wrap items-center gap-1.5">
              <Tag className="m-0 font-semibold">{line.fromLocationLabel}</Tag>
              <ArrowRightOutlined className="text-xs text-text-secondary" aria-hidden="true" />
              <Tag color="blue" className="m-0 font-semibold">
                {line.toLocationLabel}
              </Tag>
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <span className="text-text-secondary tabular-nums">
                Đã chuyển: <strong className="text-text-main">{formatQuantity(line.actualQtyBase, line.baseUnit)}</strong>
              </span>
              <span className="rounded-md bg-status-warning-light px-2 py-0.5 font-semibold text-amber-900 tabular-nums">
                Còn cần chuyển: {line.remainingQtyBase} {line.baseUnit}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <CartonQtyInput
                value={quantities[line.id] || ''}
                perCarton={line.packagingState==='LOOSE'?undefined:line.perCarton}
                cartonOnly={line.packagingState==='SEALED'}
                baseUnit={line.baseUnit}
                label={`Thực chuyển ${line.productName} dòng ${line.lineNo}`}
                disabled={locked}
                invalid={!!errors[line.id]}
                onChange={(value) => {
                  setQuantities((current) => ({ ...current, [line.id]: value }));
                  setErrors((current) => ({ ...current, [line.id]: '' }));
                }}
              />
              <Button
                htmlType="button"
                size="sm"
                variant="outline"
                disabled={locked}
                onClick={() => {
                  setQuantities((current) => ({ ...current, [line.id]: line.remainingQtyBase }));
                  setErrors((current) => ({ ...current, [line.id]: '' }));
                }}
              >
                Điền hết ({line.remainingQtyBase} {line.baseUnit})
              </Button>
            </div>
          </div>

          {errors[line.id] && (
            <p id={`move-error-${line.id}`} role="alert" className="m-0 text-sm font-medium text-text-danger">
              {errors[line.id]}
            </p>
          )}
        </fieldset>
      ))}
    </div>
  ) : null;

  const reviewContent = (
    <div className="space-y-4">
      <p className="m-0 font-semibold break-words text-text-main">{doc.documentNo}</p>
      {review === 'confirm' ? (
        <>
          <div className="space-y-1.5">
            {lines.map((row) => {
              const line = doc.lines.find((l) => l.id === row.lineId)!;
              return (
                <p key={row.lineId} className="m-0 text-sm text-text-main">
                  {lineLabel(line)}: <strong>{row.actualQtyBase} {line.baseUnit}</strong>
                </p>
              );
            })}
          </div>
          <p className="m-0 text-xs text-text-secondary">
            Chỉ lượng trên được chuyển từ ô nguồn sang ô đích. Tổng tồn kho không đổi.
          </p>
        </>
      ) : (
        <>
          <p className="m-0 text-sm text-text-main">
            Hủy phần chưa chuyển. Các lần đã chuyển và tồn ở vị trí đích được giữ nguyên.
          </p>
          <div className="space-y-1">
            {remaining.map((line) => (
              <p key={line.id} className="m-0 text-sm text-text-secondary">
                {lineLabel(line)}: hủy {line.remainingQtyBase} {line.baseUnit}
              </p>
            ))}
          </div>
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-text-main">
              Lý do hủy <span className="text-text-danger">*</span>
            </span>
            <Input.TextArea
              aria-label="Lý do hủy"
              value={reason}
              disabled={locked}
              maxLength={2000}
              onChange={(event) => setReason(event.target.value)}
            />
          </label>
        </>
      )}
      {error && <Alert type="error" title={error} />}
      {retry.uncertain && (
        <Alert
          type="warning"
          title="Chưa rõ kết quả. Thử lại sẽ kiểm tra cùng yêu cầu, không chuyển thêm một lần nữa."
        />
      )}
    </div>
  );

  if (open !== undefined) {
    return (
      <Dialog
        open={open}
        onClose={handleClose}
        destroyOnHidden
        width={680}
        className="max-w-[calc(100vw-24px)]"
        icon={<CheckCircleOutlined aria-hidden="true" />}
        title={
          review === 'confirm'
            ? `Xác nhận chuyển vị trí lần này · ${doc.documentNo}`
            : review === 'cancel'
              ? `Hủy phần chưa chuyển · ${doc.documentNo}`
              : `Xác nhận lượng chuyển · ${doc.documentNo}`
        }
        footer={
          review ? (
            <div className="flex flex-col-reverse gap-2 border-t border-border-divider pt-3 sm:flex-row sm:justify-end">
              <Button variant="outline" disabled={locked} className="w-full sm:w-auto" onClick={() => setReview(null)}>
                Quay lại
              </Button>
              <Button loading={busy} disabled={busy} className="w-full sm:w-auto" onClick={() => void submit()}>
                {retry.uncertain ? 'Kiểm tra / thử lại' : review === 'confirm' ? 'Xác nhận chuyển' : 'Xác nhận hủy'}
              </Button>
            </div>
          ) : (
            <div className="flex flex-col-reverse gap-2 border-t border-border-divider pt-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                {canCancel && (
                  <Button
                    variant="danger-outline"
                    disabled={locked}
                    leftIcon={<CloseCircleOutlined aria-hidden="true" />}
                    className="w-full sm:w-auto"
                    onClick={() => {
                      setError('');
                      setReview('cancel');
                    }}
                  >
                    Hủy phần chưa chuyển
                  </Button>
                )}
              </div>
              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center">
                <Button variant="outline" disabled={locked} className="w-full sm:w-auto" onClick={handleClose}>
                  Đóng
                </Button>
                {canConfirm && (
                  <Button
                    variant="primary"
                    disabled={locked}
                    leftIcon={<CheckCircleOutlined aria-hidden="true" />}
                    className="w-full sm:w-auto"
                    onClick={prepare}
                  >
                    Xác nhận lượng vừa chuyển
                  </Button>
                )}
              </div>
            </div>
          )
        }
      >
        <div className="max-h-[60vh] space-y-4 overflow-y-auto py-2 pr-1">
          {!review ? (
            <>
              <p className="m-0 text-xs text-text-secondary">
                Nhập số lượng đã chuyển sang ô mới (hoặc bấm Điền hết). Dòng chưa chuyển có thể để trống.
              </p>
              {lineCards}
            </>
          ) : (
            reviewContent
          )}
        </div>
      </Dialog>
    );
  }

  return (
    <SectionCard
      className="mb-0! border-brand/25"
      title={
        <div>
          <h2 className="m-0 text-base font-semibold text-text-main">Xác nhận thực chuyển tại kho</h2>
          <p className="m-0 mt-0.5 text-xs font-normal text-text-secondary">
            Nhập số lượng đã bốc sang vị trí mới (hoặc bấm Điền hết). Dòng chưa chuyển có thể để trống.
          </p>
        </div>
      }
    >
      <div className="space-y-4">
        {lineCards}

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          {canConfirm && (
            <Button
              variant="primary"
              disabled={locked}
              leftIcon={<CheckCircleOutlined aria-hidden="true" />}
              className="w-full sm:w-auto"
              onClick={prepare}
            >
              Xác nhận lượng vừa chuyển
            </Button>
          )}
          {canCancel && (
            <Button
              variant="danger-outline"
              disabled={locked}
              leftIcon={<CloseCircleOutlined aria-hidden="true" />}
              className="w-full sm:w-auto"
              onClick={() => {
                setError('');
                setReview('cancel');
              }}
            >
              Hủy phần chưa chuyển
            </Button>
          )}
        </div>

        <Dialog
          open={!!review}
          title={review === 'confirm' ? 'Xác nhận chuyển vị trí lần này' : 'Hủy phần chưa chuyển'}
          onClose={() => {
            if (!locked) setReview(null);
          }}
          footer={
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button variant="outline" disabled={locked} onClick={() => setReview(null)}>
                Quay lại
              </Button>
              <Button loading={busy} disabled={busy} onClick={() => void submit()}>
                {retry.uncertain ? 'Kiểm tra / thử lại' : review === 'confirm' ? 'Xác nhận chuyển' : 'Xác nhận hủy'}
              </Button>
            </div>
          }
        >
          {reviewContent}
        </Dialog>
      </div>
    </SectionCard>
  );
}
