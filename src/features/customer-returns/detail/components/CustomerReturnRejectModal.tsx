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
          <span>Từ Chối Tiếp Nhận Hàng Khách Trả</span>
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
          Xác nhận từ chối nhận
        </Button>,
      ]}
    >
      <div className='space-y-4 py-2 text-xs'>
        <Alert
          type='warning'
          showIcon
          icon={<ExclamationCircleOutlined />}
          message='Lưu ý khi từ chối nhận hàng'
          description='Phiếu trả hàng sẽ chuyển sang trạng thái "Từ chối nhận". Tồn kho sẽ không bị thay đổi. Bắt buộc phải ghi rõ lý do để thông báo cho Sales Staff và Khách hàng.'
        />

        <div className='bg-gray-50 p-2.5 rounded border border-gray-200'>
          <div>
            Mã phiếu: <strong>{returnData.code}</strong> • Khách hàng: <strong>{returnData.customerName}</strong>
          </div>
        </div>

        <div>
          <span className='font-semibold text-gray-800 block mb-1'>
            Lý do từ chối nhận hàng (bắt buộc) *:
          </span>
          <Input.TextArea
            rows={3}
            value={rejectReason}
            onChange={(e) => onRejectReasonChange(e.target.value)}
            placeholder='Ví dụ: Không đúng số lô đã xuất, hàng bị vỡ nát do khách tự làm rơi, quá thời hạn 30 ngày theo chính sách...'
            status={!rejectReason.trim() ? 'error' : ''}
          />
        </div>
      </div>
    </Modal>
  );
});

