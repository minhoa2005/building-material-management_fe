import React, { useState, useMemo, useCallback } from 'react';
import {
  EyeInvisibleOutlined,
  PlusOutlined,
  ReloadOutlined,
  SafetyCertificateOutlined,
} from '@ant-design/icons';
import { Button, message } from '@shared/ui';
import { useCurrentRole, getCurrentUser } from '@shared/hooks';
import { ownerStore } from '@features/owner/ownerStore';
import type { StocktakeAudit } from '@features/owner/ownerTypes';
import {
  StocktakesKpiStrip,
  StocktakesSearchDrawer,
  StocktakesTableCard,
  StocktakeReconciliationDrawer,
  StocktakeModals,
} from './components';

export const StocktakesPage: React.FC = () => {
  const currentRole = useCurrentRole();
  const currentUser = getCurrentUser();
  const isWarehouse = currentRole === 'warehouse';
  const canManage = currentRole === 'owner';

  const [audits, setAudits] = useState<StocktakeAudit[]>(() => ownerStore.getStocktakes());
  const warehouses = ownerStore.getWarehouses();

  const assignedWarehouseName = useMemo(() => {
    if (!isWarehouse) return '';
    const wh = warehouses.find((w) => w.id === currentUser?.warehouseId);
    return wh?.name || 'Kho Hà Nội (Kho Tổng)';
  }, [isWarehouse, currentUser?.warehouseId, warehouses]);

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

  // Detail & Reconciliation Drawer state (740px)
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
  const formatVND = useCallback((num: number) => {
    return new Intl.NumberFormat('vi-VN').format(Math.round(num)) + ' đ';
  }, []);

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
  const handleOpenAdvancedSearch = useCallback(() => {
    setDraftWarehouse(selectedWarehouse);
    setDraftType(selectedType);
    setDraftBlindOnly(blindOnly);
    setAdvancedSearchOpen(true);
  }, [selectedWarehouse, selectedType, blindOnly]);

  const handleApplyAdvancedSearch = useCallback(() => {
    setSelectedWarehouse(draftWarehouse);
    setSelectedType(draftType);
    setBlindOnly(draftBlindOnly);
    setAdvancedSearchOpen(false);
  }, [draftWarehouse, draftType, draftBlindOnly]);

  const clearAllFilters = useCallback(() => {
    setSearchQuery('');
    setSelectedWarehouse('all');
    setSelectedType('all');
    setBlindOnly(false);
    setDraftWarehouse('all');
    setDraftType('all');
    setDraftBlindOnly(false);
    setActiveTab('all');
  }, []);

  const clearAdvancedFilters = useCallback(() => {
    setSelectedWarehouse('all');
    setSelectedType('all');
    setBlindOnly(false);
    setDraftWarehouse('all');
    setDraftType('all');
    setDraftBlindOnly(false);
  }, []);

  // Reset Mock Data handler
  const handleResetMockData = useCallback(() => {
    const list = ownerStore.resetStocktakes();
    setAudits(list);
    message.success('Đã tải lại toàn bộ 7 đợt kiểm kê mẫu với chi tiết gạch ốp lát!');
  }, []);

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

      // Filter by assigned warehouse for warehouse staff
      if (isWarehouse && assignedWarehouseName) {
        const matchWh =
          a.warehouseName.toLowerCase().includes(assignedWarehouseName.toLowerCase()) ||
          assignedWarehouseName.toLowerCase().includes(a.warehouseName.toLowerCase());
        if (!matchWh) return false;
      }

      return true;
    });
  }, [audits, activeTab, selectedWarehouse, selectedType, blindOnly, searchQuery, isWarehouse, assignedWarehouseName]);

  // Open Drawer
  const handleOpenDrawer = useCallback((audit: StocktakeAudit) => {
    setDrawerAudit(audit);
    setDrawerTab('items_reconciliation');
    setFilterDiscrepancyOnly(false);
    setDrawerItemSearch('');
    setDrawerOpen(true);
  }, []);

  // Open Create Modal
  const handleOpenCreate = useCallback(() => {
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
  }, [warehouseName, warehouses]);

  // Confirm Create Audit
  const handleCreateAudit = useCallback(() => {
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
  }, [title, warehouseName, type, scope, cutOffTime, countStartDate, managerName, blindCount, countTimes, lockTransactions]);

  return (
    <div className="w-full min-w-0 space-y-6 p-6">
        {/* 1. Header with Title & Quick Buttons */}
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between pb-1">
          <div className="space-y-1.5">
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
            {canManage && (
              <Button
                variant="primary"
                size="md"
                leftIcon={<PlusOutlined />}
                onClick={handleOpenCreate}
                className="font-bold shadow-sm"
              >
                + Tạo đợt kiểm kê
              </Button>
            )}
          </div>
        </div>

        {/* 2. Top Summary KPI Cards */}
        <StocktakesKpiStrip
          stats={stats}
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          formatVND={formatVND}
        />

        {/* 3. Main Card Table with Search, Filter Drawer, and Tabs */}
        <StocktakesTableCard
          audits={audits}
          filteredAudits={filteredAudits}
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          onOpenAdvancedSearch={handleOpenAdvancedSearch}
          activeAdvancedCount={activeAdvancedCount}
          hasActiveFilters={hasActiveFilters}
          clearAllFilters={clearAllFilters}
          selectedWarehouse={selectedWarehouse}
          setSelectedWarehouse={setSelectedWarehouse}
          selectedType={selectedType}
          setSelectedType={setSelectedType}
          blindOnly={blindOnly}
          setBlindOnly={setBlindOnly}
          inProgressCount={stats.inProgressCount}
          discrepancyCount={stats.discrepancyCount}
          completedCount={stats.completedCount}
          draftCount={stats.draftCount}
          onOpenDrawer={handleOpenDrawer}
          onOpenSimulator={() => {
            setRevealed(false);
            setSimulatorOpen(true);
          }}
          formatVND={formatVND}
        />

        {/* 4. Right Slide-over Advanced Search Drawer */}
        <StocktakesSearchDrawer
          open={advancedSearchOpen}
          onClose={() => setAdvancedSearchOpen(false)}
          onApply={handleApplyAdvancedSearch}
          onReset={clearAdvancedFilters}
          draftWarehouse={draftWarehouse}
          setDraftWarehouse={setDraftWarehouse}
          draftType={draftType}
          setDraftType={setDraftType}
          draftBlindOnly={draftBlindOnly}
          setDraftBlindOnly={setDraftBlindOnly}
          warehouseOptions={warehouseOptions}
        />

        {/* 5. Detail & Reconciliation Drawer (740px Width) */}
        <StocktakeReconciliationDrawer
          open={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          audit={drawerAudit}
          drawerTab={drawerTab}
          setDrawerTab={setDrawerTab}
          filterDiscrepancyOnly={filterDiscrepancyOnly}
          setFilterDiscrepancyOnly={setFilterDiscrepancyOnly}
          drawerItemSearch={drawerItemSearch}
          setDrawerItemSearch={setDrawerItemSearch}
          formatVND={formatVND}
        />

        {/* 6 & 7. Modals */}
        <StocktakeModals
          createModalOpen={createModalOpen}
          onCloseCreateModal={() => setCreateModalOpen(false)}
          title={title}
          setTitle={setTitle}
          warehouseName={warehouseName}
          setWarehouseName={setWarehouseName}
          type={type}
          setType={setType}
          scope={scope}
          setScope={setScope}
          cutOffTime={cutOffTime}
          setCutOffTime={setCutOffTime}
          countStartDate={countStartDate}
          setCountStartDate={setCountStartDate}
          managerName={managerName}
          setManagerName={setManagerName}
          blindCount={blindCount}
          setBlindCount={setBlindCount}
          lockTransactions={lockTransactions}
          setLockTransactions={setLockTransactions}
          warehouses={warehouses}
          onConfirmCreate={handleCreateAudit}
          simulatorOpen={simulatorOpen}
          onCloseSimulator={() => setSimulatorOpen(false)}
          simulatorSku={simulatorSku}
          setSimulatorSku={setSimulatorSku}
          simulatedCountInput={simulatedCountInput}
          setSimulatedCountInput={setSimulatedCountInput}
          revealed={revealed}
          setRevealed={setRevealed}
        />
      </div>
  );
};
