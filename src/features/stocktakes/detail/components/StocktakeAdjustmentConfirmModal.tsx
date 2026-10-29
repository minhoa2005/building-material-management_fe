import React from 'react';
import {
  FileAddOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import { Button, Dialog, Table } from '@shared/ui';
import type { ColumnsType } from 'antd/es/table';
import type { StocktakeAudit, StocktakeItem } from '@features/stocktakes/types';

interface StocktakeAdjustmentConfirmModalProps {
  open: boolean;
  onClose: () => void;
  audit: StocktakeAudit;
  onConfirm: () => void;
}

export const StocktakeAdjustmentConfirmModal: React.FC<StocktakeAdjustmentConfirmModalProps> = ({
  open,
  onClose,
  audit,
  onConfirm,
}) => {
  const diffItems = (audit.items || []).filter((i) => i.diffBoxes !== 0);

  const totalIncreaseBoxes = diffItems
    .filter((i) => i.diffBoxes > 0)
    .reduce((sum, i) => sum + i.diffBoxes, 0);

  const totalDecreaseBoxes = diffItems
    .filter((i) => i.diffBoxes < 0)
    .reduce((sum, i) => sum + Math.abs(i.diffBoxes), 0);

  const totalImpactValue = diffItems.reduce((sum, i) => sum + i.diffValue, 0);

  const columns: ColumnsType<StocktakeItem> = [
    {
      title: 'Sản phẩm & Lô',
      dataIndex: 'productName',
      key: 'productName',
      render: (name: string, item: StocktakeItem) => (
        <div>
          <div className="font-semibold text-slate-800 text-xs">{name}</div>
          <div className="text-[11px] text-slate-400">
            SKU: {item.productSku} &bull; Lô: {item.lotNumber} &bull; Kệ: {item.locationCode}
          </div>
        </div>
      ),
    },
    {
      title: 'Sổ sách',
      dataIndex: 'bookBoxes',
      key: 'bookBoxes',
      width: 80,
      align: 'right',
      render: (val: number) => `${val} h`,
    },
    {
      title: 'Thực tế',
      dataIndex: 'finalActualBoxes',
      key: 'finalActualBoxes',
      width: 80,
      align: 'right',
      render: (val: number) => <span className="font-bold">{val} h</span>,
    },
    {
      title: 'Lệch',
      dataIndex: 'diffBoxes',
      key: 'diffBoxes',
      width: 90,
      align: 'right',
      render: (val: number) => (
        <span className={`font-bold ${val < 0 ? 'text-red-600' : 'text-blue-600'}`}>
          {val > 0 ? `+${val}` : val} h
        </span>
      ),
    },
    {
      title: 'Thành tiền lệch',
      dataIndex: 'diffValue',
      key: 'diffValue',
      width: 120,
      align: 'right',
      render: (val: number) => (
        <span className={`font-bold ${val < 0 ? 'text-red-600' : 'text-blue-600'}`}>
          {val.toLocaleString('vi-VN')} đ
        </span>
      ),
    },
    {
      title: 'Nguyên nhân',
      dataIndex: 'defectReason',
      key: 'defectReason',
      width: 180,
      render: (reason: string) => (
        <span className="text-xs text-slate-600 italic line-clamp-2">{reason || 'Chưa ghi nhận'}</span>
      ),
    },
  ];

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Tạo Yêu Cầu Điều Chỉnh Tồn Kho Từ Chênh Lệch (UC-80)"
      width={780}
      footer={
        <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
          <Button variant="outline" onClick={onClose}>
            Huỷ bỏ
          </Button>
          <Button
            variant="primary"
            leftIcon={<FileAddOutlined />}
            onClick={onConfirm}
            className="bg-amber-600 hover:bg-amber-700 font-bold"
          >
            Tạo phiếu điều chỉnh ({diffItems.length} dòng lệch)
          </Button>
        </div>
      }
    >
      <div className="space-y-4 py-2 text-xs">
        {/* Info message */}
        <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-amber-900 flex items-start gap-2">
          <WarningOutlined className="text-amber-600 text-base mt-0.5" />
          <div>
            <div className="font-bold">Đồng bộ sang Module Điều Chỉnh Tồn Kho:</div>
            <p className="mt-0.5 leading-relaxed text-[11px]">
              Hệ thống sẽ tổng hợp <strong>{diffItems.length} dòng hàng chênh lệch</strong> để lập
              phiếu điều chỉnh tồn kho mới (nguồn: <strong>{audit.code}</strong>). Phiếu sẽ chuyển
              sang trạng thái <em>Chờ duyệt</em> để Store Owner xem xét biên bản hiện trường và phê
              duyệt tài khoản hạch toán hao hụt.
            </p>
          </div>
        </div>

        {/* Summary Stat Box */}
        <div className="grid grid-cols-3 gap-3 p-3 bg-slate-50 border border-slate-200 rounded-lg text-center">
          <div>
            <span className="text-slate-500 block text-[11px]">Tổng số lượng tăng (+):</span>
            <span className="text-sm font-black text-blue-600">
              +{totalIncreaseBoxes.toLocaleString('vi-VN')} hộp
            </span>
          </div>
          <div>
            <span className="text-slate-500 block text-[11px]">Tổng số lượng giảm (-):</span>
            <span className="text-sm font-black text-red-600">
              -{totalDecreaseBoxes.toLocaleString('vi-VN')} hộp
            </span>
          </div>
          <div>
            <span className="text-slate-500 block text-[11px]">Giá trị ảnh hưởng ròng:</span>
            <span
              className={`text-sm font-black ${
                totalImpactValue < 0
                  ? 'text-red-600'
                  : totalImpactValue > 0
                    ? 'text-blue-600'
                    : 'text-slate-700'
              }`}
            >
              {totalImpactValue < 0
                ? `-${Math.abs(totalImpactValue).toLocaleString('vi-VN')}`
                : `+${totalImpactValue.toLocaleString('vi-VN')}`}{' '}
              đ
            </span>
          </div>
        </div>

        {/* Preview discrepancy lines table */}
        <div className="border border-slate-200 rounded-lg overflow-hidden">
          <Table<StocktakeItem>
            columns={columns}
            dataSource={diffItems}
            rowKey="id"
            pagination={false}
            size="small"
            scroll={{ y: 260 }}
          />
        </div>
      </div>
    </Dialog>
  );
};

