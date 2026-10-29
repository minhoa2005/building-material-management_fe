import { ArrowLeftOutlined, PrinterOutlined } from '@ant-design/icons';
import type { FC } from 'react';
import { useNavigate } from 'react-router-dom';

import { Button, PageHeader, Space } from '@shared/ui';

import type { StockMovement } from '@features/inventory/movementTypes';
import { renderDocTypeTag } from './movementBadges';

interface MovementDetailHeaderProps {
  movement: StockMovement;
}

export const MovementDetailHeader: FC<MovementDetailHeaderProps> = ({ movement }) => {
  const navigate = useNavigate();

  const handlePrint = () => {
    window.print();
  };

  const handleBack = () => {
    navigate('/inventory/movements');
  };

  return (
    <PageHeader
      title={
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-2xl font-bold tracking-tight text-slate-900">{movement.code}</span>
          {renderDocTypeTag(movement.docType)}
        </div>
      }
      subtitle={
        <span className="text-sm text-slate-500">
          Thời điểm: {movement.timestamp} · Kho: {movement.warehouseName}
        </span>
      }
      breadcrumbItems={[
        { title: 'Biến Động Tồn', path: '/inventory/movements' },
        { title: movement.code },
      ]}
      extra={
        <Space size="middle">
          <Button
            icon={<ArrowLeftOutlined />}
            onClick={handleBack}
          >
            Quay lại
          </Button>
          <Button
            type="primary"
            icon={<PrinterOutlined />}
            onClick={handlePrint}
          >
            In phiếu
          </Button>
        </Space>
      }
    />
  );
};

