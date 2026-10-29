import React, { useMemo } from 'react';
import {
  AlertOutlined,
  CheckCircleOutlined,
  DropboxOutlined,
  InboxOutlined,
} from '@ant-design/icons';
import { Card, Typography } from '@shared/ui';
import type { GoodsReceipt } from '@features/receipts/goodsReceiptTypes';

const { Text } = Typography;

export interface ReceiptOverviewCardsProps {
  receipt: GoodsReceipt;
  isAccountant?: boolean;
}

export const ReceiptOverviewCards: React.FC<ReceiptOverviewCardsProps> = ({
  receipt,
  isAccountant = false,
}) => {
  const summary = useMemo(() => {
    let expectedBoxes = 0;
    let expectedSqm = 0;
    let receivedBoxes = 0;
    let receivedSqm = 0;
    let passedBoxes = 0;
    let passedSqm = 0;
    let defectBoxes = 0;
    let defectSqm = 0;
    let totalValue = 0;
    let discrepancyCount = 0;

    receipt.items.forEach((item) => {
      expectedBoxes += item.expectedBoxes || 0;
      expectedSqm += item.expectedSqm || 0;
      receivedBoxes += item.receivedBoxes || 0;
      receivedSqm += item.receivedSqm || 0;
      passedBoxes += item.passedBoxes || 0;
      passedSqm += item.passedSqm || 0;
      defectBoxes += item.defectBoxes || 0;
      defectSqm += item.defectSqm || 0;
      totalValue += (item.receivedBoxes || 0) * (item.sqmPerBox || 1) * (item.unitPrice || 0);
      if (item.discrepancyBoxes && item.discrepancyBoxes !== 0) {
        discrepancyCount += 1;
      }
    });

    const passRate =
      receivedBoxes > 0 ? Math.round((passedBoxes / receivedBoxes) * 100) : 0;

    return {
      expectedBoxes,
      expectedSqm: Number(expectedSqm.toFixed(2)),
      receivedBoxes,
      receivedSqm: Number(receivedSqm.toFixed(2)),
      passedBoxes,
      passedSqm: Number(passedSqm.toFixed(2)),
      defectBoxes,
      defectSqm: Number(defectSqm.toFixed(2)),
      totalValue,
      passRate,
      discrepancyCount,
    };
  }, [receipt.items]);

  return (
    <div className='w-full grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4'>
      {/* 1. Tổng theo đơn PO */}
      <Card className='shadow-sm border border-slate-200'>
        <div className='flex items-start justify-between'>
          <div>
            <div className='text-xs font-semibold text-slate-500 uppercase tracking-wide'>
              Đặt theo PO
            </div>
            <div className='text-2xl font-bold text-slate-900 mt-1'>
              {summary.expectedBoxes.toLocaleString('vi-VN')}{' '}
              <span className='text-sm font-normal text-slate-600'>hộp</span>
            </div>
            <div className='text-xs text-slate-500 mt-1'>
              Quy cách: {summary.expectedSqm.toLocaleString('vi-VN')} m²
            </div>
          </div>
          <div className='w-10 h-10 rounded-lg bg-slate-100 flex items-center justify-center text-slate-600'>
            <DropboxOutlined className='text-xl' />
          </div>
        </div>
      </Card>

      {/* 2. Thực nhận tại kho */}
      <Card className='shadow-sm border border-slate-200'>
        <div className='flex items-start justify-between'>
          <div>
            <div className='text-xs font-semibold text-slate-500 uppercase tracking-wide'>
              Thực nhận tại kho
            </div>
            <div className='text-2xl font-bold text-slate-900 mt-1'>
              {summary.receivedBoxes.toLocaleString('vi-VN')}{' '}
              <span className='text-sm font-normal text-slate-600'>hộp</span>
            </div>
            <div className='text-xs text-slate-500 mt-1'>
              Quy cách: {summary.receivedSqm.toLocaleString('vi-VN')} m²
              {isAccountant && (
                <span className='block text-brand font-medium mt-0.5'>
                  Giá trị: {summary.totalValue.toLocaleString('vi-VN')} đ
                </span>
              )}
            </div>
          </div>
          <div className='w-10 h-10 rounded-lg bg-indigo-50 flex items-center justify-center text-brand'>
            <InboxOutlined className='text-xl' />
          </div>
        </div>
      </Card>

      {/* 3. Đạt tiêu chuẩn KCS */}
      <Card className='shadow-sm border border-slate-200'>
        <div className='flex items-start justify-between'>
          <div>
            <div className='text-xs font-semibold text-slate-500 uppercase tracking-wide'>
              Đạt chuẩn nhập kho
            </div>
            <div className='text-2xl font-bold text-emerald-700 mt-1'>
              {summary.passedBoxes.toLocaleString('vi-VN')}{' '}
              <span className='text-sm font-normal text-slate-600'>hộp</span>
            </div>
            <div className='text-xs text-slate-500 mt-1 flex items-center gap-1.5'>
              <span>Quy cách: {summary.passedSqm.toLocaleString('vi-VN')} m²</span>
              <span className='font-semibold text-emerald-600'>({summary.passRate}%)</span>
            </div>
          </div>
          <div className='w-10 h-10 rounded-lg bg-emerald-50 flex items-center justify-center text-emerald-600'>
            <CheckCircleOutlined className='text-xl' />
          </div>
        </div>
      </Card>

      {/* 4. Hàng lỗi & Chênh lệch */}
      <Card className='shadow-sm border border-slate-200'>
        <div className='flex items-start justify-between'>
          <div>
            <div className='text-xs font-semibold text-slate-500 uppercase tracking-wide'>
              Lỗi & Chênh lệch
            </div>
            <div className='text-2xl font-bold text-rose-700 mt-1'>
              {summary.defectBoxes.toLocaleString('vi-VN')}{' '}
              <span className='text-sm font-normal text-slate-600'>hộp lỗi</span>
            </div>
            <div className='text-xs text-slate-500 mt-1'>
              {summary.discrepancyCount > 0 ? (
                <Text type='warning' strong>
                  {summary.discrepancyCount} dòng lệch số lượng PO
                </Text>
              ) : (
                <span>Không có chênh lệch số lượng</span>
              )}
            </div>
          </div>
          <div className='w-10 h-10 rounded-lg bg-rose-50 flex items-center justify-center text-rose-600'>
            <AlertOutlined className='text-xl' />
          </div>
        </div>
      </Card>
    </div>
  );
};

