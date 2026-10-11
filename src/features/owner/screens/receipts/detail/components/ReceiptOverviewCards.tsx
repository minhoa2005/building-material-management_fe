import React from 'react';
import {
  CheckCircleOutlined,
  ClockCircleOutlined,
  InboxOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import { Card, Typography } from '@shared/ui';
import { formatCurrency } from '@shared/lib';
import type { GoodsReceipt } from '@features/owner/goodsReceiptTypes';

const { Text } = Typography;

export interface ReceiptOverviewCardsProps {
  receipt: GoodsReceipt;
}

export const ReceiptOverviewCards: React.FC<ReceiptOverviewCardsProps> = ({
  receipt,
}) => {
  const receiveRate =
    receipt.totalOrderedBoxes > 0
      ? Math.round((receipt.totalReceivedBoxes / receipt.totalOrderedBoxes) * 100)
      : 100;

  const passRate =
    receipt.totalReceivedBoxes > 0
      ? Math.round((receipt.totalAcceptedBoxes / receipt.totalReceivedBoxes) * 100)
      : 0;

  const defectRate =
    receipt.totalReceivedBoxes > 0
      ? Math.round((receipt.totalDefectiveBoxes / receipt.totalReceivedBoxes) * 100)
      : 0;

  return (
    <div className='w-full grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4'>
      {/* 1. Tổng đặt theo đơn mua PO */}
      <Card className='shadow-sm border border-slate-200 hover:shadow-md transition-shadow'>
        <div className='flex items-start justify-between'>
          <div>
            <Text className='text-xs font-medium text-slate-500 uppercase tracking-wider'>
              Tổng đặt theo đơn PO
            </Text>
            <div className='text-2xl font-bold text-slate-800 mt-1'>
              {receipt.totalOrderedBoxes.toLocaleString('vi-VN')}{' '}
              <span className='text-sm font-normal text-slate-500'>hộp</span>
            </div>
            <div className='text-xs text-slate-500 mt-1'>
              Quy đổi:{' '}
              <span className='font-semibold text-slate-700'>
                {receipt.totalOrderedSqm.toLocaleString('vi-VN')} m²
              </span>
            </div>
          </div>
          <div className='p-2.5 rounded-lg bg-indigo-50 text-indigo-700'>
            <ClockCircleOutlined className='text-xl' />
          </div>
        </div>
      </Card>

      {/* 2. Thực nhận tại kho */}
      <Card className='shadow-sm border border-slate-200 hover:shadow-md transition-shadow'>
        <div className='flex items-start justify-between'>
          <div>
            <Text className='text-xs font-medium text-slate-500 uppercase tracking-wider'>
              Thực nhận tại kho
            </Text>
            <div className='text-2xl font-bold text-slate-800 mt-1'>
              {receipt.totalReceivedBoxes.toLocaleString('vi-VN')}{' '}
              <span className='text-sm font-normal text-slate-500'>hộp</span>
            </div>
            <div className='text-xs text-slate-500 mt-1 flex items-center gap-1.5'>
              <span>
                {receipt.totalReceivedSqm.toLocaleString('vi-VN')} m²
              </span>
              <span className='text-slate-300'>|</span>
              <span
                className={`font-semibold ${
                  receiveRate === 100
                    ? 'text-emerald-600'
                    : receiveRate > 100
                    ? 'text-blue-600'
                    : 'text-amber-600'
                }`}
              >
                {receiveRate}% đơn PO
              </span>
            </div>
          </div>
          <div className='p-2.5 rounded-lg bg-blue-50 text-blue-700'>
            <InboxOutlined className='text-xl' />
          </div>
        </div>
      </Card>

      {/* 3. Hàng đạt chuẩn nhập kho */}
      <Card className='shadow-sm border border-slate-200 hover:shadow-md transition-shadow'>
        <div className='flex items-start justify-between'>
          <div>
            <Text className='text-xs font-medium text-slate-500 uppercase tracking-wider'>
              Đạt chuẩn nhập kho
            </Text>
            <div className='text-2xl font-bold text-emerald-700 mt-1'>
              {receipt.totalAcceptedBoxes.toLocaleString('vi-VN')}{' '}
              <span className='text-sm font-normal text-slate-500'>hộp</span>
            </div>
            <div className='text-xs text-slate-500 mt-1 flex items-center gap-1.5'>
              <span>
                {receipt.totalAcceptedSqm.toLocaleString('vi-VN')} m²
              </span>
              <span className='text-slate-300'>|</span>
              <span className='font-semibold text-emerald-600'>
                {passRate}% đạt KCS
              </span>
            </div>
          </div>
          <div className='p-2.5 rounded-lg bg-emerald-50 text-emerald-700'>
            <CheckCircleOutlined className='text-xl' />
          </div>
        </div>
      </Card>

      {/* 4. Hàng lỗi / cách ly */}
      <Card className='shadow-sm border border-slate-200 hover:shadow-md transition-shadow'>
        <div className='flex items-start justify-between'>
          <div>
            <Text className='text-xs font-medium text-slate-500 uppercase tracking-wider'>
              Hàng lỗi / Cách ly
            </Text>
            <div
              className={`text-2xl font-bold mt-1 ${
                receipt.totalDefectiveBoxes > 0
                  ? 'text-rose-600'
                  : 'text-slate-700'
              }`}
            >
              {receipt.totalDefectiveBoxes.toLocaleString('vi-VN')}{' '}
              <span className='text-sm font-normal text-slate-500'>hộp</span>
            </div>
            <div className='text-xs text-slate-500 mt-1 flex items-center gap-1.5'>
              <span>
                {receipt.totalDefectiveSqm.toLocaleString('vi-VN')} m²
              </span>
              <span className='text-slate-300'>|</span>
              <span>
                {formatCurrency(receipt.totalDefectiveValue)} ({defectRate}%)
              </span>
            </div>
          </div>
          <div
            className={`p-2.5 rounded-lg ${
              receipt.totalDefectiveBoxes > 0
                ? 'bg-rose-50 text-rose-700'
                : 'bg-slate-100 text-slate-500'
            }`}
          >
            <WarningOutlined className='text-xl' />
          </div>
        </div>
      </Card>
    </div>
  );
};
