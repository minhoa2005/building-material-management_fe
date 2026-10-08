import React, { useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  DownloadOutlined,
  FilterOutlined,
  RiseOutlined,
  SwapOutlined,
} from '@ant-design/icons';
import { Button, Card, Checkbox, Select, Table, Tabs, message } from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import { ownerStore } from '../ownerStore';

export const ReportsPage: React.FC = () => {
  const location = useLocation();
  const isTransferReport = location.pathname.includes('transfer');

  const [activeTab, setActiveTab] = useState(isTransferReport ? 'transfer' : 'balance');
  const [comparePrevPeriod, setComparePrevPeriod] = useState(false);
  const warehouses = ownerStore.getWarehouses();

  const formatVND = (num: number) => {
    return new Intl.NumberFormat('vi-VN').format(num) + ' đ';
  };

  // Mock Stock Balance Data (UC-102)
  const balanceData = [
    {
      key: '1',
      sku: 'GK-PRI-8080-A1',
      name: 'Gạch Lát Nền Prime Khắc Kim Bóng Kiếng',
      category: 'Gạch lát nền',
      startQty: '800 hộp (1.536 m²)',
      startVal: 376320000,
      inQty: '1.000 hộp (1.920 m²)',
      outQty: '837 hộp (1.608 m²)',
      returnQty: '0 hộp',
      adjQty: '-6 hộp (-11.5 m²)',
      endQty: '963 hộp (1.850 m²)',
      endVal: 453250000,
      prevComparison: '+20.4%',
    },
    {
      key: '2',
      sku: 'GK-VIG-6060-A1',
      name: 'Gạch Lát Nền Viglacera Calacatta Marble',
      category: 'Gạch lát nền',
      startQty: '650 hộp (936 m²)',
      startVal: 185328000,
      inQty: '800 hộp (1.152 m²)',
      outQty: '617 hộp (888 m²)',
      returnQty: '0 hộp',
      adjQty: '0 hộp',
      endQty: '833 hộp (1.200 m²)',
      endVal: 237600000,
      prevComparison: '+28.2%',
    },
    {
      key: '3',
      sku: 'GK-TAI-3060-A1',
      name: 'Gạch Ốp Tường Taicera Men Matt Xám',
      category: 'Gạch ốp tường',
      startQty: '300 hộp (432 m²)',
      startVal: 112320000,
      inQty: '0 hộp',
      outQty: '245 hộp (352.8 m²)',
      returnQty: '0 hộp',
      adjQty: '0 hộp',
      endQty: '55 hộp (79.2 m²)',
      endVal: 20592000,
      prevComparison: '-81.6%',
    },
  ];

  // Mock Transfer Report Data (UC-105)
  const transferReportData = [
    {
      key: '1',
      period: 'T10/2026',
      route: 'Kho Hà Nội → Kho Đông Anh',
      docCount: 12,
      exportQty: '1.200 hộp',
      importQty: '1.192 hộp',
      diffQty: '-8 hộp',
      diffRate: '0.67%',
      diffValue: 3763200,
      avgDuration: '3.2 giờ',
    },
    {
      key: '2',
      period: 'T10/2026',
      route: 'Kho Đông Anh → Kho Hà Nội',
      docCount: 6,
      exportQty: '450 hộp',
      importQty: '450 hộp',
      diffQty: '0 hộp',
      diffRate: '0.00%',
      diffValue: 0,
      avgDuration: '2.8 giờ',
    },
    {
      key: '3',
      period: 'T09/2026',
      route: 'Kho Hà Nội → Kho Đông Anh',
      docCount: 18,
      exportQty: '2.100 hộp',
      importQty: '2.090 hộp',
      diffQty: '-10 hộp',
      diffRate: '0.48%',
      diffValue: 4704000,
      avgDuration: '3.5 giờ',
    },
  ];

  interface StockBalanceRow {
    key: string;
    sku: string;
    name: string;
    category: string;
    startQty: string;
    startVal: number;
    inQty: string;
    outQty: string;
    returnQty: string;
    adjQty: string;
    endQty: string;
    endVal: number;
    prevComparison: string;
  }

  interface TransferReportRow {
    key: string;
    period: string;
    route: string;
    docCount: number;
    exportQty: string;
    importQty: string;
    diffQty: string;
    diffRate: string;
    diffValue: number;
    avgDuration: string;
  }

  const balanceColumns: ColumnsType<StockBalanceRow> = [
    {
      title: 'Sản Phẩm',
      key: 'product',
      fixed: 'left',
      width: 240,
      render: (_, r) => (
        <div>
          <span className="font-semibold text-text-main">{r.name}</span>
          <span className="block text-[11px] font-mono text-brand">{r.sku}</span>
        </div>
      ),
    },
    {
      title: 'Tồn Đầu Kỳ',
      dataIndex: 'startQty',
      key: 'startQty',
      width: 140,
    },
    {
      title: 'SL Nhập',
      dataIndex: 'inQty',
      key: 'inQty',
      width: 130,
      render: (v) => <span className="font-semibold text-text-main">+{v}</span>,
    },
    {
      title: 'SL Xuất',
      dataIndex: 'outQty',
      key: 'outQty',
      width: 130,
      render: (v) => <span className="font-semibold text-status-error">-{v}</span>,
    },
    {
      title: 'Điều Chỉnh',
      dataIndex: 'adjQty',
      key: 'adjQty',
      width: 130,
      render: (v) => <span className="text-text-muted">{v}</span>,
    },
    {
      title: 'Tồn Cuối Kỳ (Hộp & m²)',
      dataIndex: 'endQty',
      key: 'endQty',
      width: 160,
      render: (v) => <span className="font-bold text-brand font-mono">{v}</span>,
    },
    {
      title: 'Giá Trị Cuối Kỳ',
      dataIndex: 'endVal',
      key: 'endVal',
      width: 150,
      render: (v) => <span className="font-bold text-text-main font-mono">{formatVND(v)}</span>,
    },
    ...(comparePrevPeriod
      ? [
          {
            title: 'So Với Kỳ Trước',
            dataIndex: 'prevComparison' as const,
            key: 'prevComparison',
            width: 130,
            render: (v: string) => {
              const isUp = v.startsWith('+');
              return (
                <span className={`font-bold font-mono text-xs ${isUp ? 'text-status-success' : 'text-status-error'}`}>
                  {v}
                </span>
              );
            },
          },
        ]
      : []),
  ];

  const transferColumns: ColumnsType<TransferReportRow> = [
    {
      title: 'Kỳ Báo Cáo',
      dataIndex: 'period',
      key: 'period',
      width: 100,
    },
    {
      title: 'Tuyến Chuyển Kho',
      dataIndex: 'route',
      key: 'route',
      width: 220,
      render: (v) => (
        <span className="font-bold text-text-main flex items-center gap-1.5">
          <SwapOutlined className="text-brand" /> {v}
        </span>
      ),
    },
    {
      title: 'Số Phiếu',
      dataIndex: 'docCount',
      key: 'docCount',
      width: 100,
      render: (c) => `${c} chuyến`,
    },
    {
      title: 'SL Xuất',
      dataIndex: 'exportQty',
      key: 'exportQty',
      width: 110,
    },
    {
      title: 'SL Nhận',
      dataIndex: 'importQty',
      key: 'importQty',
      width: 110,
    },
    {
      title: 'SL Chênh',
      dataIndex: 'diffQty',
      key: 'diffQty',
      width: 110,
      render: (v) => <span className={v !== '0 hộp' ? 'font-bold text-status-error' : 'text-text-muted'}>{v}</span>,
    },
    {
      title: 'Tỉ Lệ Chênh (%)',
      dataIndex: 'diffRate',
      key: 'diffRate',
      width: 130,
      render: (v) => <span className="font-bold text-status-error font-mono">{v}</span>,
    },
    {
      title: 'Giá Trị Chênh',
      dataIndex: 'diffValue',
      key: 'diffValue',
      width: 140,
      render: (v) => <span className="font-bold text-status-error font-mono">{formatVND(v)}</span>,
    },
    {
      title: 'Thời Gian V/C TB',
      dataIndex: 'avgDuration',
      key: 'avgDuration',
      width: 130,
    },
  ];

  return (
    <div className="space-y-4 p-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-light px-3 py-1 text-xs font-semibold text-brand">
              M-O16 / M-O17 &bull; UC-102, 105
            </span>
            <span className="text-xs text-text-muted">Báo cáo phân tích chuyên sâu cho Store Owner</span>
          </div>
          <h1 className="mt-1 text-2xl font-black tracking-tight text-text-main">
            Báo Cáo Phân Tích Kho Hàng
          </h1>
          <p className="text-xs text-text-secondary">
            Tổng hợp dữ liệu luân chuyển hàng, giá trị tồn kho toàn hệ thống và kiểm soát thất thoát chuyển kho.
          </p>
        </div>

        <Button
          variant="outline"
          leftIcon={<DownloadOutlined />}
          onClick={() => message.success('Đang kết xuất bảng dữ liệu báo cáo sang file Excel...')}
        >
          Xuất Báo Cáo Excel
        </Button>
      </div>

      {/* KPI METRIC STRIP */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-xl border border-border-divider bg-white p-3.5 shadow-xs">
          <span className="text-[11px] font-semibold text-text-muted uppercase">Tổng giá trị tồn cuối kỳ</span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-lg font-black text-brand font-mono">{formatVND(711442000)}</span>
          </div>
          <span className="text-[11px] text-text-muted">Toàn bộ 2 kho hàng</span>
        </div>

        <div className="rounded-xl border border-border-divider bg-white p-3.5 shadow-xs">
          <span className="text-[11px] font-semibold text-text-muted uppercase">Doanh thu xuất kho kỳ này</span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-lg font-black text-status-success font-mono">{formatVND(1185000000)}</span>
          </div>
          <span className="text-[11px] text-text-muted">Tăng +12.4% so với kỳ trước</span>
        </div>

        <div className="rounded-xl border border-border-divider bg-white p-3.5 shadow-xs">
          <span className="text-[11px] font-semibold text-text-muted uppercase">Tỷ lệ chênh chuyển kho</span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-xl font-black text-brand">0.38%</span>
            <span className="text-xs text-text-muted">trong ngưỡng an toàn (&le;0.5%)</span>
          </div>
        </div>

        <div className="rounded-xl border border-border-divider bg-white p-3.5 shadow-xs">
          <span className="text-[11px] font-semibold text-text-muted uppercase">Vòng quay hàng tồn kho</span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-xl font-black text-text-main">3.2</span>
            <span className="text-xs text-text-muted">vòng/năm (Turnover)</span>
          </div>
        </div>
      </div>

      <Card className="border-border-divider p-0 overflow-hidden">
        <div className="px-4 pt-2 border-b border-border-divider">
          <Tabs
            activeKey={activeTab}
            onChange={(k) => setActiveTab(k)}
            items={[
              { key: 'balance', label: 'Báo Cáo Nhập - Xuất - Tồn (UC-102)' },
              { key: 'transfer', label: 'Báo Cáo Chuyển Kho & Tỉ Lệ Chênh (UC-105)' },
            ]}
          />
        </div>

        {activeTab === 'balance' ? (
          <div>
            <div className="p-4 border-b border-border-divider flex flex-wrap items-center justify-between gap-3 bg-bg-neutral-pill/30">
              <div className="flex items-center gap-3">
                <Select
                  defaultValue="all"
                  options={[
                    { value: 'all', label: 'Tất cả kho' },
                    ...warehouses.map((w) => ({ value: w.name, label: w.name })),
                  ]}
                  className="w-44"
                />
                <Select
                  defaultValue="month"
                  options={[
                    { value: 'month', label: 'Tháng 10/2026' },
                    { value: 'q3', label: 'Quý III/2026' },
                    { value: 'year', label: 'Năm 2026' },
                  ]}
                  className="w-36"
                />
              </div>

              <Checkbox
                checked={comparePrevPeriod}
                onChange={(e) => setComparePrevPeriod(e.target.checked)}
              >
                <span className="text-xs font-semibold text-text-main flex items-center gap-1">
                  <RiseOutlined /> So sánh tăng/giảm với kỳ trước
                </span>
              </Checkbox>
            </div>

            <Table
              columns={balanceColumns}
              dataSource={balanceData}
              pagination={false}
              scroll={{ x: 1200 }}
              summary={() => (
                <Table.Summary fixed>
                  <Table.Summary.Row className="bg-bg-neutral-pill font-bold text-text-main">
                    <Table.Summary.Cell index={0}>Tổng Giá Trị Kho Toàn Bộ:</Table.Summary.Cell>
                    <Table.Summary.Cell index={1}>—</Table.Summary.Cell>
                    <Table.Summary.Cell index={2}>—</Table.Summary.Cell>
                    <Table.Summary.Cell index={3}>—</Table.Summary.Cell>
                    <Table.Summary.Cell index={4}>—</Table.Summary.Cell>
                    <Table.Summary.Cell index={5}>—</Table.Summary.Cell>
                    <Table.Summary.Cell index={6} className="text-brand font-mono">
                      {formatVND(711442000)}
                    </Table.Summary.Cell>
                    {comparePrevPeriod && (
                      <Table.Summary.Cell index={7} className="text-status-success font-mono">
                        +12.4%
                      </Table.Summary.Cell>
                    )}
                  </Table.Summary.Row>
                </Table.Summary>
              )}
            />
          </div>
        ) : (
          <div>
            <div className="p-4 border-b border-border-divider flex items-center gap-3 bg-bg-neutral-pill/30">
              <span className="text-xs font-semibold text-text-muted flex items-center gap-1">
                <FilterOutlined /> Lọc theo tuyến vận chuyển:
              </span>
              <Select
                defaultValue="all"
                options={[
                  { value: 'all', label: 'Tất cả các tuyến kho' },
                  { value: 'hn_da', label: 'Kho Hà Nội → Kho Đông Anh' },
                  { value: 'da_hn', label: 'Kho Đông Anh → Kho Hà Nội' },
                ]}
                className="w-56"
              />
            </div>

            <Table
              columns={transferColumns}
              dataSource={transferReportData}
              pagination={false}
              scroll={{ x: 1000 }}
            />
          </div>
        )}
      </Card>
    </div>
  );
};
