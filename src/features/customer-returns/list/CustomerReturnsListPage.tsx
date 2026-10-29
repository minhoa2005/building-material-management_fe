import React from 'react';
import { useCustomerReturnsList } from './hooks/useCustomerReturnsList';
import {
  CustomerReturnsAdvancedDrawer,
  CustomerReturnsFilterBar,
  CustomerReturnsKpiStrip,
  CustomerReturnsListHeader,
  CustomerReturnsTable,
} from './components';

export const CustomerReturnsListPage: React.FC = () => {
  const {
    isWarehouse,
    isAccountant,
    isSales,
    isOwner,
    assignedWarehouseName,
    warehouses,
    searchQuery,
    setSearchQuery,
    quickStatusTab,
    setQuickStatusTab,
    draftFilters,
    setDraftFilters,
    isDrawerOpen,
    setIsDrawerOpen,
    activeFilterTags,
    hasActiveAdvancedFilters,
    filteredReturns,
    kpiStats,
    handleOpenDrawer,
    handleApplyDrawer,
    handleResetDrawer,
    handleClearAllFilters,
    handleExportCsv,
  } = useCustomerReturnsList();

  return (
    <div className='w-full min-w-0 space-y-6 p-6'>
      {/* 1. Header & Actions */}
      <CustomerReturnsListHeader
        isSales={isSales}
        isWarehouse={isWarehouse}
        isAccountant={isAccountant}
        isOwner={isOwner}
        assignedWarehouseName={assignedWarehouseName}
        onExportCsv={handleExportCsv}
      />

      {/* 2. KPI Summary Strip */}
      <CustomerReturnsKpiStrip
        stats={kpiStats}
        activeTab={quickStatusTab}
        onSelectTab={setQuickStatusTab}
      />

      {/* 3. Search & Filters Bar */}
      <CustomerReturnsFilterBar
        activeTab={quickStatusTab}
        onSelectTab={setQuickStatusTab}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        hasActiveAdvancedFilters={hasActiveAdvancedFilters}
        onOpenAdvancedDrawer={handleOpenDrawer}
        activeFilterTags={activeFilterTags}
        onClearAllFilters={handleClearAllFilters}
      />

      {/* 4. Table */}
      <CustomerReturnsTable
        returns={filteredReturns}
        isWarehouse={isWarehouse}
        isSales={isSales}
        onClearFilters={activeFilterTags.length > 0 ? handleClearAllFilters : undefined}
      />

      {/* 5. Advanced Search Drawer */}
      <CustomerReturnsAdvancedDrawer
        open={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        onApply={handleApplyDrawer}
        onReset={handleResetDrawer}
        filters={draftFilters}
        onFiltersChange={setDraftFilters}
        warehouses={warehouses}
        isWarehouse={isWarehouse}
        isSales={isSales}
      />
    </div>
  );
};
export default CustomerReturnsListPage;
