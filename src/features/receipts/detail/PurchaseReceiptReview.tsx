import { Link } from 'react-router-dom';
import { ExportOutlined, ReloadOutlined } from '@ant-design/icons';
import { Alert, Button, Descriptions, Input, Modal, Table, Tag } from '@shared/ui';
import { formatDate } from '@shared/lib';
import { formatCartons } from '@shared/components';
import type {
  ReceivingDocument,
  ReceivingDocumentLine,
} from '@features/purchase-orders/api/receivingApi';
import { PurchaseReceiptReverseModal } from '@features/purchase-orders/detail/components/receiving/modals/PurchaseReceiptReverseModal';
import { PackagingEditor } from '@features/purchase-orders/detail/components/receiving/PackagingEditor';
import type { UseReceiptActionsReturn } from './hooks/useReceiptActions';
import { getCommandErrorMessage, getQualityTag } from './utils';

export interface PurchaseReceiptReviewProps {
  receipt: ReceivingDocument;
  actions: UseReceiptActionsReturn;
  onReload: () => void;
}

export function PurchaseReceiptReview({
  receipt,
  actions,
  onReload,
}: PurchaseReceiptReviewProps) {
  const lineColumns = [
    {
      title: 'Mặt hàng',
      key: 'productNameSnapshot',
      render: (_: unknown, line: ReceivingDocumentLine) => (
        <span className="font-medium text-text-main">
          {line.productNameSnapshot ?? line.details?.poLineId ?? line._id}
        </span>
      ),
    },
    {
      title: 'Mã lô',
      key: 'lotId',
      render: (_: unknown, line: ReceivingDocumentLine) => (
        <span className="font-mono text-xs bg-slate-100 text-text-secondary px-2 py-0.5 rounded border border-border-divider">
          {line.lotLabelSnapshot ?? line.lotId ?? '—'}
        </span>
      ),
    },
    {
      title: 'Số lượng',
      key: 'qty',
      align: 'right' as const,
      render: (_: unknown, line: ReceivingDocumentLine) => {
        const uom = line.enteredUomCodeSnapshot;
        return (
          <div className="text-right">
            <span className="tabular-nums font-semibold text-text-main">
              {line.qtyBase}
              {line.baseUnitSnapshot ? ` ${line.baseUnitSnapshot}` : (uom && line.enteredQty === line.qtyBase ? ` ${uom}` : '')}
            </span>
            {line.baseUnitSnapshot && line.packagingSnapshot?.baseUnitsPerPackage && (
              <div className="text-xs text-text-muted tabular-nums">
                {formatCartons(line.qtyBase, line.packagingSnapshot.baseUnitsPerPackage, line.baseUnitSnapshot, line.packagingSnapshot.packageUnit)}
              </div>
            )}
            {line.enteredQty !== undefined && line.enteredQty !== line.qtyBase && (
              <div className="text-xs text-text-muted tabular-nums">
                {line.enteredQty}
                {uom ? ` ${uom}` : ''} (chứng từ)
              </div>
            )}
          </div>
        );
      },
    },
    {
      title: 'Chất lượng',
      key: 'qualityCode',
      render: (_: unknown, line: ReceivingDocumentLine) => {
        const q = getQualityTag(line.details?.qualityCode);
        return <Tag color={q.color}>{q.label}</Tag>;
      },
    },
  ];

  const poDisplay =
    actions.canReadPO && receipt.header?.purchaseOrderId ? (
      <Link
        to={`/purchase-orders/${receipt.header.purchaseOrderId}`}
        className="font-medium text-brand hover:underline inline-flex items-center gap-1"
      >
        {actions.source.data?.data.documentNo || receipt.header.purchaseOrderId}
        <ExportOutlined className="text-xs" />
      </Link>
    ) : (
      <span>{receipt.header?.purchaseOrderId || '—'}</span>
    );

  const arrivedAtDisplay = receipt.header?.arrivedAt
    ? formatDate(receipt.header.arrivedAt, 'Asia/Ho_Chi_Minh')
    : '—';

  const descriptionItems = [
    {
      key: 'purchaseOrderId',
      label: 'Đơn mua',
      children: poDisplay,
    },
    {
      key: 'supplierName',
      label: 'Nhà cung cấp',
      children: receipt.header?.supplierName || '—',
    },
    {
      key: 'warehouseName',
      label: 'Kho lưu trữ',
      children: receipt.header?.warehouseName || '—',
    },
    {
      key: 'arrivedAt',
      label: 'Hàng đến',
      children: arrivedAtDisplay,
    },
    {
      key: 'delivererName',
      label: 'Người giao',
      children: receipt.header?.delivererName || '—',
    },
    {
      key: 'delivererContact',
      label: 'SĐT giao',
      children: receipt.header?.delivererContact || '—',
    },
    {
      key: 'deliveryReference',
      label: 'Số phiếu giao',
      children: receipt.header?.deliveryReference || '—',
    },
    {
      key: 'postedAt',
      label: 'Thời điểm ghi sổ',
      children: formatDate(receipt.header?.postedAt, 'Asia/Ho_Chi_Minh') || '—',
    },
    {
      key: 'postedBy',
      label: 'Người ghi sổ',
      children: receipt.header?.postedByName || '—',
    },
  ];

  const hasAlerts =
    actions.uncertain ||
    Boolean(actions.error) ||
    Boolean(
      receipt.workflowStatus === 'DRAFT' &&
        (actions.canPost || actions.canCancel) &&
        actions.source.error &&
        !actions.uncertain &&
        !actions.error
    ) ||
    receipt.workflowStatus === 'CANCELLED' ||
    receipt.workflowStatus === 'REVERSED';

  return (
    <div className="space-y-6">
      {/* Thông tin chứng từ: Descriptions */}
      <div className="rounded-lg border border-border-divider bg-bg-card p-6">
        <Descriptions
          items={descriptionItems}
          size="middle"
          column={{ xs: 1, sm: 2, md: 3 }}
        />
      </div>

      {/* Vùng thông báo duy nhất */}
      {hasAlerts && (
        <div className="space-y-3">
          {actions.uncertain && (
            <Alert
              type="warning"
              message="Chưa xác định kết quả. Thử lại đúng lệnh đang chờ."
              action={
                <Button
                  icon={<ReloadOutlined />}
                  disabled={actions.isLoading}
                  onClick={() =>
                    actions.pending.current && void actions.run(actions.pending.current.action)
                  }
                >
                  Thử lại
                </Button>
              }
            />
          )}

          {actions.error && !actions.uncertain && (
            <Alert type="error" message={getCommandErrorMessage(actions.error)} />
          )}

          {receipt.workflowStatus === 'DRAFT' &&
            (actions.canPost || actions.canCancel) &&
            actions.source.error &&
            !actions.uncertain &&
            !actions.error && (
              <Alert
                type="error"
                message="Không tải được phiên bản đơn mua hàng"
                action={
                  <Button icon={<ReloadOutlined />} onClick={() => void actions.source.refetch()}>
                    Thử lại
                  </Button>
                }
              />
            )}

          {receipt.workflowStatus === 'CANCELLED' && (
            <Alert type="warning" message="Phiếu nhập kho đã hủy." />
          )}

          {receipt.workflowStatus === 'REVERSED' && (
            <Alert type="warning" message="Phiếu đã được đảo nhập." />
          )}
        </div>
      )}

      <div className="rounded-lg border border-border-divider bg-bg-card p-6">
        <Table dataSource={receipt.lines ?? []} columns={lineColumns} rowKey="_id" pagination={false} size="middle" />
      </div>

      {receipt.workflowStatus === 'DRAFT' && actions.canPost && actions.openedLines.length > 0 && (
        <div className="space-y-2 rounded-lg border border-border-divider bg-bg-card p-6">
          <h3 className="text-sm font-semibold text-text-main">Thể tích thực đo hàng không nguyên thùng</h3>
          <PackagingEditor
            lines={actions.openedLines}
            value={actions.measurements}
            onChange={actions.setMeasurements}
            disabled={actions.isLoading || actions.uncertain}
          />
          {actions.measurementError && (
            <span className="block text-xs text-red-500">{actions.measurementError}</span>
          )}
        </div>
      )}

      {/* Reverse Modal */}
      {actions.canReverse && actions.reverseModalOpen && (
        <PurchaseReceiptReverseModal
          open={actions.reverseModalOpen}
          receipt={receipt}
          poVersion={actions.source.data?.data?.version}
          onClose={() => actions.setReverseModalOpen(false)}
          onReversed={() => {
            actions.setReverseModalOpen(false);
            onReload();
          }}
        />
      )}

      {/* Cancel Modal */}
      {actions.canCancel && (
        <Modal
          open={actions.cancelModalOpen}
          title={`Hủy phiếu nháp ${receipt.documentNo}`}
          onCancel={() => actions.setCancelModalOpen(false)}
          footer={
            <div className="flex items-center justify-end gap-2">
              <Button onClick={() => actions.setCancelModalOpen(false)}>Hủy bỏ</Button>
              <Button
                danger
                type="primary"
                loading={actions.isLoading}
                disabled={
                  actions.uncertain ||
                  actions.isLoading ||
                  !actions.source.data ||
                  actions.source.isFetching ||
                  Boolean(actions.source.error)
                }
                onClick={async () => {
                  const ok = await actions.run('cancel');
                  if (ok) {
                    actions.setCancelModalOpen(false);
                  }
                }}
              >
                Hủy phiếu
              </Button>
            </div>
          }
        >
          <div className="space-y-3 py-2">
            <p className="text-sm text-text-secondary">
              Vui lòng nhập lý do hủy phiếu nháp. Thao tác này không thể hoàn tác.
            </p>
            <div>
              <Input
                aria-label="Lý do hủy phiếu nháp"
                maxLength={2000}
                status={actions.reasonError ? 'error' : undefined}
                disabled={actions.uncertain || actions.isLoading}
                value={actions.reason}
                onChange={(e) => {
                  actions.setReason(e.target.value);
                  if (actions.reasonError) actions.setReasonError('');
                }}
                placeholder="Nhập lý do hủy phiếu nháp..."
              />
              {actions.reasonError && (
                <span className="mt-1 block text-xs text-red-500">{actions.reasonError}</span>
              )}
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
