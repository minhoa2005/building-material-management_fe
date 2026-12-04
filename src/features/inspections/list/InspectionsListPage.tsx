import { ExcelExportButton } from '@shared/components/ExcelExportButton';
import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { EyeOutlined, FileTextOutlined, PlusOutlined, ReloadOutlined, SearchOutlined } from '@ant-design/icons';
import { Alert, Button, EmptyState, Input, PageContainer, PageHeader, Table, TableSkeleton, Tabs, Tag } from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import { useHasPermission, useStatusTabParam, type StatusTabDefinition } from '@shared/hooks';
import { useDebounce } from '@shared/hooks/useDebounce';
import {
  useGetInspectionsQuery,
} from '../api/inspectionsApi';
import type { InspectionDocument } from '@shared/types/inspections/inspection.types';

const INSPECTION_STATUS_TABS: readonly StatusTabDefinition[] = [
  { key: 'all', label: 'Tất cả' },
  { key: 'confirmed', label: 'Đã chốt kiểm', status: 'CONFIRMED' },
  { key: 'cancelled', label: 'Đã hủy', status: 'CANCELLED' },
  { key: 'draft', label: 'Bản nháp', status: 'DRAFT' },
];

export const InspectionsListPage: React.FC = () => {
  const navigate = useNavigate();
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
      render: (docNo: string, record) => (
        <Link
          to={`/inspections/${record._id}`}
          className="whitespace-nowrap font-mono text-(length:--font-size-md) font-semibold text-brand hover:underline text-left"
        >
          {docNo || record?.documentNo || '—'}
        </Link>
      ),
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
      title: 'Số phiếu giao',
      key: 'deliveryReference',
      width: 140,
      render: (_, record) => (
        <span className="text-(length:--font-size-md) break-words text-text-main">
          {record?.header?.deliveryReference || '—'}
        </span>
      ),
    },
    {
      title: 'Trạng thái',
      dataIndex: 'workflowStatus',
      key: 'workflowStatus',
      width: 130,
      render: (st: string) => {
        let label = '—';
        let color: 'success' | 'warning' | 'error' | 'default' = 'default';
        if (st === 'CONFIRMED' || st === 'COMPLETED') {
          label = 'Đã chốt kiểm';
          color = 'success';
        } else if (st === 'DRAFT') {
          label = 'Bản nháp';
          color = 'warning';
        } else if (st === 'CANCELLED') {
          label = 'Đã hủy';
          color = 'error';
        }
        return <Tag color={color} className="text-(length:--font-size-sm) text-text-main!">{label}</Tag>;
      },
    },
    {
      title: 'Phiếu nhập',
      key: 'gr',
      width: 140,
      render: (_, record) =>
        record?.goodsReceiptId ? (
          <Button
            size="small"
            variant="outline"
            leftIcon={<FileTextOutlined />}
            onClick={() => navigate(`/receipts/${encodeURIComponent(record.goodsReceiptId!)}?kind=PURCHASE`)}
          >
            Phiếu nhập
          </Button>
        ) : (
          <span className="text-(length:--font-size-sm) text-text-secondary">—</span>
        ),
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
      <PageHeader title="Kiểm hàng" />

      {/* Thanh tìm kiếm và hành động (không nền trắng) */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-4">
          <Input
            placeholder="Tìm theo số phiếu, người giao..."
            aria-label="Tìm phiếu kiểm hàng"
            value={searchTerm}
            maxLength={100}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setPage(1);
            }}
            allowClear
            prefix={<SearchOutlined className="text-text-muted" />}
            className="w-72"
          />
          <span className="text-xs text-text-secondary" aria-live="polite">
            Tổng số: <strong className="text-text-main font-semibold">{total}</strong> phiếu
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            leftIcon={<ReloadOutlined />}
            loading={isFetching}
            disabled={waitingForSearch}
            onClick={() => void refetch()}
          >
            Làm mới
          </Button>
          {canCreate && (
            <Button
              type="primary"
              leftIcon={<PlusOutlined />}
              onClick={() => navigate('/inspections/create')}
            >
              Kiểm hàng
            </Button>
          )}
          <ExcelExportButton url="/goods-inspections" title="Kiem hang" params={filters} disabled={loading || isFetching || isError} />
        </div>
      </div>

      <div className="bg-white rounded-xl border border-border-divider shadow-xs p-6 space-y-4">
        {/* Status navigation tabs (dạng tabs có underline theo mẫu) */}
        <Tabs
          activeKey={activeTab}
          className="[&_.ant-tabs-nav]:mb-0"
          onChange={handleTabChange}
          items={tabItems}
        />

        {!loading && isError && <Alert type="error" showIcon message="Không tải được danh sách phiếu kiểm hàng. Hãy làm mới để thử lại." />}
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
                ariaLabel="Đang tải danh sách phiếu kiểm hàng"
              />
            ) : (
              <div className="py-6">
                <EmptyState
                  description={
                    isError
                      ? 'Không có dữ liệu để hiển thị.'
                      : q || status
                        ? 'Không tìm thấy phiếu kiểm phù hợp.'
                        : 'Chưa có phiếu kiểm hàng nào.'
                  }
                />
              </div>
            ),
          }}
        />
      </div>
    </PageContainer>
  );
};
