import type { FC } from 'react';
import { getCurrentUser } from '@shared/hooks';
import { useInventoryList } from './hooks/useInventoryList';
import {
  ChangeStockStatusModal,
  InventoryAdvancedDrawer,
  InventoryBalanceDetailDrawer,
  InventoryFilterBar,
  InventoryKpiStrip,
  InventoryListHeader,
  InventoryTable,
} from './components';

export const InventoryPage: FC = () => {
  const currentUser = getCurrentUser();
  const {
    role,
    isWarehouse,
    isAccountant,
    isSales,
    isOwner,
    assignedWarehouseName,
    warehouses,
    salesPolicy,
    searchQuery,
    setSearchQuery,
    activeStatusTab,
    setActiveStatusTab,
    viewMode,
    setViewMode,
    draftFilters,
    setDraftFilters,
    isDrawerOpen,
    setIsDrawerOpen,
    filteredBalances,
    kpiStats,
    activeFilterTags,
    hasActiveAdvancedFilters,
    handleOpenDrawer,
    handleApplyDrawer,
    handleResetDrawer,
    handleClearAllFilters,
    handleRefresh,
    handleExportCsv,
    selectedBalanceForDetail,
    setSelectedBalanceForDetail,
    selectedBalanceForStatusChange,
    setSelectedBalanceForStatusChange,
    handleStatusChangeConfirm,
  } = useInventoryList();

  return (
    <div className="w-full min-w-0 space-y-6 p-6">
      <InventoryListHeader
        role={role}
        isWarehouse={isWarehouse}
        assignedWarehouseName={assignedWarehouseName}
        onExportCsv={handleExportCsv}
        onRefresh={handleRefresh}
      />

      <InventoryKpiStrip
        stats={kpiStats}
        isAccountant={isAccountant}
        isSales={isSales}
        isWarehouse={isWarehouse}
        isOwner={isOwner}
      />

      <InventoryFilterBar
        isSales={isSales}
        canGroup={isWarehouse || isOwner}
        activeStatusTab={activeStatusTab}
        onSelectStatusTab={setActiveStatusTab}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        hasActiveAdvancedFilters={hasActiveAdvancedFilters}
        onOpenAdvancedDrawer={handleOpenDrawer}
        activeFilterTags={activeFilterTags}
        onClearAllFilters={handleClearAllFilters}
      />

      <InventoryTable
        balances={filteredBalances}
        role={role}
        isWarehouse={isWarehouse}
        isAccountant={isAccountant}
        isSales={isSales}
        isOwner={isOwner}
        onOpenDetail={setSelectedBalanceForDetail}
        onOpenStatusChange={setSelectedBalanceForStatusChange}
        onClearFilters={handleClearAllFilters}
      />

      <InventoryAdvancedDrawer
        open={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        onApply={handleApplyDrawer}
        onReset={handleResetDrawer}
        draftFilters={draftFilters}
        setDraftFilters={setDraftFilters}
        warehouses={warehouses}
        isWarehouse={isWarehouse}
        isAccountant={isAccountant}
        isSales={isSales}
        agingThreshold={salesPolicy.agingInventoryThresholdDays || 180}
      />

      <InventoryBalanceDetailDrawer
        open={Boolean(selectedBalanceForDetail)}
        onClose={() => setSelectedBalanceForDetail(null)}
        balance={selectedBalanceForDetail}
        isAccountant={isAccountant}
        isOwner={isOwner}
        onOpenStatusChange={setSelectedBalanceForStatusChange}
      />

      <ChangeStockStatusModal
        open={Boolean(selectedBalanceForStatusChange)}
        onClose={() => setSelectedBalanceForStatusChange(null)}
        balance={selectedBalanceForStatusChange}
        onConfirm={handleStatusChangeConfirm}
        actorName={currentUser?.name || 'Thủ kho'}
        actorRole={currentUser?.role || role}
      />
    </div>
  );
};
