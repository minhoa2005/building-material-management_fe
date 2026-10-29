import React, { useState } from 'react';
import {
  DeleteOutlined,
  DownOutlined,
  UpOutlined,
} from '@ant-design/icons';
import {
  Button,
  Card,
  Input,
  Select,
  Table,
  Tag,
} from '@shared/ui';
import type { ColumnsType } from 'antd/es/table';
import type { GoodsReceiptItem } from '@features/receipts/goodsReceiptTypes';
import { INSPECTION_RESULT_LABELS } from '@features/receipts/goodsReceiptTypes';
import type { WarehouseLocation } from '@features/warehouses/types';
import { ReceiptItemRowExpansion } from './ReceiptItemRowExpansion';

export interface ReceiptItemsTableProps {
  items: GoodsReceiptItem[];
  canEdit: boolean;
  isAccountant: boolean;
  locations: WarehouseLocation[];
  onUpdateItem: (itemId: string, updates: Partial<GoodsReceiptItem>) => void;
  onSplitLine: (itemId: string) => void;
  onDeleteSplitLine: (itemId: string) => void;
  onRequestCreateLot: (item: GoodsReceiptItem) => void;
}

export const ReceiptItemsTable: React.FC<ReceiptItemsTableProps> = ({
  items,
  canEdit,
  isAccountant,
  locations,
  onUpdateItem,
  onSplitLine,
  onDeleteSplitLine,
  onRequestCreateLot,
}) => {
  const [searchText, setSearchText] = useState('');
  const [filterType, setFilterType] = useState<string>('all');
  const [expandedRowKeys, setExpandedRowKeys] = useState<React.Key[]>([]);

  const filteredItems = items.filter((item) => {
    const q = searchText.toLowerCase();
    const matchesSearch =
      item.productSku.toLowerCase().includes(q) ||
      item.productName.toLowerCase().includes(q) ||
      (item.lotNumber && item.lotNumber.toLowerCase().includes(q));

    if (!matchesSearch) return false;

    if (filterType === 'discrepancy') {
      return item.discrepancyBoxes && item.discrepancyBoxes !== 0;
    }
    if (filterType === 'defect') {
      return item.defectBoxes > 0;
    }
    if (filterType === 'pending') {
      return item.inspectionResult === 'pending';
    }
    return true;
  });

  const toggleExpand = (key: React.Key) => {
    setExpandedRowKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
  };

  const columns: ColumnsType<GoodsReceiptItem> = [
    {
      title: 'Sản phẩm & Quy cách',
      key: 'product',
      width: 240,
      render: (_, r) => (
        <div>
          <div className='font-semibold text-slate-800 text-sm'>
            {r.productName}
          </div>
          <div className='text-xs text-slate-500 font-mono'>
            SKU: {r.productSku} · Hạng {r.grade}
          </div>
          <div className='text-[11px] text-slate-400 mt-0.5 flex items-center gap-1.5'>
            <span>{r.sqmPerBox} m²/hộp ({r.piecesPerBox} viên)</span>
            {r.isSplitLine && (
              <Tag color='purple' className='text-[10px] px-1 py-0 mr-0'>
                Dòng tách
              </Tag>
            )}
          </div>
        </div>
      ),
    },
    {
      title: 'Lô · Tone · Cỡ',
      key: 'lot',
      width: 140,
      render: (_, r) => (
        <div className='text-xs'>
          <div className='font-bold text-slate-800'>
            {r.lotNumber || <span className='text-amber-600 italic'>Chưa gán lô</span>}
          </div>
          <div className='text-slate-500 mt-0.5'>
            Tone: {r.colorTone || '—'} · Cỡ: {r.calibre || '—'}
          </div>
          {r.expectedTone && r.colorTone && r.expectedTone !== r.colorTone && (
            <div className='text-[10px] text-amber-700 font-medium'>
              Khác PO ({r.expectedTone})
            </div>
          )}
        </div>
      ),
    },
    {
      title: 'Đặt PO',
      key: 'expected',
      width: 100,
      align: 'right',
      render: (_, r) => (
        <div className='text-xs'>
          <div className='font-medium text-slate-700'>
            {r.expectedBoxes.toLocaleString('vi-VN')} hộp
          </div>
          <div className='text-[11px] text-slate-400'>
            {r.expectedSqm.toLocaleString('vi-VN')} m²
          </div>
        </div>
      ),
    },
    {
      title: 'Thực nhận',
      key: 'received',
      width: 110,
      align: 'right',
      render: (_, r) => {
        const diff = r.receivedBoxes - r.expectedBoxes;
        return (
          <div className='text-xs'>
            <div className='font-bold text-slate-800'>
              {r.receivedBoxes.toLocaleString('vi-VN')} hộp
            </div>
            <div className='text-[11px] text-slate-500'>
              {r.receivedSqm.toLocaleString('vi-VN')} m²
            </div>
            {diff !== 0 && (
              <div
                className={`text-[10px] font-semibold ${
                  diff > 0 ? 'text-blue-600' : 'text-amber-600'
                }`}
              >
                {diff > 0 ? `+${diff}` : `${diff}`} hộp
              </div>
            )}
          </div>
        );
      },
    },
    {
      title: 'Kết quả KCS',
      key: 'inspection',
      width: 150,
      render: (_, r) => {
        const isPassed = r.inspectionResult === 'passed';
        const isFailed = r.inspectionResult === 'failed';
        const isPartial = r.inspectionResult === 'partial';

        return (
          <div className='space-y-1 text-xs'>
            <Tag
              color={
                isPassed ? 'success' : isFailed ? 'error' : isPartial ? 'warning' : 'default'
              }
              className='text-[11px] font-medium'
            >
              {INSPECTION_RESULT_LABELS[r.inspectionResult]}
            </Tag>
            <div className='text-[11px] text-slate-600'>
              Đạt: <strong className='text-emerald-700'>{r.passedBoxes}</strong> | Lỗi:{' '}
              <strong className='text-rose-700'>{r.defectBoxes}</strong>
            </div>
          </div>
        );
      },
    },
    {
      title: 'Vị trí cất',
      key: 'location',
      width: 120,
      render: (_, r) => (
        <div className='text-xs'>
          {r.storageLocationCode ? (
            <Tag color='cyan' className='font-medium text-xs'>
              {r.storageLocationCode}
            </Tag>
          ) : r.passedBoxes > 0 ? (
            <Tag color='warning' className='text-[10px]'>
              Chưa gán vị trí
            </Tag>
          ) : (
            <span className='text-slate-400'>—</span>
          )}
        </div>
      ),
    },
    {
      title: isAccountant ? 'Giá & Thành tiền' : 'Thao tác',
      key: 'actions',
      width: 130,
      align: 'right',
      render: (_, r) => {
        const isExpanded = expandedRowKeys.includes(r.id);
        const lineTotal = (r.receivedBoxes || 0) * (r.sqmPerBox || 1) * (r.unitPrice || 0);

        return (
          <div className='flex items-center justify-end gap-1.5'>
            {isAccountant ? (
              <div className='text-right text-xs'>
                <div className='font-semibold text-slate-800'>
                  {lineTotal.toLocaleString('vi-VN')} đ
                </div>
                <div className='text-[10px] text-slate-400'>
                  {r.unitPrice.toLocaleString('vi-VN')} đ/m²
                </div>
              </div>
            ) : null}

            {canEdit && r.isSplitLine ? (
              <Button
                size='small'
                danger
                icon={<DeleteOutlined />}
                onClick={() => onDeleteSplitLine(r.id)}
                title='Xoá dòng tách'
              />
            ) : null}

            <Button
              size='small'
              icon={isExpanded ? <UpOutlined /> : <DownOutlined />}
              onClick={() => toggleExpand(r.id)}
              className={isExpanded ? 'border-brand text-brand' : ''}
            >
              {isExpanded ? 'Đóng' : 'Kiểm hàng'}
            </Button>
          </div>
        );
      },
    },
  ];

  return (
    <Card className='w-full shadow-sm border border-slate-200'>
      <div className='flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4'>
        <div className='flex items-center gap-2'>
          <span className='font-bold text-slate-800 text-sm uppercase tracking-wide'>
            Chi tiết mặt hàng & Kiểm định KCS
          </span>
          <Tag color='blue' className='text-xs'>
            {filteredItems.length} dòng
          </Tag>
        </div>

        <div className='flex items-center gap-2 flex-wrap'>
          <Input
            placeholder='Tìm theo mã, tên SP, số lô...'
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            className='w-56 text-xs'
            allowClear
          />
          <Select
            value={filterType}
            onChange={(val) => setFilterType(val)}
            className='w-40 text-xs'
            options={[
              { value: 'all', label: 'Tất cả dòng hàng' },
              { value: 'pending', label: 'Chưa kiểm xong' },
              { value: 'defect', label: 'Có hàng lỗi' },
              { value: 'discrepancy', label: 'Có lệch số lượng' },
            ]}
          />
        </div>
      </div>

      <Table<GoodsReceiptItem>
        rowKey='id'
        columns={columns}
        dataSource={filteredItems}
        pagination={false}
        expandable={{
          expandedRowKeys,
          onExpandedRowsChange: (keys) => setExpandedRowKeys([...keys]),
          expandedRowRender: (record) => (
            <ReceiptItemRowExpansion
              item={record}
              canEdit={canEdit}
              locations={locations}
              onUpdate={(updates) => onUpdateItem(record.id, updates)}
              onSplitLine={() => onSplitLine(record.id)}
              onRequestCreateLot={() => onRequestCreateLot(record)}
            />
          ),
        }}
      />
    </Card>
  );
};


