import React, { useRef, useState } from 'react';
import { Alert, Button, Card, Table, Tag } from '@shared/ui';
import { useHasPermission } from '@shared/hooks';
import type { ColumnsType } from '@shared/ui/Table';
import {
  useReceivingDocumentQuery,
  useReceivingCommandMutation,
  type ReceivingContext,
  type ReceivingDocumentLine,
} from '../../../../api/receivingApi';
import { CancelDraftModal } from '../modals/CancelDraftModal';
import { PurchaseReceiptReverseModal } from '../modals/PurchaseReceiptReverseModal';
import { ReceiptPutawayWorkspace } from '@features/receipts/components/ReceiptPutawayWorkspace';

interface TripReceiptTabProps {
  goodsReceiptId?: string | null;
  context?: ReceivingContext;
  canWrite: boolean;
  canPost: boolean;
  onRefresh: () => void;
  onOpenPutaway?: () => void;
}

const getErrorMessage = (error: unknown): string => {
  if (error && typeof error === 'object' && 'data' in error) {
    const data = (error as { data?: unknown }).data;
    if (data && typeof data === 'object' && 'message' in data) {
      return String((data as { message?: unknown }).message);
    }
  }
  return 'Không thể ghi nhận nhập kho. Vui lòng kiểm tra lại.';
};

