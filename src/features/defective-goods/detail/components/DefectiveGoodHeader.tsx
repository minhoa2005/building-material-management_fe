import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeftOutlined,
  AuditOutlined,
  CompassOutlined,
  ExportOutlined,
} from '@ant-design/icons';
import { Button, PageHeader, Tag } from '@shared/ui';
import type { DefectiveGood } from '@features/defective-goods/defectiveGoodTypes';
import { renderSeverityTag, renderStatusTag, getResolutionLabel } from './defectiveBadges';

export interface DefectiveGoodHeaderProps {
  item: DefectiveGood;
  onOpenAdjustmentModal: () => void;
}

export const DefectiveGoodHeader: React.FC<DefectiveGoodHeaderProps> = ({
  item,
  onOpenAdjustmentModal,
}) => {
  const navigate = useNavigate();

  const handleTraceLot = () => {
    navigate(`/lots/${item.lotId || item.lotNumber}/trace`);
  };

  const handleProposeSupplierReturn = () => {
    const params = new URLSearchParams({
      defectiveGoodId: item.id,
      defectiveId: item.id,
      supplierId: item.supplierId,
      productId: item.productId,
      lotNumber: item.lotNumber,
      boxes: item.boxes.toString(),
      reason: item.description,
    });
    navigate(`/supplier-returns/create?${params.toString()}`);
  };

  return (
    <PageHeader
      className="p-0 bg-transparent"
      breadcrumbItems={[
        { title: 'Hàng Lỗi', path: '/defective-goods' },
        `Chi Tiết Hồ Sơ ${item.code}`,
      ]}
      title={
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-2xl font-black text-text-main font-mono tracking-tight">
            {item.code}
          </span>
          <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold bg-brand/10 text-brand border border-border-brand/30">
            M-N12 • UC-52, 109
          </span>
          {renderStatusTag(item.status)}
          {renderSeverityTag(item.defectSeverity)}
          <Tag className="rounded-full px-2.5 py-0.5 text-xs font-semibold bg-bg-neutral text-text-secondary border-border-divider">
            Hướng xử lý: {getResolutionLabel(item.resolution)}
          </Tag>
        </div>
      }
      subtitle={
        <div className="flex flex-wrap items-center gap-2 text-xs text-text-muted mt-1">
          <span>Kho: <strong className="text-text-main">{item.warehouseName}</strong></span>
          <span>•</span>
          <span>Vị trí: <strong className="font-mono text-brand font-semibold">{item.locationCode} ({item.locationName})</strong></span>
          <span>•</span>
          <span>Phát hiện: <span className="text-text-main">{item.detectedAt}</span> bởi <strong className="text-text-main">{item.inspectorName}</strong></span>
        </div>
      }
      extra={
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="md"
            leftIcon={<ArrowLeftOutlined />}
            onClick={() => navigate('/defective-goods')}
            className="text-xs"
          >
            Quay lại
          </Button>

          <Button
            variant="outline"
            size="md"
            leftIcon={<CompassOutlined />}
            onClick={handleTraceLot}
            className="text-xs font-semibold border-brand text-brand hover:bg-brand-light"
          >
            Truy xuất nguồn gốc lô
          </Button>

          <Button
            variant="outline"
            size="md"
            leftIcon={<ExportOutlined />}
            onClick={handleProposeSupplierReturn}
            className="text-xs font-semibold"
          >
            Đề xuất trả NCC
          </Button>

          <Button
            variant="primary"
            size="md"
            leftIcon={<AuditOutlined />}
            onClick={onOpenAdjustmentModal}
            className="text-xs font-bold shadow-xs"
          >
            Đề xuất điều chỉnh
          </Button>
        </div>
      }
    />
  );
};

