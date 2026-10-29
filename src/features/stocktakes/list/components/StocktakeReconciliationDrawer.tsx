import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AuditOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  SafetyCertificateOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import {
  Button,
  Checkbox,
  Drawer,
  EmptyState,
  Input,
  Tabs,
  message,
} from '@shared/ui';
import type { StocktakeAudit, StocktakeItem } from '@features/stocktakes/types';

interface StocktakeReconciliationDrawerProps {
  open: boolean;
  onClose: () => void;
  audit: StocktakeAudit | null;
  drawerTab: string;
  setDrawerTab: (tab: string) => void;
  filterDiscrepancyOnly: boolean;
  setFilterDiscrepancyOnly: (v: boolean) => void;
  drawerItemSearch: string;
  setDrawerItemSearch: (s: string) => void;
  formatVND: (num: number) => string;
}

export const StocktakeReconciliationDrawer: React.FC<StocktakeReconciliationDrawerProps> = React.memo(({
  open,
  onClose,
  audit,
  drawerTab,
  setDrawerTab,
  filterDiscrepancyOnly,
  setFilterDiscrepancyOnly,
  drawerItemSearch,
  setDrawerItemSearch,
  formatVND,
}) => {
  const navigate = useNavigate();

  // Filtered items in Drawer
  const filteredDrawerItems = useMemo(() => {
    if (!audit?.items) return [];
    return audit.items.filter((item) => {
      if (filterDiscrepancyOnly && item.diffBoxes === 0) return false;
      if (drawerItemSearch.trim()) {
        const q = drawerItemSearch.trim().toLowerCase();
        const matchName = item.productName.toLowerCase().includes(q);
        const matchSku = item.productSku.toLowerCase().includes(q);
        const matchLot = item.lotNumber.toLowerCase().includes(q);
        const matchLoc = (item.locationCode || '').toLowerCase().includes(q);
        if (!matchName && !matchSku && !matchLot && !matchLoc) return false;
      }
      return true;
    });
  }, [audit, filterDiscrepancyOnly, drawerItemSearch]);

  // Drawer items stats
  const drawerStats = useMemo(() => {
    const items = audit?.items || [];
    const totalCount = items.length;
    const matchCount = items.filter((i) => i.diffBoxes === 0).length;
    const diffCount = items.filter((i) => i.diffBoxes !== 0).length;
    const totalLossVal = items.reduce((acc, i) => acc + (i.diffValue < 0 ? Math.abs(i.diffValue) : 0), 0);
    return { totalCount, matchCount, diffCount, totalLossVal };
  }, [audit]);

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={
        <div className="flex items-center justify-between gap-3 pr-2">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono font-black text-brand text-base">
                {audit?.code}
              </span>
              {audit && (
                <span
                  className={`px-2 py-0.5 rounded text-xs font-bold ${
                    audit.status === 'in_progress'
                      ? 'bg-brand-light text-brand'
                      : audit.status === 'completed'
                      ? 'bg-bg-neutral text-brand border border-border-divider'
                      : 'bg-neutral-100 text-text-muted'
                  }`}
                >
                  {audit.status === 'in_progress'
                    ? 'Đang đếm'
                    : audit.status === 'completed'
                    ? 'Đã hoàn tất'
                    : 'Nháp'}
                </span>
              )}
            </div>
            <div className="text-xs font-semibold text-text-secondary mt-0.5">
              {audit?.title}
            </div>
          </div>

          {audit?.accuracyRatePercent !== undefined && (
            <span className="px-2 py-1 rounded bg-bg-neutral text-text-main border border-border-divider text-xs font-bold font-mono">
              Khớp: {audit.accuracyRatePercent}%
            </span>
          )}
        </div>
      }
      width={740}
      footer={
        <div className="flex items-center justify-between py-1">
          <div className="text-xs text-text-muted">
            {audit?.warehouseName} • Phụ trách: {audit?.managerName}
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="md" onClick={onClose}>
              Đóng
            </Button>
            {audit?.discrepancyLinesCount !== undefined && audit.discrepancyLinesCount > 0 && (
              <Button
                variant="primary"
                size="md"
                onClick={() => {
                  onClose();
                  navigate('/adjustments');
                  message.info('Đang chuyển đến module Duyệt Điều Chỉnh Tồn Kho để xử lý hao hụt...');
                }}
                leftIcon={<AuditOutlined />}
                className="font-bold shadow-sm"
              >
                Lập Phiếu Điều Chỉnh ({audit.discrepancyLinesCount} dòng lệch)
              </Button>
            )}
          </div>
        </div>
      }
    >
      {audit && (
        <div className="space-y-4">
          {/* Banner status */}
          {audit.discrepancyLinesCount !== undefined && audit.discrepancyLinesCount > 0 && (
            <div className="rounded-xl border border-status-error/30 bg-status-error/5 p-3.5 space-y-1 text-xs">
              <div className="font-bold text-status-error flex items-center gap-1.5">
                <WarningOutlined />
                Phát hiện {audit.discrepancyLinesCount} dòng gạch có chênh lệch giữa sổ sách và thực tế đếm
              </div>
              <p className="text-text-secondary leading-relaxed text-[11px]">
                Tổng giá trị chênh lệch: <strong className="font-mono text-status-error">{formatVND(audit.totalDiffValue || 0)}</strong>. Store Owner có thể xem đối soát chi tiết từng dòng bên dưới để phê duyệt phương án hạch toán hao hụt.
              </p>
            </div>
          )}

          {/* Subtabs */}
          <Tabs
            activeKey={drawerTab}
            onChange={setDrawerTab}
            items={[
              {
                key: 'items_reconciliation',
                label: (
                  <span className="flex items-center gap-1.5">
                    <AuditOutlined /> 1. Bảng Đối Chiếu Gạch
                  </span>
                ),
              },
              {
                key: 'settings_scope',
                label: (
                  <span className="flex items-center gap-1.5">
                    <SafetyCertificateOutlined /> 2. Thiết Lập & Nhân Sự
                  </span>
                ),
              },
              {
                key: 'discrepancy_analysis',
                label: (
                  <span className="flex items-center gap-1.5">
                    <WarningOutlined /> 3. Phân Tích Chênh Lệch
                  </span>
                ),
              },
              {
                key: 'progress_log',
                label: (
                  <span className="flex items-center gap-1.5">
                    <ClockCircleOutlined /> 4. Tiến Độ Kiểm Đếm
                  </span>
                ),
              },
            ]}
          />

          {/* TAB 1: RECONCILIATION TABLE */}
          {drawerTab === 'items_reconciliation' && (
            <div className="space-y-3.5 text-xs">
              {/* Summary Strip inside Drawer */}
              <div className="grid grid-cols-4 gap-2 p-2.5 rounded-xl bg-bg-neutral/40 border border-border-divider text-center">
                <div>
                  <span className="text-[10px] text-text-muted block">Tổng dòng kiểm:</span>
                  <strong className="font-mono text-sm text-text-main">{drawerStats.totalCount} dòng</strong>
                </div>
                <div>
                  <span className="text-[10px] text-text-muted block">Khớp 100%:</span>
                  <strong className="font-mono text-sm text-brand">{drawerStats.matchCount} dòng</strong>
                </div>
                <div>
                  <span className="text-[10px] text-text-muted block">Lệch tồn:</span>
                  <strong className="font-mono text-sm text-status-error">{drawerStats.diffCount} dòng</strong>
                </div>
                <div>
                  <span className="text-[10px] text-text-muted block">Tổn thất ròng:</span>
                  <strong className="font-mono text-xs text-status-error truncate block">
                    {formatVND(drawerStats.totalLossVal)}
                  </strong>
                </div>
              </div>

              {/* Search & Filter inside Drawer */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-2">
                <div className="w-full sm:w-64">
                  <Input
                    placeholder="Tìm SKU, tên gạch, mã lô, vị trí..."
                    value={drawerItemSearch}
                    onChange={(e) => setDrawerItemSearch(e.target.value)}
                    className="h-8! text-xs"
                  />
                </div>
                <Checkbox
                  checked={filterDiscrepancyOnly}
                  onChange={(e) => setFilterDiscrepancyOnly(e.target.checked)}
                  className="font-semibold text-status-error text-[11px] shrink-0"
                >
                  Chỉ xem dòng chênh lệch ({drawerStats.diffCount})
                </Checkbox>
              </div>

              {filteredDrawerItems.length === 0 ? (
                <EmptyState
                  variant="simple"
                  description="Không có mặt hàng gạch nào khớp với điều kiện lọc"
                  className="py-8"
                />
              ) : (
                <div className="space-y-3">
                  {filteredDrawerItems.map((item: StocktakeItem) => (
                    <div
                      key={item.id}
                      className="p-3.5 rounded-xl border border-border-divider bg-white space-y-2.5 shadow-2xs"
                    >
                      <div className="flex justify-between items-start gap-2">
                        <div>
                          <span className="font-bold text-text-main text-sm">{item.productName}</span>
                          <div className="text-text-muted font-mono text-[11px]">
                            SKU: {item.productSku} • Vị trí: <strong className="text-brand">{item.locationCode || 'K1-01'}</strong>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          {item.diffBoxes === 0 ? (
                            <span className="inline-flex items-center gap-1 text-text-main font-semibold bg-bg-neutral px-2.5 py-1 rounded text-[11px] border border-border-divider">
                              <CheckCircleOutlined className="text-brand" /> Khớp 100%
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-status-error font-bold bg-status-error/10 px-2.5 py-1 rounded text-[11px] border border-status-error/20">
                              <WarningOutlined /> Lệch {item.diffBoxes > 0 ? '+' : ''}{item.diffBoxes} hộp ({formatVND(item.diffValue)})
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Technical Specs */}
                      <div className="grid grid-cols-4 gap-2 p-2 bg-bg-neutral/40 rounded-lg text-[11px]">
                        <div>
                          <span className="text-text-muted block text-[10px]">Mã lô:</span>
                          <span className="font-mono font-bold text-brand">{item.lotNumber}</span>
                        </div>
                        <div>
                          <span className="text-text-muted block text-[10px]">Tone màu:</span>
                          <span className="font-semibold text-text-main">{item.colorTone || 'B08'}</span>
                        </div>
                        <div>
                          <span className="text-text-muted block text-[10px]">Cỡ Calibre:</span>
                          <span className="font-mono font-bold text-text-main">{item.calibre || 'C2'}</span>
                        </div>
                        <div>
                          <span className="text-text-muted block text-[10px]">Quy cách:</span>
                          <span className="text-text-secondary">{item.sqmPerBox || 1.44} m²/hộp</span>
                        </div>
                      </div>

                      {/* Tally comparison */}
                      <div className="grid grid-cols-4 gap-2 text-center p-2 rounded bg-neutral-50 text-[11px] border border-border-divider/50">
                        <div>
                          <span className="text-text-muted block text-[10px]">Tồn sổ sách:</span>
                          <strong className="font-mono text-sm text-brand">{item.bookBoxes}</strong> hộp
                          <span className="block text-[10px] text-text-muted">
                            ({Math.round(item.bookBoxes * (item.sqmPerBox || 1.44) * 100) / 100} m²)
                          </span>
                        </div>
                        <div>
                          <span className="text-text-muted block text-[10px]">Lần 1 (Tổ 1 đếm):</span>
                          <strong className="font-mono text-sm text-text-main">
                            {item.count1Boxes !== undefined ? `${item.count1Boxes} hộp` : 'Chưa đếm'}
                          </strong>
                        </div>
                        <div>
                          <span className="text-text-muted block text-[10px]">Lần 2 (Tổ 2 đếm):</span>
                          <strong className="font-mono text-sm text-text-main">
                            {item.count2Boxes !== undefined ? `${item.count2Boxes} hộp` : 'Chưa đếm'}
                          </strong>
                        </div>
                        <div>
                          <span className="text-text-muted block text-[10px]">Chốt thực tế:</span>
                          <strong className="font-mono text-sm text-text-main">{item.finalActualBoxes}</strong> hộp
                          <span className="block text-[10px] text-text-muted">
                            ({Math.round(item.finalActualBoxes * (item.sqmPerBox || 1.44) * 100) / 100} m²)
                          </span>
                        </div>
                      </div>

                      {/* Financial & Variance details */}
                      <div className="grid grid-cols-3 gap-2 p-2 bg-bg-neutral/40 rounded-lg text-[11px] border border-border-divider/50">
                        <div>
                          <span className="text-text-muted block text-[10px]">Đơn giá vốn:</span>
                          <span className="font-mono text-text-main">{formatVND(item.costPrice)}/hộp</span>
                        </div>
                        <div>
                          <span className="text-text-muted block text-[10px]">Chênh lệch:</span>
                          <span className={`font-mono font-bold ${item.diffBoxes === 0 ? 'text-brand' : 'text-status-error'}`}>
                            {item.diffBoxes > 0 ? `+${item.diffBoxes}` : item.diffBoxes} hộp ({item.diffSqm > 0 ? `+${item.diffSqm}` : item.diffSqm} m²)
                          </span>
                        </div>
                        <div className="text-right">
                          <span className="text-text-muted block text-[10px]">Trị giá ảnh hưởng:</span>
                          <span className={`font-mono font-bold ${item.diffValue < 0 ? 'text-status-error' : item.diffValue > 0 ? 'text-brand' : 'text-text-main'}`}>
                            {formatVND(item.diffValue)}
                          </span>
                        </div>
                      </div>

                      {item.defectReason && (
                        <div className="text-[11px] p-2 bg-status-error/5 rounded border border-status-error/20 text-status-error flex justify-between items-center gap-2">
                          <span><strong>Nguyên nhân xác định:</strong> {item.defectReason}</span>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              onClose();
                              navigate('/adjustments');
                            }}
                            className="text-status-error hover:bg-status-error/10 text-xs font-semibold shrink-0 h-6! px-2!"
                          >
                            Xử lý điều chỉnh →
                          </Button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: SETTINGS & SCOPE */}
          {drawerTab === 'settings_scope' && (
            <div className="space-y-3.5 text-xs">
              <div className="p-4 bg-bg-neutral/40 rounded-xl border border-border-divider space-y-3">
                <span className="font-bold text-text-main text-xs uppercase tracking-wider block">
                  Thông Tin Phạm Vi & Pháp Lý Kiểm Kê
                </span>
                <div className="grid grid-cols-2 gap-3.5">
                  <div>
                    <span className="text-text-muted block text-[11px]">Kho kiểm kê:</span>
                    <p className="font-bold text-text-main text-sm">{audit.warehouseName}</p>
                  </div>
                  <div>
                    <span className="text-text-muted block text-[11px]">Phạm vi mặt bằng:</span>
                    <p className="font-semibold text-text-main">{audit.scope}</p>
                  </div>
                  <div>
                    <span className="text-text-muted block text-[11px]">Thời điểm Cut-off giao dịch:</span>
                    <p className="font-mono font-bold text-brand">{audit.cutOffTime}</p>
                  </div>
                  <div>
                    <span className="text-text-muted block text-[11px]">Khóa giao dịch xuất nhập:</span>
                    <p className="font-semibold text-text-main">
                      {audit.lockTransactions ? 'Đã khóa toàn bộ chứng từ phát sinh' : 'Không khóa giao dịch'}
                    </p>
                  </div>
                </div>
              </div>

              <div className="p-4 bg-white rounded-xl border border-border-divider space-y-3 shadow-2xs">
                <span className="font-bold text-text-main text-xs uppercase tracking-wider block">
                  Thành Phần Ban Kiểm Kê & Phân Công Trách Nhiệm
                </span>
                <div className="space-y-2 text-text-secondary">
                  <div className="flex justify-between items-center py-1 border-b border-border-divider/50">
                    <span className="text-text-muted">Trưởng ban kiểm kê:</span>
                    <strong className="text-text-main">{audit.managerName}</strong>
                  </div>
                  <div className="flex justify-between items-center py-1 border-b border-border-divider/50">
                    <span className="text-text-muted">Tổ đếm 1 & Tổ đếm 2:</span>
                    <span className="text-text-main font-medium">{audit.participants.join(', ')}</span>
                  </div>
                  <div className="flex justify-between items-center py-1 border-b border-border-divider/50">
                    <span className="text-text-muted">Giám sát chất lượng & KCS:</span>
                    <span className="text-text-main font-medium">Vũ Nam (KCS Kho Tổng)</span>
                  </div>
                  <div className="flex justify-between items-center py-1">
                    <span className="text-text-muted">Đại diện kế toán kho:</span>
                    <span className="text-text-main font-medium">Nguyễn Thu Hà (Kế toán kho)</span>
                  </div>
                </div>
              </div>

              <div className="p-3.5 bg-brand-light/30 rounded-xl border border-border-brand/40 space-y-1.5">
                <div className="flex items-center gap-1.5 font-bold text-brand text-xs">
                  <SafetyCertificateOutlined /> Quy Trình Đếm Mù (Blind Count) & Chống Gian Lận
                </div>
                <p className="text-[11px] text-text-secondary leading-relaxed">
                  Nhân viên hiện trường chỉ nhận phiếu liệt kê danh mục vị trí kệ và mã sản phẩm mà không biết trước số lượng sổ sách. Việc đếm chéo 2 vòng độc lập đảm bảo tính khách quan tuyệt đối theo chuẩn ERP ngành Vật Liệu Xây Dựng.
                </p>
              </div>
            </div>
          )}

          {/* TAB 3: DISCREPANCY ANALYSIS */}
          {drawerTab === 'discrepancy_analysis' && (
            <div className="space-y-3.5 text-xs">
              <div className="p-4 bg-white rounded-xl border border-border-divider space-y-3 shadow-2xs">
                <span className="font-bold text-text-main text-sm flex items-center gap-1.5">
                  <AuditOutlined className="text-brand" /> Đánh Giá Hao Hụt & Dung Sai Định Mức
                </span>

                <div className="space-y-2 text-xs">
                  <div className="flex justify-between items-center">
                    <span className="text-text-secondary">Độ chuẩn xác sổ sách đạt được:</span>
                    <strong className="font-mono text-brand text-sm">{audit.accuracyRatePercent || 98.6}%</strong>
                  </div>

                  <div className="flex justify-between items-center">
                    <span className="text-text-secondary">Dung sai định mức cho phép ngành gạch:</span>
                    <span className="font-mono text-text-muted text-xs font-semibold">≤ 1.50%</span>
                  </div>

                  <div className="flex justify-between items-center">
                    <span className="text-text-secondary">Tổng số dòng gạch có chênh lệch:</span>
                    <strong className="text-status-error font-mono">{audit.discrepancyLinesCount || 0} dòng</strong>
                  </div>

                  <div className="flex justify-between items-center border-t border-border-divider pt-2">
                    <span className="font-bold text-brand">Tổng giá trị tổn thất ròng:</span>
                    <strong className="font-mono text-status-error text-base">{formatVND(audit.totalDiffValue || 0)}</strong>
                  </div>
                </div>
              </div>

              {/* Discrepancy Items List Table in Tab 3 */}
              {audit.items && audit.items.filter((i) => i.diffBoxes !== 0).length > 0 && (
                <div className="p-3.5 rounded-xl border border-border-divider bg-white space-y-2.5 shadow-2xs">
                  <span className="font-bold text-text-main text-xs uppercase tracking-wider block">
                    Danh Sách Các Dòng Lệch Tồn Thực Tế ({audit.items.filter((i) => i.diffBoxes !== 0).length} dòng)
                  </span>
                  <div className="space-y-2">
                    {audit.items
                      .filter((i) => i.diffBoxes !== 0)
                      .map((disc) => (
                        <div
                          key={disc.id}
                          className="p-2.5 rounded-lg border border-border-divider bg-bg-neutral/30 flex justify-between items-center text-xs"
                        >
                          <div>
                            <div className="font-bold text-text-main">{disc.productName}</div>
                            <div className="text-[11px] text-text-muted font-mono">
                              SKU: {disc.productSku} • Lô: {disc.lotNumber} • Vị trí: {disc.locationCode || 'K1-01'}
                            </div>
                            {disc.defectReason && (
                              <div className="text-[10px] text-status-error mt-0.5 font-medium">
                                {disc.defectReason}
                              </div>
                            )}
                          </div>
                          <div className="text-right shrink-0">
                            <span className="font-mono font-bold text-status-error block">
                              {disc.diffBoxes > 0 ? `+${disc.diffBoxes}` : disc.diffBoxes} hộp ({formatVND(disc.diffValue)})
                            </span>
                            <span className="text-[10px] text-text-muted font-mono block">
                              {disc.diffSqm > 0 ? `+${disc.diffSqm}` : disc.diffSqm} m²
                            </span>
                          </div>
                        </div>
                      ))}
                  </div>
                </div>
              )}

              <div className="p-3.5 rounded-xl border border-border-divider bg-bg-neutral/40 space-y-2">
                <span className="font-bold text-text-main block">Phân Rã Nguyên Nhân Chênh Lệch</span>
                <div className="space-y-1.5 text-[11px] text-text-secondary">
                  <div className="flex justify-between">
                    <span>• Nứt mẻ góc khi xe nâng xếp chồng pallet:</span>
                    <strong className="text-text-main font-mono">60%</strong>
                  </div>
                  <div className="flex justify-between">
                    <span>• Ẩm ướt chân tường rạn men lưu kho:</span>
                    <strong className="text-text-main font-mono">25%</strong>
                  </div>
                  <div className="flex justify-between">
                    <span>• Sai lệch kiểm đếm bốc hàng giao bán lẻ:</span>
                    <strong className="text-text-main font-mono">15%</strong>
                  </div>
                </div>
              </div>

              <div className="p-3.5 rounded-xl border border-border-divider bg-white space-y-2">
                <span className="font-bold text-text-main block">Phương Án Hạch Toán & Phê Duyệt</span>
                <p className="text-[11px] text-text-secondary leading-relaxed">
                  Tổn thất nằm trong ngưỡng kiểm soát định mức gạch men lưu kho. Đủ điều kiện lập phiếu điều chỉnh hạch toán vào tài khoản Hao hụt định mức kho (TK 632) theo chính sách Store Owner.
                </p>
                {audit.discrepancyLinesCount !== undefined && audit.discrepancyLinesCount > 0 && (
                  <div className="pt-1">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        onClose();
                        navigate('/adjustments');
                      }}
                      leftIcon={<AuditOutlined />}
                      className="text-xs font-semibold"
                    >
                      Chuyển sang module Điều Chỉnh Tồn Kho
                    </Button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 4: PROGRESS LOG */}
          {drawerTab === 'progress_log' && (
            <div className="space-y-3.5 text-xs">
              <div className="p-4 rounded-xl border border-border-divider bg-white space-y-4 shadow-2xs">
                <div className="flex items-start gap-3">
                  <span className="w-6 h-6 rounded-full bg-brand text-white flex items-center justify-center font-bold text-xs shrink-0">
                    1
                  </span>
                  <div>
                    <span className="font-bold text-text-main">Ban hành quyết định & Khóa cut-off giao dịch</span>
                    <p className="text-text-muted text-[11px]">{audit.code} • Khóa chứng từ lúc {audit.cutOffTime}</p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <span className={`w-6 h-6 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${
                    audit.status !== 'draft' ? 'bg-brand text-white' : 'bg-bg-neutral text-text-muted'
                  }`}>
                    2
                  </span>
                  <div>
                    <span className="font-bold text-text-main">Đếm mù đợt 1 & Đợt 2 chéo độc lập</span>
                    <p className="text-text-muted text-[11px]">Bắt đầu: {audit.countStartDate} • Các tổ đếm không thấy số tồn sổ sách</p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <span className={`w-6 h-6 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${
                    audit.status === 'completed' || (audit.items && audit.items.length > 0)
                      ? 'bg-brand text-white'
                      : 'bg-bg-neutral text-text-muted'
                  }`}>
                    3
                  </span>
                  <div>
                    <span className="font-bold text-text-main">Đối soát số liệu & KCS phúc tra chênh lệch</span>
                    <p className="text-text-muted text-[11px]">So khớp kết quả giữa 2 tổ đếm và xác định nguyên nhân vỡ mẻ góc</p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <span className={`w-6 h-6 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${
                    audit.status === 'completed' ? 'bg-brand text-white' : 'bg-bg-neutral text-text-muted'
                  }`}>
                    4
                  </span>
                  <div>
                    <span className="font-bold text-text-main">Store Owner chốt số & Ban hành phiếu điều chỉnh</span>
                    <p className="text-text-muted text-[11px]">
                      {audit.status === 'completed'
                        ? `Đã hoàn tất đối soát & sinh phiếu điều chỉnh kho ${audit.adjustmentCode || ''}`
                        : 'Chờ Store Owner phê duyệt phương án hạch toán'}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </Drawer>
  );
});

StocktakeReconciliationDrawer.displayName = 'StocktakeReconciliationDrawer';

