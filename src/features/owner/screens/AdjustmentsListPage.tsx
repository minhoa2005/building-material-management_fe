import React, { useState, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ExclamationCircleOutlined,
  RightOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import { Button, Card, Input, Table, Tabs } from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import { ownerStore } from '../ownerStore';
import type { StockAdjustment } from '../ownerTypes';

export const AdjustmentsListPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [adjustments] = useState<StockAdjustment[]>(() => ownerStore.getAdjustments());
  const [activeTab, setActiveTab] = useState<string>(() => {
    return searchParams.get('status') || 'pending';
  });
  const [searchQuery, setSearchQuery] = useState('');

  const filtered = useMemo(() => {
    return adjustments.filter((a) => {
      if (activeTab !== 'all' && a.status !== activeTab) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const matchCode = a.code.toLowerCase().includes(q);
        const matchSource = a.sourceDoc.toLowerCase().includes(q);
        const matchWh = a.warehouseName.toLowerCase().includes(q);
        if (!matchCode && !matchSource && !matchWh) return false;
      }
      return true;
    });
  }, [adjustments, activeTab, searchQuery]);

  // Aggregate stats
  const stats = useMemo(() => {
    const pendingCount = adjustments.filter((a) => a.status === 'pending').length;
    const totalImpact = adjustments
      .filter((a) => a.status === 'pending')
      .reduce((acc, a) => acc + a.totalImpactValue, 0);
    const appliedCount = adjustments.filter((a) => a.status === 'applied' || a.status === 'approved').length;
    return { pendingCount, totalImpact, appliedCount };
  }, [adjustments]);

  const formatVND = (num: number) => {
    return new Intl.NumberFormat('vi-VN').format(num) + ' đ';
  };

  const columns: ColumnsType<StockAdjustment> = [
    {
      title: 'Mã Phiếu',
      dataIndex: 'code',
      key: 'code',
      width: 170,
      render: (v, r) => (
        <span
          onClick={() => navigate(`/adjustments/${r.id}`)}
          className="font-mono font-bold text-brand hover:underline cursor-pointer"
        >
          {v}
        </span>
      ),
    },
    {
      title: 'Chứng Từ Nguồn',
      dataIndex: 'sourceDoc',
      key: 'sourceDoc',
      width: 180,
      render: (doc, r) => (
        <div>
          <span className="font-mono font-semibold text-text-main">{doc}</span>
          <span className="block text-[11px] text-text-muted">
            {r.sourceDocType === 'stocktake' ? 'Đợt kiểm kê định kỳ' : 'Biên bản hàng lỗi'}
          </span>
        </div>
      ),
    },
    {
      title: 'Kho Áp Dụng',
      dataIndex: 'warehouseName',
      key: 'warehouseName',
      render: (wh) => <span className="font-semibold text-text-main">{wh}</span>,
    },
    {
      title: 'Ngày Tạo',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 140,
      render: (date) => <span className="text-xs text-text-secondary">{date}</span>,
    },
    {
      title: 'Giá Trị Ảnh Hưởng (Sort)',
      dataIndex: 'totalImpactValue',
      key: 'totalImpactValue',
      width: 180,
      sorter: (a, b) => a.totalImpactValue - b.totalImpactValue,
      render: (val: number) => {
        const isNeg = val < 0;
        return (
          <span className={`font-bold font-mono text-sm ${isNeg ? 'text-status-error' : 'text-brand'}`}>
            {formatVND(val)}
          </span>
        );
      },
    },
    {
      title: 'Trạng Thái',
      dataIndex: 'status',
      key: 'status',
      width: 140,
      render: (st: string) => {
        if (st === 'pending') {
          return (
            <span className="px-2 py-0.5 rounded text-xs font-semibold bg-brand-light text-brand">
              Chờ duyệt
            </span>
          );
        }
        if (st === 'approved' || st === 'applied') {
          return (
            <span className="px-2 py-0.5 rounded text-xs font-semibold bg-status-success/10 text-status-success">
              Đã áp dụng
            </span>
          );
        }
        return (
          <span className="px-2 py-0.5 rounded text-xs font-semibold bg-status-error/10 text-status-error">
            Từ chối
          </span>
        );
      },
    },
    {
      title: 'Thao Tác',
      key: 'actions',
      width: 130,
      render: (_, r) => (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate(`/adjustments/${r.id}`)}
          rightIcon={<RightOutlined className="text-[10px]" />}
        >
          {r.status === 'pending' ? 'Duyệt (M-O15)' : 'Xem chi tiết'}
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-4 p-6">
      {/* Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-light px-3 py-1 text-xs font-semibold text-brand">
              M-O14 &bull; UC-77, 78, 80
            </span>
            <span className="text-xs text-text-muted">Phê duyệt điều chỉnh tồn kho</span>
          </div>
          <h1 className="mt-1 text-2xl font-black tracking-tight text-text-main">
            Yêu Cầu Điều Chỉnh Tồn Kho (Adjustments)
          </h1>
          <p className="text-xs text-text-secondary">
            Mặc định mở tab Chờ duyệt. Duyệt đơn sẽ cập nhật số dư kho và sinh biến động thẻ kho tức thì.
          </p>
        </div>
      </div>

      {/* KPI METRIC STRIP */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-xl border border-border-divider bg-white p-3.5 shadow-xs">
          <span className="text-[11px] font-semibold text-text-muted uppercase">Phiếu điều chỉnh chờ duyệt</span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-black text-brand">{stats.pendingCount}</span>
            <span className="text-xs text-text-muted">phiếu kiểm kê / hàng hỏng</span>
          </div>
        </div>

        <div className="rounded-xl border border-border-divider bg-white p-3.5 shadow-xs">
          <span className="text-[11px] font-semibold text-status-error uppercase flex items-center gap-1">
            <ExclamationCircleOutlined /> Tổng tác động tài chính chờ duyệt
          </span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-xl font-black text-status-error">{formatVND(stats.totalImpact)}</span>
          </div>
          <span className="text-[11px] text-text-muted">Cần Store Owner chọn tài khoản chi phí</span>
        </div>

        <div className="rounded-xl border border-border-divider bg-white p-3.5 shadow-xs">
          <span className="text-[11px] font-semibold text-text-muted uppercase">Đã áp dụng vào thẻ kho</span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-black text-text-main">{stats.appliedCount}</span>
            <span className="text-xs text-text-muted">phiếu hoàn tất</span>
          </div>
        </div>
      </div>

      <Card className="border-border-divider p-0 overflow-hidden">
        <div className="p-3 border-b border-border-divider flex items-center justify-between">
          <div className="max-w-xs w-full">
            <Input
              placeholder="Tìm mã phiếu hoặc chứng từ nguồn..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              prefix={<SearchOutlined className="text-text-muted" />}
              allowClear
            />
          </div>
        </div>

        <div className="px-4 pt-2 border-b border-border-divider">
          <Tabs
            activeKey={activeTab}
            onChange={(k) => setActiveTab(k)}
            items={[
              { key: 'pending', label: `Chờ duyệt (${stats.pendingCount})` },
              { key: 'applied', label: 'Đã áp dụng' },
              { key: 'rejected', label: 'Đã từ chối' },
              { key: 'all', label: 'Tất cả' },
            ]}
          />
        </div>

        <Table<StockAdjustment>
          columns={columns}
          dataSource={filtered}
          rowKey="id"
          pagination={false}
        />
      </Card>
    </div>
  );
};
