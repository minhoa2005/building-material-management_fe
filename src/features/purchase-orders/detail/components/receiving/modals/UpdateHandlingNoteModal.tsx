import React, { useRef, useState } from 'react';
import { useUpdateHandlingNoteMutation } from '../../../../api/receivingApi';

interface UpdateHandlingNoteModalProps {
  open: boolean;
  inspectionId: string;
  version: number;
  lineId: string;
  productName: string;
  currentNote?: string;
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
  return 'Không thể cập nhật ghi chú xử lý. Vui lòng thử lại.';
};

export const UpdateHandlingNoteModal: React.FC<UpdateHandlingNoteModalProps> = ({
  open,
  inspectionId,
  version,
  lineId,
  productName,
  currentNote = '',
  onClose,
  onSuccess,
}) => {
  const [note, setNote] = useState(currentNote);
  const [noteError, setNoteError] = useState('');
  const [updateNote, state] = useUpdateHandlingNoteMutation();
  const pendingPayload = useRef<{
    expectedVersion: number;
    operationKey: string;
    lineId: string;
    handlingNote: string;
  } | null>(null);
  const [uncertain, setUncertain] = useState(false);

  if (!open) return null;

  const handleSubmit = async () => {
    if (!note.trim()) {
      setNoteError('Vui lòng nhập nội dung ghi chú xử lý.');
      return;
    }
    setNoteError('');

    pendingPayload.current ??= {
      expectedVersion: version,
      operationKey: crypto.randomUUID(),
      lineId,
      handlingNote: note.trim(),
    };

    try {
      await updateNote({
        inspectionId,
        ...pendingPayload.current,
      }).unwrap();
      pendingPayload.current = null;
      setUncertain(false);
      onSuccess();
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
            Cập nhật ghi chú xử lý hàng giữ hộ
          </h3>
          <button
            type="button"
            className="text-slate-400 hover:text-slate-600 text-lg"
            onClick={onClose}
          >
            ✕
          </button>
        </div>

        <div>
          <span className="text-sm text-slate-500">Mặt hàng: </span>
          <strong className="text-sm text-slate-800">{productName}</strong>
        </div>

        {state.error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
            {getErrorMessage(state.error)}
          </div>
        )}
        {uncertain && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
            Chưa xác định kết quả do lỗi mạng. Vui lòng bấm &apos;Thử lại thao tác&apos; để tái gửi cùng mã phiên làm việc.
          </div>
        )}

        <div>
          <label className="block mb-1 text-sm font-medium text-slate-700">
            Nội dung ghi chú xử lý <span className="text-red-500">*</span>
          </label>
          <textarea
            rows={4}
            maxLength={2000}
            className={`w-full rounded-lg border p-2 text-sm text-slate-800 focus:outline-hidden ${
              noteError ? 'border-red-500 focus:border-red-500' : 'border-slate-300 focus:border-blue-500'
            }`}
            disabled={state.isLoading}
            placeholder="Ví dụ: Đã liên hệ NCC thống nhất đổi hàng lỗi trong đợt giao tiếp theo..."
            value={note}
            onChange={(e) => {
              setNote(e.target.value);
              if (noteError) setNoteError('');
            }}
          />
          {noteError && (
            <span className="mt-1 block text-xs text-red-500">{noteError}</span>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
          <button
            type="button"
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            disabled={state.isLoading || uncertain}
            onClick={onClose}
          >
            Đóng
          </button>
          <button
            type="button"
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-xs hover:bg-blue-700 disabled:opacity-50"
            disabled={state.isLoading || !note.trim()}
            onClick={handleSubmit}
          >
            {state.isLoading
              ? 'Đang lưu...'
              : uncertain
              ? 'Thử lại thao tác'
              : 'Lưu ghi chú'}
          </button>
        </div>
      </div>
    </div>
  );
};
