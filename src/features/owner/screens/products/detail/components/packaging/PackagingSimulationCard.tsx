import React from 'react';
import { CalculatorOutlined, TruckOutlined } from '@ant-design/icons';
import { Card, Input } from '@shared/ui';
import type { PackagingLevel } from '@features/owner/ownerTypes';

export interface SimulationResults {
  reqSqm: number;
  requiredBoxes: number;
  actualExportSqm: number;
  extraSqm: number;
  totalWeightKg: number;
  totalWeightTons: number;
  fullPallets: number;
  oddBoxes: number;
}

export interface PackagingSimulationCardProps {
  testSqmInput: number;
  onTestSqmInputChange: (val: number) => void;
  boxLevel?: PackagingLevel;
  simulationResults: SimulationResults;
}

export const PackagingSimulationCard: React.FC<PackagingSimulationCardProps> = React.memo(({
  testSqmInput,
  onTestSqmInputChange,
  boxLevel,
  simulationResults,
}) => {
  return (
    <Card className="border-border-divider">
      <h2 className="text-sm font-bold uppercase tracking-wider text-text-main mb-4 flex items-center gap-2">
        <CalculatorOutlined className="text-brand" />
        Mô Phỏng Thực Tế: Quy Đổi Số Lượng Đặt Hàng &amp; Tải Trọng Vận Chuyển
      </h2>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Input column */}
        <div className="p-4 rounded-xl border border-border-divider bg-bg-neutral-pill space-y-3">
          <div>
            <label className="block text-xs font-semibold text-text-main mb-1">
              Nhập diện tích khách cần lát (m²):
            </label>
            <div className="flex gap-2">
              <Input
                type="number"
                value={testSqmInput}
                onChange={(e) => onTestSqmInputChange(Number(e.target.value))}
                className="font-mono text-base font-bold"
              />
              <span className="flex items-center text-xs font-bold text-brand">m²</span>
            </div>
          </div>

          <div className="text-[11px] text-text-muted space-y-1 pt-2 border-t border-border-divider">
            <div>
              &bull; 1 Hộp = <strong>{boxLevel?.sqm || 1.44} m²</strong> ({boxLevel?.factor || 4} viên)
            </div>
            <div>
              &bull; Trọng lượng 1 hộp = <strong>{boxLevel?.weightKg || 28} kg</strong>
            </div>
          </div>
        </div>

        {/* Realtime Output Conversion column */}
        <div className="p-4 rounded-xl border border-border-divider bg-white space-y-2 text-xs">
          <div className="text-[11px] font-bold text-text-muted uppercase">
            Kết quả xuất kho tự động (Nguyên Hộp):
          </div>
          <div className="grid grid-cols-2 gap-2 pt-1">
            <div className="p-2 rounded bg-bg-neutral-pill border border-border-divider">
              <span className="text-[11px] text-text-muted block">Số hộp kho cần xuất:</span>
              <span className="text-base font-black text-brand font-mono">
                {simulationResults.requiredBoxes} hộp
              </span>
            </div>
            <div className="p-2 rounded bg-bg-neutral-pill border border-border-divider">
              <span className="text-[11px] text-text-muted block">Diện tích thực xuất:</span>
              <span className="text-base font-black text-brand font-mono">
                {simulationResults.actualExportSqm} m²
              </span>
            </div>
          </div>

          <div className="text-[11px] text-text-secondary pt-1">
            Dư <strong>{simulationResults.extraSqm} m²</strong> gạch (kho xuất nguyên hộp để dự phòng cắt chân tường).
          </div>

          <div className="pt-2 border-t border-border-divider text-[11px] flex justify-between">
            <span>Đóng gói vận chuyển:</span>
            <strong className="text-text-main font-mono">
              {simulationResults.fullPallets} Pallet + {simulationResults.oddBoxes} Hộp lẻ
            </strong>
          </div>

          <div className="text-[11px] flex justify-between">
            <span>Tổng khối lượng gạch:</span>
            <strong className="text-text-main font-mono">
              {simulationResults.totalWeightKg.toLocaleString()} kg ({simulationResults.totalWeightTons} tấn)
            </strong>
          </div>
        </div>

        {/* Truck Payload Check column */}
        <div className="p-4 rounded-xl border border-border-divider bg-white space-y-2.5 text-xs">
          <div className="text-[11px] font-bold text-text-muted uppercase flex items-center gap-1.5">
            <TruckOutlined className="text-brand" />
            Khả năng tải trọng của phương tiện:
          </div>

          <div className="space-y-1.5 text-[11px]">
            <div className="flex items-center justify-between p-1.5 rounded bg-bg-neutral-pill">
              <span>Xe tải 1.25 tấn:</span>
              {simulationResults.totalWeightTons <= 1.25 ? (
                <span className="text-status-success font-bold">Vừa tải</span>
              ) : (
                <span className="text-status-error font-bold">
                  Quá tải ({simulationResults.totalWeightTons}T &gt; 1.25T)
                </span>
              )}
            </div>

            <div className="flex items-center justify-between p-1.5 rounded bg-bg-neutral-pill">
              <span>Xe tải 2.5 tấn:</span>
              {simulationResults.totalWeightTons <= 2.5 ? (
                <span className="text-status-success font-bold">
                  Vừa tải ({Math.round((simulationResults.totalWeightTons / 2.5) * 100)}% tải)
                </span>
              ) : (
                <span className="text-status-error font-bold">Quá tải</span>
              )}
            </div>

            <div className="flex items-center justify-between p-1.5 rounded bg-bg-neutral-pill">
              <span>Xe tải 5.0 tấn:</span>
              <span className="text-status-success font-bold">
                Vừa tải ({Math.round((simulationResults.totalWeightTons / 5.0) * 100)}% tải)
              </span>
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
});

PackagingSimulationCard.displayName = 'PackagingSimulationCard';
