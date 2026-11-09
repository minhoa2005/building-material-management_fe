import { useParams } from 'react-router-dom';
import { Alert, Button, PageHeader } from '@shared/ui';
import { useHasPermission } from '@shared/hooks';
import { useReceivingDocumentQuery } from '@features/purchase-orders/api/receivingApi';
import { PurchaseReceiptReview } from './PurchaseReceiptReview';

export function ReceiptDetailPage() {
  const { id } = useParams();
  const canRead = useHasPermission('goods_receipt_inspection:read');
  const canReadPO = useHasPermission('purchase_order:read');
  const query = useReceivingDocumentQuery(
    { id: id ?? '', kind: 'receipt' },
    { skip: !id || !canRead }
  );
  const receipt = query.data?.data;

  return (
    <div className="p-6 space-y-4">
      <PageHeader
        title="Chi tiết phiếu nhập kho"
        extra={
          <div className="flex items-center gap-2">
            <Button to="/receipts">Về danh sách phiếu nhập</Button>
            {canReadPO && receipt?.header?.purchaseOrderId && (
              <Button type="primary" to={`/purchase-orders/${receipt.header.purchaseOrderId}`}>
                Mở đơn mua hàng
              </Button>
            )}
          </div>
        }
      />

      {!canRead ? <Alert type="warning" showIcon message="Bạn không có quyền xem phiếu nhập." /> : query.error ? (
        <Alert
          type="error"
          message="Không tìm thấy hoặc không có quyền xem phiếu nhập"
          action={<Button onClick={() => void query.refetch()}>Thử lại</Button>}
        />
      ) : receipt ? (
        <PurchaseReceiptReview receipt={receipt} onReload={() => void query.refetch()} />
      ) : (
        <div className="border border-slate-200 bg-white p-6 text-sm text-slate-600">
          Đang tải phiếu nhập…
        </div>
      )}
    </div>
  );
}
