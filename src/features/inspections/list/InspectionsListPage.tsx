import { ExcelExportButton } from '@shared/components/ExcelExportButton';
import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { EyeOutlined, FileTextOutlined, PlusOutlined, ReloadOutlined, SearchOutlined } from '@ant-design/icons';
import { Alert, Button, EmptyState, Input, PageContainer, PageHeader, Pagination, Table, TableSkeleton, Tabs, Tag } from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import { useHasPermission, useIsMobile, useStatusTabParam, type StatusTabDefinition } from '@shared/hooks';
import { useDebounce } from '@shared/hooks/useDebounce';
import {
  useGetInspectionsQuery,
} from '../api/inspectionsApi';
import { getInspectionDisplayStatus } from '../inspectionStatus';
import type { InspectionDocument } from '@shared/types/inspections/inspection.types';

const INSPECTION_STATUS_TABS: readonly StatusTabDefinition[] = [
  { key: 'all', label: 'Tất cả' },
  { key: 'confirmed', label: 'Hoàn tất', status: 'CONFIRMED' },
  { key: 'draft', label: 'Nháp', status: 'DRAFT' },
  { key: 'cancelled', label: 'Đã hủy', status: 'CANCELLED' },
];

export const InspectionsListPage: React.FC = () => {
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const canCreate = useHasPermission('goods_receipt_inspection:create');
  const [page, setPage] = useState(1);
  const { activeKey: activeTab, statusParam: status, tabItems, handleTabChange } = useStatusTabParam({
    tabs: INSPECTION_STATUS_TABS,
    onChangeTab: () => setPage(1),
  });
  const [searchTerm, setSearchTerm] = useState('');
  const debouncedSearchTerm = useDebounce(searchTerm.trim(), 300);
  const q = searchTerm.trim() ? debouncedSearchTerm || undefined : undefined;
  const waitingForSearch = searchTerm.trim() !== (q ?? '');
  const filters = { limit: 10, status, q };

  const { currentData, isFetching, isError, refetch } = useGetInspectionsQuery(
    { ...filters, page }, { skip: waitingForSearch },
  );
  const result = waitingForSearch ? undefined : currentData?.data;
  const total = result?.total ?? 0;
  const items = (result?.items ?? []).filter(Boolean);
  const loading = waitingForSearch || (isFetching && !result);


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

  const columns: ColumnsType<InspectionDocument> = [
    {
      title: 'Số phiếu',
      dataIndex: 'documentNo',
      key: 'documentNo',
      width: 200,
      render: (docNo: string, record) => {
        const primaryCode = record?.receiptCode || docNo || record?.documentNo || '—';
        const draftCode = record?.receiptCode ? (docNo || record?.documentNo) : undefined;
        return (
          <div className="space-y-0.5">
            <Link
              to={`/inspections/${record._id}`}
              className="block whitespace-nowrap font-mono text-(length:--font-size-md) font-semibold text-brand hover:underline text-left"
            >
              {primaryCode}
            </Link>
            {draftCode && (
              <div className="font-mono text-(length:--font-size-sm) text-text-secondary">
                {draftCode}
              </div>
            )}
          </div>
        );
      },
    },
    {
      title: 'Đơn mua hàng',
      key: 'po',
      width: 140,
      render: (_, record) => (
        <span className="text-(length:--font-size-md) break-words text-text-main">
          {record?.header?.purchaseOrderId || '—'}
        </span>
      ),
    },
    {
      title: 'Thời điểm nhận',
      key: 'arrivedAt',
      width: 160,
      render: (_, record) => (
        <span className="tabular-nums text-(length:--font-size-md) text-text-main">
          {formatDateTime(record?.header?.arrivedAt || record?.createdAt)}
        </span>
      ),
    },
    {
      title: 'Người giao hàng',
      key: 'deliverer',
      width: 160,
      render: (_, record) => (
        <span className="text-(length:--font-size-md) font-medium text-text-main">
          {record?.header?.delivererName || '—'}
        </span>
      ),
    },
    {
      title: 'Số chứng từ giao',
      key: 'deliveryReference',
      width: 150,
      render: (_, record) => (
        <span className="text-(length:--font-size-md) break-words text-text-main">
          {record?.header?.deliveryReference || '—'}
        </span>
      ),
    },
    {
      title: 'Trạng thái',
      key: 'displayStatus',
      width: 140,
      render: (_, record) => {
        const statusInfo = getInspectionDisplayStatus(record);
        return <Tag color={statusInfo.color} className="text-(length:--font-size-sm) text-text-main!">{statusInfo.label}</Tag>;
      },
    },
    {
      title: 'Phiếu nhập',
      key: 'gr',
      width: 140,
      render: (_, record) => {
        const receiptId = record?.receiptId ?? record?.goodsReceiptId;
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
          <span className="text-(length:--font-size-sm) text-text-secondary">—</span>
        );
      },
    },
    {
      title: 'Thao tác',
      key: 'action',
      width: 100,
      align: 'center',
      render: (_, record) => (
        <Button
          size="small"
          leftIcon={<EyeOutlined />}
          onClick={() => record?._id && navigate(`/inspections/${record._id}`)}
        >
          Xem
        </Button>
      ),
    },
  ];

  return (
    <PageContainer>
      <PageHeader title="Phiếu kiểm nhận nhập hàng" />

      {/* Thanh tìm kiếm và hành động (không nền trắng) */}
      <div className="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-center md:justify-between md:gap-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:gap-4">
          <Input
            placeholder="Tìm theo mã phiếu nhập (GR), mã nháp, số chứng từ giao..."
            aria-label="Tìm phiếu nhập kho"
            value={searchTerm}
            maxLength={100}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setPage(1);
            }}
            allowClear
            prefix={<SearchOutlined className="text-text-muted" />}
            className="w-full sm:w-80"
          />
          <span className="text-xs text-text-secondary" aria-live="polite">
            Tổng số: <strong className="text-text-main font-semibold tabular-nums">{total}</strong> phiếu
          </span>
        </div>
        <div className="flex w-full flex-col gap-2 md:w-auto md:flex-row md:flex-wrap md:items-center">
          {canCreate && (
            <Button
              type="primary"
              leftIcon={<PlusOutlined />}
              className="w-full md:order-2 md:w-auto"
              onClick={() => navigate('/inspections/create')}
            >
              Tạo phiếu nhập kho
            </Button>
          )}
          <div className="flex flex-wrap items-center gap-2 md:order-1">
            <Button
              variant="outline"
              leftIcon={<ReloadOutlined />}
              loading={isFetching}
              disabled={waitingForSearch}
              className="flex-1 md:flex-none"
              onClick={() => void refetch()}
            >
              Làm mới
            </Button>
            <div className="flex-1 md:flex-none [&_button]:w-full md:[&_button]:w-auto">
              <ExcelExportButton url="/goods-inspections" title="Phieu nhap kho" params={filters} disabled={loading || isFetching || isError} />
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-border-divider shadow-xs p-4 md:p-6 space-y-4">
        {/* Status navigation tabs (dạng tabs có underline theo mẫu) */}
        <Tabs
          activeKey={activeTab}
          className="status-tabs-wrap [&_.ant-tabs-nav]:mb-0"
          onChange={handleTabChange}
          items={tabItems}
        />

        {!loading && isError && <Alert type="error" showIcon message="Không tải được danh sách phiếu nhập kho. Hãy làm mới để thử lại." />}
        {isMobile ? (
          loading ? (
            <TableSkeleton
              rows={4}
              columns={3}
              ariaLabel="Đang tải danh sách phiếu nhập kho"
            />
          ) : items.length === 0 ? (
            <div className="py-6">
              <EmptyState
                description={
                  isError
                    ? 'Không có dữ liệu để hiển thị.'
                    : q || status
                      ? 'Không tìm thấy phiếu nhập kho phù hợp.'
                      : 'Chưa có phiếu nhập kho nào.'
                }
              />
            </div>
          ) : (
            <div className="space-y-3">
              {items.map((record) => {
                const statusInfo = getInspectionDisplayStatus(record);
                const receiptId = record.receiptId ?? record.goodsReceiptId;
                return (
                  <article
                    key={record._id}
                    className="rounded-lg border border-border-divider bg-bg-card p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 space-y-0.5">
                        <Link
                          to={`/inspections/${record._id}`}
                          className="block font-mono text-(length:--font-size-md) font-semibold text-brand hover:underline break-all"
                        >
                          {record.receiptCode || record.documentNo || '—'}
                        </Link>
                        {record.receiptCode && record.documentNo && (
                          <div className="font-mono text-(length:--font-size-sm) text-text-secondary break-all">
                            {record.documentNo}
                          </div>
                        )}
                      </div>
                      <Tag color={statusInfo.color} className="m-0 text-(length:--font-size-sm) text-text-main!">
                        {statusInfo.label}
                      </Tag>
                    </div>
                    <dl className="m-0 grid grid-cols-2 gap-x-4 gap-y-2 text-(length:--font-size-sm)">
                      <div className="min-w-0">
                        <dt className="text-text-secondary">Đơn mua hàng</dt>
                        <dd className="m-0 font-medium text-text-main break-words">
                          {record.header?.purchaseOrderId || '—'}
                        </dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="text-text-secondary">Thời điểm nhận</dt>
                        <dd className="m-0 tabular-nums text-text-main">
                          {formatDateTime(record.header?.arrivedAt || record.createdAt)}
                        </dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="text-text-secondary">Người giao</dt>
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
                    <div className="flex flex-wrap items-center gap-2 border-t border-border-divider pt-3">
                      <Button
                        variant="outline"
                        leftIcon={<EyeOutlined />}
                        className="flex-1"
                        onClick={() => record._id && navigate(`/inspections/${record._id}`)}
                      >
                        Xem chi tiết
                      </Button>
                      {receiptId && (
                        <Button
                          variant="outline"
                          leftIcon={<FileTextOutlined />}
                          className="flex-1"
                          onClick={() => navigate(`/receipts/${encodeURIComponent(receiptId)}?kind=PURCHASE`)}
                        >
                          Phiếu nhập
                        </Button>
                      )}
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
                    onChange={(p) => setPage(p)}
                    showSizeChanger={false}
                  />
                </div>
              )}
            </div>
          )
        ) : (
          <Table<InspectionDocument>
            columns={columns}
            dataSource={items}
            rowKey={(record) => record?._id || ''}
            loading={isFetching && items.length > 0}
            scroll={{ x: 'max-content' }}
            pagination={{
              current: page,
              pageSize: 10,
              total,
              onChange: (p) => setPage(p),
              showSizeChanger: false,
            }}
            locale={{
              emptyText: loading ? (
                <TableSkeleton
                  rows={5}
                  columns={7}
                  ariaLabel="Đang tải danh sách phiếu nhập kho"
                />
              ) : (
                <div className="py-6">
                  <EmptyState
                    description={
                      isError
                        ? 'Không có dữ liệu để hiển thị.'
                        : q || status
                          ? 'Không tìm thấy phiếu nhập kho phù hợp.'
                          : 'Chưa có phiếu nhập kho nào.'
                    }
                  />
                </div>
              ),
            }}
          />
        )}
      </div>
    </PageContainer>
  );
};
