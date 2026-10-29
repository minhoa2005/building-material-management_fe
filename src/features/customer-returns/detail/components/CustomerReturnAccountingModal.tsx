import React from 'react';
import { Button, Modal } from '@shared/ui';
import { AccountBookOutlined, CheckCircleOutlined } from '@ant-design/icons';
import type { CustomerReturn } from '@features/customer-returns/customerReturnTypes';
import { formatCurrency } from '@shared/lib/format';

export interface CustomerReturnAccountingModalProps {
  open: boolean;
  returnData: CustomerReturn;
  onCancel: () => void;
  onConfirm: () => void;
}

export const CustomerReturnAccountingModal: React.FC<CustomerReturnAccountingModalProps> = React.memo(({
  open,
  returnData,
  onCancel,
  onConfirm,
}) => {
  const reductionAmount =
    returnData.totalReceivedAmount ?? returnData.totalAmount;

  return (
    <Modal
      open={open}
      onCancel={onCancel}
      title={
        <div className='flex items-center gap-2 text-base font-bold text-[#11025e]'>
          <AccountBookOutlined />
          <span>Hạch Toán Giảm Doanh Thu & Công Nợ</span>
        </div>
      }
      footer={[
        <Button key='cancel' onClick={onCancel}>
          Hủy bỏ
        </Button>,
        <Button
          key='submit'
          type='primary'
          className='bg-[#11025e]! border-[#11025e]!'
          icon={<CheckCircleOutlined />}
          onClick={onConfirm}
        >
          Xác nhận hạch toán
        </Button>,
      ]}
    >
      <div className='space-y-4 py-2 text-xs text-gray-700'>
        <p>
          Bạn đang thực hiện hạch toán giảm trừ doanh thu và khấu trừ công nợ khách hàng cho phiếu trả hàng:
        </p>

        <div className='bg-gray-50 p-3 rounded-lg border border-gray-200 space-y-1.5'>
          <div className='flex justify-between'>
            <span className='text-gray-500'>Mã phiếu trả:</span>
            <strong>{returnData.code}</strong>
          </div>
          <div className='flex justify-between'>
            <span className='text-gray-500'>Khách hàng:</span>
            <strong>{returnData.customerName}</strong>
          </div>
          <div className='flex justify-between'>
            <span className='text-gray-500'>Yêu cầu xuất gốc:</span>
            <strong>{returnData.sourceIssueRequestCode}</strong>
          </div>
          <div className='flex justify-between border-t border-gray-200 pt-1.5'>
            <span className='text-gray-500'>Số tiền giảm trừ doanh thu:</span>
            <strong className='text-base text-[#11025e]'>
              {formatCurrency(reductionAmount)}
            </strong>
          </div>
        </div>

        <p className='text-gray-500 italic'>
          * Lưu ý: Thao tác hạch toán chỉ thực hiện một lần khi thủ kho đã xác nhận nhận lại hàng. Hệ thống sẽ ghi nhận người thực hiện và thời gian hạch toán vào lịch sử chứng từ.
        </p>
      </div>
    </Modal>
  );
});

