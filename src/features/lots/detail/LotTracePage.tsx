import React, { useMemo } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeftOutlined } from '@ant-design/icons';
import { Breadcrumb, Button, Empty } from '@shared/ui';
import { movementStore } from '@features/inventory/movementStore';
import { ownerStore } from '@shared/lib';
import { defectiveGoodStore } from '@features/defective-goods/defectiveGoodStore';
import {
  LotTraceCustomersTable,
  LotTraceHeader,
  LotTraceSummaryCards,
  LotTraceTimeline,
} from './components';

export const LotTracePage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  // Find lot from ownerStore
  const lot = useMemo(() => {
    if (!id) return null;
    const allLots = ownerStore.getLots();
    return (
      allLots.find(
        (l) =>
          l.id === id ||
          l.lotNumber.toLowerCase().trim() === id.toLowerCase().trim(),
      ) || null
    );
  }, [id]);

  // Find opener information
  const { openerType, openerDocCode, openerDocId } = useMemo(() => {
    const fromParam = searchParams.get('from');
    const defectiveIdParam = searchParams.get('defectiveId');
    const stateFrom = (location.state as { from?: string; defectiveId?: string } | null)?.from;
    const stateDefectiveId = (location.state as { from?: string; defectiveId?: string } | null)?.defectiveId;

    if (fromParam === 'defective-goods' || stateFrom === 'defective-goods' || defectiveIdParam || stateDefectiveId) {
      const defId = defectiveIdParam || stateDefectiveId;
      const defRecord = defId
        ? defectiveGoodStore.getDefectiveGoods().find((d) => d.id === defId || d.code === defId)
        : lot
          ? defectiveGoodStore.getDefectiveGoods().find((d) => d.lotId === lot.id || d.lotNumber === lot.lotNumber)
          : undefined;

      return {
        openerType: 'defective-good' as const,
        openerDocCode: defRecord?.code || 'HL-2026-0042',
        openerDocId: defRecord?.id || defId || 'dg-01',
      };
    }

    return {
      openerType: 'lot-detail' as const,
      openerDocCode: lot?.lotNumber,
      openerDocId: lot?.id,
    };
  }, [searchParams, location.state, lot]);

  // Movements for this lot from movementStore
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

  // 404 / Not Found state
  if (!lot) {
    return (
      <div className='w-full min-w-0 space-y-6 p-6'>
        <Breadcrumb
          items={[
            { title: 'Trang chủ', href: '/' },
            { title: 'Lô Hàng', href: '/lots' },
            { title: 'Truy xuất nguồn gốc' },
            { title: 'Không tìm thấy' },
          ]}
        />

        <div className='rounded-xl border border-gray-200 bg-white p-12 text-center shadow-2xs'>
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={
              <div className='space-y-1.5'>
                <div className='text-base font-bold text-gray-900'>
                  Không tìm thấy hồ sơ lô hàng
                </div>
                <div className='text-xs text-gray-500'>
                  Lô hàng với mã định danh hoặc ID "{id}" không tồn tại trên hệ thống dữ liệu.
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
      {/* 1. Header with Breadcrumbs & Action Buttons */}
      <LotTraceHeader
        lot={lot}
        openerType={openerType}
        openerDocCode={openerDocCode}
        openerDocId={openerDocId}
      />

      {/* 2. Summary KPI Cards (Nhập ban đầu, Đã xuất, Hư hỏng, Còn lại, Số ngày lưu kho) */}
      <LotTraceSummaryCards lot={lot} />

      {/* 3. Chronological Trace Timeline (UC-109) */}
      <LotTraceTimeline lot={lot} movements={movements} />

      {/* 4. Customer Tracking Table (M-N34 Đối soát khách hàng dùng cùng Tone) */}
      <LotTraceCustomersTable lot={lot} />
    </div>
  );
};

export default LotTracePage;

