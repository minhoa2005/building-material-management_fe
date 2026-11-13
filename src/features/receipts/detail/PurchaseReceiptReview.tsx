import { useRef, useState } from 'react';
import { Alert, Button, Input, Table, Tag } from '@shared/ui';
import { useHasPermission } from '@shared/hooks';
import { useGetPurchaseOrderQuery } from '@features/purchase-orders/api/purchaseOrdersApi';
import {
  useReceivingCommandMutation,
  type ReceivingDocument,
  type ReceivingDocumentLine,
} from '@features/purchase-orders/api/receivingApi';
import { PurchaseReceiptReverseModal } from '@features/purchase-orders/detail/components/receiving/modals/PurchaseReceiptReverseModal';
import { ReceiptPutawayWorkspace } from '../components/ReceiptPutawayWorkspace';

function getReceiptStatusTag(status: string): {
  label: string;
  color: 'success' | 'warning' | 'error' | 'default';
} {
  switch (status) {
    case 'DRAFT':
      return { label: 'Bản nháp', color: 'warning' };
    case 'POSTED':
      return { label: 'Đã nhập kho', color: 'success' };
    case 'REVERSED':
      return { label: 'Đã đảo nhập', color: 'error' };
    case 'CANCELLED':
      return { label: 'Đã hủy', color: 'error' };
    default:
      return { label: status, color: 'default' };
  }
}

function getQualityTag(qualityCode?: string): {
  label: string;
  color: 'success' | 'warning' | 'error' | 'default';
} {
  switch (qualityCode) {
    case 'GOOD':
      return { label: 'Đạt chuẩn', color: 'success' };
    case 'DAMAGED':
      return { label: 'Hư hỏng', color: 'error' };
    case 'PENDING':
      return { label: 'Chờ kiểm tra', color: 'warning' };
    case 'BLOCKED':
      return { label: 'Phong tỏa', color: 'error' };
    default:
      return { label: qualityCode || '—', color: 'default' };
  }
}

