import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeftOutlined } from '@ant-design/icons';
import { Breadcrumb, Button, Empty } from '@shared/ui';
import { getCurrentUser } from '@shared/hooks';
import { inventoryStore } from '@features/owner/inventoryStore';
import { movementStore } from '@features/owner/movementStore';
import { ownerStore } from '@features/owner/ownerStore';
import type { TileLot } from '@features/owner/ownerTypes';
import {
  LotAllocationTable,
  LotDetailHeader,
  LotEditModal,
  LotInfoOverviewCard,
  LotMovementTable,
} from './components';

export const LotDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const currentUser = getCurrentUser();
  const isOwner = currentUser?.role === 'owner';

  const [editModalOpen, setEditModalOpen] = useState(false);
  const [updatedLotOverride, setUpdatedLotOverride] = useState<{
    id: string;
    lot: TileLot;
  } | null>(null);

  // Synchronously derive lot data without cascading useEffect
  const lot = useMemo(() => {
    if (updatedLotOverride && updatedLotOverride.id === id) {
      return updatedLotOverride.lot;
    }
    if (!id) return null;
    const allLots = ownerStore.getLots();
    return (
      allLots.find(
        (l) =>
          l.id === id ||
          l.lotNumber.toLowerCase().trim() === id.toLowerCase().trim(),
      ) || null
    );
  }, [id, updatedLotOverride]);

  // Lot balances from inventoryStore
  const balances = useMemo(() => {
    if (!lot) return [];
    return inventoryStore
      .getBalances()
      .filter(
        (b) =>
          b.lotId === lot.id ||
          b.lotNumber.toLowerCase().trim() ===
            lot.lotNumber.toLowerCase().trim(),
      );
  }, [lot]);

  // Lot movements from movementStore
  const movements = useMemo(() => {
    if (!lot) return [];
    return movementStore
      .getMovements()
      .filter(
        (m) =>
          m.lotId === lot.id ||
          m.lotNumber.toLowerCase().trim() ===
            lot.lotNumber.toLowerCase().trim(),
      );
  }, [lot]);

  // Handle lot update from edit modal
  const handleLotUpdated = (updatedLot: TileLot) => {
    setUpdatedLotOverride({ id: updatedLot.id, lot: updatedLot });
  };

  // Not found state
  if (!lot) {
    return (
      <div className='w-full min-w-0 space-y-6 p-6'>
        <Breadcrumb
          items={[
            { title: 'Trang chủ', href: '/' },
            { title: 'Lô Hàng', href: '/lots' },
            { title: 'Không tìm thấy' },
          ]}
        />

        <div className='rounded-xl border border-gray-200 bg-white p-12 text-center shadow-2xs'>
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={
              <div className='space-y-1.5'>
                <div className='text-base font-bold text-gray-900'>
                  Không tìm thấy lô hàng
                </div>
                <div className='text-xs text-gray-500'>
                  Lô hàng với mã hoặc ID "{id}" không tồn tại hoặc đã bị gỡ bỏ
                  khỏi hệ thống.
                </div>
              </div>
            }
          >
            <Button
              type='primary'
              icon={<ArrowLeftOutlined />}
              onClick={() => navigate('/lots')}
              className='mt-4 border-[#11025e]! bg-[#11025e]! text-white hover:bg-[#1c0880]!'
            >
              Quay lại danh sách lô
            </Button>
          </Empty>
        </div>
      </div>
    );
  }

  return (
    <div className='w-full min-w-0 space-y-6 p-6'>
      {/* 1. Header with Breadcrumbs & Actions */}
      <LotDetailHeader
        lot={lot}
        isOwner={isOwner}
        onOpenEditModal={() => setEditModalOpen(true)}
      />

      {/* 2. Overview KPI Cards & Technical Specs */}
      <LotInfoOverviewCard lot={lot} />

      {/* 3. Allocation Table (Vị trí lưu kho & Phân bổ) */}
      <LotAllocationTable lot={lot} balances={balances} />

      {/* 4. Movement Table (Biến động xuất nhập của lô) */}
      <LotMovementTable lot={lot} movements={movements} />

      {/* 5. Owner UC-17 Edit Modal */}
      {isOwner && (
        <LotEditModal
          open={editModalOpen}
          onClose={() => setEditModalOpen(false)}
          lot={lot}
          onSuccess={handleLotUpdated}
        />
      )}
    </div>
  );
};
