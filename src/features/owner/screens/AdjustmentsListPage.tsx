import React, { useState, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ExclamationCircleOutlined,
  RightOutlined,
} from '@ant-design/icons';
import {
  AdvancedSearchDrawer,
  Button,
  Card,
  Checkbox,
  SearchFilterInput,
  Select,
  Table,
  Tabs,
  Tag,
} from '@shared/ui';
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
  const [selectedWarehouse, setSelectedWarehouse] = useState('all');
  const [lossOnly, setLossOnly] = useState(false);

  // Advanced Search Drawer state
  const [advancedSearchOpen, setAdvancedSearchOpen] = useState(false);
  const [draftWarehouse, setDraftWarehouse] = useState('all');
  const [draftLossOnly, setDraftLossOnly] = useState(false);

  const warehouseOptions = useMemo(() => {
    return Array.from(new Set(adjustments.map((a) => a.warehouseName)));
  }, [adjustments]);

  const activeAdvancedCount = useMemo(() => {
    let count = 0;
    if (selectedWarehouse !== 'all') count++;
    if (lossOnly) count++;
    return count;
  }, [selectedWarehouse, lossOnly]);

  const hasActiveFilters = Boolean(searchQuery.trim()) || activeAdvancedCount > 0;

  const handleOpenAdvancedSearch = () => {
    setDraftWarehouse(selectedWarehouse);
    setDraftLossOnly(lossOnly);
    setAdvancedSearchOpen(true);
  };

  const handleApplyAdvancedSearch = () => {
    setSelectedWarehouse(draftWarehouse);
    setLossOnly(draftLossOnly);
    setAdvancedSearchOpen(false);
  };

  const clearAllFilters = () => {
    setSearchQuery('');
    setSelectedWarehouse('all');
    setLossOnly(false);
    setDraftWarehouse('all');
    setDraftLossOnly(false);
  };

  const clearAdvancedFilters = () => {
    setSelectedWarehouse('all');
    setLossOnly(false);
    setDraftWarehouse('all');
    setDraftLossOnly(false);
  };

  const filtered = useMemo(() => {
    return adjustments.filter((a) => {
      if (activeTab !== 'all' && a.status !== activeTab) return false;
      if (selectedWarehouse !== 'all' && a.warehouseName !== selectedWarehouse) return false;
      if (lossOnly && a.totalImpactValue >= 0) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const matchCode = a.code.toLowerCase().includes(q);
        const matchSource = a.sourceDoc.toLowerCase().includes(q);
        const matchWh = a.warehouseName.toLowerCase().includes(q);
        if (!matchCode && !matchSource && !matchWh) return false;
      }
      return true;
    });
  }, [adjustments, activeTab, selectedWarehouse, lossOnly, searchQuery]);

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
          {r.status === 'pending' ? 'Duyệt' : 'Xem chi tiết'}
        </Button>
      ),
    },
  ];

  return (
    <div className="w-full max-w-full space-y-5 px-4 sm:px-6 py-4">
      {/* Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-light px-3 py-1 text-xs font-semibold text-brand">
              Điều chỉnh tồn kho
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
        <div className="p-3 border-b border-border-divider flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="text-xs text-text-muted whitespace-nowrap">
              Tìm thấy <strong className="text-brand font-bold">{filtered.length}</strong> / {adjustments.length} phiếu điều chỉnh
            </span>
            {hasActiveFilters && (
              <Button
                variant="ghost"
                size="sm"
                onClick={clearAllFilters}
                className="text-text-muted hover:text-status-danger text-xs font-medium !px-2"
              >
                Xoá tất cả bộ lọc
              </Button>
            )}
          </div>

          <div className="flex items-center justify-end">
            <div className="w-full sm:w-[360px]">
              <SearchFilterInput
                placeholder="Tìm mã phiếu hoặc chứng từ nguồn..."
                value={searchQuery}
                onChange={setSearchQuery}
                onOpenFilter={handleOpenAdvancedSearch}
                hasActiveFilter={activeAdvancedCount > 0}
                width="100%"
              />
            </div>
          </div>
        </div>

        {activeAdvancedCount > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 px-4 py-2 border-b border-border-divider/50 bg-bg-neutral/20">
            <span className="text-[11px] font-semibold text-text-muted mr-1">Đang lọc theo:</span>
            {selectedWarehouse !== 'all' && (
              <Tag
                closable
                onClose={() => setSelectedWarehouse('all')}
                className="rounded-full bg-bg-brand-soft border-border-brand text-brand text-[11px] px-2.5 py-0.5"
              >
                Kho: {selectedWarehouse}
              </Tag>
            )}
            {lossOnly && (
              <Tag
                closable
                onClose={() => setLossOnly(false)}
                className="rounded-full bg-status-error/10 border-status-error/30 text-status-error text-[11px] px-2.5 py-0.5 font-semibold"
              >
                Giảm tồn kho (Hao hụt/Hỏng)
              </Tag>
            )}
          </div>
        )}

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

      {/* Advanced Search Drawer */}
      <AdvancedSearchDrawer
        open={advancedSearchOpen}
        onClose={() => setAdvancedSearchOpen(false)}
        onApply={handleApplyAdvancedSearch}
        onReset={clearAdvancedFilters}
        title="Tìm kiếm nâng cao Điều chỉnh kho"
        width={400}
      >
        <div className="flex flex-col gap-4">
          <div>
            <label className="block mb-1.5 text-xs font-semibold text-text-muted">
              Kho phát sinh điều chỉnh
            </label>
            <Select
              value={draftWarehouse}
              onChange={(v) => setDraftWarehouse(v as string)}
              options={[
                { value: 'all', label: 'Tất cả kho hàng' },
                ...warehouseOptions.map((w) => ({ value: w, label: w })),
              ]}
              className="w-full !h-10"
            />
          </div>

          <div className="pt-2 border-t border-border-divider">
            <label className="block mb-2 text-xs font-semibold text-text-muted">
              Loại biến động tài chính
            </label>
            <div className="rounded-lg border border-border-divider bg-bg-neutral/40 p-3">
              <Checkbox
                checked={draftLossOnly}
                onChange={(e) => setDraftLossOnly(e.target.checked)}
              >
                <span className="text-xs font-semibold text-status-error flex items-center gap-1.5">
                  <ExclamationCircleOutlined /> Chỉ hiện phiếu giảm tồn kho (Hao hụt / Vỡ nứt)
                </span>
              </Checkbox>
            </div>
          </div>
        </div>
      </AdvancedSearchDrawer>
    </div>
  );
};
