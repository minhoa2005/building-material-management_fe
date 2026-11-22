import React, { useCallback, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ClockCircleOutlined,
  FileDoneOutlined,
  LineChartOutlined,
  PlusOutlined,
} from '@ant-design/icons';
import { Button } from '@shared/ui';
import { formatCurrency, ownerStore, VND_ONLY } from '@shared/lib';
import {
  ExecutiveKpiStrip,
  InventoryWarningsBlock,
  MonthlyBalanceChartBlock,
  PendingApprovalsBlock,
  QuickReviewModal,
  RecentDecisionsAuditBlock,
} from './components';

/** The owner dashboard is a VND-only mock: its metrics carry no currency code. */
const formatDashboardAmount = (amount: number) => formatCurrency(amount, undefined, VND_ONLY);

export const OwnerDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const [selectedMonth, setSelectedMonth] = useState<string>('T10/26');
  const [chartUnit, setChartUnit] = useState<'value' | 'volume'>('value');
  const [warningFilter, setWarningFilter] = useState<'all' | 'critical' | 'warning'>('all');
  const [expandedWarnings, setExpandedWarnings] = useState<Record<string, boolean>>({
    lowStock: true,
    oddLots: false,
    agingLots: false,
    damagedLots: false,
    overdueOrders: true,
  });
  const [quickReviewType, setQuickReviewType] = useState<
    'replenishments' | 'transfers' | 'adjustments' | 'returns' | null
  >(null);

  const metrics = ownerStore.getDashboardMetrics();
  const { pendingApprovals, inventoryWarnings, monthly12Balance } = metrics;
  const policy = ownerStore.getSalesPolicy();

  const toggleWarning = useCallback((key: string) => {
    setExpandedWarnings((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  }, []);

  const handleQuickReview = useCallback(
    (type: 'replenishments' | 'transfers' | 'adjustments' | 'returns') => {
      setQuickReviewType(type);
    },
    [],
  );

  const handleCloseQuickReview = useCallback(() => {
    setQuickReviewType(null);
  }, []);

  const selectedMonthData = useMemo(() => {
    return (
      monthly12Balance.find((m) => m.month === selectedMonth) ||
      monthly12Balance[monthly12Balance.length - 1]
    );
  }, [monthly12Balance, selectedMonth]);

  const maxVal = useMemo(() => {
    return Math.max(
      ...monthly12Balance.flatMap((m) => [m.importVal, m.exportVal, m.stockVal]),
    );
  }, [monthly12Balance]);

  // Quick Review Data helpers
  const replenishments = useMemo(
    () => ownerStore.getReplenishments().filter((r) => r.status === 'pending'),
    [],
  );
  const transfers = useMemo(
    () => ownerStore.getTransfers().filter((t) => t.status === 'discrepancy_pending'),
    [],
  );
  const adjustments = useMemo(
    () => ownerStore.getAdjustments().filter((a) => a.status === 'pending'),
    [],
  );
  const returns = useMemo(
    () => ownerStore.getSupplierReturns().filter((r) => r.status === 'pending'),
    [],
  );

  return (
    <div className="w-full min-w-0 space-y-6 p-6">
      {/* =========================================================================
          TOP BANNER & EXECUTIVE ACTIONS
          ========================================================================= */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between border-b border-border-divider/60 pb-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-light px-3 py-1 text-xs font-semibold text-brand">
              <span className="h-2 w-2 rounded-full bg-brand animate-pulse" />
              Bảng Điều Hành Chủ Cửa Hàng
            </span>
            <span className="text-xs text-text-muted flex items-center gap-1">
              <ClockCircleOutlined className="text-[11px]" />
              Cập nhật dữ liệu thời gian thực: 15:30 hôm nay
            </span>
          </div>
          <h1 className="mt-1.5 text-2xl font-black tracking-tight text-text-main">
            Trung Tâm Điều Hành Doanh Nghiệp Gạch Ốp Lát (Tân Thương)
          </h1>
          <p className="mt-0.5 text-xs text-text-secondary max-w-3xl">
            Bảng điều khiển độc quyền dành cho Chủ cửa hàng: Quản trị 4 quyền phê duyệt trọng yếu, giám sát bất thường tồn kho toàn chuỗi và phân tích cân đối xuất - nhập - tồn 12 tháng.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="outline"
            leftIcon={<FileDoneOutlined />}
            onClick={() => navigate('/settings/sales-policy')}
          >
            Chính Sách Bán Hàng
          </Button>
          <Button
            variant="outline"
            leftIcon={<LineChartOutlined />}
            onClick={() => navigate('/reports/stock-balance')}
          >
            Báo Cáo Phân Tích
          </Button>
          <Button
            variant="primary"
            leftIcon={<PlusOutlined />}
            onClick={() => navigate('/products/create')}
          >
            Khai Báo Sản Phẩm Mới
          </Button>
        </div>
      </div>

      {/* =========================================================================
          EXECUTIVE KPI METRIC STRIP (4 CHỈ SỐ TRỌNG YẾU TOÀN CHUỖI)
          ========================================================================= */}
      <ExecutiveKpiStrip />

      {/* =========================================================================
          KHỐI 1 — NGHIỆP VỤ CHỜ CHỦ CỬA HÀNG PHÊ DUYỆT ĐỘC QUYỀN (4 THẺ)
          ========================================================================= */}
      <PendingApprovalsBlock
        pendingApprovals={pendingApprovals}
        onQuickReview={handleQuickReview}
      />

      {/* =========================================================================
          KHỐI 2 (CẢNH BÁO TỒN KHO) & KHỐI 3 (BIỂU ĐỒ 12 THÁNG)
          ========================================================================= */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* KHỐI 2: CẢNH BÁO TỒN KHO & DỊ THƯỜNG */}
        <div className="lg:col-span-5">
          <InventoryWarningsBlock
            inventoryWarnings={inventoryWarnings}
            policy={policy}
            warningFilter={warningFilter}
            setWarningFilter={setWarningFilter}
            expandedWarnings={expandedWarnings}
            toggleWarning={toggleWarning}
            formatVND={formatDashboardAmount}
          />
        </div>

        {/* KHỐI 3: BIỂU ĐỒ NHẬP - XUẤT - TỒN 12 THÁNG */}
        <div className="lg:col-span-7">
          <MonthlyBalanceChartBlock
            monthly12Balance={monthly12Balance}
            selectedMonth={selectedMonth}
            setSelectedMonth={setSelectedMonth}
            chartUnit={chartUnit}
            setChartUnit={setChartUnit}
            maxVal={maxVal}
            selectedMonthData={selectedMonthData}
          />
        </div>
      </div>

      {/* =========================================================================
          KHỐI 4 — NHẬT KÝ QUYẾT ĐỊNH GẦN ĐÂY CỦA CHỦ CỬA HÀNG (AUDIT TRAIL)
          ========================================================================= */}
      <RecentDecisionsAuditBlock />

      {/* =========================================================================
          QUICK REVIEW MODAL - DUYỆT TẠI CHỖ TỪ DASHBOARD
          ========================================================================= */}
      <QuickReviewModal
        quickReviewType={quickReviewType}
        onClose={handleCloseQuickReview}
        replenishments={replenishments}
        transfers={transfers}
        adjustments={adjustments}
        returns={returns}
        formatVND={formatDashboardAmount}
      />
    </div>
  );
};

