import { ArrowLeftOutlined } from '@ant-design/icons';
import type { FC } from 'react';
import { useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';

import { Button, Result } from '@shared/ui';

import { movementStore } from '@features/inventory/movementStore';
import {
  MovementDetailHeader,
  MovementKpiCards,
  MovementProductLotCard,
  MovementSourceDocCard,
  MovementTransitionCard,
} from './components';

export const InventoryMovementDetailPage: FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const movement = useMemo(() => {
    return id ? movementStore.getMovementById(id) : undefined;
  }, [id]);

  if (!movement) {
    return (
      <div className="flex min-h-[60vh] w-full min-w-0 items-center justify-center p-6">
        <Result
          status="404"
          title="Không tìm thấy biến động tồn kho"
          subTitle="Bản ghi biến động tồn kho không tồn tại hoặc đã bị gỡ bỏ khỏi hệ thống."
          extra={
            <Button
              type="primary"
              icon={<ArrowLeftOutlined />}
              onClick={() => navigate('/inventory/movements')}
            >
              Quay lại danh sách biến động
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div className="w-full min-w-0 space-y-6 p-6">
      <MovementDetailHeader movement={movement} />
      <MovementKpiCards movement={movement} />
      <MovementTransitionCard movement={movement} />
      <MovementProductLotCard movement={movement} />
      <MovementSourceDocCard movement={movement} />
    </div>
  );
};

