import React from 'react';
import { useNavigate } from 'react-router-dom';
import { NodeIndexOutlined } from '@ant-design/icons';
import { Button, Dialog } from '@shared/ui';
import type { TileLot } from '@features/owner/ownerTypes';
import { LotTraceTimeline } from '../../detail/components';

interface LotTraceabilityModalProps {
  open: boolean;
  onClose: () => void;
  traceLot: TileLot | null;
}

export const LotTraceabilityModal: React.FC<LotTraceabilityModalProps> = React.memo(({
  open,
  onClose,
  traceLot,
}) => {
  const navigate = useNavigate();

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title='Truy Xuất Nguồn Gốc Lô Gạch & Luồng Luân Chuyển'
      width={640}
      footer={
        <div className='flex items-center justify-between border-t border-gray-200 pt-3'>
          {traceLot ? (
            <Button
              type='primary'
              icon={<NodeIndexOutlined />}
              onClick={() => {
                onClose();
                navigate(`/lots/${traceLot.id}/trace`);
              }}
              className='!border-[#11025e] !bg-[#11025e] text-white hover:!bg-[#1c0880]'
            >
              Xem trang truy xuất toàn trình (M-N23)
            </Button>
          ) : (
            <div />
          )}
          <Button variant='outline' onClick={onClose}>
            Đóng
          </Button>
        </div>
      }
    >
      {traceLot && (
        <div className='space-y-4 py-2 text-xs'>
          {/* Header Lot Summary Pill */}
          <div className='space-y-1 rounded-xl border border-gray-200 bg-gray-50 p-3.5'>
            <div className='flex items-center justify-between'>
              <span className='font-mono text-sm font-bold text-[#11025e]'>
                {traceLot.lotNumber}
              </span>
              <span className='font-medium text-gray-500'>
                {traceLot.warehouseName}
              </span>
            </div>
            <p className='text-sm font-semibold text-gray-900'>
              {traceLot.productName}
            </p>
            <p className='text-gray-500'>
              Tone màu: <strong className='text-gray-800'>{traceLot.colorTone}</strong> &bull; Cỡ calibre: <strong className='text-gray-800'>{traceLot.calibre}</strong> &bull; NSX: {traceLot.manufactureDate}
            </p>
          </div>

          {/* Reused LotTraceTimeline in compact mode */}
          <div className='pt-2'>
            <LotTraceTimeline lot={traceLot} compact />
          </div>
        </div>
      )}
    </Dialog>
  );
});

LotTraceabilityModal.displayName = 'LotTraceabilityModal';
