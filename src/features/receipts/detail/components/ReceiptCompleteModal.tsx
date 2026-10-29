import React from 'react';
import {
  CheckCircleOutlined,
  InfoCircleOutlined,
} from '@ant-design/icons';
import { Alert, Button, Dialog, Tag } from '@shared/ui';
import type { GoodsReceipt } from '@features/receipts/goodsReceiptTypes';

export interface ReceiptCompleteModalProps {
  open: boolean;
  receipt: GoodsReceipt;
  onCancel: () => void;
  onConfirm: () => void;
}

export const ReceiptCompleteModal: React.FC<ReceiptCompleteModalProps> = ({
  open,
  receipt,
  onCancel,
  onConfirm,
}) => {
  let totalReceivedBoxes = 0;
  let totalPassedBoxes = 0;
  let totalDefectBoxes = 0;
  let discrepancyCount = 0;

  receipt.items.forEach((item) => {
    totalReceivedBoxes += item.receivedBoxes || 0;
    totalPassedBoxes += item.passedBoxes || 0;
    totalDefectBoxes += item.defectBoxes || 0;
    if (item.discrepancyBoxes && item.discrepancyBoxes !== 0) {
      discrepancyCount += 1;
    }
  });

  return (
    <Dialog
      open={open}
      onClose={onCancel}
      footer={[
        <Button key='cancel' onClick={onCancel}>
          Kiểm tra lại
        </Button>,
        <Button
          key='submit'
          type='primary'
          onClick={onConfirm}
          className='bg-emerald-700 hover:bg-emerald-800 border-emerald-700'
        >
          Xác nhận & Cập nhật kho (UC-40)
        </Button>,
      ]}
      title={
        <div className='flex items-center gap-2 text-slate-900 font-bold'>
          <CheckCircleOutlined className='text-emerald-600 text-lg' />
          Xác nhận Hoàn tất Phiếu nhập kho {receipt.code}
        </div>
      }
      width={680}
    >
      <div className='space-y-4 py-2 text-xs'>
        <Alert
          type='warning'
          showIcon
          icon={<InfoCircleOutlined />}
          title='Lưu ý quan trọng trước khi hoàn tất:'
          description='Hệ thống sẽ thực hiện đồng thời: (1) Cộng tồn khả dụng vào lô & vị trí; (2) Cộng tồn hàng lỗi vào kho hư hỏng; (3) Cập nhật số lượng đã nhận của Đơn mua PO; (4) Sinh thẻ kho biến động tồn; (5) Khoá phiếu nhập vĩnh viễn.'
        />

        <div className='grid grid-cols-4 gap-2 text-center'>
          <div className='bg-slate-50 p-2.5 rounded border border-slate-200'>
            <div className='text-slate-500 font-medium'>Tổng thực nhận</div>
            <div className='text-base font-bold text-slate-800 mt-1'>
              {totalReceivedBoxes.toLocaleString('vi-VN')} h
            </div>
          </div>
          <div className='bg-emerald-50 p-2.5 rounded border border-emerald-200'>
            <div className='text-emerald-700 font-medium'>Đạt chuẩn KCS</div>
            <div className='text-base font-bold text-emerald-800 mt-1'>
              {totalPassedBoxes.toLocaleString('vi-VN')} h
            </div>
          </div>
          <div className='bg-rose-50 p-2.5 rounded border border-rose-200'>
            <div className='text-rose-700 font-medium'>Hàng lỗi</div>
            <div className='text-base font-bold text-rose-800 mt-1'>
              {totalDefectBoxes.toLocaleString('vi-VN')} h
            </div>
          </div>
          <div className='bg-amber-50 p-2.5 rounded border border-amber-200'>
            <div className='text-amber-700 font-medium'>Dòng lệch PO</div>
            <div className='text-base font-bold text-amber-800 mt-1'>
              {discrepancyCount} dòng
            </div>
          </div>
        </div>

        <div>
          <div className='font-semibold text-slate-800 mb-2'>
            Bảng phân bổ vị trí & lô hàng sẽ ghi nhận:
          </div>
          <div className='max-h-56 overflow-y-auto space-y-1.5 border border-slate-200 rounded p-2 bg-slate-50/50'>
            {receipt.items.map((item, idx) => (
              <div
                key={item.id || idx}
                className='bg-white p-2 rounded border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-[11px]'
              >
                <div>
                  <strong className='text-slate-800'>{item.productName}</strong>
                  <div className='text-slate-500'>
                    Lô: {item.lotNumber} · Tone: {item.colorTone} · Cỡ: {item.calibre}
                  </div>
                </div>
                <div className='flex items-center gap-2'>
                  {item.passedBoxes > 0 && (
                    <Tag color='success'>
                      +{item.passedBoxes} h → {item.storageLocationCode || 'Vị trí'}
                    </Tag>
                  )}
                  {item.defectBoxes > 0 && (
                    <Tag color='error'>
                      +{item.defectBoxes} h lỗi → {item.defectLocationCode || 'Kho hư hỏng'}
                    </Tag>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Dialog>
  );
};

