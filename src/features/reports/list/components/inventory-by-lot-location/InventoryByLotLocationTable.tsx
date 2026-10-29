import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertOutlined,
  AppstoreOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  InboxOutlined,
} from '@ant-design/icons';
import { Empty, Table, Tag } from '@shared/ui';
import type { ColumnsType } from 'antd/es/table';
import type { InventoryBalance, InventoryStockStatus } from '@features/inventory/inventoryTypes';
import type {
  LocationGroup,
  LotGroup,
  ReportGroupBy,
} from './types';

export interface InventoryByLotLocationTableProps {
  balances: InventoryBalance[];
  locationGroups: LocationGroup[];
  lotGroups: LotGroup[];
  groupBy: ReportGroupBy;
  totalBoxes: number;
  totalSqm: number;
  totalValue: number;
}

export const InventoryByLotLocationTable: React.FC<InventoryByLotLocationTableProps> = ({
  balances,
  locationGroups,
  lotGroups,
  groupBy,
  totalBoxes,
  totalSqm,
  totalValue,
}) => {
  const navigate = useNavigate();

  const renderStatusTag = (status: InventoryStockStatus) => {
    switch (status) {
      case 'available':
        return <Tag color="success" icon={<CheckCircleOutlined />}>Khả dụng</Tag>;
      case 'reserved':
        return <Tag color="blue" icon={<InboxOutlined />}>Giữ chỗ</Tag>;
      case 'pending':
        return <Tag color="orange" icon={<ClockCircleOutlined />}>Chờ xử lý</Tag>;
      case 'damaged':
        return <Tag color="error" icon={<AlertOutlined />}>Hư hỏng</Tag>;
      default:
        return <Tag>{status}</Tag>;
    }
  };

  const baseColumns: ColumnsType<InventoryBalance> = [
    {
      title: 'Sản phẩm',
      dataIndex: 'productName',
      key: 'productName',
      width: 220,
      render: (name: string, record: InventoryBalance) => (
        <div>
          <div className="font-semibold text-slate-800 text-xs line-clamp-1" title={name}>
            {name}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            SKU: {record.productSku} &bull; {record.nominalSize}
          </div>
        </div>
      ),
    },
    {
      title: 'Lô hàng',
      dataIndex: 'lotNumber',
      key: 'lotNumber',
      width: 160,
      render: (lotNumber: string, record: InventoryBalance) => (
        <div>
          <span
            className="font-medium text-[#11025e] hover:underline cursor-pointer text-xs"
            onClick={(e) => {
              e.stopPropagation();
              if (record.lotId) navigate(`/lots/${record.lotId}`);
            }}
          >
            {lotNumber}
          </span>
          {record.isOddLot && (
            <Tag color="volcano" className="ml-1 text-[10px] px-1 py-0">
              Lô lẻ
            </Tag>
          )}
        </div>
      ),
    },
    {
      title: 'Tone',
      dataIndex: 'colorTone',
      key: 'colorTone',
      width: 80,
      render: (tone: string) => <Tag color="geekblue">{tone || '-'}</Tag>,
    },
    {
      title: 'Cỡ',
      dataIndex: 'calibre',
      key: 'calibre',
      width: 70,
      render: (calibre: string) => <span className="text-xs text-slate-700">{calibre || '-'}</span>,
    },
    {
      title: 'Kho',
      dataIndex: 'warehouseName',
      key: 'warehouseName',
      width: 140,
      render: (wName: string) => <span className="text-xs text-slate-600 line-clamp-1">{wName}</span>,
    },
    {
      title: 'Vị trí kệ',
      dataIndex: 'locationCode',
      key: 'locationCode',
      width: 140,
      render: (locCode: string, record: InventoryBalance) => (
        <div>
          <span
            className="font-medium text-blue-600 hover:underline cursor-pointer text-xs"
            onClick={(e) => {
              e.stopPropagation();
              if (record.locationId) navigate(`/warehouses/locations/${record.locationId}`);
            }}
          >
            {locCode}
          </span>
          <div className="text-[11px] text-slate-400 line-clamp-1">{record.locationName}</div>
        </div>
      ),
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      width: 110,
      render: (status: InventoryStockStatus) => renderStatusTag(status),
    },
    {
      title: 'Số lượng tồn',
      key: 'quantity',
      width: 130,
      align: 'right',
      render: (_: unknown, record: InventoryBalance) => (
        <div className="text-right">
          <div className="font-semibold text-slate-800 text-xs">
            {record.boxes.toLocaleString('vi-VN')} <span className="text-[11px] font-normal text-slate-500">h</span>
          </div>
          <div className="text-[11px] text-slate-500">
            {record.sqm.toLocaleString('vi-VN')} m²
          </div>
        </div>
      ),
    },
    {
      title: 'Lưu kho',
      dataIndex: 'agingDays',
      key: 'agingDays',
      width: 100,
      align: 'center',
      render: (days: number) => {
        const isOld = days > 90;
        return (
          <span
            className={`text-xs font-medium px-2 py-0.5 rounded ${
              isOld ? 'bg-amber-100 text-amber-800 font-semibold' : 'text-slate-600'
            }`}
          >
            {days || 0} ngày
          </span>
        );
      },
    },
    {
      title: 'Giá trị (đ)',
      dataIndex: 'totalValue',
      key: 'totalValue',
      width: 130,
      align: 'right',
      render: (val: number) => (
        <span className="font-semibold text-slate-800 text-xs">
          {val.toLocaleString('vi-VN')}
        </span>
      ),
    },
  ];

  // Footer tổng hợp báo cáo
  const tableFooter = () => (
    <div className="flex flex-wrap items-center justify-between text-xs py-1 px-3 bg-slate-50 rounded font-semibold text-slate-800">
      <span>TỔNG CỘNG TOÀN BÁO CÁO:</span>
      <div className="flex items-center gap-6">
        <span>
          Số hộp: <span className="text-[#11025e]">{totalBoxes.toLocaleString('vi-VN')}</span> hộp
        </span>
        <span>
          Diện tích: <span className="text-[#11025e]">{totalSqm.toLocaleString('vi-VN')}</span> m²
        </span>
        <span>
          Giá trị: <span className="text-emerald-700">{totalValue.toLocaleString('vi-VN')}</span> đ
        </span>
      </div>
    </div>
  );

  // Group by Location View
  if (groupBy === 'location') {
    return (
      <div className="space-y-4">
        {locationGroups.length === 0 ? (
          <div className="bg-white rounded-lg border border-slate-200 p-8 shadow-sm">
            <Empty description="Không có dữ liệu tồn kho theo vị trí phù hợp với bộ lọc" />
          </div>
        ) : (
          locationGroups.map((group) => (
            <div
              key={group.locationKey}
              className="bg-white rounded-lg border border-slate-200 overflow-hidden shadow-sm"
            >
              {/* Group Subtotal Header */}
              <div className="bg-slate-50/90 border-b border-slate-200 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2">
                  <AppstoreOutlined className="text-[#11025e] text-base" />
                  <span className="font-bold text-[#11025e] text-sm">
                    {group.locationCode}
                  </span>
                  <span className="text-slate-500">&bull; {group.locationName}</span>
                  <Tag className="ml-1">{group.warehouseName}</Tag>
                  <span className="text-slate-400">({group.itemCount} dòng hàng)</span>
                </div>

                <div className="flex items-center gap-4 font-semibold text-slate-700">
                  <span>
                    Tổng: <span className="text-[#11025e]">{group.totalBoxes.toLocaleString('vi-VN')}</span> h
                  </span>
                  <span>
                    <span className="text-[#11025e]">{group.totalSqm.toLocaleString('vi-VN')}</span> m²
                  </span>
                  <span className="text-emerald-700">
                    {group.totalValue.toLocaleString('vi-VN')} đ
                  </span>
                </div>
              </div>

              {/* Items Table within Location */}
              <Table<InventoryBalance>
                columns={baseColumns}
                dataSource={group.items}
                rowKey="id"
                pagination={false}
                size="small"
                scroll={{ x: 1100 }}
              />
            </div>
          ))
        )}
        {locationGroups.length > 0 && tableFooter()}
      </div>
    );
  }

  // Group by Lot View
  if (groupBy === 'lot') {
    return (
      <div className="space-y-4">
        {lotGroups.length === 0 ? (
          <div className="bg-white rounded-lg border border-slate-200 p-8 shadow-sm">
            <Empty description="Không có dữ liệu tồn kho theo lô phù hợp với bộ lọc" />
          </div>
        ) : (
          lotGroups.map((group) => (
            <div
              key={group.lotKey}
              className="bg-white rounded-lg border border-slate-200 overflow-hidden shadow-sm"
            >
              {/* Group Subtotal Header */}
              <div className="bg-slate-50/90 border-b border-slate-200 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2">
                  <InboxOutlined className="text-[#11025e] text-base" />
                  <span className="font-bold text-[#11025e] text-sm">
                    Lô: {group.lotNumber}
                  </span>
                  <span className="text-slate-700 font-medium line-clamp-1">
                    &bull; {group.productName} ({group.productSku})
                  </span>
                  <Tag color="geekblue">Tone {group.colorTone}</Tag>
                  <span className="text-slate-400">
                    (Phân bổ tại {group.locationsCount} vị trí)
                  </span>
                </div>

                <div className="flex items-center gap-4 font-semibold text-slate-700">
                  <span>
                    Tổng lô: <span className="text-[#11025e]">{group.totalBoxes.toLocaleString('vi-VN')}</span> h
                  </span>
                  <span>
                    <span className="text-[#11025e]">{group.totalSqm.toLocaleString('vi-VN')}</span> m²
                  </span>
                  <span className="text-emerald-700">
                    {group.totalValue.toLocaleString('vi-VN')} đ
                  </span>
                </div>
              </div>

              {/* Items Table within Lot */}
              <Table<InventoryBalance>
                columns={baseColumns}
                dataSource={group.items}
                rowKey="id"
                pagination={false}
                size="small"
                scroll={{ x: 1100 }}
              />
            </div>
          ))
        )}
        {lotGroups.length > 0 && tableFooter()}
      </div>
    );
  }

  // Flat View (None)
  return (
    <div className="bg-white rounded-lg border border-slate-200 overflow-hidden shadow-sm">
      <Table<InventoryBalance>
        columns={baseColumns}
        dataSource={balances}
        rowKey="id"
        pagination={{
          pageSize: 20,
          showSizeChanger: true,
          pageSizeOptions: ['10', '20', '50', '100'],
          showTotal: (total) => `Tổng số ${total} dòng tồn kho`,
        }}
        footer={tableFooter}
        locale={{
          emptyText: <Empty description="Không tìm thấy dòng tồn kho nào phù hợp" />,
        }}
        scroll={{ x: 1100 }}
      />
    </div>
  );
};

