import React from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircleOutlined,
  ClockCircleOutlined,
  FileTextOutlined,
  InfoCircleOutlined,
  LockOutlined,
} from '@ant-design/icons';
import { Card, Tag, Typography } from '@shared/ui';
import type { TileLot } from '@features/owner/ownerTypes';

const { Text, Title } = Typography;

export interface LotInfoOverviewCardProps {
  lot: TileLot;
}

export const LotInfoOverviewCard: React.FC<LotInfoOverviewCardProps> = ({
  lot,
}) => {
  const boxSqm = lot.sqmPerBox || 1.44;
  const initialSqm = Number(((lot.initialImportBoxes || 0) * boxSqm).toFixed(2));
  const remainingPercent =
    lot.initialImportBoxes > 0
      ? Math.round((lot.remainingBoxes / lot.initialImportBoxes) * 100)
      : 0;

  return (
    <div className='w-full space-y-4'>
      {/* 1. Four KPI Summary Cards */}
      <div className='grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4'>
        {/* KPI 1: Remaining Stock */}
        <Card className='border-indigo-100 bg-white shadow-2xs'>
          <div className='space-y-1.5'>
            <div className='flex items-center justify-between'>
              <Text type='secondary' className='text-xs font-semibold uppercase'>
                Tồn kho hiện tại
              </Text>
              {lot.isOddLot && (
                <Tag color='orange' className='mr-0! font-semibold'>
                  Lô lẻ
                </Tag>
              )}
            </div>
            <div className='flex items-baseline gap-2'>
              <Title level={3} className='mb-0! font-bold text-indigo-950'>
                {lot.remainingBoxes.toLocaleString('vi-VN')}
              </Title>
              <span className='text-sm text-gray-500'>hộp</span>
            </div>
            <div className='flex items-center justify-between text-xs text-gray-600'>
              <span>
                Quy đổi:~{' '}
                <strong className='text-indigo-900'>
                  {lot.remainingSqm.toLocaleString('vi-VN')} m²
                </strong>
              </span>
              <span>{remainingPercent}% còn lại</span>
            </div>
            <div className='mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-gray-100'>
              <div
                className='h-1.5 rounded-full bg-[#11025e] transition-all'
                style={{
                  width: `${Math.min(100, Math.max(0, remainingPercent))}%`,
                }}
              />
            </div>
          </div>
        </Card>

        {/* KPI 2: Initial Import */}
        <Card className='border-gray-200 bg-white shadow-2xs'>
          <div className='space-y-1.5'>
            <Text type='secondary' className='text-xs font-semibold uppercase'>
              Số lượng nhập ban đầu
            </Text>
            <div className='flex items-baseline gap-2'>
              <Title level={3} className='mb-0! font-bold text-gray-800'>
                {lot.initialImportBoxes.toLocaleString('vi-VN')}
              </Title>
              <span className='text-sm text-gray-500'>hộp</span>
            </div>
            <div className='text-xs text-gray-600'>
              Quy đổi:~{' '}
              <strong className='text-gray-800'>
                {initialSqm.toLocaleString('vi-VN')} m²
              </strong>
            </div>
            <div className='text-xs text-gray-500 pt-0.5'>
              Đã xuất:{' '}
              <span className='font-semibold text-gray-700'>
                {Math.max(0, lot.initialImportBoxes - lot.remainingBoxes)} hộp
              </span>
            </div>
          </div>
        </Card>

        {/* KPI 3: Tone & Calibre */}
        <Card className='border-indigo-100 bg-indigo-50/40 shadow-2xs'>
          <div className='space-y-1.5'>
            <Text type='secondary' className='text-xs font-semibold uppercase text-indigo-900'>
              Tone màu & Cỡ gạch
            </Text>
            <div className='space-y-1'>
              <div className='flex items-center gap-1.5'>
                <span className='text-xs text-gray-500'>Tone:</span>
                <span className='font-bold text-indigo-950 font-mono'>
                  {lot.colorTone}
                </span>
              </div>
              <div className='flex items-center gap-1.5'>
                <span className='text-xs text-gray-500'>Cỡ:</span>
                <span className='font-bold text-indigo-950 font-mono'>
                  {lot.calibre}
                </span>
              </div>
            </div>
            <div className='text-[11px] text-gray-500 pt-0.5'>
              Bảo toàn sắc độ mẻ nung khi thi công
            </div>
          </div>
        </Card>

        {/* KPI 4: Quality Status & Warehouse Aging */}
        <Card className='border-gray-200 bg-white shadow-2xs'>
          <div className='space-y-1.5'>
            <Text type='secondary' className='text-xs font-semibold uppercase'>
              Trạng thái & Tuổi kho
            </Text>
            <div className='pt-0.5'>
              {lot.qualityStatus === 'quarantine' ? (
                <div className='flex items-center gap-1.5 text-sm font-bold text-red-600'>
                  <LockOutlined />
                  <span>Phong toả (Khoá xuất bán)</span>
                </div>
              ) : lot.qualityStatus === 'monitoring' ? (
                <div className='flex items-center gap-1.5 text-sm font-bold text-amber-600'>
                  <InfoCircleOutlined />
                  <span>Theo dõi đặc biệt</span>
                </div>
              ) : (
                <div className='flex items-center gap-1.5 text-sm font-bold text-green-700'>
                  <CheckCircleOutlined />
                  <span>Bình thường (Đạt KCS)</span>
                </div>
              )}
            </div>
            <div className='flex items-center gap-1 text-xs text-gray-600 pt-1'>
              <ClockCircleOutlined />
              <span>
                Tuổi kho:{' '}
                <strong className='text-gray-900'>{lot.agingDays ?? 0} ngày</strong>
              </span>
            </div>
            <div className='text-[11px] text-gray-500'>
              Ưu tiên FIFO: Lô xuất xưởng trước xả trước
            </div>
          </div>
        </Card>
      </div>

      {/* 2. Detailed Technical & Traceability Specifications Grid */}
      <Card
        title={
          <div className='flex items-center gap-2'>
            <FileTextOutlined className='text-indigo-700' />
            <span className='text-sm font-bold text-gray-800'>
              Thông Số Chi Tiết Lô Hàng
            </span>
          </div>
        }
        className='border-gray-200 shadow-2xs'
      >
        <div className='grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3'>
          {/* Col 1: Thông tin sản phẩm */}
          <div className='space-y-3 border-r-0 lg:border-r lg:border-gray-100 lg:pr-4'>
            <div className='text-xs font-bold uppercase tracking-wider text-indigo-900'>
              Sản phẩm & Quy cách
            </div>

            <div className='space-y-2 text-xs'>
              <div className='flex justify-between py-1 border-b border-gray-50'>
                <span className='text-gray-500'>Tên sản phẩm:</span>
                <span className='font-semibold text-gray-900 text-right'>
                  {lot.productName}
                </span>
              </div>

              <div className='flex justify-between py-1 border-b border-gray-50'>
                <span className='text-gray-500'>Mã SKU:</span>
                <span className='font-mono font-bold text-indigo-700'>
                  {lot.productSku}
                </span>
              </div>

              <div className='flex justify-between py-1 border-b border-gray-50'>
                <span className='text-gray-500'>Kích thước danh nghĩa:</span>
                <span className='font-medium text-gray-800'>
                  {lot.nominalSize || '800x800 mm'}
                </span>
              </div>

              <div className='flex justify-between py-1 border-b border-gray-50'>
                <span className='text-gray-500'>Định mức đóng gói:</span>
                <span className='font-medium text-gray-800'>
                  {boxSqm} m²/hộp
                </span>
              </div>

              <div className='flex justify-between py-1 border-b border-gray-50'>
                <span className='text-gray-500'>Phẩm cấp KCS:</span>
                <span className='font-bold text-indigo-900'>
                  Loại {lot.grade || 'A1'}
                </span>
              </div>
            </div>
          </div>

          {/* Col 2: Thông số mẻ nung & Màu sắc */}
          <div className='space-y-3 border-r-0 lg:border-r lg:border-gray-100 lg:pr-4'>
            <div className='text-xs font-bold uppercase tracking-wider text-indigo-900'>
              Thông số mẻ nung & Tone màu
            </div>

            <div className='space-y-2 text-xs'>
              <div className='flex justify-between py-1 border-b border-gray-50'>
                <span className='text-gray-500'>Mã lô in hộp:</span>
                <span className='font-mono font-bold text-gray-900'>
                  {lot.lotNumber}
                </span>
              </div>

              <div className='flex justify-between py-1 border-b border-gray-50'>
                <span className='text-gray-500'>Mã mẻ nung nhà máy:</span>
                <span className='font-mono text-gray-800'>
                  {lot.factoryBatchCode || 'Chưa ghi nhận'}
                </span>
              </div>

              <div className='flex justify-between py-1 border-b border-gray-50'>
                <span className='text-gray-500'>Tone màu thực tế:</span>
                <span className='font-semibold text-indigo-950 font-mono'>
                  {lot.colorTone}
                </span>
              </div>

              <div className='flex justify-between py-1 border-b border-gray-50'>
                <span className='text-gray-500'>Cỡ gạch (Calibre):</span>
                <span className='font-semibold text-indigo-950 font-mono'>
                  {lot.calibre}
                </span>
              </div>

              <div className='flex justify-between py-1 border-b border-gray-50'>
                <span className='text-gray-500'>Biến đổi sắc độ (Shade):</span>
                <span className='font-medium text-gray-800'>
                  {lot.shadeVariation || 'V2'} (Biến đổi nhẹ)
                </span>
              </div>
            </div>
          </div>

          {/* Col 3: Nguồn gốc & Chứng từ */}
          <div className='space-y-3'>
            <div className='text-xs font-bold uppercase tracking-wider text-indigo-900'>
              Nguồn gốc xuất xưởng & Chứng từ
            </div>

            <div className='space-y-2 text-xs'>
              <div className='flex justify-between py-1 border-b border-gray-50'>
                <span className='text-gray-500'>Nhà cung cấp:</span>
                <span className='font-semibold text-gray-900 text-right'>
                  {lot.supplierName}
                </span>
              </div>

              <div className='flex justify-between py-1 border-b border-gray-50'>
                <span className='text-gray-500'>Phiếu nhập nguồn:</span>
                <Link
                  to={`/receipts?search=${encodeURIComponent(lot.importDocNumber || '')}`}
                  className='font-mono font-semibold text-indigo-700 hover:underline'
                >
                  {lot.importDocNumber || 'Chưa liên kết'}
                </Link>
              </div>

              <div className='flex justify-between py-1 border-b border-gray-50'>
                <span className='text-gray-500'>Ngày sản xuất:</span>
                <span className='font-medium text-gray-800'>
                  {lot.manufactureDate || 'Chưa rõ'}
                </span>
              </div>

              <div className='flex justify-between py-1 border-b border-gray-50'>
                <span className='text-gray-500'>Ngày nhập đầu tiên:</span>
                <span className='font-medium text-gray-800'>
                  {lot.firstImportDate || '10/10/2026'}
                </span>
              </div>

              <div className='flex justify-between py-1 border-b border-gray-50'>
                <span className='text-gray-500'>Kho tiếp nhận:</span>
                <span className='font-medium text-gray-800'>
                  {lot.warehouseName || 'Kho Hà Nội (Kho Tổng)'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Ghi chú hoặc lý do phong toả nếu có */}
        {(lot.notes || lot.quarantineReason || lot.toneChangeReason) && (
          <div className='mt-4 pt-4 border-t border-gray-100 space-y-2 text-xs'>
            {lot.quarantineReason && (
              <div className='rounded-lg bg-red-50 p-2.5 text-red-800 border border-red-200'>
                <strong>Lý do phong toả:</strong> {lot.quarantineReason}
              </div>
            )}
            {lot.toneChangeReason && (
              <div className='rounded-lg bg-amber-50 p-2.5 text-amber-800 border border-amber-200'>
                <strong>Lý do điều chỉnh Tone/Cỡ:</strong> {lot.toneChangeReason}
              </div>
            )}
            {lot.notes && (
              <div className='rounded-lg bg-gray-50 p-2.5 text-gray-700 border border-gray-100'>
                <strong>Ghi chú:</strong> {lot.notes}
              </div>
            )}
          </div>
        )}
      </Card>
    </div>
  );
};
