import React from 'react';
import {
  ExclamationCircleOutlined,
  CheckCircleOutlined,
} from '@ant-design/icons';
import { Alert, Tag, Typography } from '@shared/ui';
import type { GoodsReceipt } from '@features/owner/goodsReceiptTypes';

const { Text } = Typography;

export interface ReceiptDiscrepancyBannerProps {
  receipt: GoodsReceipt;
}

export const ReceiptDiscrepancyBanner: React.FC<ReceiptDiscrepancyBannerProps> = ({
  receipt,
}) => {
  const discrepancyItems = receipt.items.filter(
    (item) => item.discrepancyType && item.discrepancyType !== 'none'
  );

  if (discrepancyItems.length === 0 && receipt.status !== 'discrepancy_pending') {
    return (
      <Alert
        type='success'
        showIcon
        icon={<CheckCircleOutlined />}
        message='Số lượng & Phẩm chất khớp hoàn toàn với Đơn mua PO'
        description='Toàn bộ số lượng hàng thực nhận đồng nhất với chứng từ và đạt 100% tiêu chuẩn kiểm định KCS.'
        className='border-emerald-200 bg-emerald-50/50'
      />
    );
  }

  const underCount = discrepancyItems.filter((i) => i.discrepancyType === 'under_delivered').length;
  const overCount = discrepancyItems.filter((i) => i.discrepancyType === 'over_delivered').length;
  const defectCount = discrepancyItems.filter((i) => i.discrepancyType === 'defective_batch').length;

  return (
    <Alert
      type='warning'
      showIcon
      icon={<ExclamationCircleOutlined className='text-amber-500 text-lg' />}
      message={
        <div className='flex items-center gap-2 flex-wrap'>
          <span className='font-semibold text-amber-900'>
            Phát hiện chênh lệch so với Đơn đặt hàng (PO)
          </span>
          {underCount > 0 && <Tag color='volcano'>{underCount} mặt hàng giao thiếu</Tag>}
          {overCount > 0 && <Tag color='blue'>{overCount} mặt hàng giao thừa</Tag>}
          {defectCount > 0 && <Tag color='error'>{defectCount} mặt hàng có lỗi vỡ/sứt mẻ</Tag>}
        </div>
      }
      description={
        <div className='mt-2 space-y-2 text-xs text-amber-900'>
          <div>
            Biên bản kiểm hàng đã ghi nhận chênh lệch. Vui lòng kiểm tra lại lý do và hướng xử lý trước khi bấm hoàn tất phiếu:
          </div>
          <div className='bg-white/80 rounded border border-amber-200 p-2.5 space-y-1.5'>
            {discrepancyItems.map((item) => (
              <div key={item.id} className='flex flex-col sm:flex-row sm:items-center justify-between gap-1 border-b border-amber-100 last:border-0 pb-1 last:pb-0'>
                <div>
                  <Text strong className='text-slate-800'>{item.productCode} - {item.productName}</Text>
                  <span className='ml-2 text-slate-500'>
                    (Đặt {item.orderedBoxes} h | Nhận {item.receivedBoxes} h | Đạt {item.acceptedBoxes} h | Lỗi {item.defectiveBoxes} h)
                  </span>
                </div>
                <div className='text-right'>
                  <span className='italic text-slate-600'>Lý do: {item.discrepancyReason || 'Chưa ghi chú'}</span>
                </div>
              </div>
            ))}
          </div>
          {receipt.notes && (
            <div className='text-slate-600 italic'>
              Ghi chú tổng thể: {receipt.notes}
            </div>
          )}
        </div>
      }
      className='border-amber-300 bg-amber-50/70'
    />
  );
};
