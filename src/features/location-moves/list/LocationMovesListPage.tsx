import React, { useMemo, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { getCurrentUser, useCurrentRole } from '@shared/hooks';
import { locationMoveStore } from '@features/location-moves/locationMoveStore';
import type {
  LocationMove,
  LocationMoveFilterOptions,
} from '@features/location-moves/locationMoveTypes';
import {
  CreateLocationMoveDrawer,
  LocationMovesAdvancedDrawer,
  LocationMovesHeader,
  LocationMovesKpiCards,
  LocationMovesTable,
  type PrefillMoveData,
} from './components';

export const LocationMovesListPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const currentRole = useCurrentRole();
  const currentUser = getCurrentUser();

  // Compute prefill directly from query parameters or route state
  const initialPrefill = useMemo<PrefillMoveData | null>(() => {
    const fromLocId = searchParams.get('fromLocationId');
    const fromLocCode = searchParams.get('fromLocationCode');
    const prodId = searchParams.get('productId');
    const prodSku = searchParams.get('productSku') || searchParams.get('sku');
    const lotNum = searchParams.get('lotNumber');

    const navState = location.state as
      | { prefillLotId?: string; prefillSku?: string; fromLocation?: string }
      | undefined;

    if (
      fromLocId ||
      fromLocCode ||
      prodId ||
      prodSku ||
      lotNum ||
      navState?.prefillLotId ||
      navState?.prefillSku
    ) {
      return {
        fromLocationId: fromLocId || undefined,
        fromLocationCode: fromLocCode || navState?.fromLocation || undefined,
        productId: prodId || undefined,
        productSku: prodSku || navState?.prefillSku || undefined,
        lotNumber: lotNum || undefined,
        lotId: navState?.prefillLotId || undefined,
        warehouseId:
          currentRole === 'warehouse' && currentUser?.warehouseId
            ? currentUser.warehouseId
            : 'wh-01',
      };
    }
    return null;
  }, [searchParams, location.state, currentRole, currentUser]);

  const [advancedDrawerOpen, setAdvancedDrawerOpen] = useState(false);
  const [createDrawerOpen, setCreateDrawerOpen] = useState(Boolean(initialPrefill));
  const [prefillData, setPrefillData] = useState<PrefillMoveData | null>(initialPrefill);

  // Initial filters
  const [filters, setFilters] = useState<LocationMoveFilterOptions>(() => {
    const initialWh =
      currentRole === 'warehouse' && currentUser?.warehouseId
        ? currentUser.warehouseId
        : 'all';
    return {
      status: 'all',
      warehouseId: initialWh,
      search: '',
    };
  });

  const [draftFilters, setDraftFilters] = useState<LocationMoveFilterOptions>(filters);

  // Filtered moves
  const filteredMoves: LocationMove[] = useMemo(() => {
    return locationMoveStore.filterMoves(filters);
  }, [filters]);

  // All moves for KPI statistics (unfiltered by search/status for overall stats)
  const allMoves: LocationMove[] = useMemo(() => {
    if (filters.warehouseId && filters.warehouseId !== 'all') {
      return locationMoveStore.filterMoves({ warehouseId: filters.warehouseId });
    }
    return locationMoveStore.getAll();
  }, [filters.warehouseId]);

  const handleOpenAdvanced = () => {
    setDraftFilters({ ...filters });
    setAdvancedDrawerOpen(true);
  };

  const handleApplyAdvanced = () => {
    setFilters({ ...draftFilters });
    setAdvancedDrawerOpen(false);
  };

  const handleResetFilters = () => {
    const resetValues: LocationMoveFilterOptions = {
      status: 'all',
      warehouseId: currentRole === 'warehouse' && currentUser?.warehouseId ? currentUser.warehouseId : 'all',
      search: '',
      fromLocationCode: '',
      toLocationCode: '',
      productSku: '',
      actor: '',
    };
    setFilters(resetValues);
    setDraftFilters(resetValues);
    setAdvancedDrawerOpen(false);
  };

  const handleCreateSuccess = (newMove: LocationMove) => {
    setCreateDrawerOpen(false);
    setPrefillData(null);
    navigate(`/location-moves/${newMove.id}`);
  };

  return (
    <div className='w-full min-w-0 space-y-6 p-6'>
      {/* 1. Header */}
      <LocationMovesHeader
        onOpenCreateDrawer={() => {
          setPrefillData(null);
          setCreateDrawerOpen(true);
        }}
      />

      {/* 2. KPI Summary Cards */}
      <LocationMovesKpiCards moves={allMoves} />

      {/* 3. Table with Quick Status Tabs & Filter Bar */}
      <LocationMovesTable
        moves={filteredMoves}
        filters={filters}
        onFilterChange={setFilters}
        onOpenAdvancedFilter={handleOpenAdvanced}
        onResetFilters={handleResetFilters}
      />

      {/* 4. Advanced Search Drawer */}
      <LocationMovesAdvancedDrawer
        open={advancedDrawerOpen}
        filters={filters}
        draftFilters={draftFilters}
        onChangeDraft={setDraftFilters}
        onClose={() => setAdvancedDrawerOpen(false)}
        onApply={handleApplyAdvanced}
        onReset={handleResetFilters}
      />

      {/* 5. Create Location Move Drawer Form (UC-57) */}
      <CreateLocationMoveDrawer
        open={createDrawerOpen}
        prefill={prefillData}
        onClose={() => {
          setCreateDrawerOpen(false);
          setPrefillData(null);
        }}
        onSuccess={handleCreateSuccess}
      />
    </div>
  );
};

