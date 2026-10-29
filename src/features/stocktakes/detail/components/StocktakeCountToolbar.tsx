import React from 'react';
import {
  BarcodeOutlined,
  EyeInvisibleOutlined,
  EyeOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import { Button, Input, Tabs } from '@shared/ui';
import type { StocktakeAudit } from '@features/stocktakes/types';
import type { StocktakeDetailMetrics, StocktakeFilterTab, StocktakeRound } from './types';

interface StocktakeCountToolbarProps {
  audit: StocktakeAudit;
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
  revealedBlindCount: boolean;
  setRevealedBlindCount: (b: boolean | ((prev: boolean) => boolean)) => void;
  onBarcodeJump: (barcode: string) => void;
}

export const StocktakeCountToolbar: React.FC<StocktakeCountToolbarProps> = ({
  audit,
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
  revealedBlindCount,
  setRevealedBlindCount,
  onBarcodeJump,
}) => {
  const filterTabItems = [
    { key: 'all', label: `Tất cả (${metrics.totalLines})` },
    { key: 'uncounted', label: `Chưa đếm (${metrics.uncountedLines})` },
    { key: 'discrepancy', label: `Dòng lệch (${metrics.discrepancyLines})` },
    { key: 'matched', label: `Khớp 100% (${metrics.matchedLines})` },
  ];

  return (
    <div className="space-y-3">
      {/* Top row: tabs and round controls */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="shrink-0">
          <Tabs
            activeKey={filterTab}
            onChange={(k) => setFilterTab(k as StocktakeFilterTab)}
            items={filterTabItems}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {audit.countTimes === 2 && (
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg">
              <Button
                variant={activeRound === 'round1' ? 'primary' : 'outline'}
                size="sm"
                onClick={() => setActiveRound('round1')}
                className="text-xs"
              >
                Đếm lần 1
              </Button>
              <Button
                variant={activeRound === 'round2' ? 'primary' : 'outline'}
                size="sm"
                onClick={() => setActiveRound('round2')}
                className="text-xs"
              >
                Đếm lần 2
              </Button>
            </div>
          )}

          {audit.blindCount && isOwner && (
            <Button
              variant="outline"
              size="sm"
              leftIcon={revealedBlindCount ? <EyeInvisibleOutlined /> : <EyeOutlined />}
              onClick={() => setRevealedBlindCount((prev) => !prev)}
              className="text-xs font-semibold text-indigo-700"
            >
              {revealedBlindCount ? 'Ẩn số sổ sách (Đếm mù)' : 'Mở xem số sổ sách (Owner)'}
            </Button>
          )}
        </div>
      </div>

      {/* Barcode Search & Fast Filter row */}
      <div className="flex flex-col sm:flex-row items-center gap-2 pt-1 border-t border-slate-100">
        <div className="w-full sm:w-80">
          <Input
            prefix={<BarcodeOutlined className="text-indigo-600" />}
            placeholder="Quét mã vạch / SKU / Vị trí kệ..."
            value={scannedBarcode}
            onChange={(e) => setScannedBarcode(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                onBarcodeJump(scannedBarcode);
              }
            }}
            className="text-xs"
          />
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => onBarcodeJump(scannedBarcode)}
          className="text-xs"
        >
          Nhảy đến dòng
        </Button>

        <div className="w-full sm:flex-1 sm:ml-2">
          <Input
            prefix={<SearchOutlined className="text-slate-400" />}
            placeholder="Tìm theo tên sản phẩm, lô hàng..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="text-xs"
          />
        </div>
      </div>
    </div>
  );
};

