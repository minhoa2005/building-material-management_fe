import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDownOutlined,
  ArrowUpOutlined,
  HistoryOutlined,
  SwapOutlined,
} from '@ant-design/icons';
import { Card, Empty, Table, Tag } from '@shared/ui';
import type { StockMovement } from '@features/owner/movementTypes';
import type { TileLot } from '@features/owner/ownerTypes';

export interface LotMovementRecord {
  id: string;
  timestamp: string;
  docType: string;
  docCode: string;
  docLink?: string;
  qtyInBoxes: number;
  qtyOutBoxes: number;
  balanceAfterBoxes: number;
  actor: string;
  notes?: string;
}

export interface LotMovementTableProps {
  lot: TileLot;
  movements: StockMovement[];
}

export const LotMovementTable: React.FC<LotMovementTableProps> = ({
  lot,
  movements,
}) => {
  const boxSqm = lot.sqmPerBox || 1.44;

  const renderDocTypeTag = (type: string) => {
    switch (type.toLowerCase()) {
      case 'receipt':
      case 'import':
        return (
          <Tag color='success' icon={<ArrowDownOutlined />} className='font-semibold'>
            Nhập kho
          </Tag>
        );
      case 'issue':
      case 'export':
        return (
          <Tag color='error' icon={<ArrowUpOutlined />} className='font-semibold'>
            Xuất kho
          </Tag>
        );
      case 'transfer':
      case 'location_move':
        return (
          <Tag color='processing' icon={<SwapOutlined />} className='font-semibold'>
            Chuyển vị trí
          </Tag>
        );
      case 'quarantine':
        return (
          <Tag color='warning' className='font-semibold'>
            Phong toả
          </Tag>
        );
      case 'adjust':
        return (
          <Tag color='purple' className='font-semibold'>
            Điều chỉnh
          </Tag>
        );
      default:
        return <Tag>{type}</Tag>;
    }
  };

  // Build unified movement list from stockMovements or lot.historyLogs
  const tableData: LotMovementRecord[] = React.useMemo(() => {
    if (movements && movements.length > 0) {
      return movements.map((m) => ({
        id: m.id,
        timestamp: m.timestamp,
        docType: m.docType,
        docCode: m.docCode,
        docLink: m.docLink,
        qtyInBoxes: m.qtyInBoxes,
        qtyOutBoxes: m.qtyOutBoxes,
        balanceAfterBoxes: m.balanceAfterBoxes,
        actor: m.actor,
        notes: m.notes,
      }));
    }

    if (lot.historyLogs && lot.historyLogs.length > 0) {
      let runningBalance = 0;
      return lot.historyLogs.map((h) => {
        const isIn = h.boxChange > 0;
        const isOut = h.boxChange < 0;
        runningBalance += h.boxChange;
        return {
          id: h.id,
          timestamp: h.timestamp,
          docType: h.type,
          docCode: h.docCode,
          docLink: h.docCode.startsWith('PN')
            ? `/receipts?search=${encodeURIComponent(h.docCode)}`
            : undefined,
          qtyInBoxes: isIn ? h.boxChange : 0,
          qtyOutBoxes: isOut ? Math.abs(h.boxChange) : 0,
          balanceAfterBoxes: Math.max(0, runningBalance),
          actor: h.actor,
          notes: h.description,
        };
      });
    }

    return [];
  }, [movements, lot.historyLogs]);

  const columns = [
    {
      title: 'Thời gian',
      dataIndex: 'timestamp',
      key: 'timestamp',
      render: (ts: string) => (
        <span className='font-mono text-xs text-gray-700'>{ts}</span>
      ),
    },
    {
      title: 'Loại chứng từ',
      dataIndex: 'docType',
      key: 'docType',
      render: (type: string) => renderDocTypeTag(type),
    },
    {
      title: 'Mã chứng từ',
      dataIndex: 'docCode',
      key: 'docCode',
      render: (code: string, record: LotMovementRecord) =>
        record.docLink ? (
          <Link
            to={record.docLink}
            className='font-mono font-bold text-indigo-700 hover:underline'
          >
            {code}
          </Link>
        ) : (
          <span className='font-mono font-bold text-gray-800'>{code}</span>
        ),
    },
    {
      title: 'SL vào (hộp)',
      dataIndex: 'qtyInBoxes',
      key: 'qtyInBoxes',
      align: 'right' as const,
      render: (val: number) =>
        val > 0 ? (
          <span className='font-mono font-bold text-green-700'>
            +{val.toLocaleString('vi-VN')}
          </span>
        ) : (
          <span className='text-gray-400'>-</span>
        ),
    },
    {
      title: 'SL ra (hộp)',
      dataIndex: 'qtyOutBoxes',
      key: 'qtyOutBoxes',
      align: 'right' as const,
      render: (val: number) =>
        val > 0 ? (
          <span className='font-mono font-bold text-red-600'>
            -{val.toLocaleString('vi-VN')}
          </span>
        ) : (
          <span className='text-gray-400'>-</span>
        ),
    },
    {
      title: 'Tồn sau (hộp)',
      dataIndex: 'balanceAfterBoxes',
      key: 'balanceAfterBoxes',
      align: 'right' as const,
      render: (bal: number) => (
        <div className='text-right'>
          <span className='font-mono font-bold text-gray-900'>
            {bal.toLocaleString('vi-VN')}
          </span>
          <div className='text-[10px] text-gray-500'>
            ~{(bal * boxSqm).toFixed(1)} m²
          </div>
        </div>
      ),
    },
    {
      title: 'Người thực hiện & Diễn giải',
      key: 'actor',
      render: (_: unknown, record: LotMovementRecord) => (
        <div className='space-y-0.5 text-xs'>
          <div className='font-medium text-gray-900'>{record.actor}</div>
          {record.notes && (
            <div className='text-[11px] text-gray-500 line-clamp-1'>
              {record.notes}
            </div>
          )}
        </div>
      ),
    },
  ];

  return (
    <Card
      title={
        <div className='flex items-center justify-between w-full'>
          <div className='flex items-center gap-2'>
            <HistoryOutlined className='text-indigo-700' />
            <span className='text-sm font-bold text-gray-800'>
              Lịch Sử Biến Động Nhập / Xuất Của Lô (UC-15)
            </span>
          </div>
          <span className='text-xs text-gray-500'>
            Tổng cộng: <strong>{tableData.length}</strong> biến động
          </span>
        </div>
      }
      className='w-full border-gray-200 shadow-2xs'
    >
      <div className='w-full overflow-x-auto'>
        <Table
          dataSource={tableData}
          columns={columns}
          rowKey='id'
          pagination={{ pageSize: 10, size: 'small' }}
          locale={{
            emptyText: (
              <Empty
                description='Chưa có lịch sử xuất nhập hoặc luân chuyển phát sinh cho lô này.'
                className='py-8'
              />
            ),
          }}
        />
      </div>
    </Card>
  );
};