export const TripReceiptTab: React.FC<TripReceiptTabProps> = ({
  goodsReceiptId,
  context,
  canWrite,
  canPost,
  onRefresh,
  onOpenPutaway,
}) => {
  const [reviewOpen, setReviewOpen] = useState(false);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [reverseModalOpen, setReverseModalOpen] = useState(false);
  const hasReverse = useHasPermission('goods_receipt_inspection:reverse');
  const canViewPutaway = useHasPermission('putaway_task:read');

  const receiptQuery = useReceivingDocumentQuery(
    { id: goodsReceiptId ?? '', kind: 'receipt' },
    { skip: !goodsReceiptId }
  );

  const [postCommand, postState] = useReceivingCommandMutation();
  const pendingPayload = useRef<Record<string, unknown> | null>(null);
  const [uncertain, setUncertain] = useState(false);

  if (!goodsReceiptId) {
    return (
      <Card className="rounded-lg border border-slate-200 bg-white p-6 text-center shadow-2xs">
        <p className="text-slate-600 text-sm">
          Chưa có Phiếu nhập kho nào được liên kết với đợt kiểm đếm này.
        </p>
      </Card>
    );
  }

  if (receiptQuery.error) {
    return (
      <Alert
        type="error"
        showIcon
        message="Không thể tải thông tin Phiếu nhập kho"
        action={
          <Button size="small" onClick={() => void receiptQuery.refetch()}>
            Thử lại
          </Button>
        }
      />
    );
  }

  const doc = receiptQuery.data?.data;
  const canReverse = hasReverse && canPost && doc?.capabilities?.reversePreflight !== false;
  const canPostReceipt = canPost && doc?.capabilities?.post !== false;
  if (!doc) {
    return <p className="text-sm text-slate-500">Đang tải thông tin Phiếu nhập kho...</p>;
  }

  const handlePostReceipt = async () => {
    if (!canPostReceipt) return;
    if (!context?.purchaseOrder) return;

    pendingPayload.current ??= {
      expectedVersion: doc.version,
      expectedPoVersion: context.purchaseOrder.version,
      operationKey: crypto.randomUUID(),
    };

    try {
      await postCommand({
        url: `/goods-receipts/purchase/${doc._id}/post`,
        method: 'POST',
        body: pendingPayload.current,
      }).unwrap();
      pendingPayload.current = null;
      setUncertain(false);
      setReviewOpen(false);
      onRefresh();
      void receiptQuery.refetch();
    } catch (error: unknown) {
      if (
        error &&
        typeof error === 'object' &&
        'status' in error &&
        typeof (error as { status: unknown }).status === 'number' &&
        (error as { status: number }).status < 500
      ) {
        pendingPayload.current = null;
      } else {
        setUncertain(true);
      }
    }
  };

  const columns: ColumnsType<ReceivingDocumentLine> = [
    {
      title: 'Mặt hàng',
      key: 'product',
      render: (_, line) => (
        <strong className="text-slate-800">
          {line.productNameSnapshot ?? line.details.poLineId}
        </strong>
      ),
    },
    {
      title: 'Mã lô',
      key: 'lotId',
      render: (_, line) => (
        <span className="font-mono text-slate-700">
          {line.lotLabelSnapshot || line.lotId || '—'}
        </span>
      ),
    },
    {
      title: 'Số lượng chứng từ',
      dataIndex: 'enteredQty',
      align: 'right',
      render: (qty: string) => <strong className="tabular-nums">{qty}</strong>,
    },
    {
      title: 'Số lượng quy đổi',
      dataIndex: 'qtyBase',
      align: 'right',
      render: (qty: string) => <span className="tabular-nums font-medium">{qty}</span>,
    },
    {
      title: 'Chất lượng',
      key: 'quality',
      render: (_, line) => {
        const qualityLabel =
          line.details.qualityCode === 'GOOD'
            ? 'Đạt chuẩn'
            : line.details.qualityCode === 'DAMAGED'
            ? 'Hư hỏng'
            : line.details.qualityCode === 'PENDING'
            ? 'Chờ kiểm tra'
            : 'Phong tỏa';
        return (
          <Tag color={line.details.qualityCode === 'GOOD' ? 'green' : 'orange'}>
            {qualityLabel}
          </Tag>
        );
      },
    },
  ];

  return (
    <div className="space-y-5">
      {/* Header card */}
      <Card className="rounded-lg border border-slate-200 bg-white p-5 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <h3 className="text-lg font-bold text-slate-800">
              Phiếu nhập kho: {doc.documentNo}
            </h3>
            <Tag
              color={
                doc.workflowStatus === 'POSTED'
                  ? 'green'
                  : doc.workflowStatus === 'DRAFT'
                  ? 'blue'
                  : 'red'
              }
            >
              {doc.workflowStatus === 'POSTED'
                ? 'Đã nhập kho'
                : doc.workflowStatus === 'DRAFT'
                ? 'Bản nháp'
                : 'Đã hủy'}
            </Tag>
          </div>

          <div className="flex items-center gap-2">
            {doc.workflowStatus === 'POSTED' && canViewPutaway && onOpenPutaway && (
              <Button size="small" type="primary" onClick={onOpenPutaway}>
                Mở tab Xếp kệ
              </Button>
            )}
            {doc.workflowStatus === 'POSTED' && canReverse && (
              <Button
                danger
                size="small"
                onClick={() => setReverseModalOpen(true)}
              >
                Đảo phiếu nhập kho
              </Button>
            )}
            {doc.workflowStatus === 'DRAFT' && canWrite && (
              <Button
                danger
                size="small"
                onClick={() => setCancelModalOpen(true)}
              >
                Hủy phiếu nhập nháp
              </Button>
            )}
          </div>
        </div>

        {/* Lines table */}
        <div className="mt-4">
          <h4 className="mb-2 text-sm font-semibold text-slate-700">
            Chi tiết mặt hàng nhập kho ({doc.lines?.length ?? 0})
          </h4>
          <Table
            columns={columns}
            dataSource={doc.lines ?? []}
            rowKey="_id"
            pagination={false}
          />
        </div>

        {/* Action area */}
        {doc.workflowStatus === 'DRAFT' && (
          <div className="mt-6 pt-4 border-t border-slate-200">
            {postState.error && (
              <div className="mb-3">
                <Alert type="error" showIcon message={getErrorMessage(postState.error)} />
              </div>
            )}

            {uncertain && (
              <div className="mb-3">
                <Alert
                  type="warning"
                  showIcon
                  message="Lỗi mạng trong lúc ghi nhận. Hãy bấm 'Thử lại thao tác' để tái gửi nguyên vẹn lệnh."
                />
              </div>
            )}

            {canPostReceipt ? (
              <div>
                {!reviewOpen ? (
                  <Button
                    type="primary"
                    aria-label="Xem lại trước khi Ghi nhận nhập kho"
                    disabled={postState.isLoading || !context}
                    onClick={() => setReviewOpen(true)}
                  >
                    Ghi nhận nhập kho
                  </Button>
                ) : (
                  <div className="space-y-3 rounded-md bg-white p-4 border border-blue-300">
                    <p className="text-sm font-medium text-slate-800">
                      Bạn có chắc chắn muốn ghi nhận nhập kho cho phiếu {doc.documentNo}?
                    </p>
                    <div className="flex gap-2">
                      <Button
                        type="primary"
                        aria-label="Xác nhận ghi nhận nhập kho"
                        loading={postState.isLoading}
                        onClick={() => void handlePostReceipt()}
                      >
                        {uncertain ? 'Thử lại thao tác' : 'Xác nhận nhập kho'}
                      </Button>
                      <Button
                        disabled={postState.isLoading}
                        onClick={() => setReviewOpen(false)}
                      >
                        Hủy
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <p className="mt-2 text-xs italic text-slate-500">
                Bạn không có quyền ghi nhận nhập kho chính thức.
              </p>
            )}
          </div>
        )}

        {doc.workflowStatus === 'POSTED' && (
          <div className="mt-4">
            <Alert
              type="success"
              showIcon
              message="Đã ghi nhận nhập kho chính thức. Bạn có thể lập phiếu xếp kệ ngay bên dưới."
            />
          </div>
        )}

        {doc.workflowStatus === 'CANCELLED' && (
          <div className="mt-4">
            <Alert
              type="warning"
              showIcon
              message="Phiếu nhập kho này đã bị hủy."
            />
          </div>
        )}
      </Card>

      {doc.workflowStatus === 'POSTED' && (
        <ReceiptPutawayWorkspace
          receiptId={doc._id}
          receiptNo={doc.documentNo}
          onChanged={() => {
            onRefresh();
            void receiptQuery.refetch();
          }}
        />
      )}

      {canReverse && reverseModalOpen && (
        <PurchaseReceiptReverseModal
          open={reverseModalOpen}
          receipt={doc}
          poVersion={context?.purchaseOrder?.version}
          onClose={() => setReverseModalOpen(false)}
          onReversed={() => {
            setReverseModalOpen(false);
            onRefresh();
            void receiptQuery.refetch();
          }}
        />
      )}

      {cancelModalOpen && (
        <CancelDraftModal
          open={cancelModalOpen}
          id={doc._id}
          kind="receipt"
          version={doc.version}
          poVersion={context?.purchaseOrder.version}
          onClose={() => setCancelModalOpen(false)}
          onSuccess={() => {
            setCancelModalOpen(false);
            onRefresh();
            void receiptQuery.refetch();
          }}
        />
      )}
    </div>
  );
};
