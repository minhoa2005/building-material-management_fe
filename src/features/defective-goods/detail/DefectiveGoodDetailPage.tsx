import React, { useState, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeftOutlined,
} from '@ant-design/icons';
import { Button, Card, EmptyState } from '@shared/ui';
import { defectiveGoodStore } from '@features/defective-goods/defectiveGoodStore';
import type { DefectiveGood } from '@features/defective-goods/defectiveGoodTypes';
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

  const [loading] = useState(false);

  // Load defective good record synchronously from store
  const item = useMemo<DefectiveGood | null>(
    () => (id ? defectiveGoodStore.getDefectiveGoodById(id) || null : null),
    [id],
  );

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
      <DefectiveGoodHeader item={item} />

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
    </div>
  );
};

