import React, { useState, useMemo, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeftOutlined,
} from '@ant-design/icons';
import { Button, Card, EmptyState, message } from '@shared/ui';
import { useCurrentRole, getCurrentUser } from '@shared/hooks';
import { defectiveGoodStore } from '@features/defective-goods/defectiveGoodStore';
import type { DefectiveGood } from '@features/defective-goods/defectiveGoodTypes';
import { CreateAdjustmentModal } from '@features/adjustments/components';
import {
  DefectiveGoodHeader,
  DefectiveGoodKpiCards,
  DefectiveProductLotCard,
  DefectiveEvidencePhotosCard,
  DefectiveSourceAndSupplierCard,
  DefectiveResolutionTimelineCard,
} from './components';

export const DefectiveGoodDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const currentRole = useCurrentRole();
  const currentUser = getCurrentUser();

  const [loading] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [adjustmentModalOpen, setAdjustmentModalOpen] = useState(false);

  // Load defective good record synchronously from store
  const item = useMemo<DefectiveGood | null>(() => {
    void reloadKey;
    return id ? defectiveGoodStore.getDefectiveGoodById(id) || null : null;
  }, [id, reloadKey]);

  const handleOpenAdjustmentModal = useCallback(() => {
    setAdjustmentModalOpen(true);
  }, []);

  const handleAdjustmentCreated = useCallback(() => {
    message.success('Đã tạo đề xuất điều chỉnh cho hàng lỗi thành công!');
    setAdjustmentModalOpen(false);
    if (id) {
      defectiveGoodStore.updateResolution(
        id,
        'pending_decision',
        'Đã lập phiếu đề xuất điều chỉnh tồn kho / xuất huỷ hao hụt; chờ Owner phê duyệt. Chưa ghi nhận biến động tồn kho.',
        currentUser?.name || 'Thủ kho phụ trách',
        currentRole || 'warehouse',
      );
      setReloadKey((k) => k + 1);
    }
  }, [id, currentUser?.name, currentRole]);

  // Loading skeleton state
  if (loading) {
    return (
      <div className="w-full min-w-0 space-y-6 p-6 animate-pulse">
        <div className="h-10 bg-bg-neutral/60 rounded-lg w-1/3" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="h-24 bg-bg-neutral/60 rounded-xl" />
          <div className="h-24 bg-bg-neutral/60 rounded-xl" />
          <div className="h-24 bg-bg-neutral/60 rounded-xl" />
          <div className="h-24 bg-bg-neutral/60 rounded-xl" />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 space-y-6">
            <div className="h-64 bg-bg-neutral/60 rounded-xl" />
            <div className="h-80 bg-bg-neutral/60 rounded-xl" />
          </div>
          <div className="lg:col-span-4 space-y-6">
            <div className="h-64 bg-bg-neutral/60 rounded-xl" />
            <div className="h-64 bg-bg-neutral/60 rounded-xl" />
          </div>
        </div>
      </div>
    );
  }

  // Not found state
  if (!item) {
    return (
      <div className="w-full min-w-0 space-y-6 p-6">
        <Card className="p-12 text-center border-border-divider shadow-xs">
          <EmptyState
            description={
              <div className="space-y-1.5 py-2">
                <div className="font-bold text-text-main text-base">
                  Không tìm thấy hồ sơ hàng lỗi
                </div>
                <div className="text-xs text-text-secondary">
                  Không tìm thấy dữ liệu hàng lỗi với mã hoặc ID "{id}". Hồ sơ có thể đã bị xoá hoặc bạn không có quyền truy cập.
                </div>
              </div>
            }
            action={
              <Button
                variant="primary"
                leftIcon={<ArrowLeftOutlined />}
                onClick={() => navigate('/defective-goods')}
              >
                Quay lại danh sách hàng lỗi
              </Button>
            }
          />
        </Card>
      </div>
    );
  }

  return (
    <div className="w-full min-w-0 space-y-6 p-6">
      {/* 1. Header Section with Actions */}
      <DefectiveGoodHeader
        item={item}
        onOpenAdjustmentModal={handleOpenAdjustmentModal}
      />

      {/* 2. KPI Metrics Strip */}
      <DefectiveGoodKpiCards item={item} />

      {/* 3. Main Details Layout (8 cols + 4 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column (8 cols): Product & Lot, Defect Details, Photo Evidence */}
        <div className="lg:col-span-8 space-y-6 min-w-0">
          <DefectiveProductLotCard item={item} />
          <DefectiveEvidencePhotosCard item={item} />
        </div>

        {/* Right Column (4 cols): Source & Supplier, Timeline & Resolution History */}
        <div className="lg:col-span-4 space-y-6 min-w-0">
          <DefectiveSourceAndSupplierCard item={item} />
          <DefectiveResolutionTimelineCard item={item} />
        </div>
      </div>

      {/* Prefilled Create Adjustment Modal */}
      <CreateAdjustmentModal
        open={adjustmentModalOpen}
        onClose={() => setAdjustmentModalOpen(false)}
        onCreated={handleAdjustmentCreated}
        prefill={{
          warehouseName: item.warehouseName,
          zone: item.locationName,
          sourceDocType: 'defect_note',
          sourceDoc: item.code,
          productSku: item.productSku,
          lotNumber: item.lotNumber,
          colorTone: item.colorTone,
          calibre: item.calibre,
          locationCode: item.locationCode,
          boxes: item.boxes,
          reason: `Xuất huỷ/điều chỉnh hàng lỗi ${item.code} (${item.description})`,
          reasonCategory: 'forklift_breakage',
        }}
      />
    </div>
  );
};

