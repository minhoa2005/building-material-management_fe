import React from 'react';
import { Link } from 'react-router-dom';
import { RightOutlined } from '@ant-design/icons';
import { Card, Radio } from '@shared/ui';
import { formatQuantity } from '@shared/lib';

export interface MonthlyBalanceChartBlockProps {
  monthly12Balance: Array<{
    month: string;
    importVal: number;
    exportVal: number;
    stockVal: number;
  }>;
  selectedMonth: string;
  setSelectedMonth: (month: string) => void;
  chartUnit: 'value' | 'volume';
  setChartUnit: (unit: 'value' | 'volume') => void;
  maxVal: number;
  selectedMonthData: {
    month: string;
    importVal: number;
    exportVal: number;
    stockVal: number;
  };
}

export const MonthlyBalanceChartBlock: React.FC<MonthlyBalanceChartBlockProps> = React.memo(
  ({
    monthly12Balance,
    selectedMonth,
    setSelectedMonth,
    chartUnit,
    setChartUnit,
    maxVal,
    selectedMonthData,
  }) => {
    return (
      <Card className="h-full border-border-divider flex flex-col justify-between">
        <div>
          <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-border-divider/60 pb-3">
            <div>
              <h2 className="text-sm font-bold uppercase tracking-wider text-text-main flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-brand" />
                Khối 3: Biểu Đồ Giá Trị Nhập - Xuất - Tồn (12 Tháng Gần Nhất)
              </h2>
              <p className="text-[11px] text-text-muted">
                Chuẩn phối màu 60-30-10 &bull; Nhấp vào cột tháng để phân tích chi tiết cân đối
              </p>
            </div>

            {/* Đơn vị hiển thị & Chú giải */}
            <div className="flex flex-wrap items-center gap-3">
              <Radio.Group
                size="small"
                value={chartUnit}
                onChange={(e) => setChartUnit(e.target.value as 'value' | 'volume')}
                buttonStyle="solid"
              >
                <Radio.Button value="value">Triệu VNĐ</Radio.Button>
                <Radio.Button value="volume">Sản Lượng (m²)</Radio.Button>
              </Radio.Group>

              <div className="flex items-center gap-3 text-xs font-semibold">
                <div className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-brand" />
                  <span className="text-brand">Tồn Kho</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-text-main" />
                  <span className="text-text-main">Nhập Kho</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-text-muted" />
                  <span className="text-text-muted">Xuất Kho</span>
                </div>
              </div>
            </div>
          </div>

          {/* Khung Biểu Đồ Thanh 12 Tháng */}
          <div className="relative pt-2">
            <div className="grid grid-cols-12 gap-1.5 sm:gap-2 items-end h-56 border-b border-border-divider pb-2">
              {monthly12Balance.map((item) => {
                const isSelected = item.month === selectedMonth;
                const stockHeight = Math.round((item.stockVal / maxVal) * 100);
                const importHeight = Math.round((item.importVal / maxVal) * 100);
                const exportHeight = Math.round((item.exportVal / maxVal) * 100);

                return (
                  <div
                    key={item.month}
                    onClick={() => setSelectedMonth(item.month)}
                    className={`group flex flex-col items-center h-full justify-end cursor-pointer p-1 rounded-md transition-all ${
                      isSelected ? 'bg-brand-light/50 border border-brand/40 shadow-xs' : 'hover:bg-bg-neutral-pill'
                    }`}
                  >
                    <div className="flex items-end gap-0.5 sm:gap-1 w-full justify-center h-full">
                      {/* Nhập */}
                      <div
                        style={{ height: `${importHeight}%` }}
                        className="w-1.5 sm:w-2 bg-text-main rounded-t-xs transition-all group-hover:opacity-80"
                        title={`Nhập: ${item.importVal} tr`}
                      />
                      {/* Xuất */}
                      <div
                        style={{ height: `${exportHeight}%` }}
                        className="w-1.5 sm:w-2 bg-text-muted rounded-t-xs transition-all group-hover:opacity-80"
                        title={`Xuất: ${item.exportVal} tr`}
                      />
                      {/* Tồn */}
                      <div
                        style={{ height: `${stockHeight}%` }}
                        className="w-2 sm:w-3 bg-brand rounded-t-xs transition-all group-hover:brightness-110"
                        title={`Tồn: ${item.stockVal} tr`}
                      />
                    </div>
                    <span className={`mt-2 text-[10px] font-bold truncate ${isSelected ? 'text-brand underline' : 'text-text-muted'}`}>
                      {item.month}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* BẢNG PHÂN TÍCH CHUYÊN SÂU THÁNG ĐƯỢC CHỌN */}
            <div className="mt-4 p-3.5 rounded-xl bg-bg-neutral-pill border border-border-divider space-y-3">
              <div className="flex items-center justify-between border-b border-border-divider/50 pb-2">
                <span className="font-black text-brand uppercase text-xs flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-brand" />
                  Phân Tích Cân Đối Dòng Hàng Tháng {selectedMonthData.month}
                </span>
                <span className="text-[11px] text-text-muted">
                  Tỷ lệ tiêu thụ xuất/nhập: <strong className="text-brand">88.1%</strong>
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                <div className="rounded-lg bg-white p-2.5 border border-border-divider/60">
                  <span className="text-[10px] text-text-muted font-bold block uppercase">Giá trị nhập kho</span>
                  <strong className="text-sm font-black text-text-main mt-0.5 block">
                    {chartUnit === 'value'
                      ? `${selectedMonthData.importVal.toLocaleString('vi-VN')} triệu VNĐ`
                      : formatQuantity(Math.round(selectedMonthData.importVal * 4.2), 'm²')}
                  </strong>
                  <span className="text-[10px] text-status-success font-semibold mt-0.5 block">+11.3% so với T09</span>
                </div>

                <div className="rounded-lg bg-white p-2.5 border border-border-divider/60">
                  <span className="text-[10px] text-text-muted font-bold block uppercase">Giá trị xuất kho</span>
                  <strong className="text-sm font-black text-text-muted mt-0.5 block">
                    {chartUnit === 'value'
                      ? `${selectedMonthData.exportVal.toLocaleString('vi-VN')} triệu VNĐ`
                      : formatQuantity(Math.round(selectedMonthData.exportVal * 4.2), 'm²')}
                  </strong>
                  <span className="text-[10px] text-brand font-semibold mt-0.5 block">Tiêu thụ ổn định</span>
                </div>

                <div className="rounded-lg bg-white p-2.5 border border-border-divider/60">
                  <span className="text-[10px] text-text-muted font-bold block uppercase">Tồn kho chốt kỳ</span>
                  <strong className="text-sm font-black text-brand mt-0.5 block">
                    {chartUnit === 'value'
                      ? `${selectedMonthData.stockVal.toLocaleString('vi-VN')} triệu VNĐ`
                      : formatQuantity(Math.round(selectedMonthData.stockVal * 4.2), 'm²')}
                  </strong>
                  <span className="text-[10px] text-text-secondary font-semibold mt-0.5 block">Đúng hạn mức tài chính</span>
                </div>

                <div className="rounded-lg bg-white p-2.5 border border-border-divider/60">
                  <span className="text-[10px] text-text-muted font-bold block uppercase">Vòng quay tồn kho</span>
                  <strong className="text-sm font-black text-text-main mt-0.5 block">4.8 vòng</strong>
                  <span className="text-[10px] text-status-success font-semibold mt-0.5 block">Tối ưu dòng vốn</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-4 pt-3 border-t border-border-divider/60 flex items-center justify-between text-xs">
          <span className="text-[11px] text-text-muted">
            Dữ liệu đồng bộ trực tiếp từ phân hệ Kế toán &amp; Kho hàng
          </span>
          <Link
            to="/reports/stock-balance"
            className="font-bold text-brand hover:underline flex items-center gap-1 text-xs"
          >
            Xem Toàn Bộ Báo Cáo Nhập Xuất Tồn <RightOutlined className="text-[10px]" />
          </Link>
        </div>
      </Card>
    );
  },
);

MonthlyBalanceChartBlock.displayName = 'MonthlyBalanceChartBlock';
