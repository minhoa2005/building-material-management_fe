import React, { useState } from 'react';
import { Card, Table, Tag } from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import type { ReceivingContext, ReceivingDocument, ReceivingDocumentLine } from '../../../../api/receivingApi';
import { UpdateHandlingNoteModal } from '../modals/UpdateHandlingNoteModal';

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
  const [editingLine, setEditingLine] = useState<ReceivingDocumentLine | null>(null);

  // Filter lines that are held under NCC custody (PENDING or REJECT with keptOnSite === true)
  const custodyLines = (document?.lines ?? []).filter(
    (l) =>
      l.details.disposition === 'PENDING' ||
      (l.details.disposition === 'REJECT' && l.details.keptOnSite)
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
            {line.productNameSnapshot ?? line.details.poLineId}
          </strong>
        </div>
      ),
    },
    {
      title: 'Số lượng lưu kho',
      key: 'qty',
      align: 'right',
      render: (_, line) => <strong className="tabular-nums">{line.enteredQty}</strong>,
    },
    {
      title: 'Chất lượng',
      key: 'quality',
      render: (_, line) => {
        const qualityLabel =
          line.details.qualityCode === 'GOOD'
            ? 'Đạt chuẩn'
            : line.details.qualityCode === 'DAMAGED'
            ? 'Lỗi / Hỏng'
            : line.details.qualityCode === 'PENDING'
            ? 'Chờ kiểm'
            : 'Niêm phong';
        return (
          <Tag color={line.details.qualityCode === 'GOOD' ? 'green' : 'orange'}>
            {qualityLabel}
          </Tag>
        );
      },
    },
    {
      title: 'Tình trạng bao bì',
      key: 'packaging',
      render: (_, line) => {
        const packagingLabel =
          line.details.packagingCondition === 'SEALED'
            ? 'Nguyên niêm phong'
            : line.details.packagingCondition === 'OPENED'
            ? 'Đã mở'
            : line.details.packagingCondition === 'TORN'
            ? 'Rách / móp'
            : 'Chưa xác định';
        return <span className="text-slate-700">{packagingLabel}</span>;
      },
    },
    {
      title: 'Phân loại',
      key: 'disposition',
      render: (_, line) => (
        <Tag color={line.details.disposition === 'PENDING' ? 'gold' : 'red'}>
          {line.details.disposition === 'PENDING' ? 'Chờ quyết định' : 'Từ chối nhận'}
        </Tag>
      ),
    },
    {
      title: 'Vị trí giữ hộ',
      key: 'holdingLocation',
      render: (_, line) => (
        <span className="text-xs text-slate-700">
          {getLocationLabel(line.details.holdingLocationId)}
        </span>
      ),
    },
    {
      title: 'Ghi chú xử lý',
      dataIndex: ['details', 'handlingNote'],
      render: (note: string | undefined) => (
        <span className="italic text-slate-600">{note || 'Chưa có ghi chú'}</span>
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
          <button
            type="button"
            className="rounded border border-slate-300 px-2 py-1 text-xs hover:bg-slate-50"
            onClick={() => setEditingLine(line)}
          >
            Sửa ghi chú
          </button>
        );
      },
    },
  ];

  return (
    <div className="space-y-4">
      <Card className="rounded-lg border border-slate-200 bg-white p-4 shadow-2xs">
        <h3 className="mb-3 font-semibold text-slate-800">
          Danh sách mặt hàng giữ hộ ({custodyLines.length})
        </h3>
        {custodyLines.length === 0 ? (
          <div className="py-6 text-center text-sm text-slate-500">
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

      {editingLine && document && (
        <UpdateHandlingNoteModal
          open={!!editingLine}
          inspectionId={document._id}
          version={document.version}
          lineId={editingLine._id}
          productName={editingLine.productNameSnapshot ?? editingLine.details.poLineId}
          currentNote={editingLine.details.handlingNote}
          onClose={() => setEditingLine(null)}
          onSuccess={() => {
            setEditingLine(null);
            onRefresh();
          }}
        />
      )}
    </div>
  );
};
