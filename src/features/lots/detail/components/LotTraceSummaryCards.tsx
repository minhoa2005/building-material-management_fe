import React, { useMemo } from 'react';
import {
  CalendarOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  ExportOutlined,
  InboxOutlined,
} from '@ant-design/icons';
import { Card, Tag } from '@shared/ui';
import type { TileLot } from '@features/lots/types';
import { defectiveGoodStore } from '@features/defective-goods/defectiveGoodStore';

export interface LotTraceSummaryCardsProps {
  lot: TileLot;
}

export const LotTraceSummaryCards: React.FC<LotTraceSummaryCardsProps> = ({
  lot,
}) => {
  const boxSqm = lot.sqmPerBox || 1.44;

  // Defective boxes for this lot
  const defectRecords = useMemo(
    () =>
      defectiveGoodStore
        .getDefectiveGoods()
        .filter((d) => d.lotId === lot.id || d.lotNumber === lot.lotNumber),
    [lot],
  );
  const totalDefectBoxes = useMemo(
    () => defectRecords.reduce((sum, d) => sum + d.boxes, 0),
    [defectRecords],
  );

  // Exported boxes calculation
  const exportedBoxes = useMemo(() => {
    return Math.max(
      0,
      lot.initialImportBoxes - lot.remainingBoxes - totalDefectBoxes,
    );
  }, [lot, totalDefectBoxes]);

  // Average days in stock calculation
  const daysInStock = useMemo(() => {
    if (!lot.firstImportDate) return 12;
    try {
      // Parse DD/MM/YYYY or YYYY-MM-DD
      let importDate: Date;
      if (lot.firstImportDate.includes('/')) {
        const [day, month, year] = lot.firstImportDate.split('/');
        importDate = new Date(Number(year), Number(month) - 1, Number(day));
      } else {
        importDate = new Date(lot.firstImportDate);
      }
      const now = new Date(2026, 9, 11); // 11/10/2026
      const diffMs = now.getTime() - importDate.getTime();
      const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
      return Math.max(1, diffDays);
    } catch {
      return 12;
    }
  }, [lot.firstImportDate]);

  return (
    <div className='grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5'>
      {/* 1. SL Nhập Ban Đầu */}
      <Card className='border-gray-200 bg-white shadow-2xs'>
        <div className='flex items-start justify-between'>
          <div className='space-y-1'>
            <span className='text-xs font-medium text-gray-500'>
              SL Nhập Ban Đầu
            </span>
            <div className='text-xl font-bold text-gray-900'>
              {lot.initialImportBoxes}{' '}
              <span className='text-xs font-normal text-gray-500'>hộp</span>
            </div>
            <div className='text-[11px] text-gray-500'>
              ~ {(lot.initialImportBoxes * boxSqm).toFixed(2)} m²
            </div>
          </div>
          <div className='flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-600'>
            <InboxOutlined className='text-lg' />
          </div>
        </div>
        <div className='mt-2 border-t border-gray-100 pt-1.5 text-[11px] text-gray-500'>
          Từ phiếu: <strong className='font-mono'>{lot.importDocNumber || 'PN-2026-0088'}</strong>
        </div>
      </Card>

      {/* 2. SL Đã Xuất Giao */}
      <Card className='border-gray-200 bg-white shadow-2xs'>
        <div className='flex items-start justify-between'>
          <div className='space-y-1'>
            <span className='text-xs font-medium text-gray-500'>
              SL Đã Xuất Giao
            </span>
            <div className='text-xl font-bold text-indigo-900'>
              {exportedBoxes}{' '}
              <span className='text-xs font-normal text-gray-500'>hộp</span>
            </div>
            <div className='text-[11px] text-gray-500'>
              ~ {(exportedBoxes * boxSqm).toFixed(2)} m²
            </div>
          </div>
          <div className='flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600'>
            <ExportOutlined className='text-lg' />
          </div>
        </div>
        <div className='mt-2 border-t border-gray-100 pt-1.5 text-[11px] text-gray-500'>
          Tỷ lệ xuất:{' '}
          <strong>
            {((exportedBoxes / (lot.initialImportBoxes || 1)) * 100).toFixed(1)}%
          </strong>
        </div>
      </Card>

      {/* 3. SL Hư Hỏng / Cách Ly */}
      <Card className='border-gray-200 bg-white shadow-2xs'>
        <div className='flex items-start justify-between'>
          <div className='space-y-1'>
            <span className='text-xs font-medium text-gray-500'>
              SL Hư Hỏng / Cách Ly
            </span>
            <div className='text-xl font-bold text-red-600'>
              {totalDefectBoxes}{' '}
              <span className='text-xs font-normal text-gray-500'>hộp</span>
            </div>
            <div className='text-[11px] text-gray-500'>
              ~ {(totalDefectBoxes * boxSqm).toFixed(2)} m²
            </div>
          </div>
          <div className='flex h-9 w-9 items-center justify-center rounded-lg bg-red-50 text-red-600'>
            <CloseCircleOutlined className='text-lg' />
          </div>
        </div>
        <div className='mt-2 border-t border-gray-100 pt-1.5 text-[11px]'>
          {totalDefectBoxes > 0 ? (
            <Tag color='red' className='mr-0! font-medium'>
              {defectRecords.length} biên bản lỗi
            </Tag>
          ) : (
            <span className='text-gray-500'>Không phát sinh lỗi</span>
          )}
        </div>
      </Card>

      {/* 4. SL Còn Lại Khả Dụng */}
      <Card className='border-gray-200 bg-white shadow-2xs'>
        <div className='flex items-start justify-between'>
          <div className='space-y-1'>
            <span className='text-xs font-medium text-gray-500'>
              SL Tồn Còn Lại
            </span>
            <div className='text-xl font-bold text-emerald-700'>
              {lot.remainingBoxes}{' '}
              <span className='text-xs font-normal text-gray-500'>hộp</span>
            </div>
            <div className='text-[11px] text-gray-500'>
              ~ {lot.remainingSqm} m²
            </div>
          </div>
          <div className='flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600'>
            <CheckCircleOutlined className='text-lg' />
          </div>
        </div>
        <div className='mt-2 border-t border-gray-100 pt-1.5 text-[11px] text-gray-500'>
          Vị trí kệ: <strong className='font-mono'>{lot.locationName || 'K1-A-01-05'}</strong>
        </div>
      </Card>

      {/* 5. Số Ngày Lưu Kho TB */}
      <Card className='border-gray-200 bg-white shadow-2xs'>
        <div className='flex items-start justify-between'>
          <div className='space-y-1'>
            <span className='text-xs font-medium text-gray-500'>
              Số Ngày Lưu Kho TB
            </span>
            <div className='text-xl font-bold text-amber-600'>
              {daysInStock}{' '}
              <span className='text-xs font-normal text-gray-500'>ngày</span>
            </div>
            <div className='text-[11px] text-gray-500'>
              Nhập: {lot.firstImportDate || '06/10/2026'}
            </div>
          </div>
          <div className='flex h-9 w-9 items-center justify-center rounded-lg bg-amber-50 text-amber-600'>
            <CalendarOutlined className='text-lg' />
          </div>
        </div>
        <div className='mt-2 border-t border-gray-100 pt-1.5 text-[11px] text-gray-500'>
          Đánh giá tốc độ: <strong>Lưu chuyển nhanh</strong>
        </div>
      </Card>
    </div>
  );
};


