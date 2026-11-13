import React, { useRef, useState } from 'react';
import { Alert, Button } from '@shared/ui';
import { useReceivingCommandMutation } from '../../../../api/receivingApi';

interface CancelDraftModalProps {
  open: boolean;
  id: string;
  kind: 'inspection' | 'receipt';
  version: number;
  poVersion?: number;
  onClose: () => void;
  onSuccess: () => void;
}

const getErrorMessage = (error: unknown): string => {
  if (error && typeof error === 'object' && 'data' in error) {
    const data = (error as { data?: unknown }).data;
    if (data && typeof data === 'object' && 'message' in data) {
      return String((data as { message?: unknown }).message);
    }
  }
  return 'Không thể hủy phiếu nháp. Vui lòng thử lại.';
};

export const CancelDraftModal: React.FC<CancelDraftModalProps> = ({
  open,
  id,
  kind,
  version,
  poVersion,
  onClose,
  onSuccess,
}) => {
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState('');
  const [cancel, state] = useReceivingCommandMutation();
  const pendingPayload = useRef<Record<string, unknown> | null>(null);
  const [uncertain, setUncertain] = useState(false);

  if (!open) return null;

  const handleCancel = async () => {
    if (!reason.trim()) {
      setReasonError('Vui lòng nhập lý do chi tiết hủy phiếu nháp.');
      return;
    }
    setReasonError('');

    pendingPayload.current ??= {
      expectedVersion: version,
      ...(kind === 'receipt' ? { expectedPoVersion: poVersion } : {}),
      reason: reason.trim(),
      operationKey: crypto.randomUUID(),
    };

    try {
      await cancel({
        url: `/${kind === 'receipt' ? 'goods-receipts/purchase' : 'goods-inspections'}/${id}/cancel`,
        method: 'POST',
        body: pendingPayload.current,
      }).unwrap();
      pendingPayload.current = null;
      setUncertain(false);
      setReason('');
      onSuccess();
      onClose();
    } catch (error: unknown) {
      if (
        error &&
        typeof error === 'object' &&
        'status' in error &&
        typeof (error as { status: unknown }).status === 'number' &&
        ((error as { status: number }).status < 500)
      ) {
        pendingPayload.current = null;
      } else {
        setUncertain(true);
      }
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h3 className="text-lg font-bold text-slate-800">
            {kind === 'receipt' ? 'Hủy phiếu nhập kho nháp' : 'Hủy đợt nhận hàng nháp'}
          </h3>
          <button
            type="button"
            className="text-slate-400 hover:text-slate-600 text-lg"
            onClick={() => {
              if (!state.isLoading && !uncertain) {
                setReason('');
                onClose();
              }
            }}
          >
            ✕
          </button>
        </div>

        <Alert
          type="warning"
          showIcon
          message="Lưu ý khi hủy phiếu nháp"
          description={
            kind === 'receipt'
              ? 'Hủy phiếu nhập kho nháp sẽ giải phóng hạn mức nhận cho đơn hàng. Toàn bộ hàng lưu tại kho tạm vẫn được ghi nhận thuộc diện giữ hộ Nhà cung cấp.'
              : 'Hủy đợt nhận hàng nháp sẽ xóa bỏ kế hoạch kiểm đếm này. Hàng hóa chưa được ghi nhận vào kho.'
          }
        />

        {state.error && <Alert type="error" showIcon message={getErrorMessage(state.error)} />}
        {uncertain && (
          <Alert
            type="warning"
            showIcon
            message="Chưa xác định kết quả thao tác do lỗi kết nối. Vui lòng bấm 'Thử lại lệnh hủy' để giữ nguyên mã định danh thao tác."
          />
        )}

        <div>
          <label className="block mb-1 text-sm font-medium text-slate-700">
            Lý do hủy <span className="text-red-500">*</span>
          </label>
          <textarea
            rows={3}
            disabled={state.isLoading}
            placeholder="Nhập lý do chi tiết hủy phiếu nháp..."
            className={`w-full rounded-lg border p-2 text-sm text-slate-800 focus:outline-hidden ${
              reasonError ? 'border-red-500 focus:border-red-500' : 'border-slate-300 focus:border-blue-500'
            }`}
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              if (reasonError) setReasonError('');
            }}
          />
          {reasonError && (
            <span className="mt-1 block text-xs text-red-500">{reasonError}</span>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
          <Button
            disabled={state.isLoading || uncertain}
            onClick={() => {
              setReason('');
              onClose();
            }}
          >
            Đóng
          </Button>
          <Button
            type="primary"
            danger
            loading={state.isLoading}
            disabled={!reason.trim() || (kind === 'receipt' && poVersion == null)}
            onClick={handleCancel}
          >
            {uncertain ? 'Thử lại lệnh hủy' : 'Xác nhận hủy'}
          </Button>
        </div>
      </div>
    </div>
  );
};
