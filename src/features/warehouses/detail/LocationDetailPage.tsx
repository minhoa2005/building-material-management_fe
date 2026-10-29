import React, { useMemo, useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeftOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import {
  Alert,
  Button,
  Card,
  EmptyState,
  Loader,
} from '@shared/ui';
import { getCurrentUser, useCurrentRole } from '@shared/hooks';
import { inventoryStore } from '@features/inventory/inventoryStore';
import { movementStore } from '@features/inventory/movementStore';
import { ownerStore } from '@shared/lib';
import type { InventoryBalance } from '@features/inventory/inventoryTypes';
import type { StockMovement } from '@features/inventory/movementTypes';
import type { WarehouseLocation } from '@features/warehouses/types';

import {
  LocationDetailHeader,
  LocationDetailOverviewCard,
  LocationGoodsTable,
  LocationMovementHistoryTable,
} from './components';

export const LocationDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const currentRole = useCurrentRole();
  const currentUser = getCurrentUser();

  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Simulated short load for smooth mounting transition
    const timer = setTimeout(() => {
      setLoading(false);
    }, 120);
    return () => clearTimeout(timer);
  }, [id]);

  // Retrieve location data
  const location: WarehouseLocation | undefined = useMemo(() => {
    if (!id) return undefined;
    return ownerStore.getLocationById(id);
  }, [id]);

  // Check role permission context
  const isWarehouse = currentRole === 'warehouse';
  const isOtherWarehouse = Boolean(
    isWarehouse &&
      currentUser?.warehouseId &&
      location?.warehouseId &&
      location.warehouseId !== currentUser.warehouseId,
  );

  // Retrieve goods balances for this location
  const balances: InventoryBalance[] = useMemo(() => {
    if (!location) return [];
    const locCodeLower = location.code.toLowerCase();
    const locIdLower = location.id.toLowerCase();

    return inventoryStore.getBalances().filter((b) => {
      return (
        b.locationId?.toLowerCase() === locIdLower ||
        b.locationCode?.toLowerCase() === locCodeLower
      );
    });
  }, [location]);

  // Retrieve in/out movements for this location
  const movements: StockMovement[] = useMemo(() => {
    if (!location) return [];
    const locCodeLower = location.code.toLowerCase();
    const locIdLower = location.id.toLowerCase();

    return movementStore.getMovements().filter((m) => {
      return (
        m.fromLocationCode?.toLowerCase() === locCodeLower ||
        m.toLocationCode?.toLowerCase() === locCodeLower ||
        m.fromLocationId?.toLowerCase() === locIdLower ||
        m.toLocationId?.toLowerCase() === locIdLower
      );
    });
  }, [location]);

  // 1. Loading State
  if (loading) {
    return (
      <div className="w-full min-w-0 space-y-6 p-6">
        <Card className="p-12 flex flex-col items-center justify-center">
          <Loader label="Đang tải thông tin vị trí lưu trữ..." />
        </Card>
      </div>
    );
  }

  // 2. Not Found State
  if (!location) {
    return (
      <div className="w-full min-w-0 space-y-6 p-6">
        <Card className="border border-border-card rounded-lg shadow-sm">
          <EmptyState
            description={
              <div className="flex flex-col items-center gap-1.5 py-2">
                <span className="text-base font-semibold text-text-main">
                  Không tìm thấy vị trí lưu trữ
                </span>
                <span className="text-xs text-text-muted">
                  Hệ thống không tìm thấy dữ liệu cho mã vị trí ID: &ldquo;{id}&rdquo;. Vị trí có thể đã bị ngừng sử dụng hoặc đường dẫn không chính xác.
                </span>
              </div>
            }
            action={
              <Button
                type="primary"
                icon={<ArrowLeftOutlined />}
                onClick={() => navigate('/warehouses')}
              >
                Quay lại danh sách kho & vị trí
              </Button>
            }
          />
        </Card>
      </div>
    );
  }

  // 3. Main Detail Screen (Full width 100%)
  return (
    <div className="w-full min-w-0 space-y-6 p-6">
      {/* Header */}
      <LocationDetailHeader
        location={location}
        isOtherWarehouse={isOtherWarehouse}
      />

      {/* Warehouse Access Warning for warehouse staff viewing other warehouse */}
      {isOtherWarehouse && (
        <Alert
          type="warning"
          showIcon
          icon={<WarningOutlined />}
          title="Vị trí thuộc kho ngoài quyền phụ trách trực tiếp"
          description={`Bạn đang đăng nhập với quyền Thủ kho phụ trách ${currentUser?.warehouseId === 'wh-01' ? 'Kho Hà Nội' : 'Kho Đông Anh'}, vị trí này thuộc ${location.warehouseName}. Dữ liệu hiển thị ở chế độ tham khảo và chỉ đọc.`}
          className="border border-amber-200 bg-amber-50"
        />
      )}

      {/* Specification & KPI Overview Cards */}
      <LocationDetailOverviewCard
        location={location}
        balances={balances}
      />

      {/* 1. Goods currently stored at location */}
      <LocationGoodsTable
        location={location}
        balances={balances}
      />

      {/* 2. In/Out movement history for this location */}
      <LocationMovementHistoryTable
        location={location}
        movements={movements}
      />
    </div>
  );
};

export default LocationDetailPage;


