import type { FC } from 'react';

import {
  InventoryMovementsAdvancedDrawer,
  InventoryMovementsFilterBar,
  InventoryMovementsHeader,
  InventoryMovementsKpiStrip,
  InventoryMovementsTable,
} from './components';
import { useInventoryMovementsList } from './hooks/useInventoryMovementsList';

export const InventoryMovementsPage: FC = () => {
  const {
    isWarehouse,
    assignedWarehouseName,
    warehouses,
    searchQuery,
    setSearchQuery,
    quickDocTypeTab,
    setQuickDocTypeTab,
    draftFilters,
    setDraftFilters,
    isDrawerOpen,
    setIsDrawerOpen,
    filteredMovements,
    kpiStats,
    activeFilterTags,
    hasActiveAdvancedFilters,
    handleOpenDrawer,
    handleApplyDrawer,
    handleResetDrawer,
    handleClearAllFilters,
    handleRefresh,
    handleExportCsv,
  } = useInventoryMovementsList();

  return (
    <div className="w-full min-w-0 space-y-6 p-6">
      {/* 1. Tiêu đề trang & Thao tác chung */}
      <InventoryMovementsHeader
        isWarehouse={isWarehouse}
        assignedWarehouseName={assignedWarehouseName}
        onExportCsv={handleExportCsv}
        onRefresh={handleRefresh}
      />

      {/* 2. Thẻ KPI tổng hợp biến động */}
      <InventoryMovementsKpiStrip stats={kpiStats} />

      {/* 3. Thanh bộ lọc nhanh & Tìm kiếm căn phải */}
      <InventoryMovementsFilterBar
        activeDocTypeTab={quickDocTypeTab}
        onSelectDocTypeTab={setQuickDocTypeTab}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        hasActiveAdvancedFilters={hasActiveAdvancedFilters}
        onOpenAdvancedDrawer={handleOpenDrawer}
        activeFilterTags={activeFilterTags}
        onClearAllFilters={handleClearAllFilters}
      />

      {/* 4. Bảng dữ liệu biến động tồn kho (≤7 visible columns + expandable row) */}
      <InventoryMovementsTable
        movements={filteredMovements}
        onClearFilters={
          hasActiveAdvancedFilters || searchQuery || quickDocTypeTab !== 'all'
            ? handleClearAllFilters
            : undefined
        }
      />

      {/* 5. Drawer lọc nâng cao */}
      <InventoryMovementsAdvancedDrawer
        open={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        onApply={handleApplyDrawer}
        onReset={handleResetDrawer}
        filters={draftFilters}
        onFiltersChange={setDraftFilters}
        warehouses={warehouses}
        isWarehouse={isWarehouse}
      />
    </div>
  );
};
