import React, { useState, useMemo } from 'react';
import {
  CalculatorOutlined,
  CheckCircleOutlined,
  HistoryOutlined,
  SaveOutlined,
  SettingOutlined,
} from '@ant-design/icons';
import { Button, Card, Input, Switch, Table, message } from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import { ownerStore } from '@shared/lib';
import type { SalesPolicy } from '@features/dashboard/types';

export const SalesPolicyPage: React.FC = () => {
  const [policy, setPolicy] = useState<SalesPolicy>(() => ownerStore.getSalesPolicy());
  const lots = useMemo(() => ownerStore.getLots(), []);

  // Form states
  const [allowOverStock, setAllowOverStock] = useState(policy.allowOverStockOrder);
  const [suggestedLossRate, setSuggestedLossRate] = useState(policy.suggestedLossRate);
  const [defaultOddLotThreshold, setDefaultOddLotThreshold] = useState(policy.defaultOddLotThreshold);
  const [returnDaysWindow, setReturnDaysWindow] = useState(policy.returnDaysWindow);
  const [agingThreshold, setAgingThreshold] = useState(policy.agingInventoryThresholdDays);
  const [errors, setErrors] = useState<{
    suggestedLossRate?: string;
    defaultOddLotThreshold?: string;
    returnDaysWindow?: string;
    agingThreshold?: string;
  }>({});

  // Simulation test input
  const [simTestSqm, setSimTestSqm] = useState(120);

  // Computed simulation impact
  const simImpact = useMemo(() => {
    const lossSqm = Math.round((simTestSqm * (Number(suggestedLossRate) || 0) / 100) * 100) / 100;
    const totalOrderSqm = simTestSqm + lossSqm;
    const boxesExported = Math.ceil(totalOrderSqm / 1.44);
    const oddLotsAffected = lots.filter(
      (l) => l.remainingSqm < (Number(defaultOddLotThreshold) || 10),
    ).length;

    return { lossSqm, totalOrderSqm, boxesExported, oddLotsAffected };
  }, [simTestSqm, suggestedLossRate, defaultOddLotThreshold, lots]);

  const handleSave = () => {
    const newErrors: {
      suggestedLossRate?: string;
      defaultOddLotThreshold?: string;
      returnDaysWindow?: string;
      agingThreshold?: string;
    } = {};

    const lossRateNum = Number(suggestedLossRate);
    if (isNaN(lossRateNum) || lossRateNum < 0 || lossRateNum > 50) {
      newErrors.suggestedLossRate = 'Tỷ lệ hao hụt phải từ 0% đến 50%';
    }

    const oddLotNum = Number(defaultOddLotThreshold);
    if (isNaN(oddLotNum) || oddLotNum < 0) {
      newErrors.defaultOddLotThreshold = 'Ngưỡng lô lẻ không được âm';
    }

    const returnDaysNum = Number(returnDaysWindow);
    if (isNaN(returnDaysNum) || returnDaysNum <= 0) {
      newErrors.returnDaysWindow = 'Thời hạn nhận trả phải lớn hơn 0 ngày';
    }

    const agingNum = Number(agingThreshold);
    if (isNaN(agingNum) || agingNum <= 0) {
      newErrors.agingThreshold = 'Ngưỡng tồn lâu phải lớn hơn 0 ngày';
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      message.error('Vui lòng kiểm tra và sửa các tham số chưa hợp lệ bên dưới.');
      return;
    }

    setErrors({});
    const logs = [...policy.changeLog];

    const addLog = (
      field: string,
      oldVal: string | number | boolean,
      newVal: string | number | boolean,
    ) => {
      if (oldVal !== newVal) {
        logs.unshift({
          id: `log-${Date.now()}-${Math.random()}`,
          changedAt: new Date().toLocaleString('vi-VN'),
          changedBy: 'Trần Văn Minh (Chủ CH)',
          field,
          oldValue: String(oldVal),
          newValue: String(newVal),
        });
      }
    };

    addLog('Cho phép đặt vượt tồn', policy.allowOverStockOrder, allowOverStock);
    addLog('% hao hụt gợi ý', policy.suggestedLossRate, suggestedLossRate);
    addLog('Ngưỡng lô lẻ mặc định', policy.defaultOddLotThreshold, defaultOddLotThreshold);
    addLog('Thời hạn nhận hàng trả', policy.returnDaysWindow, returnDaysWindow);
    addLog('Ngưỡng tồn lâu', policy.agingInventoryThresholdDays, agingThreshold);

    const updated: SalesPolicy = {
      allowOverStockOrder: allowOverStock,
      suggestedLossRate: Number(suggestedLossRate) || 0,
      defaultOddLotThreshold: Number(defaultOddLotThreshold) || 10,
      returnDaysWindow: Number(returnDaysWindow) || 30,
      agingInventoryThresholdDays: Number(agingThreshold) || 180,
      changeLog: logs,
    };

    ownerStore.saveSalesPolicy(updated);
    setPolicy(updated);
    message.success('Đã lưu cấu hình chính sách bán hàng & kho toàn hệ thống!');
  };

  const columns: ColumnsType<SalesPolicy['changeLog'][number]> = [
    {
      title: 'Thời Gian',
      dataIndex: 'changedAt',
      key: 'changedAt',
      width: 170,
    },
    {
      title: 'Người Thực Hiện',
      dataIndex: 'changedBy',
      key: 'changedBy',
      width: 190,
      render: (v) => <span className="font-semibold text-text-main">{v}</span>,
    },
    {
      title: 'Tham Số Thay Đổi',
      dataIndex: 'field',
      key: 'field',
      render: (f) => <span className="font-bold text-brand">{f}</span>,
    },
    {
      title: 'Giá Trị Cũ',
      dataIndex: 'oldValue',
      key: 'oldValue',
      width: 140,
      render: (v) => <span className="text-text-muted">{String(v)}</span>,
    },
    {
      title: 'Giá Trị Mới',
      dataIndex: 'newValue',
      key: 'newValue',
      width: 140,
      render: (v) => <strong className="text-text-main">{String(v)}</strong>,
    },
  ];

  return (
    <div className="w-full min-w-0 space-y-6 p-6">
      {/* Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-border-divider/60 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-light px-3 py-1 text-xs font-semibold text-brand">
              Chính sách bán hàng &amp; Ngưỡng kho
            </span>
            <span className="text-xs text-text-muted">Cấu hình quy chuẩn toàn hệ thống</span>
          </div>
          <h1 className="mt-1 text-2xl font-black tracking-tight text-text-main">
            Chính Sách Bán Hàng &amp; Ngưỡng Kho
          </h1>
          <p className="text-xs text-text-secondary">
            Thiết lập các tham số vận hành nghiệp vụ gạch: vượt tồn, hao hụt gợi ý, lô lẻ và hạn trả hàng.
          </p>
        </div>

        <Button
          variant="primary"
          leftIcon={<SaveOutlined />}
          onClick={handleSave}
        >
          Lưu Thiết Lập
        </Button>
      </div>

      {/* KPI METRIC STRIP (5 Standard Cards) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <div className="rounded-xl border border-border-divider bg-white p-3.5 shadow-xs">
          <span className="text-[11px] font-semibold text-text-muted uppercase">Tham số hệ thống</span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-black text-brand">5 / 5</span>
            <span className="text-xs text-text-muted">quy tắc</span>
          </div>
          <span className="text-[11px] text-text-muted block mt-0.5">Vận hành đồng bộ</span>
        </div>

        <div className="rounded-xl border border-border-divider bg-white p-3.5 shadow-xs">
          <span className="text-[11px] font-semibold text-text-muted uppercase">Lô lẻ cần xả kho</span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-black text-brand">{simImpact.oddLotsAffected}</span>
            <span className="text-xs text-text-muted">lô gạch</span>
          </div>
          <span className="text-[11px] text-text-muted block mt-0.5">&lt; {defaultOddLotThreshold} m² tồn kho</span>
        </div>

        <div className="rounded-xl border border-border-divider bg-white p-3.5 shadow-xs">
          <span className="text-[11px] font-semibold text-text-muted uppercase">Hao hụt gợi ý</span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-black text-brand">{suggestedLossRate}%</span>
            <span className="text-xs text-text-muted">diện tích</span>
          </div>
          <span className="text-[11px] text-text-muted block mt-0.5">Trừ hao cắt góc thi công</span>
        </div>

        <div className="rounded-xl border border-border-divider bg-white p-3.5 shadow-xs">
          <span className="text-[11px] font-semibold text-text-muted uppercase">Ngưỡng tồn lâu</span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-black text-brand">{agingThreshold}</span>
            <span className="text-xs text-text-muted">ngày</span>
          </div>
          <span className="text-[11px] text-text-muted block mt-0.5">Cảnh báo tồn đọng vốn</span>
        </div>

        <div className="rounded-xl border border-border-divider bg-white p-3.5 shadow-xs col-span-2 sm:col-span-1">
          <span className="text-[11px] font-semibold text-status-success uppercase flex items-center gap-1">
            <CheckCircleOutlined /> Hiệu lực chính sách
          </span>
          <div className="mt-1 text-xs font-bold text-status-success">
            Đồng bộ tự động
          </div>
          <span className="text-[11px] text-text-muted block mt-0.5">Áp dụng tức thời POS &amp; WMS</span>
        </div>
      </div>

      {/* Form Cấu Hình 5 Tham Số */}
      <Card className="border-border-divider space-y-4">
        <h2 className="text-sm font-bold uppercase tracking-wider text-text-main flex items-center gap-2">
          <SettingOutlined /> 5 Tham Số Nghiệp Vụ Vận Hành
        </h2>

        {/* 1. Cho phép đặt vượt tồn */}
        <div className="flex items-center justify-between p-3 rounded-lg bg-bg-neutral-pill/50 border border-border-divider">
          <div>
            <span className="font-semibold text-text-main text-xs block">
              1. Cho phép đặt vượt tồn khả dụng
            </span>
            <span className="text-[11px] text-text-muted">
              Áp dụng cho đơn bán hàng: Cho phép nhân viên kinh doanh gửi đơn đặt khi SL xuất vượt tồn kho
            </span>
          </div>
          <Switch checked={allowOverStock} onChange={(c) => setAllowOverStock(c)} />
        </div>

        {/* 2. % hao hụt gợi ý */}
        <div className="flex flex-col gap-1 p-3 rounded-lg bg-bg-neutral-pill/50 border border-border-divider">
          <div className="flex items-center justify-between">
            <div>
              <span className="font-semibold text-text-main text-xs block">
                2. % Hao hụt gợi ý cho công trình cắt gạch (0–15%)
              </span>
              <span className="text-[11px] text-text-muted">
                Đơn bán hàng: Giá trị mặc định gợi ý khách mua thêm để trừ hao khi thi công cắt góc
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Input
                type="number"
                value={suggestedLossRate}
                status={errors.suggestedLossRate ? 'error' : undefined}
                onChange={(e) => {
                  setSuggestedLossRate(Number(e.target.value));
                  if (errors.suggestedLossRate) setErrors((prev) => ({ ...prev, suggestedLossRate: undefined }));
                }}
                className="w-20 font-bold"
              />
              <span className="text-xs font-bold text-text-muted">%</span>
            </div>
          </div>
          {errors.suggestedLossRate && (
            <span className="text-status-error text-xs block text-right">
              {errors.suggestedLossRate}
            </span>
          )}
        </div>

        {/* 3. Ngưỡng lô lẻ mặc định */}
        <div className="flex flex-col gap-1 p-3 rounded-lg bg-bg-neutral-pill/50 border border-border-divider">
          <div className="flex items-center justify-between">
            <div>
              <span className="font-semibold text-text-main text-xs block">
                3. Ngưỡng tồn lô lẻ mặc định (m²)
              </span>
              <span className="text-[11px] text-text-muted">
                Lô hàng dưới ngưỡng này sẽ tự động gắn tag "Lô lẻ" để ưu tiên xả
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Input
                type="number"
                value={defaultOddLotThreshold}
                status={errors.defaultOddLotThreshold ? 'error' : undefined}
                onChange={(e) => {
                  setDefaultOddLotThreshold(Number(e.target.value));
                  if (errors.defaultOddLotThreshold) setErrors((prev) => ({ ...prev, defaultOddLotThreshold: undefined }));
                }}
                className="w-24 font-bold"
              />
              <span className="text-xs font-bold text-text-muted">m²</span>
            </div>
          </div>
          {errors.defaultOddLotThreshold && (
            <span className="text-status-error text-xs block text-right">
              {errors.defaultOddLotThreshold}
            </span>
          )}
        </div>

        {/* 4. Thời hạn nhận hàng trả */}
        <div className="flex flex-col gap-1 p-3 rounded-lg bg-bg-neutral-pill/50 border border-border-divider">
          <div className="flex items-center justify-between">
            <div>
              <span className="font-semibold text-text-main text-xs block">
                4. Thời hạn nhận hàng trả lại từ khách hàng (ngày)
              </span>
              <span className="text-[11px] text-text-muted">
                Quá số ngày kể từ ngày xuất kho sẽ bị hệ thống cảnh báo hoặc chặn nhận trả
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Input
                type="number"
                value={returnDaysWindow}
                status={errors.returnDaysWindow ? 'error' : undefined}
                onChange={(e) => {
                  setReturnDaysWindow(Number(e.target.value));
                  if (errors.returnDaysWindow) setErrors((prev) => ({ ...prev, returnDaysWindow: undefined }));
                }}
                className="w-24 font-bold"
              />
              <span className="text-xs font-bold text-text-muted">ngày</span>
            </div>
          </div>
          {errors.returnDaysWindow && (
            <span className="text-status-error text-xs block text-right">
              {errors.returnDaysWindow}
            </span>
          )}
        </div>

        {/* 5. Ngưỡng tồn lâu */}
        <div className="flex flex-col gap-1 p-3 rounded-lg bg-bg-neutral-pill/50 border border-border-divider">
          <div className="flex items-center justify-between">
            <div>
              <span className="font-semibold text-text-main text-xs block">
                5. Ngưỡng phân loại hàng tồn lâu (ngày)
              </span>
              <span className="text-[11px] text-text-muted">
                Cảnh báo khi lô hàng lưu kho vượt quá số ngày quy định
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Input
                type="number"
                value={agingThreshold}
                status={errors.agingThreshold ? 'error' : undefined}
                onChange={(e) => {
                  setAgingThreshold(Number(e.target.value));
                  if (errors.agingThreshold) setErrors((prev) => ({ ...prev, agingThreshold: undefined }));
                }}
                className="w-24 font-bold"
              />
              <span className="text-xs font-bold text-text-muted">ngày</span>
            </div>
          </div>
          {errors.agingThreshold && (
            <span className="text-status-error text-xs block text-right">
              {errors.agingThreshold}
            </span>
          )}
        </div>
      </Card>

      {/* MÔ PHỎNG TÁC ĐỘNG CHÍNH SÁCH THỰC TẾ (SIMULATOR) */}
      <Card className="border-border-divider">
        <h2 className="text-sm font-bold uppercase tracking-wider text-text-main mb-3 flex items-center gap-2">
          <CalculatorOutlined className="text-brand" />
          Mô Phỏng Tác Động Khi Áp Dụng Chính Sách (Sandbox)
        </h2>

        <div className="p-4 rounded-xl border border-border-divider bg-bg-neutral-pill grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div>
            <label className="block text-text-muted font-semibold mb-1">
              Khách mua lát nền (m²):
            </label>
            <Input
              type="number"
              value={simTestSqm}
              onChange={(e) => setSimTestSqm(Number(e.target.value))}
              className="font-mono font-bold"
            />
          </div>

          <div>
            <span className="text-text-muted font-semibold block mb-1">
              Gợi ý cộng thêm ({suggestedLossRate}%):
            </span>
            <div className="p-2 rounded bg-white border border-border-divider font-mono font-bold text-brand">
              +{simImpact.lossSqm} m² (Tổng: {simImpact.totalOrderSqm} m²)
            </div>
          </div>

          <div>
            <span className="text-text-muted font-semibold block mb-1">
              Kho xuất thực tế (Nguyên hộp):
            </span>
            <div className="p-2 rounded bg-white border border-border-divider font-mono font-bold text-text-main">
              {simImpact.boxesExported} hộp ({Math.round(simImpact.boxesExported * 1.44 * 100) / 100} m²)
            </div>
          </div>
        </div>
      </Card>

      {/* Nhật ký thay đổi */}
      <Card className="border-border-divider p-0 overflow-hidden">
        <div className="p-4 border-b border-border-divider">
          <h3 className="text-xs font-bold uppercase tracking-wider text-text-main flex items-center gap-1.5">
            <HistoryOutlined /> Nhật Ký Thay Đổi Chính Sách (Audit Log)
          </h3>
          <p className="text-[11px] text-text-muted">
            Mọi thay đổi đều được ghi vết và chỉ áp dụng cho chứng từ phát sinh sau thời điểm thay đổi.
          </p>
        </div>

        <Table
          columns={columns}
          dataSource={policy.changeLog}
          rowKey="id"
          pagination={false}
        />
      </Card>
    </div>
  );
};


