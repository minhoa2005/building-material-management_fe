import React from 'react';
import { LockOutlined } from '@ant-design/icons';
import { Empty, Select, Table, Tag } from '@shared/ui';
import type { ColumnsType } from 'antd/es/table';
import type { StocktakeAudit, StocktakeItem } from '@features/stocktakes/types';
import { COMMON_DEFECT_REASONS } from './types';
import { StocktakeCountInputCell } from './StocktakeCountInputCell';
import { StocktakeCountToolbar } from './StocktakeCountToolbar';
import type {
  StocktakeCountItemUpdate,
  StocktakeDetailMetrics,
  StocktakeFilterTab,
  StocktakeRound,
} from './types';

interface StocktakeCountTableProps {
  audit: StocktakeAudit;
  items: StocktakeItem[];
  metrics: StocktakeDetailMetrics;
  isOwner: boolean;
  filterTab: StocktakeFilterTab;
  setFilterTab: (t: StocktakeFilterTab) => void;
  activeRound: StocktakeRound;
  setActiveRound: (r: StocktakeRound) => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  scannedBarcode: string;
  setScannedBarcode: (b: string) => void;
  highlightedRowId: string | null;
  revealedBlindCount: boolean;
  setRevealedBlindCount: (b: boolean | ((prev: boolean) => boolean)) => void;
  onBarcodeJump: (barcode: string) => void;
  onUpdateCount: (itemId: string, update: StocktakeCountItemUpdate) => void;
}

