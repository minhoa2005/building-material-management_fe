import React from 'react';
import {
  AlertOutlined,
  CheckCircleOutlined,
  FileTextOutlined,
  SyncOutlined,
} from '@ant-design/icons';
import { Card } from '@shared/ui';

export interface ReceiptsKpiStripProps {
  stats: {
    totalReceipts: number;
    inspectingCount: number;
    discrepancyCount: number;
    completedCount: number;
    totalReceivedBoxes: number;
    totalPassedBoxes: number;
    totalDefectBoxes: number;
  };
}

export const ReceiptsKpiStrip: React.FC<ReceiptsKpiStripProps> = ({ stats }) => {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {/* 1. Tổng phiếu nhập */}
      <Card className="shadow-sm border border-slate-200">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-xs font-medium text-slate-500 uppercase tracking-wide">
              Tổng phiếu nhập
            </div>
            <div className="text-2xl font-bold text-slate-800 mt-1">
              {stats.totalReceipts}
            </div>
            <div className="text-xs text-slate-500 mt-1">
              Thực nhận: <span className="font-semibold text-slate-700">{stats.totalReceivedBoxes.toLocaleString('vi-VN')}</span> hộp
            </div>
          </div>
          <div className="w-11 h-11 rounded-lg bg-indigo-50 flex items-center justify-center text-[#11025e]">
            <FileTextOutlined className="text-xl" />
          </div>
        </div>
      </Card>

      {/* 2. Đang kiểm hàng */}
      <Card className="shadow-sm border border-slate-200">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-xs font-medium text-slate-500 uppercase tracking-wide">
              Đang kiểm hàng
            </div>
            <div className="text-2xl font-bold text-blue-600 mt-1">
              {stats.inspectingCount}
            </div>
            <div className="text-xs text-slate-500 mt-1">
              Tiến hành kiểm đếm & xếp kho
            </div>
          </div>
          <div className="w-11 h-11 rounded-lg bg-blue-50 flex items-center justify-center text-blue-600">
            <SyncOutlined spin={stats.inspectingCount > 0} className="text-xl" />
          </div>
        </div>
      </Card>

      {/* 3. Chờ xử lý chênh lệch */}
      <Card className="shadow-sm border border-slate-200">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-xs font-medium text-slate-500 uppercase tracking-wide">
              Chờ xử lý chênh lệch
            </div>
            <div className="text-2xl font-bold text-amber-600 mt-1">
              {stats.discrepancyCount}
            </div>
            <div className="text-xs text-slate-500 mt-1">
              {stats.totalDefectBoxes > 0
                ? `Lỗi: ${stats.totalDefectBoxes.toLocaleString('vi-VN')} hộp`
                : 'Lệch số lượng so với PO'}
            </div>
          </div>
          <div className="w-11 h-11 rounded-lg bg-amber-50 flex items-center justify-center text-amber-600">
            <AlertOutlined className="text-xl" />
          </div>
        </div>
      </Card>

      {/* 4. Hoàn tất */}
      <Card className="shadow-sm border border-slate-200">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-xs font-medium text-slate-500 uppercase tracking-wide">
              Đã hoàn tất
            </div>
            <div className="text-2xl font-bold text-emerald-600 mt-1">
              {stats.completedCount}
            </div>
            <div className="text-xs text-slate-500 mt-1">
              Đạt: <span className="font-semibold text-emerald-700">{stats.totalPassedBoxes.toLocaleString('vi-VN')}</span> hộp
            </div>
          </div>
          <div className="w-11 h-11 rounded-lg bg-emerald-50 flex items-center justify-center text-emerald-600">
            <CheckCircleOutlined className="text-xl" />
          </div>
        </div>
      </Card>
    </div>
  );
};
