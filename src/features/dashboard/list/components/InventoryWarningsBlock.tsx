import React from 'react';
import { Link } from 'react-router-dom';
import { DownOutlined, RightOutlined, UpOutlined, WarningOutlined } from '@ant-design/icons';
import { Button, Card } from '@shared/ui';

export interface InventoryWarningsBlockProps {
  inventoryWarnings: {
    lowStockProducts: number;
    oddLotsSqm: number;
    agingLotsValue: number;
    damagedLotsValue: number;
    overdueOrdersCount: number;
  };
  policy: {
    defaultOddLotThreshold: number;
    agingInventoryThresholdDays: number;
  };
  warningFilter: 'all' | 'critical' | 'warning';
  setWarningFilter: (filter: 'all' | 'critical' | 'warning') => void;
  expandedWarnings: Record<string, boolean>;
  toggleWarning: (key: string) => void;
  formatVND: (num: number) => string;
}

export const InventoryWarningsBlock: React.FC<InventoryWarningsBlockProps> = React.memo(
  ({
    inventoryWarnings,
    policy,
    warningFilter,
    setWarningFilter,
    expandedWarnings,
    toggleWarning,
    formatVND,
  }) => {
    return (
      <Card className="h-full border-border-divider flex flex-col justify-between">
        <div>
          <div className="mb-3 flex items-center justify-between border-b border-border-divider/60 pb-3">
            <div className="flex items-center gap-2">
              <WarningOutlined className="text-status-error text-base" />
              <h2 className="text-sm font-bold uppercase tracking-wider text-text-main">
                Khối 2: Cảnh Báo Tồn Kho &amp; Dị Thường Hệ Thống
              </h2>
            </div>
            <div className="flex items-center gap-1.5">
              <Button
                size="sm"
                variant={warningFilter === 'all' ? 'primary' : 'outline'}
                onClick={() => setWarningFilter('all')}
                className="h-6! min-h-0! px-2.5! text-[10px] font-bold"
              >
                Tất cả (5)
              </Button>
              <Button
                size="sm"
                variant={warningFilter === 'critical' ? 'danger' : 'outline'}
                onClick={() => setWarningFilter('critical')}
                className="h-6! min-h-0! px-2.5! text-[10px] font-bold"
              >
                Khẩn cấp (3)
              </Button>
            </div>
          </div>

          <div className="divide-y divide-border-divider/60 text-xs">
            {/* CẢNH BÁO 1: SP DƯỚI TỒN AN TOÀN */}
            <div className="py-3">
              <div
                className="flex items-center justify-between cursor-pointer select-none"
                onClick={() => toggleWarning('lowStock')}
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-1.5 font-bold text-text-main">
                    <span className="h-2 w-2 rounded-full bg-status-error" />
                    <span>Số SP dưới mức tồn an toàn</span>
                    <span className="rounded bg-status-error/15 px-1.5 py-0.2 text-[9px] font-black text-status-error uppercase">Khẩn cấp</span>
                  </div>
                  <p className="text-[11px] text-text-muted pl-3.5">
                    Chạm đáy sau các đợt xuất dự án lớn, cần bổ sung gấp
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-extrabold text-status-error">
                    {inventoryWarnings.lowStockProducts} SKU
                  </span>
                  <span className="text-text-muted text-[10px]">
                    {expandedWarnings.lowStock ? <UpOutlined /> : <DownOutlined />}
                  </span>
                </div>
              </div>

              {expandedWarnings.lowStock && (
                <div className="mt-2.5 pl-3.5 space-y-2">
                  <div className="rounded-lg bg-bg-neutral-pill/80 p-2.5 border border-border-divider/70 text-[11px] space-y-2">
                    <div className="flex justify-between items-center border-b border-border-divider/40 pb-1.5">
                      <div>
                        <span className="font-bold text-text-main">Gạch Taicera 30x60 Bóng Kiếng</span>
                        <span className="block text-[10px] text-text-muted font-mono">SKU: GK-TC-6060-A1</span>
                      </div>
                      <div className="text-right">
                        <span className="text-status-error font-extrabold block">Tồn: 12.5 m²</span>
                        <span className="text-[10px] text-text-muted">Min: 50 m² (Thiếu -37.5 m²)</span>
                      </div>
                    </div>

                    <div className="flex justify-between items-center">
                      <div>
                        <span className="font-bold text-text-main">Gạch Prime 80x80 Khắc Kim A2</span>
                        <span className="block text-[10px] text-text-muted font-mono">SKU: GK-PRI-8080-A2</span>
                      </div>
                      <div className="text-right">
                        <span className="text-status-error font-extrabold block">Tồn: 420 m²</span>
                        <span className="text-[10px] text-text-muted">Min: 500 m² (Thiếu -80 m²)</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex justify-end gap-2">
                    <Link
                      to="/products?belowMin=true"
                      className="rounded bg-status-error/10 px-2 py-1 text-[11px] font-bold text-status-error hover:bg-status-error hover:text-white transition-colors inline-flex items-center"
                    >
                      Xem danh sách SKU thiếu hàng <RightOutlined className="text-[10px] ml-1" />
                    </Link>
                  </div>
                </div>
              )}
            </div>

            {/* CẢNH BÁO 2: SỐ LÔ LẺ ĐANG TỒN */}
            <div className="py-3">
              <div
                className="flex items-center justify-between cursor-pointer select-none"
                onClick={() => toggleWarning('oddLots')}
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-1.5 font-bold text-text-main">
                    <span className="h-2 w-2 rounded-full bg-brand" />
                    <span>Số lô lẻ đang tồn (&lt; {policy.defaultOddLotThreshold} m²)</span>
                    <span className="rounded bg-brand-light px-1.5 py-0.2 text-[9px] font-bold text-brand uppercase">Chú ý</span>
                  </div>
                  <p className="text-[11px] text-text-muted pl-3.5">
                    Lô lệch tone khó ghép công trình lớn, ưu tiên xả thợ lẻ
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-extrabold text-brand">{inventoryWarnings.oddLotsSqm} m²</span>
                  <span className="text-text-muted text-[10px]">
                    {expandedWarnings.oddLots ? <UpOutlined /> : <DownOutlined />}
                  </span>
                </div>
              </div>

              {expandedWarnings.oddLots && (
                <div className="mt-2.5 pl-3.5 space-y-2">
                  <div className="rounded-lg bg-bg-neutral-pill/80 p-2.5 border border-border-divider/70 text-[11px] space-y-1.5">
                    <div className="flex justify-between items-center text-text-main">
                      <div>
                        <span className="font-mono font-bold text-brand">LOT-PRI-202608-B08</span>
                        <span className="text-text-muted text-[10px] block">Kho Hà Nội &bull; Vị trí K1-A-01-02</span>
                      </div>
                      <span className="font-extrabold text-brand">3.6 m² (2 hộp)</span>
                    </div>
                    <div className="flex justify-between items-center text-text-main border-t border-border-divider/40 pt-1">
                      <div>
                        <span className="font-mono font-bold text-brand">LOT-DT-202605-D02</span>
                        <span className="text-text-muted text-[10px] block">Kho Đông Anh &bull; Vị trí B-02-01</span>
                      </div>
                      <span className="font-extrabold text-brand">4.1 m² (3 hộp)</span>
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <Link
                      to="/lots?oddOnly=true"
                      className="rounded bg-brand-light px-2 py-1 text-[11px] font-bold text-brand hover:bg-brand hover:text-white transition-colors inline-flex items-center"
                    >
                      Lập kế hoạch xả lô lẻ <RightOutlined className="text-[10px] ml-1" />
                    </Link>
                  </div>
                </div>
              )}
            </div>

            {/* CẢNH BÁO 3: TỒN LÂU */}
            <div className="py-3">
              <div
                className="flex items-center justify-between cursor-pointer select-none"
                onClick={() => toggleWarning('agingLots')}
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-1.5 font-bold text-text-main">
                    <span className="h-2 w-2 rounded-full bg-text-secondary" />
                    <span>Giá trị hàng tồn lâu (&gt; {policy.agingInventoryThresholdDays} ngày)</span>
                    <span className="rounded bg-bg-neutral-pill px-1.5 py-0.2 text-[9px] font-bold text-text-secondary uppercase">Cảnh báo</span>
                  </div>
                  <p className="text-[11px] text-text-muted pl-3.5">
                    Nguy cơ ố men vỏ hộp carton, cần áp dụng chiết khấu đẩy bán
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-extrabold text-text-main">
                    {formatVND(inventoryWarnings.agingLotsValue)}
                  </span>
                  <span className="text-text-muted text-[10px]">
                    {expandedWarnings.agingLots ? <UpOutlined /> : <DownOutlined />}
                  </span>
                </div>
              </div>

              {expandedWarnings.agingLots && (
                <div className="mt-2.5 pl-3.5 space-y-2">
                  <div className="rounded-lg bg-bg-neutral-pill/80 p-2.5 border border-border-divider/70 text-[11px]">
                    <div className="flex justify-between items-center">
                      <div>
                        <span className="font-bold text-text-main">Gạch Granite Viglacera 60x60</span>
                        <span className="text-text-muted text-[10px] block">Lô LOT-VIG-202603-A01 &bull; Đã lưu 210 ngày</span>
                      </div>
                      <span className="font-extrabold text-text-main">79,2 m² (~19 triệu VNĐ)</span>
                    </div>
                    <p className="mt-1.5 text-[10px] text-text-muted">
                      Chính sách bán hàng: Cho phép chiết khấu tối đa 15% cho khách mua trọn lô.
                    </p>
                  </div>
                  <div className="flex justify-end">
                    <Link
                      to="/lots?aging=true"
                      className="rounded bg-bg-neutral-pill px-2 py-1 text-[11px] font-bold text-text-main hover:bg-brand hover:text-white transition-colors border border-border-divider inline-flex items-center"
                    >
                      Xem chi tiết các lô tồn lâu <RightOutlined className="text-[10px] ml-1" />
                    </Link>
                  </div>
                </div>
              )}
            </div>

            {/* CẢNH BÁO 4: HÀNG HƯ HỎNG */}
            <div className="py-3">
              <div
                className="flex items-center justify-between cursor-pointer select-none"
                onClick={() => toggleWarning('damagedLots')}
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-1.5 font-bold text-text-main">
                    <span className="h-2 w-2 rounded-full bg-status-error" />
                    <span>Giá trị hàng hư hỏng đang lưu giữ</span>
                    <span className="rounded bg-status-error/15 px-1.5 py-0.2 text-[9px] font-black text-status-error uppercase">Khẩn cấp</span>
                  </div>
                  <p className="text-[11px] text-text-muted pl-3.5">
                    Chờ duyệt xuất trả NCC hoặc chuyển thanh lý phế liệu
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-extrabold text-status-error">
                    {formatVND(inventoryWarnings.damagedLotsValue)}
                  </span>
                  <span className="text-text-muted text-[10px]">
                    {expandedWarnings.damagedLots ? <UpOutlined /> : <DownOutlined />}
                  </span>
                </div>
              </div>

              {expandedWarnings.damagedLots && (
                <div className="mt-2.5 pl-3.5 space-y-2">
                  <div className="rounded-lg bg-bg-neutral-pill/80 p-2.5 border border-border-divider/70 text-[11px]">
                    <div className="flex justify-between items-center">
                      <div>
                        <span className="font-bold text-status-error">20 hộp gạch mẻ men &amp; rạn cạnh</span>
                        <span className="text-text-muted text-[10px] block">Vị trí: Khu hàng lỗi KL-01-01 (Kho Đông Anh)</span>
                      </div>
                      <span className="font-extrabold text-status-error">28,8 m² (~5 triệu VNĐ)</span>
                    </div>
                    <p className="mt-1.5 text-[10px] text-text-muted">
                      Đã kiểm kê đối soát, đề xuất xuất thanh lý phế liệu xây dựng hoặc hoàn trả NCC.
                    </p>
                  </div>
                  <div className="flex justify-end">
                    <Link
                      to="/lots?damaged=true"
                      className="rounded bg-status-error/10 px-2 py-1 text-[11px] font-bold text-status-error hover:bg-status-error hover:text-white transition-colors inline-flex items-center"
                    >
                      Xử lý hàng hư hỏng <RightOutlined className="text-[10px] ml-1" />
                    </Link>
                  </div>
                </div>
              )}
            </div>

            {/* CẢNH BÁO 5: QUÁ HẠN GIAO */}
            <div className="py-3">
              <div
                className="flex items-center justify-between cursor-pointer select-none"
                onClick={() => toggleWarning('overdueOrders')}
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-1.5 font-bold text-text-main">
                    <span className="h-2 w-2 rounded-full bg-status-error" />
                    <span>Số yêu cầu xuất kho quá ngày giao mong muốn</span>
                    <span className="rounded bg-status-error/15 px-1.5 py-0.2 text-[9px] font-black text-status-error uppercase">Khẩn cấp</span>
                  </div>
                  <p className="text-[11px] text-text-muted pl-3.5">
                    Cần đốc thúc xe tải và điều phối thủ kho giao trả khách
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-extrabold text-status-error">
                    {inventoryWarnings.overdueOrdersCount} đơn
                  </span>
                  <span className="text-text-muted text-[10px]">
                    {expandedWarnings.overdueOrders ? <UpOutlined /> : <DownOutlined />}
                  </span>
                </div>
              </div>

              {expandedWarnings.overdueOrders && (
                <div className="mt-2.5 pl-3.5 space-y-2">
                  <div className="rounded-lg bg-bg-neutral-pill/80 p-2.5 border border-border-divider/70 text-[11px] space-y-1.5">
                    <div className="flex justify-between items-center">
                      <div>
                        <span className="font-mono font-bold text-brand">Đơn #XK-0089</span>
                        <span className="text-text-muted text-[10px] block">Dự án Green Park &bull; Trễ 1 ngày</span>
                      </div>
                      <span className="rounded bg-status-error/10 px-1.5 py-0.5 font-bold text-status-error text-[10px]">Chờ xe tải 5T</span>
                    </div>
                    <div className="flex justify-between items-center border-t border-border-divider/40 pt-1">
                      <div>
                        <span className="font-mono font-bold text-brand">Đơn #XK-0092</span>
                        <span className="text-text-muted text-[10px] block">Đại lý An Phát Hải Phòng &bull; Trễ 4 giờ</span>
                      </div>
                      <span className="rounded bg-brand-light px-1.5 py-0.5 font-bold text-brand text-[10px]">Đang đóng pallet</span>
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <Link
                      to="/transfers"
                      className="rounded bg-bg-neutral-pill px-2 py-1 text-[11px] font-bold text-text-secondary hover:text-brand transition-colors border border-border-divider inline-flex items-center"
                    >
                      Kiểm tra tiến độ giao hàng <RightOutlined className="text-[10px] ml-1" />
                    </Link>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="mt-4 pt-3 border-t border-border-divider/60 flex items-center justify-between text-[11px] text-text-muted">
          <span>Chu kỳ làm mới cảnh báo: <strong>5 phút/lần</strong></span>
          <span className="text-brand font-semibold cursor-pointer hover:underline">Làm mới ngay</span>
        </div>
      </Card>
    );
  },
);

InventoryWarningsBlock.displayName = 'InventoryWarningsBlock';