export const StocktakeCountTable: React.FC<StocktakeCountTableProps> = ({
  audit,
  items,
  metrics,
  isOwner,
  filterTab,
  setFilterTab,
  activeRound,
  setActiveRound,
  searchQuery,
  setSearchQuery,
  scannedBarcode,
  setScannedBarcode,
  highlightedRowId,
  revealedBlindCount,
  setRevealedBlindCount,
  onBarcodeJump,
  onUpdateCount,
}) => {
  const isBlindCountActive = audit.blindCount && !revealedBlindCount && audit.status !== 'completed';
  const isReadOnly = audit.status === 'completed' || audit.status === 'adjustment_created';

  const columns: ColumnsType<StocktakeItem> = [
    {
      title: 'Sản phẩm & Quy cách',
      dataIndex: 'productName',
      key: 'productName',
      width: 250,
      render: (name: string, record: StocktakeItem) => (
        <div>
          <div className="font-semibold text-slate-800 text-xs">{name}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            SKU: <span className="font-mono font-medium text-slate-700">{record.productSku}</span>
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">
            Quy cách: {record.sqmPerBox || 1.44} m²/hộp &bull; {record.piecesPerBox || 4} viên/hộp
          </div>
        </div>
      ),
    },
    {
      title: 'Lô & Vị trí',
      key: 'lotAndLocation',
      width: 170,
      render: (_, record: StocktakeItem) => (
        <div className="space-y-1">
          <div>
            <span className="font-mono text-xs font-semibold text-slate-800">
              {record.lotNumber}
            </span>
            <div className="text-[11px] text-slate-400">
              Tone {record.colorTone || 'Standard'} &bull; Cỡ {record.calibre || 'C1'}
            </div>
          </div>
          <div>
            <Tag color="blue" className="text-[11px]">
              {record.locationCode || 'Chưa định vị'}
            </Tag>
          </div>
        </div>
      ),
    },
    {
      title: 'SL sổ sách (UC-73)',
      dataIndex: 'bookBoxes',
      key: 'bookBoxes',
      width: 130,
      align: 'right',
      render: (val: number, record: StocktakeItem) => {
        if (isBlindCountActive) {
          return (
            <div className="text-right">
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-400 bg-slate-100 px-2 py-0.5 rounded">
                <LockOutlined className="text-[10px]" /> [ẨN ĐẾM MÙ]
              </span>
            </div>
          );
        }
        return (
          <div className="text-right">
            <span className="font-mono font-bold text-slate-800 text-xs">{val} hộp</span>
            <div className="text-[11px] text-slate-400">
              {Number(((val || 0) * (record.sqmPerBox || 1.44)).toFixed(2))} m²
            </div>
          </div>
        );
      },
    },
    {
      title: `SL đếm thực tế (${activeRound === 'round1' ? 'Lần 1' : 'Lần 2'})`,
      key: 'actualCount',
      width: 220,
      render: (_, record: StocktakeItem) => (
        <StocktakeCountInputCell
          record={record}
          activeRound={activeRound}
          isReadOnly={isReadOnly}
          onUpdateCount={onUpdateCount}
        />
      ),
    },
    {
      title: 'Chênh lệch',
      key: 'diff',
      width: 130,
      align: 'right',
      render: (_, record: StocktakeItem) => {
        if (isBlindCountActive) {
          const isCounted = record.count1Boxes !== undefined || record.count2Boxes !== undefined;
          return (
            <div className="text-right">
              {isCounted ? (
                <Tag color="purple" className="text-[10px]">
                  Đã ghi nhận số đếm
                </Tag>
              ) : (
                <span className="text-slate-400 text-xs italic">Chưa đếm</span>
              )}
            </div>
          );
        }

        const isCounted = record.count1Boxes !== undefined || record.count2Boxes !== undefined;
        if (!isCounted) {
          return <span className="text-slate-400 text-xs italic">Chưa đếm</span>;
        }

        const diffB = record.diffBoxes;
        if (diffB === 0) {
          return <Tag color="success">Khớp 100%</Tag>;
        }

        const isOver = diffB > 0;
        return (
          <div className="text-right">
            <span className={`font-mono font-bold text-xs ${isOver ? 'text-blue-600' : 'text-red-600'}`}>
              {isOver ? `+${diffB}` : diffB} hộp
            </span>
            <div className="text-[11px] text-slate-400">
              {isOver ? `+${record.diffSqm}` : record.diffSqm} m²
            </div>
          </div>
        );
      },
    },
    {
      title: 'Nguyên nhân (khi lệch)',
      key: 'reason',
      width: 220,
      render: (_, record: StocktakeItem) => {
        const hasDiff = !isBlindCountActive && record.diffBoxes !== 0;
        if (!hasDiff) {
          return <span className="text-slate-400 text-xs italic">&mdash;</span>;
        }

        if (isReadOnly) {
          return (
            <span className="text-xs text-slate-700 italic">
              {record.defectReason || 'Chưa ghi nhận'}
            </span>
          );
        }

        return (
          <Select
            size="small"
            value={record.defectReason || undefined}
            placeholder="Chọn nguyên nhân lệch..."
            onChange={(val) => onUpdateCount(record.id, { defectReason: val as string })}
            options={COMMON_DEFECT_REASONS.map((r) => ({ value: r, label: r }))}
            className="w-full text-xs"
          />
        );
      },
    },
    {
      title: 'Người đếm & Thời gian',
      key: 'countedBy',
      width: 170,
      render: (_, record: StocktakeItem) => (
        <div className="text-xs">
          <div className="font-medium text-slate-700">{record.countedBy || 'Chưa ghi nhận'}</div>
          <div className="text-[11px] text-slate-400">{record.countedAt || ''}</div>
        </div>
      ),
    },
  ];

  return (
    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs space-y-3 p-4">
      <StocktakeCountToolbar
        audit={audit}
        metrics={metrics}
        isOwner={isOwner}
        filterTab={filterTab}
        setFilterTab={setFilterTab}
        activeRound={activeRound}
        setActiveRound={setActiveRound}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        scannedBarcode={scannedBarcode}
        setScannedBarcode={setScannedBarcode}
        revealedBlindCount={revealedBlindCount}
        setRevealedBlindCount={setRevealedBlindCount}
        onBarcodeJump={onBarcodeJump}
      />

      <div className="border border-slate-200 rounded-lg overflow-hidden">
        <Table<StocktakeItem>
          columns={columns}
          dataSource={items}
          rowKey="id"
          pagination={{
            pageSize: 15,
            showSizeChanger: true,
            pageSizeOptions: ['15', '30', '50'],
            showTotal: (total) => `Tổng ${total} mặt hàng`,
          }}
          rowClassName={(record) =>
            record.id === highlightedRowId
              ? 'bg-indigo-50/80 ring-2 ring-indigo-500 transition-colors'
              : ''
          }
          locale={{
            emptyText: (
              <div className="py-8">
                <Empty description="Không tìm thấy mặt hàng nào phù hợp với bộ lọc" />
              </div>
            ),
          }}
          scroll={{ x: 1200 }}
        />
      </div>
    </div>
  );
};

