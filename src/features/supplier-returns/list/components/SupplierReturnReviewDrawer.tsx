import React, { useState, useEffect } from 'react';
import {
  AuditOutlined,
  CameraOutlined,
  CheckCircleOutlined,
  DollarOutlined,
  PictureOutlined,
  SafetyCertificateOutlined,
  ShopOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import { Button, Checkbox, Drawer, Input, Select, Tabs } from '@shared/ui';
import type { SupplierReturnOrder, DefectType } from '@features/supplier-returns/types';

interface SupplierReturnReviewDrawerProps {
  canApprove: boolean;
  open: boolean;
  onClose: () => void;
  drawerReturn: SupplierReturnOrder | null;
  onApprove: (
    orderId: string,
    compensation: 'debt_deduction' | 'exchange' | 'refund',
    notes: string,
    applyPenalty: boolean,
    approvedQtys: Record<string, number>,
  ) => void;
  onOpenReject: (order: SupplierReturnOrder) => void;
  onViewEvidenceModal: (order: SupplierReturnOrder, photoIdx: number) => void;
  renderDefectTag: (defectType?: DefectType, severity?: 'critical' | 'major' | 'minor') => React.ReactNode;
  formatVND: (num: number) => string;
}

export const SupplierReturnReviewDrawer: React.FC<SupplierReturnReviewDrawerProps> = React.memo(
  ({
    canApprove,
    open,
    onClose,
    drawerReturn,
    onApprove,
    onOpenReject,
    onViewEvidenceModal,
    renderDefectTag,
    formatVND,
  }) => {
    const [drawerTab, setDrawerTab] = useState('overview');
    const [compensationChoice, setCompensationChoice] = useState<'debt_deduction' | 'exchange' | 'refund'>('debt_deduction');
    const [applyPenalty, setApplyPenalty] = useState(false);
    const [drawerNotes, setDrawerNotes] = useState('');
    const [drawerApprovedQtys, setDrawerApprovedQtys] = useState<Record<string, number>>({});

    useEffect(() => {
      if (drawerReturn) {
        setDrawerTab('overview');
        setCompensationChoice(
          drawerReturn.compensationType || (drawerReturn.supplierDefectRate90d > 2.0 ? 'debt_deduction' : 'exchange'),
        );
        setApplyPenalty(drawerReturn.supplierDefectRate90d > 2.0);
        setDrawerNotes(drawerReturn.approvalNotes || drawerReturn.notes || '');

        const initialQtys: Record<string, number> = {};
        drawerReturn.items.forEach((i) => {
          initialQtys[i.id] = i.approvedQty !== undefined ? i.approvedQty : i.requestedQty;
        });
        setDrawerApprovedQtys(initialQtys);
      }
    }, [drawerReturn]);

    if (!drawerReturn) return null;

    const handleConfirmApproval = () => {
      if (!canApprove) return;
      onApprove(drawerReturn.id, compensationChoice, drawerNotes, applyPenalty, drawerApprovedQtys);
    };

    return (
      <Drawer
        open={open}
        onClose={onClose}
        title={
          <div className="flex items-center justify-between gap-3 pr-2">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono font-black text-brand text-base">
                  {drawerReturn.code}
                </span>
                <span
                  className={`px-2 py-0.5 rounded text-xs font-semibold ${
                    drawerReturn.status === 'pending'
                      ? 'bg-brand-light text-brand border border-border-brand/30'
                      : drawerReturn.status === 'approved'
                      ? 'bg-brand-light text-brand border border-border-brand/30'
                      : 'bg-status-error/10 text-status-error border border-status-error/30'
                  }`}
                >
                  {drawerReturn.status === 'pending'
                    ? 'Chờ duyệt'
                    : drawerReturn.status === 'approved'
                    ? 'Đã duyệt'
                    : 'Đã từ chối'}
                </span>
              </div>
              <div className="text-xs font-semibold text-text-secondary mt-0.5">
                {drawerReturn.supplierName}
              </div>
            </div>
            {drawerReturn.supplierDefectRate90d > 2.0 && (
              <span className="px-2 py-1 rounded bg-status-error/15 text-status-error border border-status-error/30 text-xs font-bold flex items-center gap-1">
                <WarningOutlined /> Tỉ lệ lỗi 90d: {drawerReturn.supplierDefectRate90d}% (Vượt chuẩn)
              </span>
            )}
          </div>
        }
        width={680}
        footer={
          canApprove && drawerReturn.status === 'pending' ? (
            <div className="flex items-center justify-between py-1">
              <Button
                variant="danger-outline"
                size="md"
                onClick={() => onOpenReject(drawerReturn)}
              >
                Từ chối yêu cầu
              </Button>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="md" onClick={onClose}>
                  Đóng
                </Button>
                <Button
                  variant="primary"
                  size="md"
                  onClick={handleConfirmApproval}
                  leftIcon={<CheckCircleOutlined />}
                  className="font-bold shadow-sm"
                >
                  Phê duyệt xuất trả ({formatVND(drawerReturn.returnTotalValue)})
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex justify-between items-center py-1">
              <Button
                variant="outline"
                size="md"
                to={`/supplier-returns/${drawerReturn.id}`}
                className="text-xs"
              >
                Mở trang chi tiết
              </Button>
              <Button variant="outline" size="md" onClick={onClose}>
                Đóng
              </Button>
            </div>
          )
        }
      >
        <div className="space-y-4">
          {/* Defect Warning Box if supplier error > 2% */}
          {drawerReturn.supplierDefectRate90d > 2.0 && (
            <div className="rounded-xl border border-status-error/30 bg-status-error/5 p-3.5 space-y-1 text-xs">
              <div className="font-bold text-status-error flex items-center gap-1.5">
                <WarningOutlined />
                Cảnh báo tỷ lệ lỗi nhà cung cấp vượt ngưỡng hợp đồng
              </div>
              <p className="text-text-secondary leading-relaxed text-[11px]">
                Tỷ lệ lỗi 90 ngày của {drawerReturn.supplierName} hiện tại là {drawerReturn.supplierDefectRate90d}%, vượt mức cho phép 2.0%. Theo phụ lục HĐ đại lý số PL-CL-2026, Store Owner có quyền áp dụng mức phạt 5% trên tổng giá trị lô hàng xuất trả.
              </p>
            </div>
          )}

          {/* Drawer Subtabs */}
          <Tabs
            activeKey={drawerTab}
            onChange={setDrawerTab}
            items={[
              {
                key: 'overview',
                label: (
                  <span className="flex items-center gap-1.5">
                    <ShopOutlined /> 1. Lô Hàng & Kho Lưu
                  </span>
                ),
              },
              {
                key: 'kcs_evidence',
                label: (
                  <span className="flex items-center gap-1.5">
                    <SafetyCertificateOutlined /> 2. Giám Định KCS & Ảnh Lỗi
                  </span>
                ),
              },
              {
                key: 'financial',
                label: (
                  <span className="flex items-center gap-1.5">
                    <DollarOutlined /> 3. Đối Soát & Công Nợ
                  </span>
                ),
              },
              {
                key: 'audit_log',
                label: (
                  <span className="flex items-center gap-1.5">
                    <AuditOutlined /> 4. Nhật Ký Xử Lý
                  </span>
                ),
              },
            ]}
          />

          {/* TAB 1: OVERVIEW & TILE SPECS */}
          {drawerTab === 'overview' && (
            <div className="space-y-4 text-xs">
              {/* General Info Grid */}
              <div className="grid grid-cols-2 gap-3 p-3.5 bg-bg-neutral/40 rounded-xl border border-border-divider">
                <div>
                  <span className="text-text-muted">Kho lưu trữ:</span>
                  <p className="font-semibold text-text-main text-sm">{drawerReturn.warehouseName || 'Kho Đông Anh'}</p>
                  <p className="text-[11px] text-text-secondary">{drawerReturn.warehouseZone || 'Khu Cách Ly Kiểm Định'}</p>
                </div>
                <div>
                  <span className="text-text-muted">Biên bản giám định:</span>
                  <p className="font-mono font-bold text-brand text-sm">{drawerReturn.kcsReportCode || 'BBKĐ-2026-0042'}</p>
                  <p className="text-[11px] text-text-secondary">Chuyên viên: {drawerReturn.kcsInspector || 'Lê Văn Thắng (KCS)'}</p>
                </div>
                <div>
                  <span className="text-text-muted">Ngày lập phiếu:</span>
                  <p className="font-semibold text-text-main">{drawerReturn.createdAt}</p>
                </div>
                <div>
                  <span className="text-text-muted">Số lần hoàn trả trước đó:</span>
                  <p className="font-semibold text-text-main">{drawerReturn.previousReturnsCount} lần trong 12 tháng qua</p>
                </div>
              </div>

              {/* Items Table */}
              <div>
                <h4 className="font-bold text-text-main mb-2 flex items-center justify-between">
                  <span>Danh sách sản phẩm gạch đề xuất xuất trả ({drawerReturn.items.length}):</span>
                  <span className="text-text-muted font-normal text-[11px]">Đơn vị: Hộp / m²</span>
                </h4>
                <div className="space-y-3">
                  {drawerReturn.items.map((item) => (
                    <div
                      key={item.id}
                      className="p-3.5 rounded-xl border border-border-divider bg-white space-y-2.5 shadow-2xs"
                    >
                      <div className="flex justify-between items-start gap-2">
                        <div>
                          <span className="font-bold text-text-main text-sm">{item.productName}</span>
                          <div className="text-text-muted font-mono text-[11px]">SKU: {item.productSku}</div>
                        </div>
                        <span className="font-mono font-bold text-status-error text-sm">
                          {formatVND(item.totalItemValue || item.unitPrice * item.requestedQty)}
                        </span>
                      </div>

                      {/* Ceramic tile technical specs strip */}
                      <div className="grid grid-cols-4 gap-2 p-2 bg-bg-neutral/40 rounded-lg text-[11px]">
                        <div>
                          <span className="text-text-muted block">Mã lô:</span>
                          <span className="font-mono font-bold text-brand">{item.lotNumber}</span>
                        </div>
                        <div>
                          <span className="text-text-muted block">Tone màu:</span>
                          <span className="font-semibold text-text-main">{item.colorTone || 'T02'}</span>
                        </div>
                        <div>
                          <span className="text-text-muted block">Cỡ Calibre:</span>
                          <span className="font-mono font-bold text-text-main">{item.calibre || 'C2'}</span>
                        </div>
                        <div>
                          <span className="text-text-muted block">Pallet lưu:</span>
                          <span className="font-mono text-text-secondary">{item.palletNo || 'PL-01'}</span>
                        </div>
                      </div>

                      {/* Quantity details */}
                      <div className="flex items-center justify-between text-xs pt-1 border-t border-border-divider/50">
                        <div className="flex items-center gap-3">
                          <span>
                            Số hộp đề xuất: <strong>{item.requestedQty} hộp</strong>
                          </span>
                          {item.totalSqm && (
                            <span className="text-text-muted">
                              ({item.totalSqm.toFixed(1)} m² &bull; hệ số {item.sqmPerBox || 1.44} m²/hộp)
                            </span>
                          )}
                        </div>
                        <div className="text-text-muted">
                          Đơn giá: <span className="font-mono text-text-main">{formatVND(item.unitPrice)}</span>/hộp
                        </div>
                      </div>

                      {/* Editable approved quantity if pending */}
                      {canApprove && drawerReturn.status === 'pending' && (
                        <div className="flex items-center justify-between p-2 rounded bg-brand-light/40 border border-brand/20">
                          <span className="font-semibold text-brand">Số lượng hộp duyệt hoàn trả:</span>
                          <div className="w-28">
                            <Input
                              type="number"
                              min={1}
                              max={item.requestedQty}
                              value={drawerApprovedQtys[item.id] ?? item.requestedQty}
                              onChange={(e) => {
                                const val = parseInt(e.target.value, 10);
                                setDrawerApprovedQtys((prev) => ({
                                  ...prev,
                                  [item.id]: isNaN(val) ? 0 : val,
                                }));
                              }}
                              className="h-8! text-right font-bold"
                            />
                          </div>
                        </div>
                      )}

                      {/* Reason & Defect */}
                      <div className="text-[11px] p-2 bg-red-50/50 rounded border border-red-100 space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-status-error">Lý do KCS:</span>
                          {renderDefectTag(item.defectType, item.defectSeverity)}
                        </div>
                        <p className="text-text-secondary">{item.reason}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: KCS EVIDENCE PHOTOS */}
          {drawerTab === 'kcs_evidence' && (
            <div className="space-y-4 text-xs">
              <div className="p-3 bg-brand-light/30 rounded-xl border border-border-brand space-y-1">
                <div className="flex items-center gap-1.5 font-bold text-brand">
                  <AuditOutlined /> Hồ Sơ Giám Định Kiểm Kê Ban KCS
                </div>
                <p className="text-text-secondary">
                  Biên bản số <strong className="font-mono text-brand">{drawerReturn.kcsReportCode}</strong> do chuyên viên KCS kiểm định trực tiếp theo bộ tiêu chuẩn độ phẳng TCVN 7745 &amp; ISO 10545.
                </p>
              </div>

              <div className="space-y-3">
                <h4 className="font-bold text-text-main flex items-center justify-between">
                  <span>Ảnh chụp hiện trường &amp; đo đạc khuyết tật ({drawerReturn.evidencePhotos?.length || 3}):</span>
                  <span className="text-text-muted font-normal text-[11px]">Click ảnh để phóng to</span>
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {(drawerReturn.evidencePhotos || [
                    {
                      id: 'ev-demo-1',
                      title: 'Mẻ góc sứt vát cạnh',
                      description: 'Sứt góc 3-5mm do xô lệch pallet',
                      defectSeverity: 'critical' as const,
                      tag: 'Mẻ cạnh',
                    },
                    {
                      id: 'ev-demo-2',
                      title: 'Độ cong vênh tâm',
                      description: 'Độ võng mặt gạch đo bằng dưỡng căn lá > 1.8mm',
                      defectSeverity: 'critical' as const,
                      tag: 'Cong vênh',
                    },
                    {
                      id: 'ev-demo-3',
                      title: 'Rạn men nung chân chim',
                      description: 'Rạn nứt men do sốc nhiệt làm nứt xương gạch',
                      defectSeverity: 'major' as const,
                      tag: 'Rạn men',
                    },
                  ]).map((photo, idx) => (
                    <div
                      key={photo.id}
                      onClick={() => onViewEvidenceModal(drawerReturn, idx)}
                      className="cursor-pointer group p-3 rounded-xl border border-border-divider bg-white hover:border-brand hover:shadow-md transition-all flex flex-col justify-between"
                    >
                      <div>
                        <div className="h-28 rounded-lg bg-bg-neutral flex flex-col items-center justify-center p-2 text-center group-hover:bg-brand-light/30 transition-colors">
                          <PictureOutlined className="text-3xl text-brand mb-1.5" />
                          <span className="text-[10px] text-text-muted font-mono">IMG-KCS-00{idx + 1}.JPG</span>
                        </div>
                        <div className="mt-2.5">
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-text-main text-xs">{photo.title}</span>
                            <span className="text-[10px] px-1.5 py-0.2 bg-red-100 text-status-error rounded font-semibold">
                              {photo.tag}
                            </span>
                          </div>
                          <p className="mt-1 text-[11px] text-text-muted line-clamp-2">{photo.description}</p>
                        </div>
                      </div>

                      <div className="mt-2 pt-2 border-t border-border-divider/50 flex items-center justify-between text-[11px] text-brand font-medium">
                        <span>Xem chi tiết</span>
                        <CameraOutlined />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="p-3 rounded-lg border border-border-divider bg-bg-neutral/30 space-y-1">
                <span className="font-semibold text-text-main">Kết luận thẩm định chất lượng:</span>
                <p className="text-text-secondary leading-relaxed">
                  Khuyết tật phát sinh từ công đoạn nung và đóng gói xếp pallet tại nhà máy của {drawerReturn.supplierName}, không có dấu hiệu hư hỏng do bảo quản tại kho đại lý. Đủ căn cứ pháp lý để yêu cầu bồi hoàn 100% chi phí.
                </p>
              </div>
            </div>
          )}

          {/* TAB 3: FINANCIAL SETTLEMENT & DEBT DEDUCTION */}
          {drawerTab === 'financial' && (
            <div className="space-y-4 text-xs">
              {/* Balance Sheet Calculation Card */}
              <div className="p-4 rounded-xl border border-border-divider bg-white space-y-3 shadow-xs">
                <div className="font-bold text-text-main text-sm flex items-center justify-between border-b border-border-divider pb-2">
                  <span className="flex items-center gap-1.5">
                    <DollarOutlined className="text-brand" /> Sổ Đối Soát Tài Chính Với Nhà Cung Cấp
                  </span>
                  <span className="text-text-muted text-xs font-normal">Đơn vị: VNĐ</span>
                </div>

                <div className="space-y-2 text-xs">
                  <div className="flex justify-between text-text-secondary">
                    <span>Dư nợ phải trả hiện hành với {drawerReturn.supplierName}:</span>
                    <span className="font-mono font-bold text-text-main">
                      {formatVND(drawerReturn.supplierTotalDebt || 1250000000)}
                    </span>
                  </div>

                  <div className="flex justify-between text-status-error font-semibold">
                    <span>Giá trị hàng gạch xuất trả giảm trừ (-):</span>
                    <span className="font-mono font-bold">-{formatVND(drawerReturn.returnTotalValue)}</span>
                  </div>

                  {applyPenalty && (
                    <div className="flex justify-between text-status-error font-semibold bg-status-error/10 p-2 rounded border border-status-error/30">
                      <span>Chế tài phạt 5% do tỷ lệ lỗi &gt; 2.0% (+):</span>
                      <span className="font-mono font-bold">
                        +{formatVND(Math.round(drawerReturn.returnTotalValue * 0.05))}
                      </span>
                    </div>
                  )}

                  <div className="pt-2 border-t border-border-divider flex justify-between items-baseline">
                    <div>
                      <span className="font-bold text-brand text-sm">Dư nợ NCC còn lại sau đối soát:</span>
                      <p className="text-[10px] text-text-muted">Cập nhật tự động vào sổ cái kế toán sau khi Store Owner duyệt</p>
                    </div>
                    <span className="font-mono font-black text-brand text-base">
                      {formatVND(
                        (drawerReturn.supplierTotalDebt || 1250000000) -
                          drawerReturn.returnTotalValue -
                          (applyPenalty ? Math.round(drawerReturn.returnTotalValue * 0.05) : 0),
                      )}
                    </span>
                  </div>
                </div>
              </div>

              {/* Compensation Mode Selector */}
              {canApprove && drawerReturn.status === 'pending' && (
                <div className="space-y-3 p-3.5 rounded-xl border border-brand/30 bg-brand-light/20">
                  <label className="block font-bold text-brand text-sm">
                    Lựa chọn hình thức xử lý bồi thường:
                  </label>

                  <Select
                    value={compensationChoice}
                    onChange={(v) => setCompensationChoice(v as 'debt_deduction' | 'exchange' | 'refund')}
                    options={[
                      {
                        value: 'debt_deduction',
                        label: 'Trừ thẳng vào công nợ phải trả NCC đối soát kỳ này (Khuyến nghị)',
                      },
                      {
                        value: 'exchange',
                        label: 'Yêu cầu nhà máy giao bù lô hàng mới đúng chuẩn Tone & Calibre',
                      },
                      {
                        value: 'refund',
                        label: 'Yêu cầu nhà máy hoàn tiền chuyển khoản vào tài khoản công ty',
                      },
                    ]}
                    className="w-full"
                  />

                  {drawerReturn.supplierDefectRate90d > 2.0 && (
                    <div className="pt-2">
                      <Checkbox
                        checked={applyPenalty}
                        onChange={(e) => setApplyPenalty(e.target.checked)}
                        className="font-bold text-status-error"
                      >
                        Áp dụng phạt hợp đồng 5% giá trị hàng lỗi ({formatVND(Math.round(drawerReturn.returnTotalValue * 0.05))})
                      </Checkbox>
                    </div>
                  )}

                  <div>
                    <label className="block font-semibold text-text-main mb-1">
                      Ghi chú chỉ đạo Store Owner:
                    </label>
                    <Input.TextArea
                      value={drawerNotes}
                      onChange={(e) => setDrawerNotes(e.target.value)}
                      placeholder="VD: Cấn trừ vào đợt thanh toán ủy nhiệm chi ngày 25/10/2026..."
                      rows={2}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 4: AUDIT LOG & TIMELINE */}
          {drawerTab === 'audit_log' && (
            <div className="space-y-3 text-xs">
              <div className="p-3.5 rounded-xl border border-border-divider bg-white space-y-4">
                <div className="flex items-start gap-3">
                  <span className="w-6 h-6 rounded-full bg-brand-light text-brand flex items-center justify-center font-bold text-xs shrink-0">
                    1
                  </span>
                  <div>
                    <span className="font-bold text-text-main">Tiếp nhận &amp; Bốc dỡ hàng tại kho</span>
                    <p className="text-text-muted text-[11px]">06/10/2026 08:30 &bull; Thủ kho phát hiện dấu hiệu mẻ vát cạnh pallet</p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <span className="w-6 h-6 rounded-full bg-brand-light text-brand flex items-center justify-center font-bold text-xs shrink-0">
                    2
                  </span>
                  <div>
                    <span className="font-bold text-text-main">Ban KCS lập biên bản kiểm định hiện trường</span>
                    <p className="text-text-muted text-[11px]">{drawerReturn.createdAt} &bull; Chuyên viên {drawerReturn.kcsInspector} ký lập biên bản số {drawerReturn.kcsReportCode}</p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <span className="w-6 h-6 rounded-full bg-brand-light text-brand flex items-center justify-center font-bold text-xs shrink-0">
                    3
                  </span>
                  <div>
                    <span className="font-bold text-text-main">Gửi khiếu nại tới Nhà máy &amp; Chuyển vào Khu Cách Ly</span>
                    <p className="text-text-muted text-[11px]">Hàng hóa lưu tạm tại {drawerReturn.warehouseZone || 'Khu Cách Ly Ô K2'} chờ xuất trả</p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${
                      drawerReturn.status === 'approved'
                        ? 'bg-brand text-white'
                        : drawerReturn.status === 'rejected'
                        ? 'bg-status-error text-white'
                        : 'bg-brand-light text-brand border border-border-brand/30'
                    }`}
                  >
                    4
                  </span>
                  <div>
                    <span className="font-bold text-text-main">Phê duyệt của Store Owner</span>
                    <p className="text-text-muted text-[11px]">
                      {drawerReturn.status === 'pending'
                        ? 'Đang chờ Store Owner phê duyệt phương thức bồi hoàn tài chính'
                        : drawerReturn.status === 'approved'
                        ? `Đã phê duyệt hình thức ${drawerReturn.compensationType === 'debt_deduction' ? 'Cấn trừ công nợ' : 'Đổi lô mới'}`
                        : `Đã từ chối: ${drawerReturn.rejectionReason}`}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </Drawer>
    );
  },
);

SupplierReturnReviewDrawer.displayName = 'SupplierReturnReviewDrawer';

