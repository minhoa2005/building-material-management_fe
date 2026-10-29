import React from 'react';
import { ArrowRightOutlined, CompassOutlined } from '@ant-design/icons';
import { Card, Table, Tag, Typography } from '@shared/ui';
import type { LocationMoveItem } from '@features/location-moves/locationMoveTypes';

const { Text } = Typography;

export interface LocationMoveItemsTableProps {
  items: LocationMoveItem[];
  totalBoxes: number;
  totalSqm: number;
}

export const LocationMoveItemsTable: React.FC<LocationMoveItemsTableProps> = ({
  items,
  totalBoxes,
  totalSqm,
}) => {
  const columns = [
    {
      title: '#',
      key: 'index',
      width: 50,
      align: 'center' as const,
      render: (_: unknown, __: LocationMoveItem, idx: number) => (
        <span className='text-xs font-semibold text-gray-400'>{idx + 1}</span>
      ),
    },
    {
      title: 'Sản phẩm',
      key: 'product',
      width: 260,
      render: (_: unknown, record: LocationMoveItem) => (
        <div className='space-y-1'>
          <div className='flex items-center gap-2'>
            <span className='font-mono text-xs font-bold text-indigo-900'>{record.productSku}</span>
            <Tag color='geekblue' className='text-[11px] font-semibold'>
              {record.grade}
            </Tag>
          </div>
          <div className='font-medium text-gray-900'>{record.productName}</div>
          {record.dimensions && (
            <div className='text-xs text-gray-500'>
              Quy cách: {record.dimensions.length}x{record.dimensions.width} mm • {record.sqmPerBox} m²/hộp
            </div>
          )}
        </div>
      ),
    },
    {
      title: 'Lô & Tone/Calibre',
      key: 'lot',
      width: 180,
      render: (_: unknown, record: LocationMoveItem) => (
        <div className='space-y-1'>
          <div className='font-mono text-xs font-bold text-gray-800'>{record.lotNumber}</div>
          <div className='flex items-center gap-1.5'>
            <Tag color='purple' className='text-[11px] font-medium'>
              Tone: {record.colorTone}
            </Tag>
            <Tag color='blue' className='text-[11px] font-medium'>
              Calibre: {record.calibre}
            </Tag>
          </div>
        </div>
      ),
    },
    {
      title: 'Vị trí nguồn',
      key: 'fromLocation',
      width: 180,
      render: (_: unknown, record: LocationMoveItem) => (
        <div className='space-y-1'>
          <div className='inline-flex items-center gap-1.5 rounded bg-amber-50 px-2 py-0.5 text-xs font-bold text-amber-800'>
            <CompassOutlined />
            <span>{record.fromLocationCode}</span>
          </div>
          {record.fromLocationName && (
            <div className='text-xs text-gray-500 line-clamp-1'>{record.fromLocationName}</div>
          )}
        </div>
      ),
    },
    {
      title: 'Vị trí đích',
      key: 'toLocation',
      width: 190,
      render: (_: unknown, record: LocationMoveItem) => (
        <div className='space-y-1'>
          <div className='inline-flex items-center gap-1.5 rounded bg-indigo-50 px-2 py-0.5 text-xs font-bold text-indigo-800'>
            <ArrowRightOutlined className='text-indigo-500' />
            <span>{record.toLocationCode}</span>
          </div>
          {record.toLocationName && (
            <div className='text-xs text-gray-500 line-clamp-1'>{record.toLocationName}</div>
          )}
        </div>
      ),
    },
    {
      title: 'Số lượng chuyển',
      key: 'quantity',
      width: 170,
      align: 'right' as const,
      render: (_: unknown, record: LocationMoveItem) => (
        <div className='space-y-0.5 text-right'>
          <div className='text-base font-bold text-gray-900'>
            {record.quantityBoxes.toLocaleString('vi-VN')}{' '}
            <span className='text-xs font-normal text-gray-500'>hộp</span>
          </div>
          <div className='text-xs font-medium text-indigo-700'>
            ~{record.quantitySqm.toLocaleString('vi-VN')} m²
          </div>
        </div>
      ),
    },
    {
      title: 'Ghi chú',
      dataIndex: 'notes',
      key: 'notes',
      width: 180,
      render: (notes: string | undefined) => (
        <span className='text-xs text-gray-600 italic'>{notes || '—'}</span>
      ),
    },
  ];

  return (
    <Card
      title={
        <div className='flex items-center justify-between'>
          <span className='text-base font-bold text-gray-900'>
            Danh Sách Mặt Hàng Cần Chuyển Vị Trí ({items.length} dòng)
          </span>
          <div className='text-xs font-medium text-gray-500'>
            Quy tắc: Kiểm đếm nguyên thùng, đúng tone và phân loại gạch
          </div>
        </div>
      }
      className='w-full border border-gray-100 shadow-sm'
    >
      <div className='w-full overflow-x-auto'>
        <Table<LocationMoveItem>
          rowKey='id'
          columns={columns}
          dataSource={items}
          pagination={false}
          className='w-full'
          summary={() => (
            <Table.Summary fixed>
              <Table.Summary.Row className='bg-gray-50 font-semibold'>
                <Table.Summary.Cell index={0} colSpan={5} align='right'>
                  <Text strong className='text-gray-800'>
                    Tổng cộng:
                  </Text>
                </Table.Summary.Cell>
                <Table.Summary.Cell index={1} align='right'>
                  <div className='text-right'>
                    <div className='text-base font-bold text-indigo-950'>
                      {totalBoxes.toLocaleString('vi-VN')} hộp
                    </div>
                    <div className='text-xs font-semibold text-indigo-700'>
                      ~{totalSqm.toLocaleString('vi-VN')} m²
                    </div>
                  </div>
                </Table.Summary.Cell>
                <Table.Summary.Cell index={2} />
              </Table.Summary.Row>
            </Table.Summary>
          )}
        />
      </div>
    </Card>
  );
};

