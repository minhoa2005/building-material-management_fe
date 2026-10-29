import React from 'react';
import {
  CheckCircleOutlined,
  ExclamationCircleOutlined,
} from '@ant-design/icons';
import { Alert, Tag, Typography } from '@shared/ui';
import type { GoodsReceipt } from '@features/receipts/goodsReceiptTypes';

const { Text } = Typography;

export interface ReceiptDiscrepancyBannerProps {
  receipt: GoodsReceipt;
}

export const ReceiptDiscrepancyBanner: React.FC<ReceiptDiscrepancyBannerProps> = ({
  receipt,
}) => {
  const discrepancyItems = receipt.items.filter(
    (item) => item.discrepancyBoxes && item.discrepancyBoxes !== 0,
  );

  if (discrepancyItems.length === 0 && receipt.status !== 'discrepancy_pending') {
    return (
      <Alert
        type='success'
        showIcon
        icon={<CheckCircleOutlined />}
        title='Số lượng thực nhận khớp hoàn toàn với Đơn mua (PO)'
        description='Toàn bộ các dòng hàng thực nhận đồng nhất với số lượng đặt hàng ban đầu.'
        className='border-emerald-200 bg-emerald-50/50'
      />
    );
  }

  const shortageCount = discrepancyItems.filter((i) => (i.discrepancyBoxes || 0) < 0).length;
  const excessCount = discrepancyItems.filter((i) => (i.discrepancyBoxes || 0) > 0).length;

  return (
    <Alert
      type='warning'
      showIcon
      icon={<ExclamationCircleOutlined className='text-amber-600 text-lg' />}
      title={
        <div className='flex items-center gap-2 flex-wrap'>
          <span className='font-semibold text-amber-950'>
            Phát hiện chênh lệch so với Đơn đặt hàng (PO)
          </span>
          {shortageCount > 0 && <Tag color='volcano'>{shortageCount} mặt hàng giao thiếu</Tag>}
          {excessCount > 0 && <Tag color='blue'>{excessCount} mặt hàng giao thừa</Tag>}
        </div>
      }
      description={
        <div className='mt-2 space-y-2 text-xs text-amber-950'>
          <div>
            Biên bản kiểm hàng đã ghi nhận chênh lệch số lượng. Vui lòng kiểm tra lại lý do và hướng xử lý trước khi hoàn tất phiếu:
          </div>
          <div className='bg-white/90 rounded border border-amber-200 p-2.5 space-y-1.5'>
            {discrepancyItems.map((item) => (
              <div
                key={item.id}
                className='flex flex-col sm:flex-row sm:items-center justify-between gap-1 border-b border-amber-100 last:border-0 pb-1 last:pb-0'
              >
                <div>
                  <Text strong className='text-slate-800'>
                    {item.productName} ({item.productSku})
                  </Text>
                  <span className='ml-2 text-slate-500'>
                    (Đặt: {item.expectedBoxes} h | Nhận: {item.receivedBoxes} h | Lệch:{' '}
                    {(item.discrepancyBoxes || 0) > 0
                      ? `+${item.discrepancyBoxes}`
                      : item.discrepancyBoxes}{' '}
                    h)
                  </span>
                </div>
                <div className='text-right'>
                  <span className='italic text-slate-600'>
                    Hướng xử lý: {item.discrepancyResolution || 'Chưa chọn'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      }
    />
  );
};

