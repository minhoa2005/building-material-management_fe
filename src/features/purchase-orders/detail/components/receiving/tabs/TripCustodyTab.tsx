import React, { useState } from 'react';
import { Card, Table, Tag, Button } from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import { useHasPermission } from '@shared/hooks';
import {
  useReceivingDocumentQuery,
  type ReceivingContext,
  type ReceivingDocument,
  type ReceivingDocumentLine,
} from '../../../../api/receivingApi';
import { UpdateHandlingNoteModal } from '../modals/UpdateHandlingNoteModal';
import { CustodyReinspectionModal } from '../modals/CustodyReinspectionModal';
import { CustodyDecisionModal } from '../modals/CustodyDecisionModal';
import { CustodyCreateReceiptModal } from '../modals/CustodyCreateReceiptModal';
import { CustodyCreateReleaseModal } from '../modals/CustodyCreateReleaseModal';

interface TripCustodyTabProps {
  document?: ReceivingDocument;
  context?: ReceivingContext;
  canUpdateNote: boolean;
  onRefresh: () => void;
}

export const TripCustodyTab: React.FC<TripCustodyTabProps> = ({
  document,
  context,
  canUpdateNote,
  onRefresh,
}) => {
  const hasReinspect = useHasPermission('goods_receipt_inspection:update');
  const hasDecision = useHasPermission('purchase_custody:decide');
  const hasExecution = useHasPermission('purchase_custody:execute');

  const [editingLine, setEditingLine] = useState<ReceivingDocumentLine | null>(null);

  // Custody Modals
  const [reinspectOpen, setReinspectOpen] = useState(false);
  const [decisionOpen, setDecisionOpen] = useState(false);
  const [createReceiptOpen, setCreateReceiptOpen] = useState(false);
  const [createReleaseOpen, setCreateReleaseOpen] = useState(false);

  // If there is an associated CustodyReceipt ID
  const custodyReceiptId = document?.custodyReceiptIds?.[0];
  const { data: custodyQueryData, refetch: refetchCustody } = useReceivingDocumentQuery(
    { id: custodyReceiptId || '', kind: 'custody' },
    { skip: !custodyReceiptId }
  );
  const custodyDoc = custodyQueryData?.data;
  const canWriteWarehouse = custodyDoc?.capabilities?.writeWarehouse !== false;
  const canReinspect = hasReinspect && canWriteWarehouse;
  const canDecide = hasDecision && canWriteWarehouse;
  const canExecute = hasExecution && canWriteWarehouse;

  // Filter lines that are held under NCC custody
  const custodyLines = (custodyDoc?.lines ?? document?.lines ?? []).filter(
    (l) =>
      l.details?.disposition === 'PENDING' ||
      l.details?.disposition === 'REJECT' ||
      l.details?.qualityCode === 'DAMAGED' ||
      l.details?.qualityCode === 'PENDING' ||
      l.details?.qualityCode === 'BLOCKED'
  );

  const getLocationLabel = (id?: string) => {
    if (!id || !context) return '—';
    const loc = context.locations.find((l) => l._id === id);
    return loc ? `${loc.code}${loc.name ? ` · ${loc.name}` : ''}` : id;
  };

  const columns: ColumnsType<ReceivingDocumentLine> = [
    {
      title: 'Mặt hàng',
      key: 'product',
      render: (_, line) => (
        <div>
          <strong className="text-slate-800">
            {line.productNameSnapshot ?? line.details?.poLineId}
          </strong>
        </div>
      ),
    },
    {
      title: 'Số lượng lưu kho',
      key: 'qty',
      align: 'right',
      render: (_, line) => (
        <strong className="tabular-nums font-mono text-slate-900">
          {line.qtyBase || line.enteredQty}
        </strong>
      ),
    },
    {
      title: 'Chất lượng',
      key: 'quality',
      render: (_, line) => {
        const q = line.details?.qualityCode;
        const qualityLabel =
          q === 'GOOD'
            ? 'Đạt chuẩn'
            : q === 'DAMAGED'
            ? 'Lỗi / Hỏng'
            : q === 'PENDING'
            ? 'Chờ kiểm'
            : 'Niêm phong';
        return (
          <Tag color={q === 'GOOD' ? 'green' : q === 'DAMAGED' ? 'red' : 'orange'}>
            {qualityLabel}
          </Tag>
        );
      },
    },
    {
      title: 'Tình trạng bao bì',
      key: 'packaging',
      render: (_, line) => {
        const pkg = line.details?.packagingCondition;
        const packagingLabel =
          pkg === 'SEALED'
            ? 'Nguyên niêm phong'
            : pkg === 'OPENED'
            ? 'Đã mở'
            : pkg === 'TORN'
            ? 'Rách / móp'
            : 'Chưa xác định';
        return <span className="text-slate-700">{packagingLabel}</span>;
      },
    },
    {
      title: 'Vị trí giữ hộ',
      key: 'holdingLocation',
      render: (_, line) => (
        <span className="text-xs text-slate-700">
          {getLocationLabel(line.details?.holdingLocationId || line.details?.receivingLocationId)}
        </span>
      ),
    },
    {
      title: 'Ghi chú',
      dataIndex: ['details', 'handlingNote'],
      render: (note: string | undefined) => (
        <span className="italic text-slate-600 text-xs">{note || '—'}</span>
      ),
    },
    {
      title: 'Thao tác',
      key: 'actions',
      render: (_, line) => {
        if (!canUpdateNote || document?.workflowStatus !== 'CONFIRMED') {
          return null;
        }
        return (
          <Button
            size="small"
            onClick={() => setEditingLine(line)}
          >
            Sửa ghi chú
          </Button>
        );
      },
    },
  ];

  return (
    <div className="space-y-4">
      {/* Action Bar for Custody Handling */}
      <Card className="rounded-lg border border-slate-200 bg-white p-4 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-semibold text-slate-800 text-base">
              Xử Lý Hàng Giữ Hộ NCC ({custodyLines.length} dòng)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Hàng lưu tạm tại kho chờ Kế toán chốt thỏa thuận nhận sở hữu hoặc trả lại nhà cung cấp.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canReinspect && custodyDoc?.workflowStatus === 'POSTED' && (
              <Button
                size="small"
                onClick={() => setReinspectOpen(true)}
              >
                Kiểm tra lại chất lượng
              </Button>
            )}

            {canDecide && custodyDoc?.workflowStatus === 'POSTED' && (
              <Button
                size="small"
                type="primary"
                onClick={() => setDecisionOpen(true)}
              >
                Ghi quyết định xử lý
              </Button>
            )}

            {canExecute && custodyDoc?.workflowStatus === 'POSTED' && (
              <>
                <Button
                  size="small"
                  onClick={() => setCreateReceiptOpen(true)}
                >
                  Nhập mua sở hữu (ACCEPT)
                </Button>
                <Button
                  size="small"
                  danger
                  onClick={() => setCreateReleaseOpen(true)}
                >
                  Xuất trả NCC (RETURN)
                </Button>
              </>
            )}
          </div>
        </div>

        {custodyDoc && (
          <div className="mt-3 flex items-center gap-4 text-xs text-slate-600 bg-slate-50 p-2.5 rounded border border-slate-100">
            <div>• Phiếu giữ hộ: <span className="font-mono font-bold text-slate-800">{custodyDoc.documentNo}</span></div>
            <div>• Trạng thái: <Tag color={custodyDoc.workflowStatus === 'POSTED' ? 'green' : 'orange'}>{custodyDoc.workflowStatus}</Tag></div>
            <div>• Phiên bản: <span className="font-mono font-medium">{custodyDoc.version}</span></div>
          </div>
        )}
      </Card>

      {/* Lines Table */}
      <Card className="rounded-lg border border-slate-200 bg-white p-0 shadow-2xs overflow-hidden">
        {custodyLines.length === 0 ? (
          <div className="py-8 text-center text-sm text-slate-500">
            Không có mặt hàng nào thuộc diện giữ hộ NCC trong đợt nhận này.
          </div>
        ) : (
          <Table
            columns={columns}
            dataSource={custodyLines}
            rowKey="_id"
            pagination={false}
          />
        )}
      </Card>

      {/* Note Edit Modal */}
      {editingLine && document && (
        <UpdateHandlingNoteModal
          open={!!editingLine}
          inspectionId={document._id}
          version={document.version}
          lineId={editingLine._id}
          productName={editingLine.productNameSnapshot ?? editingLine.details?.poLineId}
          currentNote={editingLine.details?.handlingNote}
          onClose={() => setEditingLine(null)}
          onSuccess={() => {
            setEditingLine(null);
            onRefresh();
          }}
        />
      )}

      {/* Custody Reinspection Modal */}
      {canReinspect && reinspectOpen && custodyDoc && (
        <CustodyReinspectionModal
          open={reinspectOpen}
          custodyDoc={custodyDoc}
          onClose={() => setReinspectOpen(false)}
          onSuccess={() => {
            setReinspectOpen(false);
            void refetchCustody();
            onRefresh();
          }}
        />
      )}

      {/* Custody Decision Modal */}
      {canDecide && decisionOpen && custodyDoc && (
        <CustodyDecisionModal
          open={decisionOpen}
          custodyDoc={custodyDoc}
          onClose={() => setDecisionOpen(false)}
          onSuccess={() => {
            setDecisionOpen(false);
            void refetchCustody();
            onRefresh();
          }}
        />
      )}

      {/* Custody Create Receipt Modal */}
      {canExecute && createReceiptOpen && custodyDoc && (
        <CustodyCreateReceiptModal
          open={createReceiptOpen}
          custodyDoc={custodyDoc}
          decisionId={custodyDoc.custodyDecisionId || ''}
          poVersion={context?.purchaseOrder?.version}
          context={context}
          onClose={() => setCreateReceiptOpen(false)}
          onSuccess={() => {
            setCreateReceiptOpen(false);
            void refetchCustody();
            onRefresh();
          }}
        />
      )}

      {/* Custody Create Release Modal */}
      {canExecute && createReleaseOpen && custodyDoc && (
        <CustodyCreateReleaseModal
          open={createReleaseOpen}
          custodyDoc={custodyDoc}
          decisionId={custodyDoc.custodyDecisionId || ''}
          onClose={() => setCreateReleaseOpen(false)}
          onSuccess={() => {
            setCreateReleaseOpen(false);
            void refetchCustody();
            onRefresh();
          }}
        />
      )}
    </div>
  );
};
