import React, { useState } from 'react';
import {
  CheckCircleOutlined,
  EditOutlined,
  ExclamationCircleOutlined,
  SearchOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import {
  Button,
  Card,
  Input,
  Select,
  Table,
  Tag,
  Typography,
} from '@shared/ui';
import type { ColumnsType } from 'antd/es/table';
import type { GoodsReceiptItem } from '@features/owner/goodsReceiptTypes';

const { Text } = Typography;

export interface ReceiptItemsTableProps {
  items: GoodsReceiptItem[];
  canEdit: boolean;
  onInspectItem: (item: GoodsReceiptItem) => void;
}

export const ReceiptItemsTable: React.FC<ReceiptItemsTableProps> = ({
  items,
  canEdit,
  onInspectItem,
}) => {
  const [searchText, setSearchText] = useState('');
  const [filterType, setFilterType] = useState<string>('all');

  const filteredItems = items.filter((item) => {
    const matchesSearch =
      item.productCode.toLowerCase().includes(searchText.toLowerCase()) ||
      item.productName.toLowerCase().includes(searchText.toLowerCase()) ||
      item.lotNumber.toLowerCase().includes(searchText.toLowerCase());

    if (!matchesSearch) return false;

    if (filterType === 'discrepancy') {
      return item.discrepancyType && item.discrepancyType !== 'none';
    }
    if (filterType === 'defective') {
      return item.defectiveBoxes > 0;
    }
    if (filterType === 'passed') {
      return item.inspectionStatus === 'passed';
    }
    return true;
  });

  const columns: ColumnsType<GoodsReceiptItem> = [
    {
      title: 'Sản phẩm',
      key: 'product',
      width: 220,
      render: (_, record) => (
        <div>
          <div className='font-semibold text-slate-800 text-sm'>
            {record.productCode}
          </div>
          <div className='text-xs text-slate-600 line-clamp-1'>
            {record.productName}
          </div>
          <div className='text-[11px] text-slate-400 mt-0.5'>
            Quy cách: {record.sqmPerBox} m²/hộp
          </div>
        </div>
      ),
    },
    {
      title: 'Đặt PO',
      key: 'ordered',
      width: 110,
      align: 'right',
      render: (_, record) => (
        <div>
          <div className='font-medium text-slate-800'>
            {record.orderedBoxes.toLocaleString('vi-VN')} hộp
          </div>
          <div className='text-[11px] text-slate-500'>
            {record.orderedSqm.toLocaleString('vi-VN')} m²
          </div>
        </div>
      ),
    },
    {
      title: 'Thực nhận',
      key: 'received',
      width: 110,
      align: 'right',
      render: (_, record) => {
        const diff = record.receivedBoxes - record.orderedBoxes;
        return (
          <div>
            <div className='font-bold text-slate-800'>
              {record.receivedBoxes.toLocaleString('vi-VN')} hộp
            </div>
            <div className='text-[11px] text-slate-500'>
              {record.receivedSqm.toLocaleString('vi-VN')} m²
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
      title: 'Lô & Tone màu',
      key: 'lotInfo',
      width: 140,
      render: (_, record) => (
        <div className='space-y-0.5'>
          <div className='font-medium text-slate-700 text-xs'>
            Lô: <span className='font-semibold'>{record.lotNumber}</span>
          </div>
          <div className='text-[11px] text-slate-500'>
            Tone: <span className='text-indigo-700 font-medium'>{record.tone}</span> | Cal:{' '}
            <span className='font-medium'>{record.calibre}</span>
          </div>
          <Tag color='blue' className='text-[10px] px-1 py-0 mr-0'>
            {record.subgrade}
          </Tag>
        </div>
      ),
    },
    {
      title: 'Đạt chuẩn & Vị trí',
      key: 'accepted',
      width: 160,
      render: (_, record) => (
        <div>
          <div className='font-bold text-emerald-700 text-sm'>
            {record.acceptedBoxes.toLocaleString('vi-VN')} hộp{' '}
            <span className='text-xs font-normal text-slate-500'>
              ({record.acceptedSqm} m²)
            </span>
          </div>
          <div className='text-xs text-slate-600 mt-1 flex items-center gap-1'>
            <span>Vị trí:</span>
            <Tag color='purple' className='font-semibold m-0'>
              {record.locationCode || 'Chưa xếp'}
            </Tag>
          </div>
        </div>
      ),
    },
    {
      title: 'Hàng lỗi / Cách ly',
      key: 'defective',
      width: 170,
      render: (_, record) => {
        if (record.defectiveBoxes === 0) {
          return (
            <span className='text-xs text-slate-400 italic'>Không có lỗi</span>
          );
        }
        return (
          <div className='space-y-1'>
            <div className='font-bold text-rose-600 text-sm'>
              {record.defectiveBoxes.toLocaleString('vi-VN')} hộp{' '}
              <span className='text-xs font-normal text-slate-500'>
                ({record.defectiveSqm} m²)
              </span>
            </div>
            {record.defectiveType && (
              <Tag color='error' className='text-[10px] m-0 block w-fit'>
                {record.defectiveType === 'chipped_edges'
                  ? 'Sứt mẻ cạnh'
                  : record.defectiveType === 'broken_corner'
                  ? 'Vỡ góc'
                  : record.defectiveType === 'cracked'
                  ? 'Nứt nẻ'
                  : record.defectiveType === 'color_variation'
                  ? 'Lệch tone'
                  : 'Lỗi bao bì'}
              </Tag>
            )}
            {record.defectiveLocationCode && (
              <div className='text-[11px] text-slate-500'>
                Kho cách ly:{' '}
                <span className='font-semibold text-rose-700'>
                  {record.defectiveLocationCode}
                </span>
              </div>
            )}
          </div>
        );
      },
    },
    {
      title: 'KCS & Thao tác',
      key: 'action',
      width: 140,
      align: 'center',
      render: (_, record) => {
        let statusTag = (
          <Tag color='success' icon={<CheckCircleOutlined />}>
            Đạt chuẩn
          </Tag>
        );
        if (record.inspectionStatus === 'partial') {
          statusTag = (
            <Tag color='warning' icon={<WarningOutlined />}>
              Đạt 1 phần
            </Tag>
          );
        } else if (record.inspectionStatus === 'failed') {
          statusTag = (
            <Tag color='error' icon={<ExclamationCircleOutlined />}>
              Không đạt
            </Tag>
          );
        } else if (record.inspectionStatus === 'pending') {
          statusTag = <Tag color='default'>Chưa kiểm</Tag>;
        }

        return (
          <div className='flex flex-col items-center gap-1.5'>
            {statusTag}
            {canEdit && (
              <Button
                type='text'
                size='small'
                icon={<EditOutlined />}
                onClick={() => onInspectItem(record)}
                className='text-indigo-600 hover:text-indigo-900 text-xs'
              >
                Kiểm hàng
              </Button>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <Card
      title={
        <div className='flex items-center justify-between flex-wrap gap-2 py-1'>
          <div className='flex items-center gap-2'>
            <span className='font-bold text-slate-800 text-base'>
              Danh sách mặt hàng kiểm nhận & Nhập kho
            </span>
            <Tag color='default'>{filteredItems.length} sản phẩm</Tag>
          </div>
          <div className='flex items-center gap-2 flex-wrap'>
            <Input
              prefix={<SearchOutlined className='text-slate-400' />}
              placeholder='Tìm SKU, tên gạch, số lô...'
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              style={{ width: 220 }}
              allowClear
            />
            <Select
              value={filterType}
              onChange={(val) => setFilterType(val)}
              style={{ width: 170 }}
              options={[
                { label: 'Tất cả mặt hàng', value: 'all' },
                { label: 'Có chênh lệch PO', value: 'discrepancy' },
                { label: 'Có hàng lỗi/cách ly', value: 'defective' },
                { label: 'Đạt chuẩn 100%', value: 'passed' },
              ]}
            />
          </div>
        </div>
      }
      className='shadow-sm border border-slate-200'
    >
      <Table
        dataSource={filteredItems}
        columns={columns}
        rowKey='id'
        pagination={false}
        scroll={{ x: 1000 }}
      />
    </Card>
  );
};
