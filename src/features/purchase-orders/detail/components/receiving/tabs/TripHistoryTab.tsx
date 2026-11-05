import React from 'react';
import { Alert, Card, Timeline } from '@shared/ui';
import { useInspectionHistoryQuery } from '../../../../api/receivingApi';

interface TripHistoryTabProps {
  inspectionId?: string;
}

const formatDateTime = (isoDate: string): string => {
  try {
    return new Date(isoDate).toLocaleString('vi-VN', {
      timeZone: 'Asia/Ho_Chi_Minh',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return isoDate;
  }
};

const mapActionLabel = (action: string): { label: string; color: string } => {
  switch (action) {
    case 'PO_INSPECTION_CREATE':
      return { label: 'Tạo đợt nhận hàng nháp', color: 'blue' };
    case 'PO_INSPECTION_UPDATE':
      return { label: 'Cập nhật nội dung kiểm đếm', color: 'cyan' };
    case 'PO_INSPECTION_CONFIRM':
      return { label: 'Chốt kiểm đếm & Tạo hàng giữ hộ NCC', color: 'green' };
    case 'PO_INSPECTION_CANCEL':
      return { label: 'Hủy đợt nhận hàng nháp', color: 'red' };
    case 'PO_INSPECTION_NOTE_UPDATE':
      return { label: 'Cập nhật ghi chú xử lý hàng giữ hộ', color: 'orange' };
    case 'PURCHASE_RECEIPT_POST':
      return { label: 'Ghi nhận nhập kho chính thức', color: 'green' };
    case 'PURCHASE_RECEIPT_CANCEL':
      return { label: 'Hủy phiếu nhập kho nháp', color: 'red' };
    default:
      return { label: action, color: 'gray' };
  }
};

export const TripHistoryTab: React.FC<TripHistoryTabProps> = ({ inspectionId }) => {
  const historyQuery = useInspectionHistoryQuery(inspectionId ?? '', {
    skip: !inspectionId,
  });

  if (!inspectionId) {
    return (
      <Card className="rounded-lg border border-slate-200 bg-white p-6 text-center shadow-2xs">
        <p className="text-slate-500">Đợt nhận mới chưa lưu nháp, chưa có lịch sử thao tác.</p>
      </Card>
    );
  }

  if (historyQuery.error) {
    return (
      <Alert
        type="error"
        showIcon
        message="Không thể tải lịch sử thao tác cho đợt nhận này"
      />
    );
  }

  if (historyQuery.isLoading) {
    return <p className="text-sm text-slate-500">Đang tải lịch sử thao tác...</p>;
  }

  const items = historyQuery.data?.data?.items ?? [];

  if (items.length === 0) {
    return (
      <Card className="rounded-lg border border-slate-200 bg-white p-6 text-center shadow-2xs">
        <p className="text-slate-500">Chưa ghi nhận sự kiện thao tác nào cho đợt nhận này.</p>
      </Card>
    );
  }

  const timelineItems = items.map((item) => {
    const meta = mapActionLabel(item.action);
    return {
      color: meta.color,
      children: (
        <div className="space-y-1 pb-3">
          <div className="flex flex-wrap items-center gap-2">
            <strong className="text-sm text-slate-800">{meta.label}</strong>
            <span className="text-xs text-slate-400">
              {formatDateTime(item.eventAt)}
            </span>
          </div>
          <div className="text-xs text-slate-600">
            Người thực hiện: <span className="font-mono">{item.actorId}</span>
          </div>
          {item.changes && Object.keys(item.changes).length > 0 && (
            <div className="mt-1 rounded bg-slate-50 p-2 text-xs text-slate-600">
              <pre className="whitespace-pre-wrap font-sans text-xs">
                {JSON.stringify(item.changes, null, 2)}
              </pre>
            </div>
          )}
        </div>
      ),
    };
  });

  return (
    <Card className="rounded-lg border border-slate-200 bg-white p-6 shadow-2xs">
      <h3 className="mb-4 text-base font-semibold text-slate-800">
        Nhật ký sự kiện kiểm đếm & Nhập kho ({items.length})
      </h3>
      <Timeline items={timelineItems} />
    </Card>
  );
};
