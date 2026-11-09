import React from 'react';
import { Alert, Button, Input, Modal } from '@shared/ui';
import { CloseCircleOutlined, ExclamationCircleOutlined } from '@ant-design/icons';
import type { CustomerReturn } from '@features/customer-returns/customerReturnTypes';

export interface CustomerReturnRejectModalProps {
  open: boolean;
  returnData: CustomerReturn;
  rejectReason: string;
  onRejectReasonChange: (reason: string) => void;
  onCancel: () => void;
  onConfirm: () => void;
}

export const CustomerReturnRejectModal: React.FC<CustomerReturnRejectModalProps> = React.memo(({
  open,
  returnData,
  rejectReason,
  onRejectReasonChange,
  onCancel,
  onConfirm,
}) => {
  return (
    <Modal
      open={open}
      onCancel={onCancel}
      title={
        <div className='flex items-center gap-2 text-base font-bold text-red-600'>
          <CloseCircleOutlined />
          <span>Từ Chối Yêu Cầu Trả Hàng</span>
        </div>
      }
      footer={[
        <Button key='cancel' onClick={onCancel}>
          Hủy bỏ
        </Button>,
        <Button
          key='submit'
          danger
          type='primary'
          icon={<CloseCircleOutlined />}
          onClick={onConfirm}
        >
          Xác nhận từ chối yêu cầu
        </Button>,
      ]}
    >
      <div className='space-y-4 py-2 text-xs'>
        <Alert
          type='warning'
          showIcon
          icon={<ExclamationCircleOutlined />}
          title='Sales từ chối yêu cầu sau khi Warehouse kiểm tra'
          description='Hàng chưa được ghi vào tồn sở hữu của cửa hàng. Nếu đã nhận giữ tạm, cần xử lý bàn giao riêng. Bắt buộc ghi rõ lý do.'
        />

        <div className='bg-gray-50 p-2.5 rounded border border-gray-200'>
          <div>
            Mã phiếu: <strong>{returnData.code}</strong> • Khách hàng: <strong>{returnData.customerName}</strong>
          </div>
        </div>

        <div>
          <span className='font-semibold text-gray-800 block mb-1'>
            Lý do từ chối yêu cầu trả hàng (bắt buộc) *:
          </span>
          <Input.TextArea
            rows={3}
            value={rejectReason}
            onChange={(e) => onRejectReasonChange(e.target.value)}
            placeholder='Nêu căn cứ từ chối theo thông tin kiểm tra và điều kiện D6...'
            status={!rejectReason.trim() ? 'error' : ''}
          />
        </div>
      </div>
    </Modal>
  );
});

