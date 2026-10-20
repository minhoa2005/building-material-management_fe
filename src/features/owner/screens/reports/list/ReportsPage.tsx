import React, { useState, useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import {
  DownloadOutlined,
  FilterOutlined,
  HistoryOutlined,
  LineChartOutlined,
  RiseOutlined,
  SwapOutlined,
  ArrowRightOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import { Button, Card, Checkbox, Select, Table, Tabs, Tag, message } from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import { useCurrentRole, getCurrentUser } from '@shared/hooks';
import { ownerStore } from '@features/owner/ownerStore';

export const ReportsPage: React.FC = () => {
  const location = useLocation();
  const isTransferReport = location.pathname.includes('transfer');
  const role = useCurrentRole();
  const currentUser = getCurrentUser();
  const isWarehouse = role === 'warehouse';

  const [activeTab, setActiveTab] = useState(isTransferReport ? 'transfer' : 'balance');
  const [comparePrevPeriod, setComparePrevPeriod] = useState(false);
  const warehouses = ownerStore.getWarehouses();

  const assignedWarehouseName = useMemo(() => {
    if (!isWarehouse) return '';
    const wh = warehouses.find((w) => w.id === currentUser?.warehouseId);
    return wh?.name || 'Kho Hà Nội (Kho Tổng)';
  }, [isWarehouse, currentUser?.warehouseId, warehouses]);

  const formatVND = (num: number) => {
    return new Intl.NumberFormat('vi-VN').format(num) + ' đ';
  };

  // Mock Stock Balance Data (UC-102)
  const balanceData = [
    {
      key: '1',
      sku: 'GK-PRI-8080-A1',
      name: 'Gạch Lát Nền Prime Khắc Kim Bóng Kiếng',
      category: 'Gạch lát nền 80x80',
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
      category: 'Gạch lát nền 60x60',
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
      category: 'Gạch ốp tường 30x60',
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

  // Aging & Odd Lots Analysis Data
  const agingLotsData = [
    {
      key: '1',
      lotCode: 'LO-26-0042',
      toneCalibre: 'Tone T08 / Calibre C2',
      sku: 'GK-TAI-3060-A1',
      name: 'Gạch Ốp Tường Taicera Men Matt Xám',
      warehouse: 'Kho Hà Nội (Kệ R02-T01)',
      currentQty: '15 hộp (21.6 m²)',
      stockValue: 5616000,
      inDate: '12/03/2026',
      daysInStock: 210,
      riskLevel: 'critical',
      recommendation: 'Xả kho chiết khấu 25% hoặc tặng kèm đơn dự án',
    },
    {
      key: '2',
      lotCode: 'LO-26-0019',
      toneCalibre: 'Tone T03 / Calibre C1',
      sku: 'GK-VIG-6060-A1',
      name: 'Gạch Viglacera Calacatta Marble',
      warehouse: 'Kho Đông Anh (Kệ R05-T03)',
      currentQty: '8 hộp (11.52 m²)',
      stockValue: 2280960,
      inDate: '05/04/2026',
      daysInStock: 187,
      riskLevel: 'high',
      recommendation: 'Lô lẻ dưới ngưỡng 10m², bán thanh lý gộp nhà dân',
    },
    {
      key: '3',
      lotCode: 'LO-26-0033',
      toneCalibre: 'Tone T12 / Calibre C3',
      sku: 'GK-PRI-8080-A1',
      name: 'Gạch Lát Nền Prime Khắc Kim',
      warehouse: 'Kho Hà Nội (Kệ R01-T04)',
      currentQty: '20 hộp (38.4 m²)',
      stockValue: 9408000,
      inDate: '18/04/2026',
      daysInStock: 174,
      riskLevel: 'medium',
      recommendation: 'Sắp chạm ngưỡng 180 ngày, ưu tiên xuất đơn tiếp theo',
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

  interface AgingLotRow {
    key: string;
    lotCode: string;
    toneCalibre: string;
    sku: string;
    name: string;
    warehouse: string;
    currentQty: string;
    stockValue: number;
    inDate: string;
    daysInStock: number;
    riskLevel: string;
    recommendation: string;
  }

  const balanceColumns: ColumnsType<StockBalanceRow> = [
    {
      title: 'Sản Phẩm & Quy Cách',
      key: 'product',
      fixed: 'left',
      width: 240,
      render: (_, r) => (
        <div>
          <span className="font-semibold text-text-main">{r.name}</span>
          <div className="flex items-center gap-2 mt-0.5">
            <span className="font-mono text-[11px] text-brand font-bold">{r.sku}</span>
            <span className="text-[10px] text-text-muted">&bull; {r.category}</span>
          </div>
        </div>
      ),
    },
    {
      title: 'Tồn Đầu Kỳ',
      dataIndex: 'startQty',
      key: 'startQty',
      width: 140,
      render: (v) => <span className="text-text-muted">{v}</span>,
    },
    {
      title: 'SL Nhập',
      dataIndex: 'inQty',
      key: 'inQty',
      width: 130,
      render: (v) => <span className="font-semibold text-text-main">+{v}</span>,
    },
    {
      title: 'SL Xuất Bán',
      dataIndex: 'outQty',
      key: 'outQty',
      width: 130,
      render: (v) => <span className="font-semibold text-status-error">-{v}</span>,
    },
    {
      title: 'Điều Chỉnh KCS',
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
      title: 'Giá Trị Tồn Cuối Kỳ',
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
      render: (v) => {
        const parts = String(v).split('→');
        return (
          <span className="font-bold text-text-main flex items-center gap-1.5">
            <SwapOutlined className="text-brand" />
            {parts.length > 1 ? (
              <span className="flex items-center">
                {parts[0].trim()}
                <ArrowRightOutlined className="text-[10px] mx-1 text-text-muted" />
                {parts[1].trim()}
              </span>
            ) : (
              v
            )}
          </span>
        );
      },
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
      title: 'SL Nhận Thực Tế',
      dataIndex: 'importQty',
      key: 'importQty',
      width: 120,
    },
    {
      title: 'SL Chênh Lệch',
      dataIndex: 'diffQty',
      key: 'diffQty',
      width: 120,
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
      title: 'Giá Trị Chênh Lệch',
      dataIndex: 'diffValue',
      key: 'diffValue',
      width: 150,
      render: (v) => <span className="font-bold text-status-error font-mono">{formatVND(v)}</span>,
    },
    {
      title: 'Thời Gian V/C TB',
      dataIndex: 'avgDuration',
      key: 'avgDuration',
      width: 130,
    },
  ];

  const agingColumns: ColumnsType<AgingLotRow> = [
    {
      title: 'Mã Lô & Tone/Cỡ',
      key: 'lotInfo',
      width: 200,
      render: (_, r) => (
        <div>
          <span className="font-mono font-bold text-brand">{r.lotCode}</span>
          <span className="block text-[11px] text-text-muted">{r.toneCalibre}</span>
        </div>
      ),
    },
    {
      title: 'Mặt Hàng & Kho Lưu',
      key: 'itemInfo',
      render: (_, r) => (
        <div>
          <span className="font-semibold text-text-main">{r.name}</span>
          <span className="block text-[11px] text-text-muted">{r.warehouse}</span>
        </div>
      ),
    },
    {
      title: 'Tồn Lô Lẻ',
      dataIndex: 'currentQty',
      key: 'currentQty',
      width: 140,
      render: (v) => <span className="font-bold text-brand font-mono">{v}</span>,
    },
    {
      title: 'Giá Trị Tồn',
      dataIndex: 'stockValue',
      key: 'stockValue',
      width: 130,
      render: (v) => <span className="font-bold text-text-main font-mono">{formatVND(v)}</span>,
    },
    {
      title: 'Ngày Nhập & Tuổi Kho',
      key: 'aging',
      width: 160,
      render: (_, r) => (
        <div>
          <span className="text-text-main text-xs">{r.inDate}</span>
          <div className="mt-0.5">
            <Tag
              className={`rounded-full text-[10px] px-2 py-0.2 font-semibold ${
                r.daysInStock >= 180
                  ? 'bg-status-error/10 border-status-error/30 text-status-error'
                  : 'bg-brand-light border-border-brand/30 text-brand'
              }`}
            >
              {r.daysInStock} ngày tồn
            </Tag>
          </div>
        </div>
      ),
    },
    {
      title: 'Đề Xuất Hành Động',
      dataIndex: 'recommendation',
      key: 'recommendation',
      width: 240,
      render: (rec: string) => <span className="text-xs text-text-secondary font-medium">{rec}</span>,
    },
  ];

  return (
    <div className="w-full min-w-0 space-y-6 p-6">
      {/* Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-light px-3 py-1 text-xs font-semibold text-brand">
              <LineChartOutlined /> Báo Cáo Phân Tích &amp; Quản Trị P&amp;L
            </span>
            <span className="text-xs text-text-muted">Dữ liệu tài chính &amp; luân chuyển kho</span>
            {isWarehouse && assignedWarehouseName && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-bg-neutral px-3 py-1 text-xs font-semibold text-brand border border-border-divider">
                Kho phụ trách: {assignedWarehouseName}
              </span>
            )}
          </div>
          <h1 className="mt-1 text-2xl font-black tracking-tight text-text-main">
            Báo Cáo Phân Tích Kho &amp; Giá Trị Tồn Hệ Thống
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

      {/* KPI METRIC STRIP (5 Standard Cards) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <div className="rounded-xl border border-border-divider bg-white p-3.5 shadow-xs">
          <span className="text-[11px] font-semibold text-text-muted uppercase">Tổng giá trị tồn cuối kỳ</span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-lg font-black text-brand font-mono">{formatVND(711442000)}</span>
          </div>
          <span className="text-[11px] text-text-muted block mt-0.5">Toàn bộ 2 kho hàng</span>
        </div>

        <div className="rounded-xl border border-border-divider bg-white p-3.5 shadow-xs">
          <span className="text-[11px] font-semibold text-status-success uppercase">Doanh thu xuất kho</span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-lg font-black text-status-success font-mono">{formatVND(1185000000)}</span>
          </div>
          <span className="text-[11px] text-text-muted block mt-0.5">Tăng +12.4% so kỳ trước</span>
        </div>

        <div className="rounded-xl border border-border-divider bg-white p-3.5 shadow-xs">
          <span className="text-[11px] font-semibold text-text-muted uppercase">Tỷ lệ chênh chuyển kho</span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-xl font-black text-brand">0.38%</span>
            <span className="text-xs text-text-muted">an toàn (&le;0.5%)</span>
          </div>
          <span className="text-[11px] text-text-muted block mt-0.5">Đã giải trình điều chỉnh</span>
        </div>

        <div className="rounded-xl border border-border-divider bg-white p-3.5 shadow-xs">
          <span className="text-[11px] font-semibold text-text-muted uppercase">Vòng quay tồn kho</span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-xl font-black text-text-main">3.2</span>
            <span className="text-xs text-text-muted">vòng/năm</span>
          </div>
          <span className="text-[11px] text-text-muted block mt-0.5">Hiệu suất vốn lưu động</span>
        </div>

        <div className="rounded-xl border border-border-divider bg-white p-3.5 shadow-xs col-span-2 sm:col-span-1">
          <span className="text-[11px] font-semibold text-status-error uppercase flex items-center gap-1">
            <WarningOutlined /> Tồn lâu &gt; 180 ngày
          </span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-xl font-black text-status-error">3 lô lẻ</span>
            <span className="text-xs text-text-muted">(71.5 m²)</span>
          </div>
          <span className="text-[11px] text-text-muted block mt-0.5">Cần áp dụng chính sách xả kho</span>
        </div>
      </div>

      {/* Main Card with Tabs & Tables */}
      <Card className="border-border-divider p-0 overflow-hidden shadow-xs">
        <div className="px-4 pt-2 border-b border-border-divider bg-bg-neutral/10">
          <Tabs
            activeKey={activeTab}
            onChange={(k) => setActiveTab(k)}
            items={[
              { key: 'balance', label: 'Báo Cáo Nhập - Xuất - Tồn' },
              { key: 'transfer', label: 'Báo Cáo Chuyển Kho & Tỉ Lệ Chênh' },
              { key: 'aging', label: 'Phân Tích Tuổi Kho & Lô Lẻ (>180 ngày)' },
            ]}
          />
        </div>

        {activeTab === 'balance' && (
          <div>
            <div className="p-3 border-b border-border-divider flex flex-wrap items-center justify-between gap-3 bg-white">
              <div className="flex items-center gap-3">
                <Select
                  defaultValue={isWarehouse ? assignedWarehouseName : 'all'}
                  options={[
                    { value: 'all', label: 'Tất cả kho' },
                    ...warehouses.map((w) => ({ value: w.name, label: w.name })),
                  ]}
                  className="w-44 h-9!"
                />
                <Select
                  defaultValue="month"
                  options={[
                    { value: 'month', label: 'Tháng 10/2026' },
                    { value: 'q3', label: 'Quý III/2026' },
                    { value: 'year', label: 'Năm 2026' },
                  ]}
                  className="w-36 h-9!"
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
        )}

        {activeTab === 'transfer' && (
          <div>
            <div className="p-3 border-b border-border-divider flex items-center gap-3 bg-white">
              <span className="text-xs font-semibold text-text-muted flex items-center gap-1">
                <FilterOutlined /> Tuyến vận chuyển liên kho:
              </span>
              <Select
                defaultValue="all"
                options={[
                  { value: 'all', label: 'Tất cả các tuyến kho' },
                  { value: 'hn_da', label: 'Kho Hà Nội → Kho Đông Anh' },
                  { value: 'da_hn', label: 'Kho Đông Anh → Kho Hà Nội' },
                ]}
                className="w-56 h-9!"
              />
            </div>

            <Table
              columns={transferColumns}
              dataSource={transferReportData}
              pagination={false}
              scroll={{ x: 1050 }}
            />
          </div>
        )}

        {activeTab === 'aging' && (
          <div>
            <div className="p-3 border-b border-border-divider flex items-center justify-between gap-3 bg-white">
              <div className="text-xs text-text-secondary flex items-center gap-1.5">
                <HistoryOutlined className="text-brand" />
                <span>
                  Danh sách lô gạch vượt ngưỡng tồn <strong>180 ngày</strong> hoặc tồn dưới <strong>10 m²</strong> theo chính sách bán hàng.
                </span>
              </div>
            </div>

            <Table
              columns={agingColumns}
              dataSource={agingLotsData}
              pagination={false}
              scroll={{ x: 1100 }}
            />
          </div>
        )}
      </Card>
    </div>
  );
};
