import React, { useState } from 'react';
import { CloseCircleOutlined } from '@ant-design/icons';
import { Button, Dialog, Input, Typography } from '@shared/ui';

const { Text } = Typography;

export interface CancelMoveDialogProps {
  open: boolean;
  moveCode: string;
  loading?: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => void;
}

export const CancelMoveDialog: React.FC<CancelMoveDialogProps> = ({
  open,
  moveCode,
  loading = false,
  onClose,
  onConfirm,
}) => {
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = () => {
    if (!reason.trim()) {
      setError('Vui lòng nhập lý do huỷ phiếu chuyển vị trí.');
      return;
    }
    setError('');
    onConfirm(reason.trim());
  };

  const handleClose = () => {
    setError('');
    setReason('');
    onClose();
  };

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      title={`Huỷ Phiếu Chuyển Vị Trí: ${moveCode}`}
      icon={<CloseCircleOutlined className='text-red-500' />}
      width={500}
      footer={
        <div className='flex justify-end gap-2 pt-2'>
          <Button onClick={handleClose} disabled={loading}>
            Đóng
          </Button>
          <Button
            danger
            type='primary'
            loading={loading}
            onClick={handleSubmit}
          >
            Xác nhận huỷ
          </Button>
        </div>
      }
    >
      <div className='space-y-4 py-2'>
        <Text type='secondary' className='text-sm'>
          Bạn có chắc chắn muốn huỷ phiếu chuyển vị trí này? Thao tác này sẽ dừng tiến trình di chuyển và không làm thay đổi số dư tồn kho.
        </Text>

        <div className='space-y-1.5'>
          <Text strong className='text-xs text-gray-700'>
            Lý do huỷ <span className='text-red-500'>*</span>:
          </Text>
          <Input.TextArea
            rows={3}
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              if (error) setError('');
            }}
            placeholder='Ví dụ: Kệ đích đang bận, đổi kế hoạch phân bổ kho, thông tin sai lệch...'
            maxLength={500}
            showCount
          />
          {error && <div className='text-xs text-red-500'>{error}</div>}
        </div>
      </div>
    </Dialog>
  );
};
