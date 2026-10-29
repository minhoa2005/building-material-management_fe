import {
  FileTextOutlined,
  LinkOutlined,
} from '@ant-design/icons';
import type { FC } from 'react';
import { useNavigate } from 'react-router-dom';

import { Button, Card, SectionCard } from '@shared/ui';

import type { StockMovement } from '@features/inventory/movementTypes';
import { getDocTypeLabel, renderDocTypeTag } from './movementBadges';

interface MovementSourceDocCardProps {
  movement: StockMovement;
}

export const MovementSourceDocCard: FC<MovementSourceDocCardProps> = ({ movement }) => {
  const navigate = useNavigate();

  const handleNavigateToDoc = () => {
    if (movement.docLink) {
      navigate(movement.docLink);
    }
  };

  return (
    <SectionCard
      title={
        <div>
          <div className="text-base font-semibold text-slate-800">
            Chứng Từ Nguồn Gốc Giao Dịch
          </div>
          <div className="text-xs font-normal text-slate-500">
            Liên kết đến chứng từ gốc làm phát sinh biến động kho này
          </div>
        </div>
      }
      className="rounded-xl border border-slate-200/80 bg-white shadow-xs"
    >
      <Card className="rounded-xl border border-slate-200/70 bg-white p-0">
        <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-brand-primary">
              <FileTextOutlined className="text-xl" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-base font-bold text-slate-900">{movement.docCode}</span>
                {renderDocTypeTag(movement.docType)}
              </div>
              <div className="mt-1 text-sm text-slate-500">
                Phân loại: <span className="font-medium text-slate-700">{getDocTypeLabel(movement.docType)}</span>
              </div>
              <div className="mt-1 text-xs text-slate-400">
                Mã tham chiếu hệ thống: {movement.docId}
              </div>
            </div>
          </div>

          <div>
            {movement.docLink ? (
              <Button
                type="primary"
                icon={<LinkOutlined />}
                onClick={handleNavigateToDoc}
              >
                Xem chi tiết chứng từ gốc
              </Button>
            ) : (
              <span className="text-xs text-slate-400 italic">Chứng từ chưa có liên kết trực tiếp</span>
            )}
          </div>
        </div>
      </Card>
    </SectionCard>
  );
};

