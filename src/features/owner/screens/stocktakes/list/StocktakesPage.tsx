import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRightOutlined,
  AuditOutlined,
  CalendarOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  DollarOutlined,
  EyeInvisibleOutlined,
  EyeOutlined,
  LockOutlined,
  PlusOutlined,
  ReloadOutlined,
  SafetyCertificateOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import {
  AdvancedSearchDrawer,
  Button,
  Card,
  Checkbox,
  Dialog,
  Drawer,
  EmptyState,
  Input,
  SearchFilterInput,
  Select,
  Switch,
  Table,
  Tabs,
  Tag,
  message,
} from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import { ownerStore } from '@features/owner/ownerStore';
import type { StocktakeAudit, StocktakeItem } from '@features/owner/ownerTypes';

export const StocktakesPage: React.FC = () => {
  const navigate = useNavigate();
  const [audits, setAudits] = useState<StocktakeAudit[]>(() => ownerStore.getStocktakes());
  const warehouses = ownerStore.getWarehouses();

  // Active Tab: default to 'all' for full overview
  const [activeTab, setActiveTab] = useState<string>('all');

  // Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedWarehouse, setSelectedWarehouse] = useState('all');
  const [selectedType, setSelectedType] = useState('all');
  const [blindOnly, setBlindOnly] = useState(false);

  // Advanced Search Drawer state
  const [advancedSearchOpen, setAdvancedSearchOpen] = useState(false);
  const [draftWarehouse, setDraftWarehouse] = useState('all');
  const [draftType, setDraftType] = useState('all');
  const [draftBlindOnly, setDraftBlindOnly] = useState(false);

  // Detail & Reconciliation Drawer state (680px)
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerAudit, setDrawerAudit] = useState<StocktakeAudit | null>(null);
  const [drawerTab, setDrawerTab] = useState('items_reconciliation');
  const [filterDiscrepancyOnly, setFilterDiscrepancyOnly] = useState(false);
  const [drawerItemSearch, setDrawerItemSearch] = useState('');

  // Create Audit Modal (UC-72)
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [warehouseName, setWarehouseName] = useState(warehouses[0]?.name || 'Kho Hà Nội');
  const [type, setType] = useState<StocktakeAudit['type']>('all');
  const [scope, setScope] = useState('Toàn bộ mặt bằng kệ kho');
  const [cutOffTime, setCutOffTime] = useState('15/10/2026 18:00');
  const [countStartDate, setCountStartDate] = useState('16/10/2026 08:00');
  const [managerName, setManagerName] = useState('Nguyễn Văn Hùng (Trưởng kho)');
  const [blindCount, setBlindCount] = useState(true);
  const [countTimes, setCountTimes] = useState(2);
  const [lockTransactions, setLockTransactions] = useState(true);

  // Blind Count Simulator Modal
  const [simulatorOpen, setSimulatorOpen] = useState(false);
  const [simulatorSku, setSimulatorSku] = useState<'prime' | 'catalan'>('prime');
  const [simulatedCountInput, setSimulatedCountInput] = useState<number>(48);
  const [revealed, setRevealed] = useState(false);

  // Format VND
  const formatVND = (num: number) => {
    return new Intl.NumberFormat('vi-VN').format(Math.round(num)) + ' đ';
  };

  // Distinct Warehouse Names
  const warehouseOptions = useMemo(() => {
    return Array.from(new Set(warehouses.map((w) => w.name)));
  }, [warehouses]);

  // Aggregate KPI stats
  const stats = useMemo(() => {
    const totalAudits = audits.length;
    const inProgressCount = audits.filter((a) => a.status === 'in_progress').length;
    const completedCount = audits.filter((a) => a.status === 'completed').length;
    const draftCount = audits.filter((a) => a.status === 'draft').length;
    const discrepancyCount = audits.filter((a) => (a.discrepancyLinesCount ?? 0) > 0).length;

    const totalEstValue = audits.reduce((acc, a) => acc + a.estValue, 0);
    const totalDiffValue = audits.reduce((acc, a) => acc + Math.abs(a.totalDiffValue || 0), 0);

    const completedWithAccuracy = audits.filter((a) => a.accuracyRatePercent !== undefined);
    const avgAccuracy = completedWithAccuracy.length > 0
      ? (
          completedWithAccuracy.reduce((acc, a) => acc + (a.accuracyRatePercent || 0), 0) /
          completedWithAccuracy.length
        ).toFixed(1)
      : '98.6';

    const totalLinesCount = audits.reduce((acc, a) => acc + a.totalLines, 0);

    return {
      totalAudits,
      inProgressCount,
      completedCount,
      draftCount,
      discrepancyCount,
      totalEstValue,
      totalDiffValue,
      avgAccuracy,
      totalLinesCount,
    };
  }, [audits]);

  // Active advanced filters count
  const activeAdvancedCount = useMemo(() => {
    let count = 0;
    if (selectedWarehouse !== 'all') count++;
    if (selectedType !== 'all') count++;
    if (blindOnly) count++;
    return count;
  }, [selectedWarehouse, selectedType, blindOnly]);

  const hasActiveFilters = Boolean(searchQuery.trim()) || activeAdvancedCount > 0 || activeTab !== 'all';

  // Handle open & apply Advanced Search
  const handleOpenAdvancedSearch = () => {
    setDraftWarehouse(selectedWarehouse);
    setDraftType(selectedType);
    setDraftBlindOnly(blindOnly);
    setAdvancedSearchOpen(true);
  };

  const handleApplyAdvancedSearch = () => {
    setSelectedWarehouse(draftWarehouse);
    setSelectedType(draftType);
    setBlindOnly(draftBlindOnly);
    setAdvancedSearchOpen(false);
  };

  const clearAllFilters = () => {
    setSearchQuery('');
    setSelectedWarehouse('all');
    setSelectedType('all');
    setBlindOnly(false);
    setDraftWarehouse('all');
    setDraftType('all');
    setDraftBlindOnly(false);
    setActiveTab('all');
  };

  const clearAdvancedFilters = () => {
    setSelectedWarehouse('all');
    setSelectedType('all');
    setBlindOnly(false);
    setDraftWarehouse('all');
    setDraftType('all');
    setDraftBlindOnly(false);
  };

  // Reset Mock Data handler
  const handleResetMockData = () => {
    const list = ownerStore.resetStocktakes();
    setAudits(list);
    message.success('Đã tải lại toàn bộ 7 đợt kiểm kê mẫu với chi tiết gạch ốp lát!');
  };

  // Filtered audits
  const filteredAudits = useMemo(() => {
    return audits.filter((a) => {
      // Tab filter
      if (activeTab === 'in_progress' && a.status !== 'in_progress') return false;
      if (activeTab === 'discrepancy' && (!a.discrepancyLinesCount || a.discrepancyLinesCount === 0)) return false;
      if (activeTab === 'completed' && a.status !== 'completed') return false;
      if (activeTab === 'draft' && a.status !== 'draft') return false;

      // Dropdown filters
      if (selectedWarehouse !== 'all' && a.warehouseName !== selectedWarehouse) return false;
      if (selectedType !== 'all' && a.type !== selectedType) return false;
      if (blindOnly && !a.blindCount) return false;

      // Search Query
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const matchTitle = a.title.toLowerCase().includes(q);
        const matchCode = a.code.toLowerCase().includes(q);
        const matchWh = a.warehouseName.toLowerCase().includes(q);
        const matchManager = a.managerName.toLowerCase().includes(q);
        if (!matchTitle && !matchCode && !matchWh && !matchManager) return false;
      }

      return true;
    });
  }, [audits, activeTab, selectedWarehouse, selectedType, blindOnly, searchQuery]);

  // Open Drawer
  const handleOpenDrawer = (audit: StocktakeAudit) => {
    setDrawerAudit(audit);
    setDrawerTab('items_reconciliation');
    setFilterDiscrepancyOnly(false);
    setDrawerItemSearch('');
    setDrawerOpen(true);
  };

  // Open Create Modal
  const handleOpenCreate = () => {
    setTitle(`Kiểm kê định kỳ Quý IV/2026 – ${warehouseName}`);
    setWarehouseName(warehouses[0]?.name || 'Kho Hà Nội');
    setType('all');
    setScope('Toàn bộ 4 phân khu kệ kho');
    setCutOffTime('15/10/2026 18:00');
    setCountStartDate('16/10/2026 08:00');
    setManagerName('Nguyễn Văn Hùng (Trưởng kho)');
    setBlindCount(true);
    setCountTimes(2);
    setLockTransactions(true);
    setCreateModalOpen(true);
  };

  // Confirm Create Audit
  const handleCreateAudit = () => {
    if (!title.trim()) {
      message.error('Tên đợt kiểm kê không được để trống!');
      return;
    }

    const newAudit: StocktakeAudit = {
      id: `st-${Date.now()}`,
      code: `KK-2026-${Date.now().toString().slice(-4)}`,
      title: title.trim(),
      warehouseName,
      type,
      scope,
      cutOffTime,
      countStartDate,
      managerName,
      participants: ['Lê Tuấn (Tổ 1)', 'Trần Quân (Tổ 2)', 'Vũ Nam (Giám sát KCS)'],
      blindCount,
      countTimes,
      lockTransactions,
      totalLines: 72,
      totalProducts: 20,
      estValue: 1150000000,
      status: 'draft',
      items: [
        {
          id: `ski-new-${Date.now()}-1`,
          productSku: 'GK-PRI-8080-A1',
          productName: 'Gạch Lát Nền Prime Khắc Kim 80x80',
          lotNumber: 'LOT-PRI-202608-B08',
          colorTone: 'B08',
          calibre: 'C2',
          locationCode: 'K1-A-01-01',
          sqmPerBox: 1.92,
          bookBoxes: 60,
          count1Boxes: undefined,
          count2Boxes: undefined,
          finalActualBoxes: 60,
          diffBoxes: 0,
          diffSqm: 0,
          costPrice: 470400,
          diffValue: 0,
          status: 'matched',
        },
      ],
    };

    ownerStore.saveStocktake(newAudit);
    setAudits(ownerStore.getStocktakes());
    setCreateModalOpen(false);
    message.success(`Đã tạo thành công đợt kiểm kê ${newAudit.code} (trạng thái Nháp)!`);
  };

  // Filtered items in Drawer
  const filteredDrawerItems = useMemo(() => {
    if (!drawerAudit?.items) return [];
    return drawerAudit.items.filter((item) => {
      if (filterDiscrepancyOnly && item.diffBoxes === 0) return false;
      if (drawerItemSearch.trim()) {
        const q = drawerItemSearch.trim().toLowerCase();
        const matchName = item.productName.toLowerCase().includes(q);
        const matchSku = item.productSku.toLowerCase().includes(q);
        const matchLot = item.lotNumber.toLowerCase().includes(q);
        const matchLoc = (item.locationCode || '').toLowerCase().includes(q);
        if (!matchName && !matchSku && !matchLot && !matchLoc) return false;
      }
      return true;
    });
  }, [drawerAudit, filterDiscrepancyOnly, drawerItemSearch]);

  // Drawer items stats
  const drawerStats = useMemo(() => {
    const items = drawerAudit?.items || [];
    const totalCount = items.length;
    const matchCount = items.filter((i) => i.diffBoxes === 0).length;
    const diffCount = items.filter((i) => i.diffBoxes !== 0).length;
    const totalLossVal = items.reduce((acc, i) => acc + (i.diffValue < 0 ? Math.abs(i.diffValue) : 0), 0);
    return { totalCount, matchCount, diffCount, totalLossVal };
  }, [drawerAudit]);

  // Table Columns
  const columns: ColumnsType<StocktakeAudit> = [
    {
      title: 'Mã Đợt & Ngày Bắt Đầu',
      key: 'code',
      width: 175,
      render: (_, r) => (
        <div className="space-y-1">
          <Button
            variant="link"
            size="sm"
            onClick={() => handleOpenDrawer(r)}
            className="p-0 h-auto font-mono font-bold text-brand hover:underline"
          >
            {r.code}
          </Button>
          <div className="text-[11px] text-text-muted flex items-center gap-1">
            <CalendarOutlined className="text-[10px]" />
            Bắt đầu: {r.countStartDate}
          </div>
          {r.adjustmentCode && (
            <Button
              variant="link"
              size="sm"
              onClick={() => navigate('/adjustments')}
              className="!p-0 !h-auto text-[10px] text-brand font-mono font-semibold bg-bg-neutral px-1.5 py-0.5 rounded border border-border-divider inline-block hover:underline"
            >
              {r.adjustmentCode}
            </Button>
          )}
        </div>
      ),
    },
    {
      title: 'Tên Đợt Kiểm Kê & Phạm Vi Kho',
      key: 'title',
      render: (_, r) => (
        <div className="space-y-1 py-1">
          <div className="font-semibold text-text-main text-xs">{r.title}</div>
          <div className="text-[11px] text-text-muted flex items-center gap-1.5 flex-wrap">
            <span className="font-semibold text-brand">{r.warehouseName}</span>
            <span>•</span>
            <span>{r.scope}</span>
          </div>
          <div className="text-[10px] text-text-secondary">
            Phụ trách: <strong>{r.managerName}</strong> • Cut-off: <span className="font-mono">{r.cutOffTime}</span>
          </div>
        </div>
      ),
    },
    {
      title: 'Chính Sách & Thiết Lập Đếm',
      key: 'settings',
      width: 220,
      render: (_, r) => (
        <div className="text-xs space-y-1.5">
          <div className="flex items-center gap-1.5 flex-wrap">
            {r.blindCount ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-brand-light text-brand border border-border-brand/30">
                <EyeInvisibleOutlined className="text-[10px]" /> Đếm mù (ẩn sổ)
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-bg-neutral text-text-muted border border-border-divider">
                Hiện sổ sách
              </span>
            )}

            {r.lockTransactions && (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-bg-neutral text-text-secondary border border-border-divider">
                <LockOutlined className="text-[9px]" /> Khóa xuất nhập
              </span>
            )}
          </div>

          <div className="text-[11px] text-text-muted">
            Đếm {r.countTimes} lần chéo độc lập • {r.participants.length} nhân sự
          </div>
        </div>
      ),
    },
    {
      title: 'Quy Mô & Độ Chuẩn Xác Sổ Sách',
      key: 'scale',
      width: 220,
      render: (_, r) => (
        <div className="text-xs space-y-1">
          <div className="flex items-baseline justify-between gap-1">
            <span className="font-mono font-bold text-text-main">{formatVND(r.estValue)}</span>
            {r.accuracyRatePercent !== undefined && (
              <span
                className={`text-[11px] font-mono font-bold px-1.5 py-0.5 rounded ${
                  r.accuracyRatePercent >= 98.0
                    ? 'bg-bg-neutral text-text-main border border-border-divider'
                    : 'bg-status-error/10 text-status-error border border-status-error/20'
                }`}
              >
                Khớp {r.accuracyRatePercent}%
              </span>
            )}
          </div>

          <div className="text-[11px] text-text-muted">
            {r.totalLines} dòng tồn • {r.totalProducts} mặt hàng gạch
          </div>

          {r.discrepancyLinesCount !== undefined && r.discrepancyLinesCount > 0 ? (
            <div className="text-[11px] font-semibold text-status-error flex items-center gap-1">
              <WarningOutlined className="text-[10px]" /> Lệch {r.discrepancyLinesCount} dòng ({formatVND(r.totalDiffValue || 0)})
            </div>
          ) : r.status === 'completed' ? (
            <div className="text-[11px] font-medium text-text-muted">
              Số liệu chuẩn xác 100%
            </div>
          ) : null}
        </div>
      ),
    },
    {
      title: 'Trạng Thái',
      dataIndex: 'status',
      key: 'status',
      width: 140,
      render: (st: string) => {
        if (st === 'in_progress') {
          return (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-brand-light text-brand border border-brand/20">
              <ClockCircleOutlined className="text-[10px]" /> Đang đếm
            </span>
          );
        }
        if (st === 'completed') {
          return (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-bg-neutral text-brand border border-border-brand/40">
              <CheckCircleOutlined className="text-[10px]" /> Hoàn tất
            </span>
          );
        }
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-bg-neutral text-text-muted border border-border-divider">
            Nháp / Lên lịch
          </span>
        );
      },
    },
    {
      title: 'Thao Tác',
      key: 'actions',
      width: 160,
      fixed: 'right',
      render: (_, record) => (
        <div className="flex items-center gap-1.5">
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleOpenDrawer(record)}
            leftIcon={<EyeOutlined />}
            className="text-xs"
          >
            {record.status === 'completed' ? 'Đối soát' : 'Chi tiết'}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setRevealed(false);
              setSimulatorOpen(true);
            }}
            className="text-[11px] text-text-secondary"
          >
            Mô phỏng
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="w-full max-w-full space-y-6 px-4 sm:px-6 lg:px-8 py-5 sm:py-6">
      {/* 1. Header with Title & Quick Buttons */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between pb-1">
        <div className="space-y-1.5 max-w-2xl xl:max-w-3xl">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-light px-3 py-1 text-xs font-bold text-brand">
              <SafetyCertificateOutlined /> Quản Lý & Kiểm Soát Kho Bãi
            </span>
            <span className="text-xs font-semibold text-text-muted">
              Chuẩn mực kiểm kê: Đếm Mù (Blind Count) & Khóa Giao Dịch
            </span>
          </div>
          <h1 className="mt-1 text-2xl font-black tracking-tight text-text-main">
            Quản Lý Các Đợt Kiểm Kê Kho
          </h1>
          <p className="text-xs text-text-secondary leading-relaxed">
            Khởi tạo đợt kiểm kê với chính sách đếm mù 100% (nhân viên không biết số lượng sổ sách để chống gian lận), khóa giao dịch xuất nhập cut-off, và đối chiếu chênh lệch định mức.
          </p>
        </div>

        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0 pt-1">
          <Button
            variant="outline"
            size="md"
            leftIcon={<ReloadOutlined />}
            onClick={handleResetMockData}
            className="text-xs font-semibold"
          >
            Dữ liệu mẫu
          </Button>
          <Button
            variant="outline"
            size="md"
            leftIcon={<EyeInvisibleOutlined />}
            onClick={() => {
              setRevealed(false);
              setSimulatorOpen(true);
            }}
            className="text-xs font-semibold"
          >
            Mô phỏng đếm mù
          </Button>
          <Button
            variant="primary"
            size="md"
            leftIcon={<PlusOutlined />}
            onClick={handleOpenCreate}
            className="shadow-sm font-semibold"
          >
            Tạo Đợt Kiểm Kê
          </Button>
        </div>
      </div>

      {/* 2. Interactive KPI Metrics Strip (5 Cards) - 60-30-10 & 3-Tier Design */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
        {/* Card 1: Tổng đợt kiểm kê */}
        <div
          onClick={() => setActiveTab('all')}
          className={`cursor-pointer rounded-xl border p-4 shadow-2xs transition-all hover:border-brand ${
            activeTab === 'all'
              ? 'border-brand bg-brand-light/30 ring-1 ring-brand'
              : 'border-border-divider bg-white'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-text-muted uppercase tracking-wider">
              Tổng Đợt Kiểm Kê
            </span>
            <span className="rounded-full bg-brand-light p-2 text-brand">
              <AuditOutlined className="text-sm" />
            </span>
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-2xl font-black text-brand">{stats.totalAudits}</span>
            <span className="text-xs text-text-muted">đợt tổ chức</span>
          </div>
          <div className="mt-2 pt-2 border-t border-border-divider/60 text-[11px] text-text-muted">
            Toàn bộ 4 chi nhánh & kho tổng
          </div>
        </div>

        {/* Card 2: Đang đếm */}
        <div
          onClick={() => setActiveTab('in_progress')}
          className={`cursor-pointer rounded-xl border p-4 shadow-2xs transition-all hover:border-brand ${
            activeTab === 'in_progress'
              ? 'border-brand bg-brand-light/30 ring-1 ring-brand'
              : 'border-border-divider bg-white'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-brand uppercase tracking-wider">
              Đang Kiểm Đếm
            </span>
            <span className="rounded-full bg-brand-light p-2 text-brand">
              <ClockCircleOutlined className="text-sm" />
            </span>
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-2xl font-black text-brand">{stats.inProgressCount}</span>
            <span className="text-xs text-text-muted">kho đang khóa cut-off</span>
          </div>
          <div className="mt-2 pt-2 border-t border-border-divider/60 text-[11px] text-text-muted">
            Đếm 2 lần chéo độc lập
          </div>
        </div>

        {/* Card 3: Chênh lệch cần xử lý (Single status accent) */}
        <div
          onClick={() => setActiveTab('discrepancy')}
          className={`cursor-pointer rounded-xl border p-4 shadow-2xs transition-all hover:border-status-error ${
            activeTab === 'discrepancy'
              ? 'border-status-error bg-status-error/5 ring-1 ring-status-error'
              : 'border-border-divider bg-white'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-status-error uppercase tracking-wider">
              Lệch Cần Xử Lý
            </span>
            <span className="rounded-full bg-status-error/10 p-2 text-status-error">
              <WarningOutlined className="text-sm" />
            </span>
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-2xl font-black text-status-error">{stats.discrepancyCount}</span>
            <span className="text-xs text-status-error font-semibold">đợt lệch tồn</span>
          </div>
          <div className="mt-2 pt-2 border-t border-border-divider/60 text-[11px] text-status-error font-medium truncate">
            Tổn thất: {formatVND(stats.totalDiffValue)}
          </div>
        </div>

        {/* Card 4: Tỷ lệ chuẩn xác TB */}
        <div
          onClick={() => setActiveTab('completed')}
          className={`cursor-pointer rounded-xl border p-4 shadow-2xs transition-all hover:border-brand ${
            activeTab === 'completed'
              ? 'border-brand bg-brand-light/30 ring-1 ring-brand'
              : 'border-border-divider bg-white'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-text-muted uppercase tracking-wider">
              Độ Chuẩn Xác TB
            </span>
            <span className="rounded-full bg-brand-light p-2 text-brand">
              <CheckCircleOutlined className="text-sm" />
            </span>
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-2xl font-black text-brand">{stats.avgAccuracy}%</span>
            <span className="text-xs text-text-muted">trung bình</span>
          </div>
          <div className="mt-2 pt-2 border-t border-border-divider/60 text-[11px] text-text-muted">
            Đạt định mức ngành gạch ≤ 1.5%
          </div>
        </div>

        {/* Card 5: Tổng giá trị hàng kiểm kê */}
        <div
          onClick={() => setActiveTab('all')}
          className={`cursor-pointer rounded-xl border p-4 shadow-2xs transition-all hover:border-brand ${
            activeTab === 'all'
              ? 'border-brand bg-brand-light/30 ring-1 ring-brand'
              : 'border-border-divider bg-white'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-text-muted uppercase tracking-wider">
              Tổng Giá Trị Hàng Hóa
            </span>
            <span className="rounded-full bg-brand-light p-2 text-brand">
              <DollarOutlined className="text-sm" />
            </span>
          </div>
          <div className="mt-2.5">
            <span className="text-xl sm:text-2xl font-black text-text-main font-mono">
              {formatVND(stats.totalEstValue)}
            </span>
          </div>
          <div className="mt-2 pt-2 border-t border-border-divider/60 text-[11px] text-text-muted">
            {stats.totalLinesCount} dòng gạch ốp lát
          </div>
        </div>
      </div>

      {/* 3. Main Card Table with Search, Filter Drawer, and Tabs */}
      <Card className="border-border-divider p-0 overflow-hidden shadow-xs rounded-xl">
        {/* Toolbar */}
        <div className="px-5 py-4 border-b border-border-divider flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="text-xs text-text-muted whitespace-nowrap">
              Tìm thấy <strong className="text-brand font-bold">{filteredAudits.length}</strong> / {audits.length} đợt kiểm kê
            </span>
            {hasActiveFilters && (
              <Button
                variant="ghost"
                size="sm"
                onClick={clearAllFilters}
                className="text-text-muted hover:text-status-error text-xs font-medium !px-2"
              >
                Xoá tất cả bộ lọc
              </Button>
            )}
          </div>

          <div className="flex items-center justify-end">
            <div className="w-full sm:w-[400px] lg:w-[440px]">
              <SearchFilterInput
                placeholder="Tìm mã đợt, tên đợt, kho kiểm kê, phụ trách..."
                value={searchQuery}
                onChange={setSearchQuery}
                onOpenFilter={handleOpenAdvancedSearch}
                hasActiveFilter={activeAdvancedCount > 0}
                width="100%"
              />
            </div>
          </div>
        </div>

        {/* Active Filter Badges */}
        {activeAdvancedCount > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 px-5 py-2.5 border-b border-border-divider/50 bg-bg-neutral/40">
            <span className="text-[11px] font-semibold text-text-muted mr-1">Đang lọc theo:</span>
            {selectedWarehouse !== 'all' && (
              <Tag
                closable
                onClose={() => setSelectedWarehouse('all')}
                className="rounded-full bg-brand-light border-border-brand text-brand text-[11px] px-2.5 py-0.5"
              >
                Kho: {selectedWarehouse}
              </Tag>
            )}
            {selectedType !== 'all' && (
              <Tag
                closable
                onClose={() => setSelectedType('all')}
                className="rounded-full bg-brand-light border-border-brand text-brand text-[11px] px-2.5 py-0.5"
              >
                Hình thức: {selectedType === 'all' ? 'Toàn bộ kho' : selectedType === 'category' ? 'Theo nhóm gạch' : 'Theo phân khu'}
              </Tag>
            )}
            {blindOnly && (
              <Tag
                closable
                onClose={() => setBlindOnly(false)}
                className="rounded-full bg-brand-light border-border-brand text-brand text-[11px] px-2.5 py-0.5 font-bold"
              >
                Chính sách đếm mù
              </Tag>
            )}
          </div>
        )}

        {/* Lifecycle Tabs */}
        <div className="px-5 pt-2 border-b border-border-divider">
          <Tabs
            activeKey={activeTab}
            onChange={setActiveTab}
            items={[
              {
                key: 'all',
                label: `Tất cả (${audits.length})`,
              },
              {
                key: 'in_progress',
                label: (
                  <span className="flex items-center gap-1.5 font-semibold">
                    Đang kiểm đếm
                    <span className="rounded-full bg-brand-light px-2 py-0.5 text-[11px] font-bold text-brand">
                      {stats.inProgressCount}
                    </span>
                  </span>
                ),
              },
              {
                key: 'discrepancy',
                label: (
                  <span className="flex items-center gap-1.5 font-semibold">
                    Có chênh lệch
                    {stats.discrepancyCount > 0 && (
                      <span className="rounded-full bg-status-error/10 px-2 py-0.5 text-[11px] font-bold text-status-error">
                        {stats.discrepancyCount}
                      </span>
                    )}
                  </span>
                ),
              },
              {
                key: 'completed',
                label: `Đã hoàn tất (${stats.completedCount})`,
              },
              {
                key: 'draft',
                label: `Kế hoạch nháp (${stats.draftCount})`,
              },
            ]}
          />
        </div>

        {/* Table */}
        <Table<StocktakeAudit>
          columns={columns}
          dataSource={filteredAudits}
          rowKey="id"
          pagination={false}
          className="overflow-x-auto"
          locale={{
            emptyText: (
              <EmptyState
                variant="simple"
                description={
                  <div className="space-y-1 py-4">
                    <p className="text-sm font-semibold text-text-main">Không tìm thấy đợt kiểm kê phù hợp</p>
                    <p className="text-xs text-text-muted">
                      Vui lòng thử tìm kiếm với từ khóa khác hoặc điều chỉnh bộ lọc kho / trạng thái
                    </p>
                  </div>
                }
                action={
                  hasActiveFilters ? (
                    <Button variant="outline" size="sm" onClick={clearAllFilters}>
                      Xoá tất cả bộ lọc
                    </Button>
                  ) : undefined
                }
              />
            ),
          }}
        />
      </Card>

      {/* 4. Right Slide-over Advanced Search Drawer */}
      <AdvancedSearchDrawer
        open={advancedSearchOpen}
        onClose={() => setAdvancedSearchOpen(false)}
        onApply={handleApplyAdvancedSearch}
        onReset={clearAdvancedFilters}
        title="Tìm kiếm nâng cao Đợt Kiểm Kê"
        width={400}
      >
        <div className="flex flex-col gap-4 text-xs">
          <div>
            <label className="block mb-1.5 font-semibold text-text-muted">
              Kho kiểm kê
            </label>
            <Select
              value={draftWarehouse}
              onChange={(v) => setDraftWarehouse(v as string)}
              options={[
                { value: 'all', label: 'Tất cả các kho' },
                ...warehouseOptions.map((w) => ({ value: w, label: w })),
              ]}
              className="w-full !h-10"
            />
          </div>

          <div>
            <label className="block mb-1.5 font-semibold text-text-muted">
              Hình thức kiểm kê
            </label>
            <Select
              value={draftType}
              onChange={(v) => setDraftType(v as string)}
              options={[
                { value: 'all', label: 'Tất cả hình thức' },
                { value: 'all_scope', label: 'Toàn bộ mặt bằng kho' },
                { value: 'zone', label: 'Theo phân khu / vị trí kệ' },
                { value: 'category', label: 'Theo chủng loại gạch' },
                { value: 'cycle', label: 'Kiểm kê xoay vòng' },
              ]}
              className="w-full !h-10"
            />
          </div>

          <div className="pt-2 border-t border-border-divider">
            <Checkbox
              checked={draftBlindOnly}
              onChange={(e) => setDraftBlindOnly(e.target.checked)}
              className="font-semibold text-brand"
            >
              Chỉ xem đợt áp dụng đếm mù (ẩn sổ sách)
            </Checkbox>
          </div>
        </div>
      </AdvancedSearchDrawer>

      {/* 5. Detail & Reconciliation Drawer (680px Width) */}
      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={
          <div className="flex items-center justify-between gap-3 pr-2">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono font-black text-brand text-base">
                  {drawerAudit?.code}
                </span>
                {drawerAudit && (
                  <span
                    className={`px-2 py-0.5 rounded text-xs font-bold ${
                      drawerAudit.status === 'in_progress'
                        ? 'bg-brand-light text-brand'
                        : drawerAudit.status === 'completed'
                        ? 'bg-bg-neutral text-brand border border-border-divider'
                        : 'bg-neutral-100 text-text-muted'
                    }`}
                  >
                    {drawerAudit.status === 'in_progress'
                      ? 'Đang đếm'
                      : drawerAudit.status === 'completed'
                      ? 'Đã hoàn tất'
                      : 'Nháp'}
                  </span>
                )}
              </div>
              <div className="text-xs font-semibold text-text-secondary mt-0.5">
                {drawerAudit?.title}
              </div>
            </div>

            {drawerAudit?.accuracyRatePercent !== undefined && (
              <span className="px-2 py-1 rounded bg-bg-neutral text-text-main border border-border-divider text-xs font-bold font-mono">
                Khớp: {drawerAudit.accuracyRatePercent}%
              </span>
            )}
          </div>
        }
        width={740}
        footer={
          <div className="flex items-center justify-between py-1">
            <div className="text-xs text-text-muted">
              {drawerAudit?.warehouseName} • Phụ trách: {drawerAudit?.managerName}
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="md" onClick={() => setDrawerOpen(false)}>
                Đóng
              </Button>
              {drawerAudit?.discrepancyLinesCount !== undefined && drawerAudit.discrepancyLinesCount > 0 && (
                <Button
                  variant="primary"
                  size="md"
                  onClick={() => {
                    setDrawerOpen(false);
                    navigate('/adjustments');
                    message.info('Đang chuyển đến module Duyệt Điều Chỉnh Tồn Kho để xử lý hao hụt...');
                  }}
                  leftIcon={<AuditOutlined />}
                  className="font-bold shadow-sm"
                >
                  Lập Phiếu Điều Chỉnh ({drawerAudit.discrepancyLinesCount} dòng lệch)
                </Button>
              )}
            </div>
          </div>
        }
      >
        {drawerAudit && (
          <div className="space-y-4">
            {/* Banner status */}
            {drawerAudit.discrepancyLinesCount !== undefined && drawerAudit.discrepancyLinesCount > 0 && (
              <div className="rounded-xl border border-status-error/30 bg-status-error/5 p-3.5 space-y-1 text-xs">
                <div className="font-bold text-status-error flex items-center gap-1.5">
                  <WarningOutlined />
                  Phát hiện {drawerAudit.discrepancyLinesCount} dòng gạch có chênh lệch giữa sổ sách và thực tế đếm
                </div>
                <p className="text-text-secondary leading-relaxed text-[11px]">
                  Tổng giá trị chênh lệch: <strong className="font-mono text-status-error">{formatVND(drawerAudit.totalDiffValue || 0)}</strong>. Store Owner có thể xem đối soát chi tiết từng dòng bên dưới để phê duyệt phương án hạch toán hao hụt.
                </p>
              </div>
            )}

            {/* Subtabs */}
            <Tabs
              activeKey={drawerTab}
              onChange={setDrawerTab}
              items={[
                {
                  key: 'items_reconciliation',
                  label: (
                    <span className="flex items-center gap-1.5">
                      <AuditOutlined /> 1. Bảng Đối Chiếu Gạch
                    </span>
                  ),
                },
                {
                  key: 'settings_scope',
                  label: (
                    <span className="flex items-center gap-1.5">
                      <SafetyCertificateOutlined /> 2. Thiết Lập & Nhân Sự
                    </span>
                  ),
                },
                {
                  key: 'discrepancy_analysis',
                  label: (
                    <span className="flex items-center gap-1.5">
                      <WarningOutlined /> 3. Phân Tích Chênh Lệch
                    </span>
                  ),
                },
                {
                  key: 'progress_log',
                  label: (
                    <span className="flex items-center gap-1.5">
                      <ClockCircleOutlined /> 4. Tiến Độ Kiểm Đếm
                    </span>
                  ),
                },
              ]}
            />

            {/* TAB 1: RECONCILIATION TABLE */}
            {drawerTab === 'items_reconciliation' && (
              <div className="space-y-3.5 text-xs">
                {/* Summary Strip inside Drawer */}
                <div className="grid grid-cols-4 gap-2 p-2.5 rounded-xl bg-bg-neutral/40 border border-border-divider text-center">
                  <div>
                    <span className="text-[10px] text-text-muted block">Tổng dòng kiểm:</span>
                    <strong className="font-mono text-sm text-text-main">{drawerStats.totalCount} dòng</strong>
                  </div>
                  <div>
                    <span className="text-[10px] text-text-muted block">Khớp 100%:</span>
                    <strong className="font-mono text-sm text-brand">{drawerStats.matchCount} dòng</strong>
                  </div>
                  <div>
                    <span className="text-[10px] text-text-muted block">Lệch tồn:</span>
                    <strong className="font-mono text-sm text-status-error">{drawerStats.diffCount} dòng</strong>
                  </div>
                  <div>
                    <span className="text-[10px] text-text-muted block">Tổn thất ròng:</span>
                    <strong className="font-mono text-xs text-status-error truncate block">
                      {formatVND(drawerStats.totalLossVal)}
                    </strong>
                  </div>
                </div>

                {/* Search & Filter inside Drawer */}
                <div className="flex flex-col sm:flex-row items-center justify-between gap-2">
                  <div className="w-full sm:w-64">
                    <Input
                      placeholder="Tìm SKU, tên gạch, mã lô, vị trí..."
                      value={drawerItemSearch}
                      onChange={(e) => setDrawerItemSearch(e.target.value)}
                      className="!h-8 text-xs"
                    />
                  </div>
                  <Checkbox
                    checked={filterDiscrepancyOnly}
                    onChange={(e) => setFilterDiscrepancyOnly(e.target.checked)}
                    className="font-semibold text-status-error text-[11px] shrink-0"
                  >
                    Chỉ xem dòng chênh lệch ({drawerStats.diffCount})
                  </Checkbox>
                </div>

                {filteredDrawerItems.length === 0 ? (
                  <EmptyState
                    variant="simple"
                    description="Không có mặt hàng gạch nào khớp với điều kiện lọc"
                    className="py-8"
                  />
                ) : (
                  <div className="space-y-3">
                    {filteredDrawerItems.map((item: StocktakeItem) => (
                      <div
                        key={item.id}
                        className="p-3.5 rounded-xl border border-border-divider bg-white space-y-2.5 shadow-2xs"
                      >
                        <div className="flex justify-between items-start gap-2">
                          <div>
                            <span className="font-bold text-text-main text-sm">{item.productName}</span>
                            <div className="text-text-muted font-mono text-[11px]">
                              SKU: {item.productSku} • Vị trí: <strong className="text-brand">{item.locationCode || 'K1-01'}</strong>
                            </div>
                          </div>

                          <div className="text-right shrink-0">
                            {item.diffBoxes === 0 ? (
                              <span className="inline-flex items-center gap-1 text-text-main font-semibold bg-bg-neutral px-2.5 py-1 rounded text-[11px] border border-border-divider">
                                <CheckCircleOutlined className="text-brand" /> Khớp 100%
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-status-error font-bold bg-status-error/10 px-2.5 py-1 rounded text-[11px] border border-status-error/20">
                                <WarningOutlined /> Lệch {item.diffBoxes > 0 ? '+' : ''}{item.diffBoxes} hộp ({formatVND(item.diffValue)})
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Technical Specs */}
                        <div className="grid grid-cols-4 gap-2 p-2 bg-bg-neutral/40 rounded-lg text-[11px]">
                          <div>
                            <span className="text-text-muted block text-[10px]">Mã lô:</span>
                            <span className="font-mono font-bold text-brand">{item.lotNumber}</span>
                          </div>
                          <div>
                            <span className="text-text-muted block text-[10px]">Tone màu:</span>
                            <span className="font-semibold text-text-main">{item.colorTone || 'B08'}</span>
                          </div>
                          <div>
                            <span className="text-text-muted block text-[10px]">Cỡ Calibre:</span>
                            <span className="font-mono font-bold text-text-main">{item.calibre || 'C2'}</span>
                          </div>
                          <div>
                            <span className="text-text-muted block text-[10px]">Quy cách:</span>
                            <span className="text-text-secondary">{item.sqmPerBox || 1.44} m²/hộp</span>
                          </div>
                        </div>

                        {/* Tally comparison */}
                        <div className="grid grid-cols-4 gap-2 text-center p-2 rounded bg-neutral-50 text-[11px] border border-border-divider/50">
                          <div>
                            <span className="text-text-muted block text-[10px]">Tồn sổ sách:</span>
                            <strong className="font-mono text-sm text-brand">{item.bookBoxes}</strong> hộp
                            <span className="block text-[10px] text-text-muted">
                              ({Math.round(item.bookBoxes * (item.sqmPerBox || 1.44) * 100) / 100} m²)
                            </span>
                          </div>
                          <div>
                            <span className="text-text-muted block text-[10px]">Lần 1 (Tổ 1 đếm):</span>
                            <strong className="font-mono text-sm text-text-main">
                              {item.count1Boxes !== undefined ? `${item.count1Boxes} hộp` : 'Chưa đếm'}
                            </strong>
                          </div>
                          <div>
                            <span className="text-text-muted block text-[10px]">Lần 2 (Tổ 2 đếm):</span>
                            <strong className="font-mono text-sm text-text-main">
                              {item.count2Boxes !== undefined ? `${item.count2Boxes} hộp` : 'Chưa đếm'}
                            </strong>
                          </div>
                          <div>
                            <span className="text-text-muted block text-[10px]">Chốt thực tế:</span>
                            <strong className="font-mono text-sm text-text-main">{item.finalActualBoxes}</strong> hộp
                            <span className="block text-[10px] text-text-muted">
                              ({Math.round(item.finalActualBoxes * (item.sqmPerBox || 1.44) * 100) / 100} m²)
                            </span>
                          </div>
                        </div>

                        {/* Financial & Variance details */}
                        <div className="grid grid-cols-3 gap-2 p-2 bg-bg-neutral/40 rounded-lg text-[11px] border border-border-divider/50">
                          <div>
                            <span className="text-text-muted block text-[10px]">Đơn giá vốn:</span>
                            <span className="font-mono text-text-main">{formatVND(item.costPrice)}/hộp</span>
                          </div>
                          <div>
                            <span className="text-text-muted block text-[10px]">Chênh lệch:</span>
                            <span className={`font-mono font-bold ${item.diffBoxes === 0 ? 'text-brand' : 'text-status-error'}`}>
                              {item.diffBoxes > 0 ? `+${item.diffBoxes}` : item.diffBoxes} hộp ({item.diffSqm > 0 ? `+${item.diffSqm}` : item.diffSqm} m²)
                            </span>
                          </div>
                          <div className="text-right">
                            <span className="text-text-muted block text-[10px]">Trị giá ảnh hưởng:</span>
                            <span className={`font-mono font-bold ${item.diffValue < 0 ? 'text-status-error' : item.diffValue > 0 ? 'text-brand' : 'text-text-main'}`}>
                              {formatVND(item.diffValue)}
                            </span>
                          </div>
                        </div>

                        {item.defectReason && (
                          <div className="text-[11px] p-2 bg-status-error/5 rounded border border-status-error/20 text-status-error flex justify-between items-center gap-2">
                            <span><strong>Nguyên nhân xác định:</strong> {item.defectReason}</span>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setDrawerOpen(false);
                                navigate('/adjustments');
                              }}
                              className="text-status-error hover:bg-status-error/10 text-xs font-semibold shrink-0 !h-6 !px-2"
                            >
                              Xử lý điều chỉnh →
                            </Button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: SETTINGS & SCOPE */}
            {drawerTab === 'settings_scope' && (
              <div className="space-y-3.5 text-xs">
                <div className="p-4 bg-bg-neutral/40 rounded-xl border border-border-divider space-y-3">
                  <span className="font-bold text-text-main text-xs uppercase tracking-wider block">
                    Thông Tin Phạm Vi & Pháp Lý Kiểm Kê
                  </span>
                  <div className="grid grid-cols-2 gap-3.5">
                    <div>
                      <span className="text-text-muted block text-[11px]">Kho kiểm kê:</span>
                      <p className="font-bold text-text-main text-sm">{drawerAudit.warehouseName}</p>
                    </div>
                    <div>
                      <span className="text-text-muted block text-[11px]">Phạm vi mặt bằng:</span>
                      <p className="font-semibold text-text-main">{drawerAudit.scope}</p>
                    </div>
                    <div>
                      <span className="text-text-muted block text-[11px]">Thời điểm Cut-off giao dịch:</span>
                      <p className="font-mono font-bold text-brand">{drawerAudit.cutOffTime}</p>
                    </div>
                    <div>
                      <span className="text-text-muted block text-[11px]">Khóa giao dịch xuất nhập:</span>
                      <p className="font-semibold text-text-main">
                        {drawerAudit.lockTransactions ? 'Đã khóa toàn bộ chứng từ phát sinh' : 'Không khóa giao dịch'}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="p-4 bg-white rounded-xl border border-border-divider space-y-3 shadow-2xs">
                  <span className="font-bold text-text-main text-xs uppercase tracking-wider block">
                    Thành Phần Ban Kiểm Kê & Phân Công Trách Nhiệm
                  </span>
                  <div className="space-y-2 text-text-secondary">
                    <div className="flex justify-between items-center py-1 border-b border-border-divider/50">
                      <span className="text-text-muted">Trưởng ban kiểm kê:</span>
                      <strong className="text-text-main">{drawerAudit.managerName}</strong>
                    </div>
                    <div className="flex justify-between items-center py-1 border-b border-border-divider/50">
                      <span className="text-text-muted">Tổ đếm 1 & Tổ đếm 2:</span>
                      <span className="text-text-main font-medium">{drawerAudit.participants.join(', ')}</span>
                    </div>
                    <div className="flex justify-between items-center py-1 border-b border-border-divider/50">
                      <span className="text-text-muted">Giám sát chất lượng & KCS:</span>
                      <span className="text-text-main font-medium">Vũ Nam (KCS Kho Tổng)</span>
                    </div>
                    <div className="flex justify-between items-center py-1">
                      <span className="text-text-muted">Đại diện kế toán kho:</span>
                      <span className="text-text-main font-medium">Nguyễn Thu Hà (Kế toán kho)</span>
                    </div>
                  </div>
                </div>

                <div className="p-3.5 bg-brand-light/30 rounded-xl border border-border-brand/40 space-y-1.5">
                  <div className="flex items-center gap-1.5 font-bold text-brand text-xs">
                    <SafetyCertificateOutlined /> Quy Trình Đếm Mù (Blind Count) & Chống Gian Lận
                  </div>
                  <p className="text-[11px] text-text-secondary leading-relaxed">
                    Nhân viên hiện trường chỉ nhận phiếu liệt kê danh mục vị trí kệ và mã sản phẩm mà không biết trước số lượng sổ sách. Việc đếm chéo 2 vòng độc lập đảm bảo tính khách quan tuyệt đối theo chuẩn ERP ngành Vật Liệu Xây Dựng.
                  </p>
                </div>
              </div>
            )}

            {/* TAB 3: DISCREPANCY ANALYSIS */}
            {drawerTab === 'discrepancy_analysis' && (
              <div className="space-y-3.5 text-xs">
                <div className="p-4 bg-white rounded-xl border border-border-divider space-y-3 shadow-2xs">
                  <span className="font-bold text-text-main text-sm flex items-center gap-1.5">
                    <AuditOutlined className="text-brand" /> Đánh Giá Hao Hụt & Dung Sai Định Mức
                  </span>

                  <div className="space-y-2 text-xs">
                    <div className="flex justify-between items-center">
                      <span className="text-text-secondary">Độ chuẩn xác sổ sách đạt được:</span>
                      <strong className="font-mono text-brand text-sm">{drawerAudit.accuracyRatePercent || 98.6}%</strong>
                    </div>

                    <div className="flex justify-between items-center">
                      <span className="text-text-secondary">Dung sai định mức cho phép ngành gạch:</span>
                      <span className="font-mono text-text-muted text-xs font-semibold">≤ 1.50%</span>
                    </div>

                    <div className="flex justify-between items-center">
                      <span className="text-text-secondary">Tổng số dòng gạch có chênh lệch:</span>
                      <strong className="text-status-error font-mono">{drawerAudit.discrepancyLinesCount || 0} dòng</strong>
                    </div>

                    <div className="flex justify-between items-center border-t border-border-divider pt-2">
                      <span className="font-bold text-brand">Tổng giá trị tổn thất ròng:</span>
                      <strong className="font-mono text-status-error text-base">{formatVND(drawerAudit.totalDiffValue || 0)}</strong>
                    </div>
                  </div>
                </div>

                {/* Discrepancy Items List Table in Tab 3 */}
                {drawerAudit.items && drawerAudit.items.filter((i) => i.diffBoxes !== 0).length > 0 && (
                  <div className="p-3.5 rounded-xl border border-border-divider bg-white space-y-2.5 shadow-2xs">
                    <span className="font-bold text-text-main text-xs uppercase tracking-wider block">
                      Danh Sách Các Dòng Lệch Tồn Thực Tế ({drawerAudit.items.filter((i) => i.diffBoxes !== 0).length} dòng)
                    </span>
                    <div className="space-y-2">
                      {drawerAudit.items
                        .filter((i) => i.diffBoxes !== 0)
                        .map((disc) => (
                          <div
                            key={disc.id}
                            className="p-2.5 rounded-lg border border-border-divider bg-bg-neutral/30 flex justify-between items-center text-xs"
                          >
                            <div>
                              <div className="font-bold text-text-main">{disc.productName}</div>
                              <div className="text-[11px] text-text-muted font-mono">
                                SKU: {disc.productSku} • Lô: {disc.lotNumber} • Vị trí: {disc.locationCode || 'K1-01'}
                              </div>
                              {disc.defectReason && (
                                <div className="text-[10px] text-status-error mt-0.5 font-medium">
                                  {disc.defectReason}
                                </div>
                              )}
                            </div>
                            <div className="text-right shrink-0">
                              <span className="font-mono font-bold text-status-error block">
                                {disc.diffBoxes > 0 ? `+${disc.diffBoxes}` : disc.diffBoxes} hộp ({formatVND(disc.diffValue)})
                              </span>
                              <span className="text-[10px] text-text-muted font-mono block">
                                {disc.diffSqm > 0 ? `+${disc.diffSqm}` : disc.diffSqm} m²
                              </span>
                            </div>
                          </div>
                        ))}
                    </div>
                  </div>
                )}

                <div className="p-3.5 rounded-xl border border-border-divider bg-bg-neutral/40 space-y-2">
                  <span className="font-bold text-text-main block">Phân Rã Nguyên Nhân Chênh Lệch</span>
                  <div className="space-y-1.5 text-[11px] text-text-secondary">
                    <div className="flex justify-between">
                      <span>• Nứt mẻ góc khi xe nâng xếp chồng pallet:</span>
                      <strong className="text-text-main font-mono">60%</strong>
                    </div>
                    <div className="flex justify-between">
                      <span>• Ẩm ướt chân tường rạn men lưu kho:</span>
                      <strong className="text-text-main font-mono">25%</strong>
                    </div>
                    <div className="flex justify-between">
                      <span>• Sai lệch kiểm đếm bốc hàng giao bán lẻ:</span>
                      <strong className="text-text-main font-mono">15%</strong>
                    </div>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl border border-border-divider bg-white space-y-2">
                  <span className="font-bold text-text-main block">Phương Án Hạch Toán & Phê Duyệt</span>
                  <p className="text-[11px] text-text-secondary leading-relaxed">
                    Tổn thất nằm trong ngưỡng kiểm soát định mức gạch men lưu kho. Đủ điều kiện lập phiếu điều chỉnh hạch toán vào tài khoản Hao hụt định mức kho (TK 632) theo chính sách Store Owner.
                  </p>
                  {drawerAudit.discrepancyLinesCount !== undefined && drawerAudit.discrepancyLinesCount > 0 && (
                    <div className="pt-1">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setDrawerOpen(false);
                          navigate('/adjustments');
                        }}
                        leftIcon={<AuditOutlined />}
                        className="text-xs font-semibold"
                      >
                        Chuyển sang module Điều Chỉnh Tồn Kho
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 4: PROGRESS LOG */}
            {drawerTab === 'progress_log' && (
              <div className="space-y-3.5 text-xs">
                <div className="p-4 rounded-xl border border-border-divider bg-white space-y-4 shadow-2xs">
                  <div className="flex items-start gap-3">
                    <span className="w-6 h-6 rounded-full bg-brand text-white flex items-center justify-center font-bold text-xs shrink-0">
                      1
                    </span>
                    <div>
                      <span className="font-bold text-text-main">Ban hành quyết định & Khóa cut-off giao dịch</span>
                      <p className="text-text-muted text-[11px]">{drawerAudit.code} • Khóa chứng từ lúc {drawerAudit.cutOffTime}</p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <span className={`w-6 h-6 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${
                      drawerAudit.status !== 'draft' ? 'bg-brand text-white' : 'bg-bg-neutral text-text-muted'
                    }`}>
                      2
                    </span>
                    <div>
                      <span className="font-bold text-text-main">Đếm mù đợt 1 & Đợt 2 chéo độc lập</span>
                      <p className="text-text-muted text-[11px]">Bắt đầu: {drawerAudit.countStartDate} • Các tổ đếm không thấy số tồn sổ sách</p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <span className={`w-6 h-6 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${
                      drawerAudit.status === 'completed' || (drawerAudit.items && drawerAudit.items.length > 0)
                        ? 'bg-brand text-white'
                        : 'bg-bg-neutral text-text-muted'
                    }`}>
                      3
                    </span>
                    <div>
                      <span className="font-bold text-text-main">Đối soát số liệu & KCS phúc tra chênh lệch</span>
                      <p className="text-text-muted text-[11px]">So khớp kết quả giữa 2 tổ đếm và xác định nguyên nhân vỡ mẻ góc</p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <span className={`w-6 h-6 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${
                      drawerAudit.status === 'completed' ? 'bg-brand text-white' : 'bg-bg-neutral text-text-muted'
                    }`}>
                      4
                    </span>
                    <div>
                      <span className="font-bold text-text-main">Store Owner chốt số & Ban hành phiếu điều chỉnh</span>
                      <p className="text-text-muted text-[11px]">
                        {drawerAudit.status === 'completed'
                          ? `Đã hoàn tất đối soát & sinh phiếu điều chỉnh kho ${drawerAudit.adjustmentCode || ''}`
                          : 'Chờ Store Owner phê duyệt phương án hạch toán'}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </Drawer>

      {/* 6. Modal Tạo đợt kiểm kê */}
      <Dialog
        open={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        title="Tạo Đợt Kiểm Kê Kho Gạch Mới"
        width={560}
        footer={
          <div className="flex justify-end gap-2 pt-2 border-t border-border-divider">
            <Button variant="outline" onClick={() => setCreateModalOpen(false)}>
              Huỷ
            </Button>
            <Button variant="primary" onClick={handleCreateAudit}>
              Tạo đợt kiểm kê
            </Button>
          </div>
        }
      >
        <div className="space-y-3.5 py-2 text-xs">
          <div>
            <label className="block font-semibold text-text-main mb-1">
              Tên đợt kiểm kê <span className="text-status-error">*</span>:
            </label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-text-main mb-1">Kho kiểm kê:</label>
              <Select
                value={warehouseName}
                onChange={(v) => setWarehouseName(v as string)}
                options={warehouses.map((w) => ({ value: w.name, label: w.name }))}
                className="w-full"
              />
            </div>
            <div>
              <label className="block font-semibold text-text-main mb-1">Hình thức kiểm kê:</label>
              <Select
                value={type}
                onChange={(v) => setType(v as StocktakeAudit['type'])}
                options={[
                  { value: 'all', label: 'Toàn bộ kho' },
                  { value: 'zone', label: 'Theo khu / vị trí kệ' },
                  { value: 'category', label: 'Theo nhóm gạch' },
                  { value: 'cycle', label: 'Kiểm kê xoay vòng' },
                ]}
                className="w-full"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-text-main mb-1">Phạm vi kiểm kê:</label>
            <Input value={scope} onChange={(e) => setScope(e.target.value)} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-text-main mb-1">Thời điểm Cut-off:</label>
              <Input value={cutOffTime} onChange={(e) => setCutOffTime(e.target.value)} />
            </div>
            <div>
              <label className="block font-semibold text-text-main mb-1">Ngày bắt đầu đếm:</label>
              <Input value={countStartDate} onChange={(e) => setCountStartDate(e.target.value)} />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-text-main mb-1">Trưởng ban kiểm kê phụ trách:</label>
            <Input value={managerName} onChange={(e) => setManagerName(e.target.value)} />
          </div>

          <div className="bg-bg-neutral/40 p-3 rounded-xl border border-border-divider space-y-2.5">
            <div className="flex items-center justify-between">
              <div>
                <span className="font-semibold text-text-main block">
                  Đếm mù (Ẩn số lượng sổ sách)
                </span>
                <span className="text-[11px] text-brand font-medium">
                  Mặc định BẬT: Nhân viên đếm không nhìn thấy số tồn sổ sách để tránh gian lận
                </span>
              </div>
              <Switch checked={blindCount} onChange={(c) => setBlindCount(c)} />
            </div>

            <div className="flex items-center justify-between border-t border-border-divider/50 pt-2">
              <div>
                <span className="font-semibold text-text-main block">
                  Khóa giao dịch xuất nhập khi đếm
                </span>
                <span className="text-[11px] text-text-muted">
                  Chặn phát sinh chứng từ trong phạm vi cho tới khi hoàn tất kiểm kê
                </span>
              </div>
              <Switch checked={lockTransactions} onChange={(c) => setLockTransactions(c)} />
            </div>
          </div>
        </div>
      </Dialog>

      {/* 7. Blind Count Simulator Modal */}
      <Dialog
        open={simulatorOpen}
        onClose={() => setSimulatorOpen(false)}
        title="Mô Phỏng Phiếu Đếm Mù Hiện Trường"
        width={560}
        footer={
          <div className="flex justify-between items-center w-full pt-2 border-t border-border-divider">
            <span className="text-[11px] text-text-muted">Chế độ Store Owner</span>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setSimulatorOpen(false)}>
                Đóng
              </Button>
              <Button
                variant="primary"
                onClick={() => setRevealed(true)}
                rightIcon={<ArrowRightOutlined />}
              >
                Mở khóa đối chiếu sổ sách
              </Button>
            </div>
          </div>
        }
      >
        <div className="space-y-4 py-2 text-xs">
          {/* Select sample tile */}
          <div className="flex items-center gap-2">
            <span className="font-semibold text-text-muted">Chọn mặt hàng mô phỏng:</span>
            <div className="flex gap-1.5">
              <Button
                variant={simulatorSku === 'prime' ? 'primary' : 'outline'}
                size="sm"
                onClick={() => {
                  setSimulatorSku('prime');
                  setSimulatedCountInput(48);
                  setRevealed(false);
                }}
                className="text-xs"
              >
                Prime 800×800
              </Button>
              <Button
                variant={simulatorSku === 'catalan' ? 'primary' : 'outline'}
                size="sm"
                onClick={() => {
                  setSimulatorSku('catalan');
                  setSimulatedCountInput(58);
                  setRevealed(false);
                }}
                className="text-xs"
              >
                Catalan 600×1200
              </Button>
            </div>
          </div>

          {/* Product Header Card */}
          <div className="p-3.5 bg-brand-light/30 rounded-xl border border-border-brand space-y-1">
            <p className="font-bold text-text-main text-sm">
              {simulatorSku === 'prime'
                ? 'Gạch Lát Nền Prime 800×800 Khắc Kim Bóng Kiếng'
                : 'Gạch Catalan Khổ Lớn Porcelain Kháng Khuẩn 600×1200'}
            </p>
            <p className="text-text-muted font-mono">
              SKU: {simulatorSku === 'prime' ? 'GK-PRI-8080-A1' : 'GK-CAT-6012-A1'} • Lô:{' '}
              <strong>{simulatorSku === 'prime' ? 'LOT-PRI-202608-B08' : 'LOT-CAT-202606-C03'}</strong> • Vị trí:{' '}
              <strong className="text-brand">{simulatorSku === 'prime' ? 'K1-A-01-02' : 'K1-B-03-01'}</strong>
            </p>
          </div>

          <div className="p-3.5 rounded-xl border border-border-divider bg-white space-y-3">
            {/* Locked book quantity */}
            <div className="flex justify-between items-center">
              <span className="text-text-muted">Số lượng sổ sách trên hệ thống:</span>
              <span className="font-mono font-bold text-brand bg-brand-light px-2.5 py-1 rounded">
                {revealed ? (
                  simulatorSku === 'prime' ? '50 hộp (96.0 m²)' : '60 hộp (86.4 m²)'
                ) : (
                  <span className="inline-flex items-center gap-1">
                    <LockOutlined className="text-xs" /> [ẨN VÌ CHẾ ĐỘ ĐẾM MÙ]
                  </span>
                )}
              </span>
            </div>

            {/* Actual count input */}
            <div className="pt-2 border-t border-border-divider">
              <label className="block font-semibold text-text-main mb-1.5">
                Số lượng nhân viên kho đếm thực tế (hộp):
              </label>
              <div className="flex gap-2 items-center">
                <Input
                  type="number"
                  value={simulatedCountInput}
                  onChange={(e) => setSimulatedCountInput(Number(e.target.value))}
                  className="w-32 font-mono font-bold text-sm"
                />
                <span className="font-semibold text-text-main">hộp</span>
                <span className="text-text-muted text-[11px]">
                  (≈ {Math.round(simulatedCountInput * (simulatorSku === 'prime' ? 1.92 : 1.44) * 100) / 100} m²)
                </span>
              </div>
            </div>

            {/* Result when revealed */}
            {revealed && (
              <div className="mt-3 p-3 rounded-lg bg-status-error/10 border border-status-error/20 text-status-error space-y-1.5">
                <div className="font-bold flex items-center justify-between text-xs">
                  <span>Kết quả so khớp đối soát:</span>
                  <span className="font-mono text-sm">
                    {simulatorSku === 'prime'
                      ? `LỆCH: ${simulatedCountInput - 50} hộp (${Math.round((simulatedCountInput - 50) * 1.92 * 100) / 100} m²)`
                      : `LỆCH: ${simulatedCountInput - 60} hộp (${Math.round((simulatedCountInput - 60) * 1.44 * 100) / 100} m²)`}
                  </span>
                </div>
                <p className="text-[11px] leading-relaxed">
                  Hệ thống tự động đồng bộ sang module Điều Chỉnh Tồn Kho để Store Owner xem xét biên bản hiện trường và phê duyệt tài khoản hao hụt nứt vỡ!
                </p>
                <div className="pt-1">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setSimulatorOpen(false);
                      navigate('/adjustments');
                    }}
                    leftIcon={<AuditOutlined />}
                    className="text-xs font-semibold bg-white"
                  >
                    Mở màn hình Điều Chỉnh Tồn Kho
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      </Dialog>
    </div>
  );
};