export function PurchaseReceiptReview({
  receipt,
  onReload,
}: {
  receipt: ReceivingDocument;
  onReload: () => void;
}) {
  const hasPost = useHasPermission('goods_receipt_inspection:post');
  const hasUpdate = useHasPermission('goods_receipt_inspection:update');
  const hasReverse = useHasPermission('goods_receipt_inspection:reverse');
  const canReadPO = useHasPermission('purchase_order:read');
  const canPost = hasPost && canReadPO && receipt.capabilities?.post !== false;
  const canCancel = hasUpdate && canReadPO && receipt.capabilities?.cancel !== false;
  const canReverse = hasPost && canReadPO && hasReverse && receipt.capabilities?.reversePreflight !== false;

  const source = useGetPurchaseOrderQuery(receipt.header.purchaseOrderId, {
    skip: receipt.workflowStatus === 'POSTED' ? !canReverse : !canPost && !canCancel,
  });

  const [command, state] = useReceivingCommandMutation();
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState('');
  const [review, setReview] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const [reverseModalOpen, setReverseModalOpen] = useState(false);

  const pending = useRef<{ action: 'post' | 'cancel'; body: Record<string, unknown> } | null>(null);

  const run = async (action: 'post' | 'cancel') => {
    if (action === 'post' ? !canPost : !canCancel) return;
    if (action === 'cancel' && !reason.trim()) {
      setReasonError('Vui lòng nhập lý do hủy phiếu nháp.');
      return;
    }
    setReasonError('');
    if (pending.current && pending.current.action !== action) return;
    const payload = pending.current ?? {
      action,
      body: {
        expectedVersion: receipt.version,
        expectedPoVersion: source.data?.data.version,
        operationKey: crypto.randomUUID(),
        ...(action === 'cancel' ? { reason: reason.trim() } : {}),
      },
    };
    pending.current = payload;
    try {
      await command({
        url: `/goods-receipts/purchase/${receipt._id}/${action}`,
        method: 'POST',
        body: payload.body,
      }).unwrap();
      pending.current = null;
      setUncertain(false);
      setReview(false);
      onReload();
    } catch (error) {
      if (
        error &&
        typeof error === 'object' &&
        'status' in error &&
        typeof error.status === 'number' &&
        error.status < 500
      ) {
        pending.current = null;
        setUncertain(false);
      } else {
        setUncertain(true);
      }
    }
  };

  const statusTag = getReceiptStatusTag(receipt.workflowStatus);

  const lineColumns = [
    {
      title: 'Mặt hàng',
      key: 'productNameSnapshot',
      render: (_: unknown, line: ReceivingDocumentLine) => (
        <span className="font-medium text-slate-900">
          {line.productNameSnapshot ?? line.details?.poLineId ?? line._id}
        </span>
      ),
    },
    {
      title: 'Mã lô',
      key: 'lotId',
      render: (_: unknown, line: ReceivingDocumentLine) => (
        <span className="font-mono text-slate-700">
          {line.lotLabelSnapshot ?? line.lotId ?? '—'}
        </span>
      ),
    },
    {
      title: 'Số lượng chứng từ',
      key: 'enteredQty',
      align: 'right' as const,
      render: (_: unknown, line: ReceivingDocumentLine) => (
        <span className="tabular-nums text-slate-800">{line.enteredQty}</span>
      ),
    },
    {
      title: 'Số lượng quy đổi',
      key: 'qtyBase',
      align: 'right' as const,
      render: (_: unknown, line: ReceivingDocumentLine) => (
        <span className="tabular-nums font-semibold text-slate-900">{line.qtyBase}</span>
      ),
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

  return (
    <div className="space-y-6">
      {/* Thông tin chứng từ */}
      <div className="border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <h2 className="font-mono text-base font-bold text-slate-900">{receipt.documentNo}</h2>
            <Tag color={statusTag.color}>{statusTag.label}</Tag>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-sm text-slate-600 tabular-nums">Phiên bản: {receipt.version}</span>
            {receipt.workflowStatus === 'POSTED' && canReverse && (
              <Button
                danger
                size="small"
                onClick={() => setReverseModalOpen(true)}
              >
                Đảo phiếu nhập kho
              </Button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 border-b border-slate-200 bg-slate-50/50 px-5 py-3.5 text-sm md:grid-cols-4">
          <div>
            <span className="block text-xs font-semibold uppercase text-slate-500">
              Người giao hàng
            </span>
            <span className="mt-0.5 block font-medium text-slate-900">
              {receipt.header?.delivererName || '—'}
            </span>
          </div>
          <div>
            <span className="block text-xs font-semibold uppercase text-slate-500">
              Số điện thoại giao
            </span>
            <span className="mt-0.5 block font-medium text-slate-900">
              {receipt.header?.delivererContact || '—'}
            </span>
          </div>
          <div>
            <span className="block text-xs font-semibold uppercase text-slate-500">
              Số phiếu giao
            </span>
            <span className="mt-0.5 block font-mono font-medium text-slate-900">
              {receipt.header?.deliveryReference || '—'}
            </span>
          </div>
          <div>
            <span className="block text-xs font-semibold uppercase text-slate-500">
              Số dòng mặt hàng
            </span>
            <span className="mt-0.5 block font-semibold tabular-nums text-slate-900">
              {receipt.lines?.length ?? 0}
            </span>
          </div>
        </div>

        <Table
          dataSource={receipt.lines ?? []}
          columns={lineColumns}
          rowKey="_id"
          pagination={false}
          size="middle"
        />

        {/* Thao tác với phiếu nháp */}
        {(state.error || uncertain || receipt.workflowStatus === 'DRAFT') && (
          <div className="space-y-4 border-t border-slate-200 p-5">
            {state.error && (
              <Alert
                type="error"
                message="Chưa thực hiện được thao tác. Dữ liệu được giữ lại; tải lại nguồn nếu đã thay đổi."
              />
            )}
            {uncertain && (
              <Alert
                type="warning"
                message="Chưa xác định kết quả. Thử lại đúng lệnh đang chờ."
                action={
                  <Button
                    disabled={state.isLoading}
                    onClick={() => pending.current && void run(pending.current.action)}
                  >
                    Thử lại thao tác
                  </Button>
                }
              />
            )}

            {receipt.workflowStatus === 'DRAFT' && (canPost || canCancel) && (
              <div className="space-y-4">
                {source.error && (
                  <Alert
                    type="error"
                    message="Không tải được phiên bản đơn mua hàng"
                    action={<Button onClick={() => void source.refetch()}>Thử lại</Button>}
                  />
                )}

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {canPost &&
                      !uncertain &&
                      (!review ? (
                        <Button type="primary" onClick={() => setReview(true)}>
                          Xem lại trước ghi nhận
                        </Button>
                      ) : (
                        <Button
                          type="primary"
                          loading={state.isLoading}
                          disabled={!source.data || source.isFetching || Boolean(source.error)}
                          onClick={() => void run('post')}
                        >
                          Xác nhận ghi nhận nhập kho
                        </Button>
                      ))}

                    <Button
                      disabled={uncertain || state.isLoading}
                      onClick={() => {
                        onReload();
                        void source.refetch();
                      }}
                    >
                      Tải lại chứng từ và nguồn
                    </Button>
                  </div>
                </div>

                {canCancel && (
                  <div className="flex flex-wrap items-start gap-2 border-t border-slate-200 pt-4">
                    <div className="w-72">
                      <Input
                        aria-label="Lý do hủy phiếu nháp"
                        status={reasonError ? 'error' : undefined}
                        disabled={uncertain || state.isLoading}
                        value={reason}
                        onChange={(e) => {
                          setReason(e.target.value);
                          if (reasonError) setReasonError('');
                        }}
                        placeholder="Nhập lý do hủy phiếu nháp..."
                      />
                      {reasonError && (
                        <span className="mt-1 block text-xs text-red-500">{reasonError}</span>
                      )}
                    </div>
                    <Button
                      danger
                      disabled={
                        uncertain ||
                        state.isLoading ||
                        !source.data ||
                        source.isFetching ||
                        Boolean(source.error)
                      }
                      onClick={() => void run('cancel')}
                    >
                      Hủy phiếu nháp
                    </Button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {receipt.workflowStatus === 'CANCELLED' && (
          <div className="border-t border-slate-200 p-4">
            <Alert type="warning" message="Phiếu nhập kho đã hủy." />
          </div>
        )}
      </div>

      {/* Reverse Modal */}
      {canReverse && reverseModalOpen && (
        <PurchaseReceiptReverseModal
          open={reverseModalOpen}
          receipt={receipt}
          poVersion={source.data?.data?.version}
          onClose={() => setReverseModalOpen(false)}
          onReversed={() => {
            setReverseModalOpen(false);
            onReload();
          }}
        />
      )}

      {/* Khu vực Xếp hàng lên kệ khi phiếu đã nhập kho */}
      {receipt.workflowStatus === 'POSTED' && (
        <ReceiptPutawayWorkspace
          receiptId={receipt._id}
          receiptNo={receipt.documentNo}
          onChanged={onReload}
        />
      )}
    </div>
  );
}
