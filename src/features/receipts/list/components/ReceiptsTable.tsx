import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertOutlined,
  CheckCircleOutlined,
  EyeOutlined,
  FileDoneOutlined,
  PlayCircleOutlined,
} from '@ant-design/icons';
import { Button, Empty, Space, Table, Tag } from '@shared/ui';
import type { ColumnsType } from 'antd/es/table';
import type {
  GoodsReceipt,
  GoodsReceiptStatus,
} from '@features/receipts/goodsReceiptTypes';
import { GOODS_RECEIPT_STATUS_LABELS } from '@features/receipts/goodsReceiptTypes';

export interface ReceiptsTableProps {
  receipts: GoodsReceipt[];
  isWarehouse: boolean;
  onStartInspection: (receipt: GoodsReceipt) => void;
  onClearFilters?: () => void;
}

export const ReceiptsTable: React.FC<ReceiptsTableProps> = ({
  receipts,
  isWarehouse,
  onStartInspection,
  onClearFilters,
}) => {
  const navigate = useNavigate();

  const getStatusTag = (status: GoodsReceiptStatus) => {
    switch (status) {
      case 'draft':
        return <Tag color="default">{GOODS_RECEIPT_STATUS_LABELS.draft}</Tag>;
      case 'inspecting':
        return <Tag color="blue">{GOODS_RECEIPT_STATUS_LABELS.inspecting}</Tag>;
      case 'discrepancy_pending':
        return (
          <Tag color="orange" icon={<AlertOutlined />}>
            {GOODS_RECEIPT_STATUS_LABELS.discrepancy_pending}
          </Tag>
        );
      case 'completed':
        return (
          <Tag color="success" icon={<CheckCircleOutlined />}>
            {GOODS_RECEIPT_STATUS_LABELS.completed}
          </Tag>
        );
      case 'cancelled':
        return <Tag color="error">{GOODS_RECEIPT_STATUS_LABELS.cancelled}</Tag>;
      default:
        return <Tag>{status}</Tag>;
    }
  };

  const columns: ColumnsType<GoodsReceipt> = [
    {
      title: 'Mã phiếu',
      dataIndex: 'code',
      key: 'code',
      width: 170,
      render: (code: string, record: GoodsReceipt) => (
        <div>
          <div className="font-semibold text-[#11025e] hover:underline flex items-center gap-1.5 cursor-pointer">
            <FileDoneOutlined className="text-xs text-indigo-500" />
            <span>{code}</span>
          </div>
          {record.supplierDocumentNumber && (
            <div className="text-[11px] text-slate-400 mt-0.5">
              CT: {record.supplierDocumentNumber}
            </div>
          )}
        </div>
      ),
    },
    {
      title: 'PO nguồn',
      dataIndex: 'purchaseOrderCode',
      key: 'purchaseOrderCode',
      width: 150,
      render: (poCode: string, record: GoodsReceipt) => (
        <span
          className="text-xs font-medium text-blue-600 hover:underline cursor-pointer"
          onClick={(e) => {
            e.stopPropagation();
            navigate(`/purchase-orders/${record.purchaseOrderId}`);
          }}
        >
          {poCode}
        </span>
      ),
    },
    {
      title: 'Nhà cung cấp',
      dataIndex: 'supplierName',
      key: 'supplierName',
      width: 200,
      render: (name: string, record: GoodsReceipt) => (
        <div>
          <div className="text-xs font-medium text-slate-800 line-clamp-1" title={name}>
            {name}
          </div>
          {record.supplierCode && (
            <div className="text-[11px] text-slate-400">{record.supplierCode}</div>
          )}
        </div>
      ),
    },
    {
      title: 'Kho nhận',
      dataIndex: 'warehouseName',
      key: 'warehouseName',
      width: 160,
      render: (wName: string) => (
        <span className="text-xs text-slate-700">{wName}</span>
      ),
    },
    {
      title: 'Ngày nhận',
      dataIndex: 'receivedAt',
      key: 'receivedAt',
      width: 150,
      render: (date: string, record: GoodsReceipt) => (
        <div>
          <div className="text-xs font-medium text-slate-800">{date}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            Tạo: {record.createdBy.split('(')[0].trim()}
          </div>
        </div>
      ),
    },
    {
      title: 'Số dòng & Số lượng',
      key: 'quantities',
      width: 220,
      render: (_: unknown, record: GoodsReceipt) => {
        const totalReceivedBoxes = record.items.reduce(
          (sum, i) => sum + (i.receivedBoxes || 0),
          0,
        );
        const totalReceivedSqm = record.items.reduce(
          (sum, i) => sum + (i.receivedSqm || 0),
          0,
        );
        const totalPassedBoxes = record.items.reduce(
          (sum, i) => sum + (i.passedBoxes || 0),
          0,
        );
        const totalDefectBoxes = record.items.reduce(
          (sum, i) => sum + (i.defectBoxes || 0),
          0,
        );

        return (
          <div className="text-xs space-y-0.5">
            <div className="flex items-center gap-1.5">
              <span className="font-semibold text-slate-800">
                {totalReceivedBoxes.toLocaleString('vi-VN')} h
              </span>
              <span className="text-slate-400">({totalReceivedSqm.toFixed(1)} m²)</span>
              <span className="text-[11px] text-slate-400">· {record.items.length} dòng</span>
            </div>
            <div className="text-[11px] flex items-center gap-2">
              <span className="text-emerald-700">
                Đạt: {totalPassedBoxes.toLocaleString('vi-VN')}
              </span>
              {totalDefectBoxes > 0 ? (
                <span className="text-amber-700 font-medium">
                  Lỗi: {totalDefectBoxes.toLocaleString('vi-VN')}
                </span>
              ) : (
                <span className="text-slate-400">Lỗi: 0</span>
              )}
            </div>
          </div>
        );
      },
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      width: 160,
      render: (status: GoodsReceiptStatus) => getStatusTag(status),
    },
  ];

  if (isWarehouse) {
    columns.push({
      title: 'Thao tác',
      key: 'actions',
      width: 160,
      fixed: 'right',
      render: (_: unknown, record: GoodsReceipt) => (
        <Space size="small" onClick={(e) => e.stopPropagation()}>
          {record.status === 'draft' && (
            <Button
              type="primary"
              size="small"
              icon={<PlayCircleOutlined />}
              onClick={() => onStartInspection(record)}
              className="text-xs"
            >
              Kiểm hàng
            </Button>
          )}

          <Button
            size="small"
            icon={<EyeOutlined />}
            onClick={() => navigate(`/receipts/${record.id}`)}
            className="text-xs"
          >
            Chi tiết
          </Button>
        </Space>
      ),
    });
  }

  return (
    <div className="bg-white rounded-lg border border-slate-200 overflow-hidden shadow-sm">
      <Table<GoodsReceipt>
        columns={columns}
        dataSource={receipts}
        rowKey="id"
        pagination={{
          pageSize: 10,
          showSizeChanger: true,
          pageSizeOptions: ['10', '20', '50'],
          showTotal: (total) => `Tổng số ${total} phiếu nhập`,
        }}
        onRow={(record) => ({
          onClick: () => navigate(`/receipts/${record.id}`),
          className: 'cursor-pointer hover:bg-slate-50/80 transition-colors',
        })}
        locale={{
          emptyText: (
            <div className="py-8">
              <Empty
                description={
                  <div className="space-y-2">
                    <span className="text-slate-500 font-medium text-xs">
                      Không tìm thấy phiếu nhập kho nào phù hợp với bộ lọc
                    </span>
                    {onClearFilters && (
                      <div>
                        <Button size="small" onClick={onClearFilters}>
                          Xoá bộ lọc tìm kiếm
                        </Button>
                      </div>
                    )}
                  </div>
                }
              />
            </div>
          ),
        }}
        scroll={{ x: 1050 }}
      />
    </div>
  );
};

