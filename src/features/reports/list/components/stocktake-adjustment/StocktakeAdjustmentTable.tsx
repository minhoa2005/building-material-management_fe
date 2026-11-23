import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AuditOutlined,
  CheckCircleOutlined,
  ExclamationCircleOutlined,
  FileTextOutlined,
} from '@ant-design/icons';
import { Empty, Table, Tag } from '@shared/ui';
import { formatCurrency, formatQuantity } from '@shared/lib/format';
import type { ColumnsType } from 'antd/es/table';
import type { StocktakeItem } from '@features/stocktakes/types';
import type { StocktakeAdjustmentMetrics, StocktakeReportRow } from './types';

export interface StocktakeAdjustmentTableProps {
  rows: StocktakeReportRow[];
  metrics: StocktakeAdjustmentMetrics;
}

export const StocktakeAdjustmentTable: React.FC<StocktakeAdjustmentTableProps> = ({
  rows,
  metrics,
}) => {
  const navigate = useNavigate();

  const renderAccuracyTag = (percent: number) => {
    if (percent >= 98) {
      return (
        <Tag color="success" icon={<CheckCircleOutlined />}>
          {percent}%
        </Tag>
      );
    }
    if (percent >= 95) {
      return (
        <Tag color="warning" icon={<ExclamationCircleOutlined />}>
          {percent}%
        </Tag>
      );
    }
    return (
      <Tag color="error" icon={<ExclamationCircleOutlined />}>
        {percent}%
      </Tag>
    );
  };

  const columns: ColumnsType<StocktakeReportRow> = [
    {
      title: 'Đợt kiểm kê',
      dataIndex: 'code',
      key: 'code',
      width: 220,
      render: (code: string, record: StocktakeReportRow) => (
        <div>
          <span
            className="font-bold text-[#11025e] hover:underline cursor-pointer flex items-center gap-1.5 text-xs"
            onClick={(e) => {
              e.stopPropagation();
              navigate(`/stocktakes/${record.id}`);
            }}
          >
            <AuditOutlined className="text-indigo-500" />
            <span>{code}</span>
          </span>
          <div className="text-[11px] text-slate-500 mt-0.5 line-clamp-1" title={record.title}>
            {record.title}
          </div>
          {record.adjustmentCode && (
            <div className="text-[10px] text-indigo-700 font-medium mt-0.5">
              Phiếu ĐC: {record.adjustmentCode}
            </div>
          )}
        </div>
      ),
    },
    {
      title: 'Ngày',
      dataIndex: 'date',
      key: 'date',
      width: 100,
      render: (date: string) => <span className="text-xs text-slate-700">{date}</span>,
    },
    {
      title: 'Kho',
      dataIndex: 'warehouseName',
      key: 'warehouseName',
      width: 150,
      render: (name: string) => <span className="text-xs text-slate-600 line-clamp-1">{name}</span>,
    },
    {
      title: 'Số dòng đếm',
      dataIndex: 'totalLines',
      key: 'totalLines',
      width: 110,
      align: 'right',
      render: (val: number) => (
        <span className="font-semibold text-slate-800 text-xs">
          {val.toLocaleString('vi-VN')}
        </span>
      ),
    },
    {
      title: 'Số dòng lệch',
      dataIndex: 'discrepancyLinesCount',
      key: 'discrepancyLinesCount',
      width: 110,
      align: 'right',
      render: (val: number) => (
        <span
          className={`font-semibold text-xs ${
            val > 0 ? 'text-amber-600' : 'text-slate-400'
          }`}
        >
          {val}
        </span>
      ),
    },
    {
      title: 'Tỉ lệ chính xác',
      dataIndex: 'accuracyRatePercent',
      key: 'accuracyRatePercent',
      width: 130,
      align: 'center',
      render: (percent: number) => renderAccuracyTag(percent),
    },
    {
      title: 'SL tăng (+)',
      key: 'increaseQty',
      width: 120,
      align: 'right',
      render: (_: unknown, record: StocktakeReportRow) => (
        <div className="text-right">
          {record.increaseBoxes > 0 ? (
            <>
              <div className="font-semibold text-blue-600 text-xs">
                {formatQuantity(record.increaseBoxes, 'hộp', { signed: true })}
              </div>
              <div className="text-[11px] text-slate-400">
                {formatQuantity(record.increaseSqm, 'm²', { signed: true })}
              </div>
            </>
          ) : (
            <span className="text-slate-400 text-xs">{formatQuantity(0, 'hộp')}</span>
          )}
        </div>
      ),
    },
    {
      title: 'SL giảm (-)',
      key: 'decreaseQty',
      width: 120,
      align: 'right',
      render: (_: unknown, record: StocktakeReportRow) => (
        <div className="text-right">
          {record.decreaseBoxes > 0 ? (
            <>
              <div className="font-semibold text-red-600 text-xs">
                {formatQuantity(-record.decreaseBoxes, 'hộp')}
              </div>
              <div className="text-[11px] text-slate-400">
                {formatQuantity(-record.decreaseSqm, 'm²')}
              </div>
            </>
          ) : (
            <span className="text-slate-400 text-xs">{formatQuantity(0, 'hộp')}</span>
          )}
        </div>
      ),
    },
    {
      title: 'Giá trị ảnh hưởng',
      dataIndex: 'totalDiffValue',
      key: 'totalDiffValue',
      width: 150,
      align: 'right',
      render: (val: number) => (
        <span
          className={`font-bold text-xs ${
            val < 0 ? 'text-red-600' : val > 0 ? 'text-blue-600' : 'text-slate-700'
          }`}
        >
          {formatCurrency(val)}
        </span>
      ),
    },
    {
      title: 'Nguyên nhân chính',
      dataIndex: 'primaryReason',
      key: 'primaryReason',
      width: 190,
      render: (reason: string) => (
        <span className="text-xs text-slate-600 line-clamp-2" title={reason}>
          {reason}
        </span>
      ),
    },
  ];

  // Chi tiết các dòng hàng bị lệch (Sub-table trong expandable row)
  const expandedRowRender = (record: StocktakeReportRow) => {
    const discrepancyItems = record.items.filter((i) => i.diffBoxes !== 0);

    if (discrepancyItems.length === 0) {
      return (
        <div className="p-3 text-xs text-slate-500 italic bg-slate-50 rounded border border-slate-200">
          Đợt kiểm kê khớp 100%, không phát sinh chênh lệch số lượng.
        </div>
      );
    }

    const itemColumns: ColumnsType<StocktakeItem> = [
      {
        title: 'Sản phẩm',
        dataIndex: 'productName',
        key: 'productName',
        render: (name: string, item: StocktakeItem) => (
          <div>
            <div className="font-semibold text-slate-800 text-xs">{name}</div>
            <div className="text-[11px] text-slate-400">
              SKU: {item.productSku} &bull; Lô: {item.lotNumber} (Tone {item.colorTone} &bull; Cỡ {item.calibre})
            </div>
          </div>
        ),
      },
      {
        title: 'Vị trí kệ',
        dataIndex: 'locationCode',
        key: 'locationCode',
        width: 120,
        render: (loc: string) => <Tag color="blue">{loc}</Tag>,
      },
      {
        title: 'Sổ sách',
        dataIndex: 'bookBoxes',
        key: 'bookBoxes',
        width: 100,
        align: 'right',
        render: (val: number) => formatQuantity(val, 'hộp'),
      },
      {
        title: 'Thực đếm',
        dataIndex: 'finalActualBoxes',
        key: 'finalActualBoxes',
        width: 100,
        align: 'right',
        render: (val: number) => <span className="font-semibold">{formatQuantity(val, 'hộp')}</span>,
      },
      {
        title: 'Lệch (hộp)',
        dataIndex: 'diffBoxes',
        key: 'diffBoxes',
        width: 110,
        align: 'right',
        render: (val: number) => (
          <span className={`font-bold ${val < 0 ? 'text-red-600' : 'text-blue-600'}`}>
            {formatQuantity(val, 'hộp', { signed: true })}
          </span>
        ),
      },
      {
        title: 'Lệch (m²)',
        dataIndex: 'diffSqm',
        key: 'diffSqm',
        width: 110,
        align: 'right',
        render: (val: number) => formatQuantity(val, 'm²', { signed: true }),
      },
      {
        title: 'Thành tiền lệch',
        dataIndex: 'diffValue',
        key: 'diffValue',
        width: 140,
        align: 'right',
        render: (val: number) => (
          <span className={`font-semibold ${val < 0 ? 'text-red-600' : 'text-blue-600'}`}>
            {formatCurrency(val)}
          </span>
        ),
      },
      {
        title: 'Nguyên nhân cụ thể',
        dataIndex: 'defectReason',
        key: 'defectReason',
        width: 220,
        render: (reason: string) => (
          <span className="text-xs text-slate-700 italic">{reason || 'Chưa ghi nhận'}</span>
        ),
      },
    ];

    return (
      <div className="bg-slate-50/80 p-3 rounded-lg border border-slate-200 space-y-2">
        <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
          <div className="flex items-center gap-1.5">
            <FileTextOutlined className="text-indigo-600" />
            <span>Chi tiết {discrepancyItems.length} mặt hàng chênh lệch trong đợt kiểm kê {record.code}:</span>
          </div>
          {record.adjustmentCode && (
            <Tag color="purple">
              Đã lập phiếu điều chỉnh: {record.adjustmentCode}
            </Tag>
          )}
        </div>

        <Table<StocktakeItem>
          columns={itemColumns}
          dataSource={discrepancyItems}
          rowKey="id"
          pagination={false}
          size="small"
        />
      </div>
    );
  };

  const tableFooter = () => (
    <div className="flex flex-wrap items-center justify-between text-xs py-1 px-3 bg-slate-50 rounded font-semibold text-slate-800">
      <span>TỔNG CỘNG ({metrics.totalStocktakes} ĐỢT KIỂM KÊ):</span>
      <div className="flex items-center gap-6">
        <span>
          Đếm: <span className="text-[#11025e]">{metrics.totalLinesCount}</span> dòng
        </span>
        <span>
          Lệch: <span className="text-amber-600">{metrics.totalDiscrepancyLinesCount}</span> dòng
        </span>
        <span>
          Độ chính xác: <span className="text-emerald-700">{metrics.avgAccuracyPercent}%</span>
        </span>
        <span>
          Tăng: <span className="text-blue-600">{formatQuantity(metrics.totalIncreaseBoxes, 'hộp', { signed: true })}</span>
        </span>
        <span>
          Giảm: <span className="text-red-600">{formatQuantity(-metrics.totalDecreaseBoxes, 'hộp')}</span>
        </span>
        <span>
          Giá trị: <span className={metrics.totalNetDiffValue < 0 ? 'text-red-600' : 'text-blue-600'}>
            {formatCurrency(metrics.totalNetDiffValue)}
          </span>
        </span>
      </div>
    </div>
  );

  return (
    <div className="bg-white rounded-lg border border-slate-200 overflow-hidden shadow-sm">
      <Table<StocktakeReportRow>
        columns={columns}
        dataSource={rows}
        rowKey="id"
        pagination={{
          pageSize: 10,
          showSizeChanger: true,
          pageSizeOptions: ['10', '20', '50'],
          showTotal: (total) => `Tổng số ${total} đợt kiểm kê`,
        }}
        expandable={{
          expandedRowRender,
          rowExpandable: (record) => record.items.length > 0,
        }}
        footer={tableFooter}
        locale={{
          emptyText: (
            <div className="py-8">
              <Empty description="Không tìm thấy đợt kiểm kê nào phù hợp với bộ lọc" />
            </div>
          ),
        }}
        scroll={{ x: 1200 }}
      />
    </div>
  );
};

