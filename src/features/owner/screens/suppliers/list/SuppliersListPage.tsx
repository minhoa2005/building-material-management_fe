import React, { useState, useMemo, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircleOutlined,
  CloseCircleOutlined,
  CloseOutlined,
  ExclamationCircleOutlined,
  HistoryOutlined,
  MailOutlined,
  PhoneOutlined,
  PlusOutlined,
  SafetyCertificateOutlined,
  ShopOutlined,
  StopOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import {
  AdvancedSearchDrawer,
  Button,
  Card,
  Checkbox,
  Dialog,
  Drawer,
  Input,
  SearchFilterInput,
  Select,
  Table,
  Tabs,
  Tag,
  message,
} from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import { useCurrentRole } from '@shared/hooks';
import { ownerStore } from '@features/owner/ownerStore';
import { purchaseOrderStore } from '@features/owner/purchaseOrderStore';
import type { SupplierPartner } from '@features/owner/ownerTypes';

export const SuppliersListPage: React.FC = () => {
  const isAccountant = useCurrentRole() === 'accountant';
  const [suppliers, setSuppliers] = useState<SupplierPartner[]>(() => ownerStore.getSuppliers());
  const purchaseOrders = useMemo(() => purchaseOrderStore.getOrders(), []);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [highDefectOnly, setHighDefectOnly] = useState(false);

  // Modal & Drawer states
  const [toggleModalOpen, setToggleModalOpen] = useState(false);
  const [selectedSupplier, setSelectedSupplier] = useState<SupplierPartner | null>(null);
  const [reason, setReason] = useState('');

  const [detailDrawerOpen, setDetailDrawerOpen] = useState(false);
  const [detailSupplier, setDetailSupplier] = useState<SupplierPartner | null>(null);

  // Advanced Search Drawer state
  const [advancedSearchOpen, setAdvancedSearchOpen] = useState(false);
  const [draftStatus, setDraftStatus] = useState('all');
  const [draftHighDefectOnly, setDraftHighDefectOnly] = useState(false);

  const activeAdvancedCount = useMemo(() => {
    let count = 0;
    if (statusFilter !== 'all') count++;
    if (highDefectOnly) count++;
    return count;
  }, [statusFilter, highDefectOnly]);

  const hasActiveFilters = Boolean(searchQuery.trim()) || activeAdvancedCount > 0 || activeTab !== 'all';

  const handleOpenAdvancedSearch = useCallback(() => {
    setDraftStatus(statusFilter);
    setDraftHighDefectOnly(highDefectOnly);
    setAdvancedSearchOpen(true);
  }, [statusFilter, highDefectOnly]);

  const handleApplyAdvancedSearch = useCallback(() => {
    setStatusFilter(draftStatus);
    setHighDefectOnly(draftHighDefectOnly);
    setAdvancedSearchOpen(false);
  }, [draftStatus, draftHighDefectOnly]);

  const clearAllFilters = useCallback(() => {
    setActiveTab('all');
    setSearchQuery('');
    setStatusFilter('all');
    setHighDefectOnly(false);
    setDraftStatus('all');
    setDraftHighDefectOnly(false);
  }, []);

  const clearAdvancedFilters = useCallback(() => {
    setStatusFilter('all');
    setHighDefectOnly(false);
    setDraftStatus('all');
    setDraftHighDefectOnly(false);
  }, []);

  // Aggregate stats
  const stats = useMemo(() => {
    const totalCount = suppliers.length;
    const activeCount = suppliers.filter((s) => s.status === 'active').length;
    const suspendedCount = suppliers.filter((s) => s.status === 'suspended').length;
    const highDefectCount = suppliers.filter((s) => s.defectRate90d > 2.0).length;
    const avgDefect =
      suppliers.length > 0
        ? Math.round((suppliers.reduce((acc, s) => acc + s.defectRate90d, 0) / suppliers.length) * 10) / 10
        : 1.4;
    return { totalCount, activeCount, suspendedCount, highDefectCount, avgDefect };
  }, [suppliers]);

  const filtered = useMemo(() => {
    return suppliers.filter((s) => {
      // Tab filter
      if (activeTab === 'active' && s.status !== 'active') return false;
      if (activeTab === 'suspended' && s.status !== 'suspended') return false;
      if (activeTab === 'high_defect' && s.defectRate90d <= 2.0) return false;

      // Drawer filters
      if (statusFilter !== 'all' && s.status !== statusFilter) return false;
      if (highDefectOnly && s.defectRate90d <= 2.0) return false;

      // Search
      const q = searchQuery.trim().toLowerCase();
      if (!q) return true;
      return (
        s.code.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q) ||
        s.categories.toLowerCase().includes(q) ||
        s.phone.toLowerCase().includes(q)
      );
    });
  }, [suppliers, activeTab, statusFilter, highDefectOnly, searchQuery]);

  const handleOpenToggle = useCallback((sup: SupplierPartner) => {
    setSelectedSupplier(sup);
    setReason(sup.statusReason || '');
    setToggleModalOpen(true);
  }, []);

  const handleConfirmToggle = useCallback(() => {
    if (!selectedSupplier) return;
    if (selectedSupplier.status === 'active' && !reason.trim()) {
      message.error('Vui lòng nhập lý do tạm dừng hợp tác với nhà cung cấp!');
      return;
    }

    ownerStore.toggleSupplierStatus(selectedSupplier.id, reason);
    const updatedList = ownerStore.getSuppliers();
    setSuppliers(updatedList);
    if (detailSupplier && detailSupplier.id === selectedSupplier.id) {
      setDetailSupplier(updatedList.find((s) => s.id === selectedSupplier.id) || null);
    }
    setToggleModalOpen(false);
    message.success(
      `Đã ${selectedSupplier.status === 'active' ? 'ngừng hợp tác với' : 'kích hoạt lại'} ${selectedSupplier.name}`,
    );
  }, [selectedSupplier, reason, detailSupplier]);

  const columns: ColumnsType<SupplierPartner> = useMemo(
    () => [
      {
      title: 'Mã NCC',
      dataIndex: 'code',
      key: 'code',
      width: 120,
      render: (v, record) => (
        <Link
          to={`/suppliers/${record.id}`}
          className="font-mono font-bold text-brand hover:underline"
        >
          {v}
        </Link>
      ),
    },
    {
      title: 'Nhà Cung Cấp & Nhóm Hàng',
      dataIndex: 'name',
      key: 'name',
      render: (name, record) => (
        <div>
          <span
            onClick={() => {
              setDetailSupplier(record);
              setDetailDrawerOpen(true);
            }}
            className="font-bold text-text-main hover:text-brand cursor-pointer text-[13px]"
          >
            {name}
          </span>
          <span className="block text-[11px] text-text-muted mt-0.5">{record.categories}</span>
        </div>
      ),
    },
    {
      title: 'Liên Hệ Đặt Hàng PO',
      key: 'contact',
      width: 220,
      render: (_, r) => (
        <div className="text-xs space-y-0.5">
          <p className="font-medium text-text-main flex items-center gap-1.5">
            <PhoneOutlined className="text-text-muted text-[11px]" /> {r.phone}
          </p>
          <p className="text-text-muted flex items-center gap-1.5 truncate">
            <MailOutlined className="text-text-muted text-[11px]" /> {r.email}
          </p>
        </div>
      ),
    },
    {
      title: 'Số PO Đang Mở',
      key: 'openPurchaseOrders',
      width: 135,
      render: (_, supplier) => (
        <Button
          variant="link"
          size="sm"
          to={`/purchase-orders?supplier=${encodeURIComponent(supplier.id)}`}
          aria-label={`Đơn mua hàng đang mở của ${supplier.name}`}
        >
          <Tag className="rounded-full border-border-brand bg-brand-light text-brand">
            {purchaseOrders.filter((order) =>
              order.supplierId === supplier.id && order.status !== 'completed' && order.status !== 'cancelled',
            ).length}
          </Tag>
        </Button>
      ),
    },
    {
      title: 'Tỉ Lệ Lỗi 90 Ngày',
      dataIndex: 'defectRate90d',
      key: 'defectRate90d',
      width: 180,
      render: (rate: number) => {
        const isHigh = rate > 2.0;
        return (
          <div>
            <span
              className={`inline-flex items-center gap-1 font-bold text-xs ${
                isHigh ? 'text-status-error' : 'text-text-main'
              }`}
            >
              {isHigh && <ExclamationCircleOutlined />}
              {rate}%
            </span>
            <span className="block text-[10px] text-text-muted">
              {isHigh ? 'Vượt ngưỡng an toàn (>2%)' : 'Đạt chuẩn KCS ISO 10545'}
            </span>
          </div>
        );
      },
    },
    {
      title: 'Trạng Thái',
      dataIndex: 'status',
      key: 'status',
      width: 160,
      render: (status: string) => {
        if (status === 'suspended') {
          return (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-status-error/10 border border-status-error/30 text-status-error">
              <CloseCircleOutlined className="text-[10px]" /> Tạm dừng hợp tác
            </span>
          );
        }
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-brand/10 border border-brand/30 text-brand">
            <CheckCircleOutlined className="text-[10px]" /> Đang hợp tác
          </span>
        );
      },
    },
    {
      title: 'Thao Tác',
      key: 'actions',
      width: isAccountant ? 110 : 200,
      render: (_, record) => (
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setDetailSupplier(record);
              setDetailDrawerOpen(true);
            }}
          >
            Chi tiết
          </Button>
          {!isAccountant && (
            <Button
              variant={record.status === 'active' ? 'danger-outline' : 'outline'}
              size="sm"
              onClick={() => handleOpenToggle(record)}
            >
              {record.status === 'active' ? 'Ngừng hợp tác' : 'Kích hoạt lại'}
            </Button>
          )}
        </div>
      ),
    },
  ], [handleOpenToggle, isAccountant, purchaseOrders]);

  return (
    <div className="w-full min-w-0 space-y-6 p-6">
      {/* Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-light px-3 py-1 text-xs font-semibold text-brand">
              <SafetyCertificateOutlined /> Đối Tác Sản Xuất Gạch Ốp Lát
            </span>
            <span className="text-xs text-text-muted">Thông tin đối tác &amp; đơn mua hàng</span>
          </div>
          <h1 className="mt-1 text-2xl font-black tracking-tight text-text-main">
            Danh Sách Nhà Cung Cấp &amp; Đối Tác Sản Xuất
          </h1>
          <p className="text-xs text-text-secondary">
            Quản lý thông tin nhà cung cấp, theo dõi đơn mua hàng đang mở và tình trạng hợp tác.
          </p>
        </div>
        {isAccountant && (
          <Button variant="primary" leftIcon={<PlusOutlined />} to="/suppliers/create">
            Tạo nhà cung cấp
          </Button>
        )}
      </div>

      {/* KPI METRIC STRIP (5 Standard Interactive Cards) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {/* Card 1: Tổng NCC */}
        <div
          onClick={() => setActiveTab('all')}
          className={`cursor-pointer rounded-xl border p-3.5 shadow-xs transition-all ${
            activeTab === 'all'
              ? 'border-brand bg-white ring-2 ring-brand/20'
              : 'border-border-divider bg-white hover:border-brand/40'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-text-muted uppercase">Tổng số NCC</span>
            <ShopOutlined className="text-brand text-sm" />
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-black text-brand">{stats.totalCount}</span>
            <span className="text-xs text-text-muted">nhà máy</span>
          </div>
          <span className="text-[11px] text-text-muted block mt-0.5 truncate">Prime, Viglacera, Taicera...</span>
        </div>

        {/* Card 2: Đang hợp tác */}
        <div
          onClick={() => setActiveTab('active')}
          className={`cursor-pointer rounded-xl border p-3.5 shadow-xs transition-all ${
            activeTab === 'active'
              ? 'border-brand bg-brand/5 ring-2 ring-brand/20'
              : 'border-border-divider bg-white hover:border-brand/40'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-brand uppercase flex items-center gap-1">
              <CheckCircleOutlined /> Đang hợp tác
            </span>
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-black text-brand">{stats.activeCount}</span>
            <span className="text-xs text-text-muted">đối tác PO</span>
          </div>
          <span className="text-[11px] text-text-secondary block mt-0.5 truncate">Được phép phát hành đơn mua</span>
        </div>

        {/* Card 3: Tạm dừng hợp tác */}
        <div
          onClick={() => setActiveTab('suspended')}
          className={`cursor-pointer rounded-xl border p-3.5 shadow-xs transition-all ${
            activeTab === 'suspended'
              ? 'border-status-error bg-status-error/5 ring-2 ring-status-error/20'
              : 'border-border-divider bg-white hover:border-status-error/40'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-status-error uppercase flex items-center gap-1">
              <CloseCircleOutlined /> Tạm dừng
            </span>
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-black text-status-error">{stats.suspendedCount}</span>
            <span className="text-xs text-text-muted">đối tác</span>
          </div>
          <span className="text-[11px] text-status-error font-medium block mt-0.5 truncate">Khóa chức năng tạo PO</span>
        </div>

        {/* Card 4: Tỉ lệ lỗi bình quân */}
        <div className="rounded-xl border border-border-divider bg-white p-3.5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-text-muted uppercase">Tỷ lệ lỗi 90 ngày</span>
            <WarningOutlined className="text-brand text-sm" />
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-black text-brand">{stats.avgDefect}%</span>
            <span className="text-xs text-text-muted">bình quân</span>
          </div>
          <span className="text-[11px] text-text-muted block mt-0.5 truncate">Tiêu chuẩn nứt vỡ, cong vênh</span>
        </div>

        {/* Card 5: Vượt ngưỡng lỗi */}
        <div
          onClick={() => setActiveTab('high_defect')}
          className={`cursor-pointer rounded-xl border p-3.5 shadow-xs transition-all ${
            activeTab === 'high_defect'
              ? 'border-status-error bg-status-error/5 ring-2 ring-status-error/20'
              : 'border-border-divider bg-white hover:border-status-error/40'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-status-error uppercase flex items-center gap-1">
              <WarningOutlined /> Cảnh báo lỗi &gt; 2%
            </span>
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-black text-status-error">{stats.highDefectCount}</span>
            <span className="text-xs text-text-muted">nhà máy</span>
          </div>
          <span className="text-[11px] text-status-error font-medium block mt-0.5 truncate">Áp dụng phạt 5% giá trị</span>
        </div>
      </div>

      {/* Main Table Unified Card */}
      <Card className="border-border-divider p-0 overflow-hidden shadow-xs">
        {/* Search & Action Bar */}
        <div className="p-3 border-b border-border-divider flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white">
          <div className="flex items-center gap-3">
            <span className="text-xs text-text-muted whitespace-nowrap">
              Tìm thấy <strong className="text-brand font-bold">{filtered.length}</strong> / {suppliers.length} nhà cung cấp
            </span>
            {hasActiveFilters && (
              <Button
                variant="ghost"
                size="sm"
                onClick={clearAllFilters}
                className="text-text-muted hover:text-status-error text-xs font-medium px-2!"
              >
                Xoá tất cả bộ lọc
              </Button>
            )}
          </div>

          <div className="flex items-center justify-end">
            <div className="w-full sm:w-[380px]">
              <SearchFilterInput
                placeholder="Tìm theo tên NCC, mã nhà máy, nhóm hàng..."
                value={searchQuery}
                onChange={setSearchQuery}
                onOpenFilter={handleOpenAdvancedSearch}
                hasActiveFilter={activeAdvancedCount > 0}
                width="100%"
              />
            </div>
          </div>
        </div>

        {/* Active Filter Chips */}
        {activeAdvancedCount > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 px-4 py-2 border-b border-border-divider/50 bg-bg-neutral/20">
            <span className="text-[11px] font-semibold text-text-muted mr-1">Đang lọc theo:</span>
            {statusFilter !== 'all' && (
              <Tag
                closable
                onClose={() => setStatusFilter('all')}
                className="rounded-full bg-bg-brand-soft border-border-brand text-brand text-[11px] px-2.5 py-0.5"
              >
                Trạng thái: {statusFilter === 'active' ? 'Đang hợp tác' : 'Tạm dừng'}
              </Tag>
            )}
            {highDefectOnly && (
              <Tag
                closable
                onClose={() => setHighDefectOnly(false)}
                className="rounded-full bg-status-error/10 border-status-error/30 text-status-error text-[11px] px-2.5 py-0.5 font-semibold"
              >
                Tỷ lệ lỗi &gt; 2.0%
              </Tag>
            )}
          </div>
        )}

        {/* Segment Tabs */}
        <div className="px-4 pt-2 border-b border-border-divider bg-bg-neutral/10">
          <Tabs
            activeKey={activeTab}
            onChange={(k) => setActiveTab(k)}
            items={[
              {
                key: 'all',
                label: (
                  <span className="flex items-center gap-1.5">
                    <ShopOutlined /> Tất cả ({stats.totalCount})
                  </span>
                ),
              },
              {
                key: 'active',
                label: (
                  <span className="flex items-center gap-1.5">
                    <CheckCircleOutlined /> Đang hợp tác ({stats.activeCount})
                  </span>
                ),
              },
              {
                key: 'suspended',
                label: (
                  <span className="flex items-center gap-1.5">
                    <CloseCircleOutlined /> Tạm dừng ({stats.suspendedCount})
                  </span>
                ),
              },
              {
                key: 'high_defect',
                label: (
                  <span className="flex items-center gap-1.5">
                    <WarningOutlined className="text-status-error" /> Cảnh báo lỗi &gt;2% ({stats.highDefectCount})
                  </span>
                ),
              },
            ]}
          />
        </div>

        {/* Main Table */}
        <Table<SupplierPartner>
          columns={columns}
          dataSource={filtered}
          rowKey="id"
          pagination={{
            pageSize: 10,
            showTotal: (t) => `Tổng cộng ${t} nhà cung cấp`,
          }}
          scroll={{ x: 1180 }}
        />
      </Card>

      {/* Advanced Search Drawer */}
      <AdvancedSearchDrawer
        open={advancedSearchOpen}
        onClose={() => setAdvancedSearchOpen(false)}
        onApply={handleApplyAdvancedSearch}
        onReset={clearAdvancedFilters}
        title="Tìm kiếm nâng cao Nhà cung cấp"
        width={400}
      >
        <div className="flex flex-col gap-4">
          <div>
            <label className="block mb-1.5 text-xs font-semibold text-text-muted">
              Tình trạng hợp tác
            </label>
            <Select
              value={draftStatus}
              onChange={(v) => setDraftStatus(v as string)}
              options={[
                { value: 'all', label: 'Tất cả trạng thái' },
                { value: 'active', label: 'Đang hợp tác tích cực' },
                { value: 'suspended', label: 'Tạm dừng hợp tác' },
              ]}
              className="w-full h-10!"
            />
          </div>

          <div className="pt-2 border-t border-border-divider">
            <label className="block mb-2 text-xs font-semibold text-text-muted">
              Tiêu chuẩn chất lượng
            </label>
            <div className="rounded-lg border border-border-divider bg-bg-neutral/40 p-3">
              <Checkbox
                checked={draftHighDefectOnly}
                onChange={(e) => setDraftHighDefectOnly(e.target.checked)}
              >
                <span className="text-xs font-semibold text-status-error flex items-center gap-1.5">
                  <ExclamationCircleOutlined /> Chỉ hiện đối tác có tỷ lệ lỗi vượt mức (&gt; 2.0%)
                </span>
              </Checkbox>
            </div>
          </div>
        </div>
      </AdvancedSearchDrawer>

      {/* SUPPLIER DETAIL SLIDE-OVER DRAWER (640px) */}
      <Drawer
        open={detailDrawerOpen}
        onClose={() => setDetailDrawerOpen(false)}
        title={
          <div className="flex items-center gap-2">
            <span className="font-mono text-sm font-bold text-brand bg-brand-light px-2 py-0.5 rounded">
              {detailSupplier?.code}
            </span>
            <span className="text-base font-extrabold text-text-main truncate">
              {detailSupplier?.name}
            </span>
          </div>
        }
        width={640}
        footer={
          <div className="flex items-center justify-between p-3 border-t border-border-divider bg-white">
            <Button variant="outline" onClick={() => setDetailDrawerOpen(false)}>
              Đóng
            </Button>
            <div className="flex items-center gap-2">
              {detailSupplier && (
                <Button
                  variant="outline"
                  to={`/suppliers/${detailSupplier.id}`}
                  className="text-brand border-brand/30"
                >
                  Mở trang chi tiết
                </Button>
              )}
              {!isAccountant && detailSupplier && (
                <Button
                  variant={detailSupplier.status === 'active' ? 'danger-outline' : 'primary'}
                  onClick={() => {
                    handleOpenToggle(detailSupplier);
                  }}
                >
                  {detailSupplier.status === 'active' ? 'Ngừng hợp tác' : 'Kích hoạt lại hợp tác'}
                </Button>
              )}
            </div>
          </div>
        }
      >
        {detailSupplier && (
          <div className="space-y-4 text-xs">
            {/* Status Alert Banner */}
            <div
              className={`p-3 rounded-xl border flex items-center justify-between ${
                detailSupplier.status === 'active'
                  ? 'bg-brand/5 border-brand/30 text-brand'
                  : 'bg-status-error/5 border-status-error/30 text-status-error'
              }`}
            >
              <div className="flex items-center gap-2">
                {detailSupplier.status === 'active' ? (
                  <CheckCircleOutlined className="text-base" />
                ) : (
                  <CloseCircleOutlined className="text-base" />
                )}
                <div>
                  <div className="font-bold">
                    {detailSupplier.status === 'active' ? 'Đang hợp tác tích cực' : 'Đang tạm dừng hợp tác'}
                  </div>
                  <div className="text-[11px] opacity-80">
                    {detailSupplier.status === 'active'
                      ? 'Được quyền tạo đơn PO bổ sung kho'
                      : detailSupplier.statusReason || 'Chặn tạo đơn mua hàng mới'}
                  </div>
                </div>
              </div>
            </div>

            {/* 4 Quick Stat Cards */}
            <div className="grid grid-cols-2 gap-2">
              <div className="p-3 rounded-xl border border-border-divider bg-bg-neutral/30">
                <span className="text-[11px] text-text-muted block">Tỷ lệ lỗi 90 ngày:</span>
                <span
                  className={`text-lg font-black font-mono ${
                    detailSupplier.defectRate90d > 2.0 ? 'text-status-error' : 'text-brand'
                  }`}
                >
                  {detailSupplier.defectRate90d}%
                </span>
                <span className="text-[10px] text-text-muted block mt-0.5">
                  {detailSupplier.defectRate90d > 2.0 ? 'Vượt ngưỡng 2.0% phạt tiền' : 'Đạt chuẩn ISO chất lượng'}
                </span>
              </div>

              <div className="p-3 rounded-xl border border-border-divider bg-bg-neutral/30">
                <span className="text-[11px] text-text-muted block">Số đơn PO hoàn tất:</span>
                <span className="text-lg font-black font-mono text-brand">12 đơn PO</span>
                <span className="text-[11px] text-text-muted block mt-0.5">Năm 2026</span>
              </div>

              <div className="p-3 rounded-xl border border-border-divider bg-bg-neutral/30">
                <span className="text-[11px] text-text-muted block">Doanh số mua hàng:</span>
                <span className="text-sm font-black font-mono text-brand truncate block">4.850.000.000 đ</span>
                <span className="text-[10px] text-text-muted block mt-0.5">Tích lũy từ đầu năm</span>
              </div>

              <div className="p-3 rounded-xl border border-border-divider bg-bg-neutral/30">
                <span className="text-[11px] text-text-muted block">Công nợ gối đầu:</span>
                <span className="text-sm font-black font-mono text-status-error truncate block">1.250.000.000 đ</span>
                <span className="text-[10px] text-text-muted block mt-0.5">Hạn thanh toán 45 ngày</span>
              </div>
            </div>

            {/* Thông tin nhà máy & liên hệ */}
            <div className="rounded-xl border border-border-divider bg-white p-3.5 space-y-2.5">
              <h3 className="font-bold text-text-main uppercase tracking-wider text-[11px]">
                Hồ Sơ Doanh Nghiệp &amp; Đầu Mối PO
              </h3>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <span className="text-text-muted block text-[11px]">Số điện thoại:</span>
                  <span className="font-semibold text-text-main">{detailSupplier.phone}</span>
                </div>
                <div>
                  <span className="text-text-muted block text-[11px]">Email đặt hàng:</span>
                  <span className="font-semibold text-text-main">{detailSupplier.email}</span>
                </div>
                <div className="col-span-2">
                  <span className="text-text-muted block text-[11px]">Danh mục gạch cung ứng:</span>
                  <span className="font-semibold text-text-main">{detailSupplier.categories}</span>
                </div>
              </div>
            </div>

            {/* Tiêu chuẩn KCS & Lịch sử đổi trả */}
            <div className="rounded-xl border border-border-divider bg-white p-3.5 space-y-2">
              <h3 className="font-bold text-text-main uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                <HistoryOutlined className="text-brand" /> Cam Kết Chất Lượng &amp; Bảo Hành
              </h3>
              <div className="text-[11px] text-text-secondary space-y-1">
                <div>&bull; Tiêu chuẩn phân loại: Gạch loại 1 (A1), sai lệch kích thước &le; 0.5mm.</div>
                <div>&bull; Đồng nhất Tone màu và Calibre kích thước theo từng lô pallet đóng màng co.</div>
                <div>&bull; Quy định đổi trả: Bồi thường hoặc trừ công nợ 100% đối với gạch vỡ nứt do vận chuyển nhà máy.</div>
                <div>&bull; Phạt bổ sung 5% giá trị lô nếu tỉ lệ lỗi kiểm định nghiệm thu vượt quá 2.0%.</div>
              </div>
            </div>
          </div>
        )}
      </Drawer>

      {/* Modal toggle partnership (UC-22) */}
      <Dialog
        open={toggleModalOpen}
        onClose={() => setToggleModalOpen(false)}
        title={selectedSupplier?.status === 'active' ? 'Ngừng hợp tác với nhà cung cấp' : 'Kích hoạt lại hợp tác'}
        width={460}
        footer={
          <div className="flex justify-end gap-2 pt-2 border-t border-border-divider">
            <Button variant="outline" leftIcon={<CloseOutlined />} onClick={() => setToggleModalOpen(false)}>
              Huỷ
            </Button>
            <Button
              variant={selectedSupplier?.status === 'active' ? 'danger' : 'primary'}
              leftIcon={selectedSupplier?.status === 'active' ? <StopOutlined /> : <CheckCircleOutlined />}
              onClick={handleConfirmToggle}
            >
              Xác nhận
            </Button>
          </div>
        }
      >
        {selectedSupplier && (
          <div className="space-y-3 py-2 text-xs">
            <p>
              Nhà cung cấp: <strong>{selectedSupplier.name}</strong> ({selectedSupplier.code})
            </p>
            <div>
              <label className="block font-semibold text-text-main mb-1">
                Lý do {selectedSupplier.status === 'active' ? 'ngừng hợp tác' : 'kích hoạt lại'}:
              </label>
              <Input.TextArea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="VD: Tỉ lệ nứt vỡ vượt quy định; hoặc đã cải thiện kiểm định chất lượng..."
                rows={3}
              />
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
};
