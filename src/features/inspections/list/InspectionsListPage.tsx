import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { EyeOutlined, PlusOutlined, ReloadOutlined } from '@ant-design/icons';
import { Button, Card, PageHeader, Table, Tag } from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import { InboundProcessBar } from '@shared/components';
import { useHasPermission } from '@shared/hooks';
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

  const { data, isLoading, refetch } = useGetInspectionsQuery({
    page,
    limit: 10,
    status,
  });

  const total = data?.data?.total || 0;

  const filteredItems = React.useMemo(() => {
    const rawItems = (data?.data?.items ?? []).filter(Boolean);
    if (!searchTerm.trim()) return rawItems;
    const q = searchTerm.toLowerCase();
    return rawItems.filter(
      (item) =>
        item.documentNo?.toLowerCase().includes(q) ||
        item.header?.deliveryReference?.toLowerCase().includes(q) ||
        item.header?.delivererName?.toLowerCase().includes(q)
    );
  }, [data?.data?.items, searchTerm]);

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
      title: 'Mã biên bản',
      dataIndex: 'documentNo',
      key: 'documentNo',
      render: (docNo: string, record) => (
        <button
          type="button"
          onClick={() => record?._id && navigate(`/inspections/${record._id}`)}
          className="font-mono font-semibold text-slate-900 hover:text-brand hover:underline cursor-pointer text-left"
        >
          {docNo || record?.documentNo || '—'}
        </button>
      ),
    },
    {
      title: 'Đơn mua hàng',
      key: 'po',
      render: (_, record) => (
        <span className="font-mono text-xs text-slate-700">
          {record?.header?.purchaseOrderId || '—'}
        </span>
      ),
    },
    {
      title: 'Thời điểm nhận',
      key: 'arrivedAt',
      render: (_, record) => (
        <span className="tabular-nums text-xs text-slate-600">
          {formatDateTime(record?.header?.arrivedAt || record?.createdAt)}
        </span>
      ),
    },
    {
      title: 'Người giao hàng',
      key: 'deliverer',
      render: (_, record) => (
        <span className="text-xs font-medium text-slate-800">
          {record?.header?.delivererName || '—'}
        </span>
      ),
    },
    {
      title: 'Số phiếu giao',
      key: 'deliveryReference',
      render: (_, record) => (
        <span className="font-mono text-xs text-slate-600">
          {record?.header?.deliveryReference || '—'}
        </span>
      ),
    },
    {
      title: 'Trạng thái',
      dataIndex: 'workflowStatus',
      key: 'workflowStatus',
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
        return <Tag color={color}>{label}</Tag>;
      },
    },
    {
      title: 'Phiếu nhập liên kết',
      key: 'gr',
      render: (_, record) =>
        record?.goodsReceiptId ? (
          <Button
            size="small"
            variant="outline"
            onClick={() => navigate(`/receipts/${encodeURIComponent(record.goodsReceiptId!)}?kind=PURCHASE`)}
          >
            Mở phiếu nhập
          </Button>
        ) : (
          <span className="text-xs text-slate-400">—</span>
        ),
    },
    {
      title: 'Thao tác',
      key: 'action',
      align: 'center',
      render: (_, record) => (
        <Button
          size="small"
          leftIcon={<EyeOutlined />}
          onClick={() => record?._id && navigate(`/inspections/${record._id}`)}
        >
          Chi tiết
        </Button>
      ),
    },
  ];

  return (
    <div className="w-full min-w-0 space-y-4 p-6">
      <InboundProcessBar activeKeyOverride="inspections" />

      <PageHeader
        title="Tiếp nhận & kiểm hàng"
        extra={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              leftIcon={<ReloadOutlined />}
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
                Tiếp nhận hàng
              </Button>
            )}
          </div>
        }
      />

      <Card className="rounded-lg border border-slate-200 bg-white p-4 space-y-4">
        {/* Bộ lọc và Tìm kiếm */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              placeholder="Tìm theo số phiếu, người giao..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-64 rounded border border-slate-300 px-3 py-1.5 text-xs text-slate-800 focus:border-brand focus:outline-hidden"
            />
            <div className="flex items-center gap-1 rounded border border-slate-200 bg-slate-50 p-0.5 text-xs">
              {[
                { label: 'Tất cả', val: undefined },
                { label: 'Bản nháp', val: 'DRAFT' },
                { label: 'Đã chốt kiểm', val: 'CONFIRMED' },
                { label: 'Đã hủy', val: 'CANCELLED' },
              ].map((tab) => (
                <button
                  key={tab.label}
                  type="button"
                  onClick={() => {
                    setStatus(tab.val);
                    setPage(1);
                  }}
                  className={`rounded px-2.5 py-1 font-medium transition-colors ${
                    status === tab.val
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
          <span className="text-xs text-slate-500">Tổng số: {total} biên bản</span>
        </div>

        <Table<InspectionDocument>
          columns={columns}
          dataSource={filteredItems}
          rowKey={(record) => record?._id || ''}
          loading={isLoading}
          pagination={{
            current: page,
            pageSize: 10,
            total,
            onChange: (p) => setPage(p),
          }}
          locale={{
            emptyText: (
              <div className="py-8 text-center text-sm text-slate-500">
                Chưa có biên bản tiếp nhận & kiểm hàng nào.
              </div>
            ),
          }}
        />
      </Card>
    </div>
  );
};
