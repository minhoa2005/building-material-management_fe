import React, { useState, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ExclamationCircleOutlined,
  RightOutlined,
  WarningOutlined,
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
  message,
} from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import { ownerStore } from '../ownerStore';
import type { ReplenishmentOrder } from '../ownerTypes';

export const ReplenishmentsListPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [replenishments, setReplenishments] = useState<ReplenishmentOrder[]>(() =>
    ownerStore.getReplenishments(),
  );
  const [activeTab, setActiveTab] = useState<string>(() => {
    return searchParams.get('status') || 'pending';
  });
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [warehouseFilter, setWarehouseFilter] = useState('all');
  const [overdueOnly, setOverdueOnly] = useState(false);

  // Advanced Search Drawer state
  const [advancedSearchOpen, setAdvancedSearchOpen] = useState(false);
  const [draftWarehouse, setDraftWarehouse] = useState('all');
  const [draftOverdueOnly, setDraftOverdueOnly] = useState(false);

  const activeAdvancedCount = useMemo(() => {
    let count = 0;
    if (warehouseFilter !== 'all') count++;
    if (overdueOnly) count++;
    return count;
  }, [warehouseFilter, overdueOnly]);

  const hasActiveFilters = Boolean(searchQuery.trim()) || activeAdvancedCount > 0;

  const handleOpenAdvancedSearch = () => {
    setDraftWarehouse(warehouseFilter);
    setDraftOverdueOnly(overdueOnly);
    setAdvancedSearchOpen(true);
  };

  const handleApplyAdvancedSearch = () => {
    setWarehouseFilter(draftWarehouse);
    setOverdueOnly(draftOverdueOnly);
    setAdvancedSearchOpen(false);
  };

  const clearAllFilters = () => {
    setSearchQuery('');
    setWarehouseFilter('all');
    setOverdueOnly(false);
    setDraftWarehouse('all');
    setDraftOverdueOnly(false);
  };

  const clearAdvancedFilters = () => {
    setWarehouseFilter('all');
    setOverdueOnly(false);
    setDraftWarehouse('all');
    setDraftOverdueOnly(false);
  };

  const filtered = useMemo(() => {
    return replenishments.filter((r) => {
      if (activeTab !== 'all' && r.status !== activeTab) return false;
      if (warehouseFilter !== 'all' && !r.warehouseName.includes(warehouseFilter)) return false;
      if (overdueOnly && (r.status !== 'pending' || r.daysPending <= 2)) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const matchCode = r.code.toLowerCase().includes(q);
        const matchItems = r.items.some(
          (i) => i.productSku.toLowerCase().includes(q) || i.productName.toLowerCase().includes(q),
        );
        if (!matchCode && !matchItems) return false;
      }
      return true;
    });
  }, [replenishments, activeTab, warehouseFilter, overdueOnly, searchQuery]);

  // Aggregate stats
  const stats = useMemo(() => {
    const pendingCount = replenishments.filter((r) => r.status === 'pending').length;
    const overdueCount = replenishments.filter((r) => r.status === 'pending' && r.daysPending > 2).length;
    const pendingItemsCount = replenishments
      .filter((r) => r.status === 'pending')
      .reduce((acc, r) => acc + r.items.length, 0);
    return { pendingCount, overdueCount, pendingItemsCount };
  }, [replenishments]);

  const handleBatchApprove = () => {
    if (selectedRowKeys.length === 0) return;
    selectedRowKeys.forEach((key) => {
      ownerStore.approveReplenishment(String(key), 'Duyệt hàng loạt bởi Store Owner');
    });
    setReplenishments(ownerStore.getReplenishments());
    setSelectedRowKeys([]);
    message.success(`Đã duyệt thành công ${selectedRowKeys.length} yêu cầu bổ sung hàng!`);
  };

  const columns: ColumnsType<ReplenishmentOrder> = [
    {
      title: 'Mã Yêu Cầu',
      dataIndex: 'code',
      key: 'code',
      width: 170,
      render: (code: string, record) => (
        <span
          onClick={() => navigate(`/replenishments/${record.id}`)}
          className="font-mono font-bold text-brand hover:underline cursor-pointer"
        >
          {code}
        </span>
      ),
    },
    {
      title: 'Kho Yêu Cầu',
      dataIndex: 'warehouseName',
      key: 'warehouseName',
      render: (wh) => <span className="font-semibold text-text-main">{wh}</span>,
    },
    {
      title: 'Thời Điểm Tạo',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 150,
      render: (date) => <span className="text-xs text-text-secondary">{date}</span>,
    },
    {
      title: 'Số Ngày Chờ Duyệt',
      dataIndex: 'daysPending',
      key: 'daysPending',
      width: 170,
      render: (days: number, record) => {
        if (record.status !== 'pending') return <span className="text-text-muted">—</span>;
        const isOverdue = days > 2;
        return (
          <span
            className={
              isOverdue
                ? 'font-bold text-status-error flex items-center gap-1.5'
                : 'font-medium text-text-main'
            }
          >
            {isOverdue && <WarningOutlined />}
            {days} ngày {isOverdue && '(Quá hạn 48h)'}
          </span>
        );
      },
    },
    {
      title: 'Chi Tiết Mặt Hàng',
      key: 'itemsCount',
      render: (_, r) => (
        <div className="text-xs space-y-0.5">
          <span className="font-bold text-brand">{r.items.length} SKU gạch</span>
          <div className="text-[11px] text-text-muted truncate max-w-xs">
            {r.items.map((i) => i.productSku).join(', ')}
          </div>
        </div>
      ),
    },
    {
      title: 'Người Tạo',
      dataIndex: 'createdBy',
      key: 'createdBy',
      width: 160,
    },
    {
      title: 'Trạng Thái',
      dataIndex: 'status',
      key: 'status',
      width: 130,
      render: (st: string) => {
        if (st === 'pending') {
          return (
            <span className="px-2 py-0.5 rounded text-xs font-semibold bg-brand-light text-brand">
              Chờ duyệt
            </span>
          );
        }
        if (st === 'approved') {
          return (
            <span className="px-2 py-0.5 rounded text-xs font-semibold bg-status-success/10 text-status-success">
              Đã duyệt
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
      render: (_, record) => (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate(`/replenishments/${record.id}`)}
          rightIcon={<RightOutlined className="text-[10px]" />}
        >
          {record.status === 'pending' ? 'Duyệt' : 'Xem chi tiết'}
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
              Bổ sung hàng tồn kho
            </span>
            <span className="text-xs text-text-muted">Phê duyệt độc quyền của Store Owner</span>
          </div>
          <h1 className="mt-1 text-2xl font-black tracking-tight text-text-main">
            Yêu Cầu Bổ Sung Hàng (Replenishment)
          </h1>
          <p className="text-xs text-text-secondary">
            Mặc định mở tab Chờ duyệt. Duyệt đơn sẽ chuyển tiếp sang Kế toán để lập PO đặt mua nhà cung cấp.
          </p>
        </div>

        {activeTab === 'pending' && selectedRowKeys.length > 0 && (
          <Button variant="primary" onClick={handleBatchApprove}>
            Duyệt hàng loạt ({selectedRowKeys.length} yêu cầu)
          </Button>
        )}
      </div>

      {/* KPI METRIC STRIP */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-xl border border-border-divider bg-white p-3.5 shadow-xs">
          <span className="text-[11px] font-semibold text-text-muted uppercase">Yêu cầu chờ duyệt</span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-black text-brand">{stats.pendingCount}</span>
            <span className="text-xs text-text-muted">phiếu ({stats.pendingItemsCount} dòng SKU gạch)</span>
          </div>
        </div>

        <div className="rounded-xl border border-border-divider bg-white p-3.5 shadow-xs">
          <span className="text-[11px] font-semibold text-status-error uppercase flex items-center gap-1">
            <ExclamationCircleOutlined /> Quá hạn cảnh báo 48h
          </span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-black text-status-error">{stats.overdueCount}</span>
            <span className="text-xs text-text-muted">phiếu cần xử lý gấp</span>
          </div>
        </div>

        <div className="rounded-xl border border-border-divider bg-white p-3.5 shadow-xs">
          <span className="text-[11px] font-semibold text-text-muted uppercase">Quy trình luân chuyển</span>
          <div className="mt-1 text-xs font-semibold text-text-main">Kho gửi &rarr; Chủ CH duyệt &rarr; Lập PO</div>
          <span className="text-[11px] text-text-muted">Đảm bảo không đứt hàng gạch chủ lực</span>
        </div>
      </div>

      {/* Filter and Table Card */}
      <Card className="border-border-divider p-0 overflow-hidden">
        <div className="p-3 border-b border-border-divider flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="text-xs text-text-muted whitespace-nowrap">
              Tìm thấy <strong className="text-brand font-bold">{filtered.length}</strong> / {replenishments.length} phiếu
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
                placeholder="Tìm mã phiếu hoặc SKU gạch..."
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
            {warehouseFilter !== 'all' && (
              <Tag
                closable
                onClose={() => setWarehouseFilter('all')}
                className="rounded-full bg-bg-brand-soft border-border-brand text-brand text-[11px] px-2.5 py-0.5"
              >
                Kho: {warehouseFilter}
              </Tag>
            )}
            {overdueOnly && (
              <Tag
                closable
                onClose={() => setOverdueOnly(false)}
                className="rounded-full bg-status-error/10 border-status-error/30 text-status-error text-[11px] px-2.5 py-0.5 font-semibold"
              >
                Quá hạn 48h ({stats.overdueCount} phiếu)
              </Tag>
            )}
          </div>
        )}

        <div className="px-4 pt-2 border-b border-border-divider">
          <Tabs
            activeKey={activeTab}
            onChange={(key) => setActiveTab(key)}
            items={[
              { key: 'pending', label: `Chờ duyệt (${stats.pendingCount})` },
              { key: 'approved', label: 'Đã phê duyệt' },
              { key: 'rejected', label: 'Đã từ chối' },
              { key: 'all', label: 'Tất cả' },
            ]}
          />
        </div>

        <Table<ReplenishmentOrder>
          columns={columns}
          dataSource={filtered}
          rowKey="id"
          rowSelection={
            activeTab === 'pending'
              ? {
                  selectedRowKeys,
                  onChange: (keys) => setSelectedRowKeys(keys),
                }
              : undefined
          }
          pagination={false}
        />
      </Card>

      {/* Advanced Search Drawer */}
      <AdvancedSearchDrawer
        open={advancedSearchOpen}
        onClose={() => setAdvancedSearchOpen(false)}
        onApply={handleApplyAdvancedSearch}
        onReset={clearAdvancedFilters}
        title="Tìm kiếm nâng cao Phiếu bổ sung"
        width={400}
      >
        <div className="flex flex-col gap-4">
          <div>
            <label className="block mb-1.5 text-xs font-semibold text-text-muted">
              Kho yêu cầu bổ sung
            </label>
            <Select
              value={draftWarehouse}
              onChange={(v) => setDraftWarehouse(v as string)}
              options={[
                { value: 'all', label: 'Tất cả các kho' },
                { value: 'Hà Nội', label: 'Kho Hà Nội' },
                { value: 'Đông Anh', label: 'Kho Đông Anh' },
              ]}
              className="w-full !h-10"
            />
          </div>

          <div className="pt-2 border-t border-border-divider">
            <label className="block mb-2 text-xs font-semibold text-text-muted">
              Cảnh báo tiến độ
            </label>
            <div className="rounded-lg border border-border-divider bg-bg-neutral/40 p-3">
              <Checkbox
                checked={draftOverdueOnly}
                onChange={(e) => setDraftOverdueOnly(e.target.checked)}
              >
                <span className="text-xs font-semibold text-status-error flex items-center gap-1.5">
                  <WarningOutlined /> Chỉ hiện phiếu chờ duyệt quá hạn 48h ({stats.overdueCount} phiếu)
                </span>
              </Checkbox>
            </div>
          </div>
        </div>
      </AdvancedSearchDrawer>
    </div>
  );
};
