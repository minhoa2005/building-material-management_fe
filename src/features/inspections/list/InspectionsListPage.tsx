import { ExcelExportButton } from '@shared/components/ExcelExportButton';
import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { EyeOutlined, FileTextOutlined, PlusOutlined, ReloadOutlined, SearchOutlined } from '@ant-design/icons';
import { Button, Input, PageContainer, PageHeader, Table, TableSkeleton, Tabs, Tag } from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import { useHasPermission } from '@shared/hooks';
import { useDebounce } from '@shared/hooks/useDebounce';
import {
  useGetInspectionsQuery,
  type InspectionDocument,
} from '../api/inspectionsApi';

export const InspectionsListPage: React.FC = () => {
  const navigate = useNavigate();
  const canCreate = useHasPermission('goods_receipt_inspection:create');
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<string | undefined>(undefined);
  const [searchTerm, setSearchTerm] = useState('');
  const debouncedSearchTerm = useDebounce(searchTerm.trim(), 300);
  const effectiveSearchTerm = searchTerm.trim() ? debouncedSearchTerm : '';

  const { data, isLoading, isFetching, refetch } = useGetInspectionsQuery({
    page,
    limit: 10,
    status,
  });

  const total = data?.data?.total || 0;

  const filteredItems = React.useMemo(() => {
    const rawItems = (data?.data?.items ?? []).filter(Boolean);
    if (!effectiveSearchTerm) return rawItems;
    const q = effectiveSearchTerm.toLowerCase();
    return rawItems.filter(
      (item) =>
        item.documentNo?.toLowerCase().includes(q) ||
        item.header?.deliveryReference?.toLowerCase().includes(q) ||
        item.header?.delivererName?.toLowerCase().includes(q)
    );
  }, [data?.data?.items, effectiveSearchTerm]);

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
      <ExcelExportButton url="/goods-inspections" title="Kiem hang" params={{ limit: 10, status }} filterRows={rows => rows.filter(r => !effectiveSearchTerm || [r.documentNo, (r.header as Record<string, unknown>)?.deliveryReference, (r.header as Record<string, unknown>)?.delivererName].some(v => String(v || "").toLowerCase().includes(effectiveSearchTerm.toLowerCase())))} disabled={isLoading || isFetching} />

      {/* Thanh tìm kiếm và hành động (không nền trắng) */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-4">
          <Input
            placeholder="Tìm theo số phiếu, người giao..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            allowClear
            prefix={<SearchOutlined className="text-text-muted" />}
            className="w-72"
          />
          <span className="text-xs text-text-secondary">
            Tổng số: <strong className="text-text-main font-semibold">{total}</strong> phiếu
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            leftIcon={<ReloadOutlined />}
            loading={isFetching}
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
        </div>
      </div>

      <div className="bg-white rounded-xl border border-border-divider shadow-xs p-6 space-y-4">
        {/* Status navigation tabs (dạng tabs có underline theo mẫu) */}
        <Tabs
          activeKey={status ?? 'ALL'}
          className="[&_.ant-tabs-nav]:mb-0"
          onChange={(key) => {
            setStatus(key === 'ALL' ? undefined : key);
            setPage(1);
          }}
          items={[
            { key: 'ALL', label: 'Tất cả' },
            { key: 'DRAFT', label: 'Bản nháp' },
            { key: 'CONFIRMED', label: 'Đã chốt kiểm' },
            { key: 'CANCELLED', label: 'Đã hủy' },
          ]}
        />

        <Table<InspectionDocument>
          columns={columns}
          dataSource={filteredItems}
          rowKey={(record) => record?._id || ''}
          loading={isFetching && filteredItems.length > 0}
          scroll={{ x: 1040 }}
          pagination={{
            current: page,
            pageSize: 10,
            total,
            onChange: (p) => setPage(p),
            showSizeChanger: false,
          }}
          locale={{
            emptyText: isLoading ? (
              <TableSkeleton
                rows={5}
                columns={7}
                ariaLabel="Đang tải danh sách phiếu kiểm hàng"
              />
            ) : (
              <div className="py-8 text-center text-sm text-text-secondary">
                Chưa có phiếu kiểm hàng nào.
              </div>
            ),
          }}
        />
      </div>
    </PageContainer>
  );
};
