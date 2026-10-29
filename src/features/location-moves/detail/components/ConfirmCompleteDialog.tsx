import React, { useState } from 'react';
import {
  ArrowRightOutlined,
  CheckCircleOutlined,
  InfoCircleOutlined,
} from '@ant-design/icons';
import { Alert, Button, Dialog, Input, Tag, Typography } from '@shared/ui';
import type { LocationMove } from '@features/location-moves/locationMoveTypes';

const { Text } = Typography;

export interface ConfirmCompleteDialogProps {
  open: boolean;
  move: LocationMove;
  loading?: boolean;
  onClose: () => void;
  onConfirm: (notes: string) => void;
}

export const ConfirmCompleteDialog: React.FC<ConfirmCompleteDialogProps> = ({
  open,
  move,
  loading = false,
  onClose,
  onConfirm,
}) => {
  const [notes, setNotes] = useState('');

  const handleConfirm = () => {
    onConfirm(notes);
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      destroyOnHidden
      title='Xác Nhận Hoàn Tất Chuyển Vị Trí'
      icon={<CheckCircleOutlined />}
      width={600}
      footer={
        <div className='flex justify-end gap-2 pt-2'>
          <Button onClick={onClose} disabled={loading}>
            Huỷ bỏ
          </Button>
          <Button
            type='primary'
            loading={loading}
            onClick={handleConfirm}
            className='border-[#11025e]! bg-[#11025e]! text-white hover:bg-[#1c0880]!'
          >
            Đồng ý hoàn tất
          </Button>
        </div>
      }
    >
      <div className='space-y-4 py-2'>
        <Alert
          title='Cập nhật số dư tồn kho tự động'
          description='Hệ thống sẽ cập nhật số dư tồn kho (trừ tại vị trí nguồn, cộng vào vị trí đích) và tự động ghi nhận biến động vào Sổ kho. Thao tác không thể hoàn tác.'
          type='info'
          showIcon
          icon={<InfoCircleOutlined />}
          className='border-indigo-100 bg-indigo-50/60'
        />

        {/* Tóm tắt thông tin */}
        <div className='rounded-lg border border-gray-100 bg-gray-50/70 p-3 space-y-2 text-sm'>
          <div className='flex justify-between'>
            <span className='text-gray-500'>Mã phiếu:</span>
            <span className='font-mono font-bold text-gray-900'>{move.code}</span>
          </div>
          <div className='flex justify-between'>
            <span className='text-gray-500'>Kho thực hiện:</span>
            <span className='font-semibold text-gray-900'>{move.warehouseName}</span>
          </div>
          <div className='flex justify-between'>
            <span className='text-gray-500'>Lý do chuyển:</span>
            <Tag color='purple'>{move.reason}</Tag>
          </div>
          <div className='flex justify-between'>
            <span className='text-gray-500'>Tổng số dòng:</span>
            <span className='font-bold text-gray-900'>{move.totalLines} dòng</span>
          </div>
          <div className='flex justify-between'>
            <span className='text-gray-500'>Tổng số lượng chuyển:</span>
            <span className='font-bold text-indigo-900'>
              {move.totalBoxes.toLocaleString('vi-VN')} hộp (~{move.totalSqm.toLocaleString('vi-VN')} m²)
            </span>
          </div>
        </div>

        {/* Danh sách tóm tắt các dòng chuyển */}
        <div className='space-y-1.5'>
          <Text strong className='text-xs uppercase tracking-wider text-gray-500'>
            Chi tiết các tuyến di chuyển:
          </Text>
          <div className='max-h-40 overflow-y-auto space-y-1.5 pr-1'>
            {move.items.map((item, idx) => (
              <div
                key={item.id || idx}
                className='flex items-center justify-between rounded border border-gray-100 bg-white p-2 text-xs shadow-2xs'
              >
                <div>
                  <div className='font-medium text-gray-900'>{item.productName}</div>
                  <div className='text-gray-500'>
                    Lô: <span className='font-mono font-semibold text-gray-700'>{item.lotNumber}</span> • Tone: {item.colorTone}
                  </div>
                </div>

                <div className='flex items-center gap-2 text-right'>
                  <div className='flex items-center gap-1 font-mono text-[11px] font-bold'>
                    <span className='rounded bg-amber-50 px-1.5 py-0.5 text-amber-800'>{item.fromLocationCode}</span>
                    <ArrowRightOutlined className='text-gray-400' />
                    <span className='rounded bg-indigo-50 px-1.5 py-0.5 text-indigo-800'>{item.toLocationCode}</span>
                  </div>
                  <div className='font-bold text-gray-900'>
                    {item.quantityBoxes} hộp
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Ghi chú khi hoàn tất */}
        <div className='space-y-1'>
          <Text strong className='text-xs text-gray-700'>
            Ghi chú xác nhận hoàn tất (tuỳ chọn):
          </Text>
          <Input.TextArea
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder='Ghi nhận thêm thông tin nghiệm thu vị trí, tình trạng gạch hoặc xe nâng...'
            maxLength={500}
            showCount
          />
        </div>
      </div>
    </Dialog>
  );
};

