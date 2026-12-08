import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { EyeOutlined, FileTextOutlined } from '@ant-design/icons';
import { Button, Card, Pagination, Table, TableSkeleton, Tag } from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import { useIsMobile } from '@shared/hooks';
import {
  useReceivingTripsQuery,
} from '@features/receiving/api/receivingApi';
import { getInspectionDisplayStatus } from '@features/inspections';
import type { ReceivingDocument } from '@shared/types/receiving/receiving.types';

export interface PurchaseOrderReceivingHistoryTabProps {
  poId: string;
}

export const PurchaseOrderReceivingHistoryTab: React.FC<PurchaseOrderReceivingHistoryTabProps> = ({
  poId,
}) => {
  const isMobile = useIsMobile();
  const [page, setPage] = useState(1);
  const navigate = useNavigate();
  const tripsQuery = useReceivingTripsQuery({ poId, page });

  const formatDateTime = (isoDate?: string): string => {
    if (!isoDate) return '—';
    try {
      return new Date(isoDate).toLocaleString('vi-VN', {
        timeZone: 'Asia/Ho_Chi_Minh',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return isoDate;
    }
  };

  const columns: ColumnsType<ReceivingDocument> = [
    {
      title: 'Số phiếu',
      dataIndex: 'documentNo',
      key: 'documentNo',
      render: (docNo: string, record) => {
        const primaryCode = record.receiptCode || docNo;
        return (
          <div className="space-y-0.5">
            <span className="block font-mono text-(length:--font-size-md) font-semibold text-text-main">
              {primaryCode}
            </span>
            {record.receiptCode && docNo && (
              <span className="block font-mono text-(length:--font-size-sm) text-text-secondary">
                {docNo}
              </span>
            )}
          </div>
        );
      },
    },
    {
      title: 'Thời điểm nhận',
      key: 'arrivedAt',
      render: (_, record) => (
        <span className="tabular-nums text-(length:--font-size-sm) text-text-main">
          {formatDateTime(record.header?.arrivedAt || record.createdAt)}
        </span>
      ),
    },
    {
      title: 'Người giao hàng',
      key: 'deliverer',
      render: (_, record) => (
        <span className="text-(length:--font-size-md) font-medium text-text-main">
          {record.header?.delivererName || '—'}
        </span>
      ),
    },
    {
      title: 'Số chứng từ giao',
      key: 'deliveryReference',
      render: (_, record) => (
        <span className="text-(length:--font-size-md) text-text-main">
          {record.header?.deliveryReference || '—'}
        </span>
      ),
    },
    {
      title: 'Trạng thái',
      key: 'displayStatus',
      render: (_, record) => {
        const statusInfo = getInspectionDisplayStatus(record);
        return <Tag color={statusInfo.color} className="text-(length:--font-size-sm) text-text-main!">{statusInfo.label}</Tag>;
      },
    },
    {
      title: 'Phiếu nhập',
      key: 'gr',
      render: (_, record) => {
        const receiptId = record.receiptId ?? record.goodsReceiptId;
        return receiptId ? (
          <Button
            size="small"
            variant="outline"
            leftIcon={<FileTextOutlined />}
            onClick={() => navigate(`/receipts/${encodeURIComponent(receiptId)}?kind=PURCHASE`)}
          >
            Phiếu nhập
          </Button>
        ) : (
          <span className="text-(length:--font-size-sm) text-text-secondary">Chưa tạo</span>
        );
      },
    },
    {
      title: 'Thao tác',
      key: 'action',
      align: 'center',
      render: (_, record) => (
        <Button
          size="small"
          leftIcon={<EyeOutlined />}
          onClick={() => navigate(`/inspections/${record._id}`)}
        >
          Xem
        </Button>
      ),
    },
  ];

  const items = tripsQuery.data?.data?.items ?? [];
  const total = tripsQuery.data?.data?.total ?? 0;

  return (
    <Card className="rounded-md border border-border-divider bg-white shadow-2xs">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-divider pb-3">
          <div>
            <h2 className="text-base font-bold text-text-main">
              Lịch sử nhập kho ({total})
            </h2>
            <p className="text-xs text-text-secondary mt-0.5">
              Các đợt giao hàng thực tế của nhà cung cấp và phiếu nhập kho tương ứng.
            </p>
          </div>
        </div>

        {isMobile ? (
          tripsQuery.isLoading ? (
            <TableSkeleton rows={3} columns={2} ariaLabel="Đang tải lịch sử nhập kho" />
          ) : items.length === 0 ? (
            <div className="py-8 text-center text-sm text-text-secondary">
              Chưa có đợt nhập kho nào cho đơn mua hàng này.
            </div>
          ) : (
            <div className="space-y-3">
              {items.map((record) => {
                const statusInfo = getInspectionDisplayStatus(record);
                const receiptId = record.receiptId ?? record.goodsReceiptId;
                return (
                  <article
                    key={record._id}
                    className="rounded-lg border border-border-divider bg-bg-card p-3.5 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 space-y-0.5">
                        <span className="block font-mono text-(length:--font-size-md) font-semibold text-text-main break-all">
                          {record.receiptCode || record.documentNo}
                        </span>
                        {record.receiptCode && record.documentNo && (
                          <span className="block font-mono text-(length:--font-size-sm) text-text-secondary break-all">
                            {record.documentNo}
                          </span>
                        )}
                      </div>
                      <Tag color={statusInfo.color} className="m-0 shrink-0 text-(length:--font-size-sm) text-text-main!">
                        {statusInfo.label}
                      </Tag>
                    </div>
                    <dl className="m-0 grid grid-cols-2 gap-x-3 gap-y-2 text-(length:--font-size-sm)">
                      <div className="min-w-0 col-span-2">
                        <dt className="text-text-secondary">Thời điểm nhận</dt>
                        <dd className="m-0 tabular-nums text-text-main">
                          {formatDateTime(record.header?.arrivedAt || record.createdAt)}
                        </dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="text-text-secondary">Người giao hàng</dt>
                        <dd className="m-0 font-medium text-text-main break-words">
                          {record.header?.delivererName || '—'}
                        </dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="text-text-secondary">Số chứng từ giao</dt>
                        <dd className="m-0 text-text-main break-words">
                          {record.header?.deliveryReference || '—'}
                        </dd>
                      </div>
                    </dl>
                    <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border-divider pt-2.5">
                      {receiptId ? (
                        <Button
                          size="small"
                          variant="outline"
                          leftIcon={<FileTextOutlined />}
                          onClick={() => navigate(`/receipts/${encodeURIComponent(receiptId)}?kind=PURCHASE`)}
                        >
                          Phiếu nhập
                        </Button>
                      ) : (
                        <span className="text-(length:--font-size-sm) text-text-secondary mr-auto">
                          Phiếu nhập: Chưa tạo
                        </span>
                      )}
                      <Button
                        size="small"
                        leftIcon={<EyeOutlined />}
                        onClick={() => navigate(`/inspections/${record._id}`)}
                      >
                        Xem chi tiết
                      </Button>
                    </div>
                  </article>
                );
              })}
              {total > 10 && (
                <div className="flex justify-center pt-2">
                  <Pagination
                    current={page}
                    pageSize={10}
                    total={total}
                    showSizeChanger={false}
                    onChange={(p) => setPage(p)}
                  />
                </div>
              )}
            </div>
          )
        ) : (
          <Table<ReceivingDocument>
            columns={columns}
            dataSource={items}
            rowKey="_id"
            scroll={{ x: 'max-content' }}
            loading={tripsQuery.isLoading || tripsQuery.isFetching}
            pagination={{
              current: page,
              pageSize: 10,
              total,
              onChange: (p) => setPage(p),
            }}
            locale={{
              emptyText: (
                <div className="py-8 text-center text-sm text-text-secondary">
                  Chưa có đợt nhập kho nào cho đơn mua hàng này.
                </div>
              ),
            }}
          />
        )}
      </div>
    </Card>
  );
};
