import React, { useState } from 'react';
import {
  AccountBookOutlined,
  AppstoreOutlined,
  AuditOutlined,
  CameraOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  CloseOutlined,
  FileTextOutlined,
  PrinterOutlined,
} from '@ant-design/icons';
import { Button, Drawer, Input, Select, Table, Tabs } from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import type { AdjustmentItem, StockAdjustment } from '@features/adjustments/types';
import { type AccountingAccount, type EvidencePhoto, formatVND } from '../types';

export interface AdjustmentDetailDrawerProps {
  open: boolean;
  onClose: () => void;
  adjustment: StockAdjustment | null;
  onApprove: (adjustment: StockAdjustment, account: AccountingAccount, notes: string) => void;
  onReject: (adjustment: StockAdjustment) => void;
  onPrint: (adjustment: StockAdjustment) => void;
  onOpenPhotos: (photos: EvidencePhoto[], slipCode: string) => void;
  canApprove?: boolean;
}

export const AdjustmentDetailDrawer: React.FC<AdjustmentDetailDrawerProps> = ({
  open,
  onClose,
  adjustment,
  onApprove,
  onReject,
  onPrint,
  onOpenPhotos,
  canApprove = true,
}) => {
  const [tabMap, setTabMap] = useState<Record<string, string>>({});
  const [accountMap, setAccountMap] = useState<Record<string, AccountingAccount>>({});
  const [notesMap, setNotesMap] = useState<Record<string, string>>({});

  const adjId = adjustment?.id || '';
  const activeTab = tabMap[adjId] || 'items';
  const selectedAccount =
    accountMap[adjId] ||
    (adjustment?.accountingAccount as AccountingAccount) ||
    'Hao hụt định mức';
  const approvalNotes =
    notesMap[adjId] !== undefined ? notesMap[adjId] : adjustment?.approvalNotes || '';

  const drawerItemColumns: ColumnsType<AdjustmentItem> = [
    {
      title: 'Sản Phẩm & Lô Gạch',
      key: 'product',
      width: 210,
      render: (_, item) => (
        <div className="space-y-0.5">
          <div className="font-semibold text-text-main text-xs">{item.productName}</div>
          <div className="text-[11px] text-text-muted flex items-center gap-1.5">
            SKU: <span className="font-mono text-brand font-bold">{item.productSku}</span>
            • Lô: <span className="font-mono text-text-main font-semibold">{item.lotNumber}</span>
          </div>
          <div className="flex items-center gap-1 text-[10px]">
            {item.colorTone && (
              <span className="bg-brand-light text-brand px-1 rounded font-semibold">
                Tone: {item.colorTone}
              </span>
            )}
            {item.calibre && (
              <span className="bg-bg-neutral text-text-secondary px-1 rounded font-mono">
                Cal: {item.calibre}
              </span>
            )}
            {item.locationCode && (
              <span className="bg-bg-neutral text-brand px-1 rounded font-mono font-semibold">
                Kệ: {item.locationCode}
              </span>
            )}
          </div>
          {item.reason && (
            <div className="mt-1 text-[11px] text-status-error bg-status-error/5 p-1 rounded border border-status-error/20">
              Lý do: {item.reason}
            </div>
          )}
        </div>
      ),
    },
    {
      title: 'Tồn Sổ Sách',
      dataIndex: 'bookQty',
      key: 'bookQty',
      width: 105,
      render: (v, item) => (
        <div className="text-xs">
          <div className="font-mono font-semibold text-text-main">{v} hộp</div>
          <div className="text-[10px] text-text-muted">
            {Math.round(v * (item.sqmPerBox || 1.44) * 100) / 100} m²
          </div>
        </div>
      ),
    },
    {
      title: 'Thực Tế',
      dataIndex: 'actualQty',
      key: 'actualQty',
      width: 105,
      render: (v, item) => (
        <div className="text-xs">
          <div className="font-mono font-bold text-brand">{v} hộp</div>
          <div className="text-[10px] text-text-muted">
            {Math.round(v * (item.sqmPerBox || 1.44) * 100) / 100} m²
          </div>
        </div>
      ),
    },
    {
      title: 'Chênh Lệch',
      dataIndex: 'diffQty',
      key: 'diffQty',
      width: 110,
      render: (v, item) => {
        const diffSqm = item.diffSqm ?? Math.round(v * (item.sqmPerBox || 1.44) * 100) / 100;
        return (
          <div className="text-xs">
            <div className={`font-mono font-bold ${v < 0 ? 'text-status-error' : 'text-brand'}`}>
              {v > 0 ? `+${v}` : v} hộp
            </div>
            <div className="text-[10px] font-mono text-text-secondary">
              {diffSqm > 0 ? `+${diffSqm}` : diffSqm} m²
            </div>
          </div>
        );
      },
    },
    {
      title: 'Trị Giá',
      dataIndex: 'impactValue',
      key: 'impactValue',
      width: 125,
      render: (v) => (
        <div className={`font-mono font-bold text-xs ${v < 0 ? 'text-status-error' : 'text-brand'}`}>
          {formatVND(v)}
        </div>
      ),
    },
  ];

  if (!adjustment) return null;

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={
        <div className="flex items-center gap-2">
          <FileTextOutlined className="text-brand text-base" />
          <span className="font-mono text-base font-black text-brand">
            {adjustment.code}
          </span>
          <span
            className={`px-2 py-0.5 text-xs font-bold rounded ${
              adjustment.status === 'pending'
                ? 'bg-brand-light text-brand'
                : adjustment.status === 'applied' || adjustment.status === 'approved'
                ? 'bg-bg-neutral text-brand border border-border-divider'
                : 'bg-status-error/10 text-status-error'
            }`}
          >
            {adjustment.status === 'pending'
              ? 'Chờ duyệt'
              : adjustment.status === 'applied' || adjustment.status === 'approved'
              ? 'Đã áp dụng thẻ kho'
              : 'Từ chối'}
          </span>
        </div>
      }
      width={680}
      footer={
        canApprove && adjustment.status === 'pending' ? (
          <div className="flex items-center justify-between py-2 border-t border-border-divider">
            <Button
              variant="danger-outline"
              size="sm"
              onClick={() => onReject(adjustment)}
              leftIcon={<CloseCircleOutlined />}
            >
              Từ chối phiếu
            </Button>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => onPrint(adjustment)}
                leftIcon={<PrinterOutlined />}
              >
                In biên bản
              </Button>
              <Button variant="outline" size="sm" onClick={onClose} leftIcon={<CloseOutlined />}>
                Đóng
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => onApprove(adjustment, selectedAccount, approvalNotes)}
                leftIcon={<CheckCircleOutlined />}
                className="font-bold"
              >
                Duyệt & Cập nhật thẻ kho
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex justify-between items-center py-2 border-t border-border-divider">
            <Button
              variant="outline"
              size="sm"
              onClick={() => onPrint(adjustment)}
              leftIcon={<PrinterOutlined />}
            >
              In biên bản
            </Button>
            <Button variant="outline" size="sm" onClick={onClose} leftIcon={<CloseOutlined />}>
              Đóng
            </Button>
          </div>
        )
      }
    >
      <div className="space-y-4">
        {/* Context Summary Banner */}
        <div className="bg-bg-neutral/40 rounded-xl p-3 border border-border-divider space-y-2">
          <div className="flex items-start justify-between">
            <div>
              <div className="font-bold text-text-main text-sm">
                Kho: {adjustment.warehouseName}
              </div>
              <div className="text-xs text-text-secondary mt-0.5">
                Phân khu: <strong className="text-text-main">{adjustment.warehouseZone || 'Toàn kho'}</strong>
              </div>
              <div className="text-xs text-text-muted mt-0.5">
                Chứng từ nguồn: <strong className="font-mono text-brand">{adjustment.sourceDoc}</strong> • Ngày tạo: {adjustment.createdAt}
              </div>
              {adjustment.createdBy && (
                <div className="text-xs text-text-muted mt-0.5">
                  Người đề xuất: <strong className="text-text-main">{adjustment.createdBy}</strong>
                </div>
              )}
            </div>
            <div className="text-right">
              <div className="text-xs text-text-muted uppercase">Tác động tài chính ròng</div>
              <div className={`text-lg font-mono font-black ${adjustment.totalImpactValue < 0 ? 'text-status-error' : 'text-brand'}`}>
                {formatVND(adjustment.totalImpactValue)}
              </div>
              <div className="text-[11px] text-text-secondary font-mono">
                {adjustment.totalImpactSqm} m² ({adjustment.totalIncreaseQty - adjustment.totalDecreaseQty} hộp)
              </div>
            </div>
          </div>

          {adjustment.notes && (
            <div className="text-xs bg-white p-2 rounded border border-border-divider text-text-secondary">
              <strong>Ghi chú từ hiện trường:</strong> {adjustment.notes}
            </div>
          )}
        </div>

        {/* Drawer Tabs */}
        <Tabs
          activeKey={activeTab}
          onChange={(k) => setTabMap((prev) => ({ ...prev, [adjId]: k }))}
          items={[
            {
              key: 'items',
              label: (
                <span className="flex items-center gap-1.5">
                  <AppstoreOutlined /> Dòng gạch ({adjustment.items?.length || 0})
                </span>
              ),
            },
            {
              key: 'evidence',
              label: (
                <span className="flex items-center gap-1.5">
                  <CameraOutlined /> Ảnh hiện trường ({adjustment.evidencePhotos?.length || 0})
                </span>
              ),
            },
            {
              key: 'accounting',
              label: (
                <span className="flex items-center gap-1.5">
                  <AccountBookOutlined /> Định khoản kế toán
                </span>
              ),
            },
            {
              key: 'source',
              label: (
                <span className="flex items-center gap-1.5">
                  <FileTextOutlined /> Chứng từ nguồn
                </span>
              ),
            },
            {
              key: 'audit',
              label: (
                <span className="flex items-center gap-1.5">
                  <AuditOutlined /> Nhật ký phê duyệt
                </span>
              ),
            },
          ]}
        />

        {/* Tab 1: Items Table */}
        {activeTab === 'items' && (
          <div className="space-y-3">
            <Table<AdjustmentItem>
              columns={drawerItemColumns}
              dataSource={adjustment.items || []}
              rowKey="id"
              pagination={false}
            />
          </div>
        )}

        {/* Tab 2: Evidence Photos */}
        {activeTab === 'evidence' && (
          <div className="space-y-3 text-xs">
            {adjustment.evidencePhotos && adjustment.evidencePhotos.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {adjustment.evidencePhotos.map((photo, pIdx) => (
                  <div
                    key={photo.id || pIdx}
                    className="p-3 bg-white rounded-xl border border-border-divider space-y-2 hover:border-brand cursor-pointer transition-all"
                    onClick={() => onOpenPhotos(adjustment.evidencePhotos || [], adjustment.code)}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-text-main">{photo.title}</span>
                      <span className="bg-status-error/10 text-status-error text-[10px] font-semibold px-1.5 py-0.5 rounded">
                        {photo.tag}
                      </span>
                    </div>
                    <div className="h-32 bg-bg-neutral rounded-lg flex items-center justify-center border border-border-divider/50">
                      <div className="text-center text-text-muted">
                        <CameraOutlined className="text-2xl text-brand mb-1 block mx-auto" />
                        <span className="text-[11px]">Bấm để xem ảnh phóng to</span>
                      </div>
                    </div>
                    <p className="text-[11px] text-text-secondary leading-relaxed">
                      {photo.description}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-6 text-center text-text-muted bg-bg-neutral/40 rounded-xl border border-border-divider">
                Chưa có ảnh chụp biên bản hiện trường cho phiếu điều chỉnh này.
              </div>
            )}
          </div>
        )}

        {/* Tab 3: Accounting Entries */}
        {activeTab === 'accounting' && (
          <div className="space-y-4 text-xs">
            <div className="rounded-xl border border-border-brand/40 bg-brand-light/30 p-3.5 space-y-1">
              <div className="font-bold text-xs text-brand flex items-center gap-1.5">
                <AuditOutlined /> Quy tắc kế toán phân bổ chi phí tồn kho gạch
              </div>
              <p className="text-[11px] text-text-secondary leading-relaxed">
                Khi Store Owner duyệt phiếu, hệ thống tự động ghi sổ tài khoản chi phí tương ứng và giảm trực tiếp số dư giá trị hàng hoá gạch ốp lát trên Bảng cân đối thử.
              </p>
            </div>

            <div className="p-3.5 rounded-xl border border-border-divider bg-bg-neutral/40 space-y-2">
              <div className="font-bold text-text-main text-xs uppercase">
                Bút toán định khoản tự động dự kiến:
              </div>
              <div className="space-y-1 text-xs">
                <div className="flex justify-between p-2 rounded bg-white border border-border-divider/60">
                  <div>
                    <strong className="text-brand">Nợ TK 632 / 811</strong>: Chi phí hao hụt / Hỏng hàng tồn kho
                  </div>
                  <span className="font-mono font-bold text-status-error">
                    {formatVND(Math.abs(adjustment.totalImpactValue))}
                  </span>
                </div>
                <div className="flex justify-between p-2 rounded bg-white border border-border-divider/60">
                  <div>
                    <strong className="text-text-main">Có TK 1561</strong>: Giảm giá vốn hàng gạch ốp lát tại kho
                  </div>
                  <span className="font-mono font-bold text-status-error">
                    {formatVND(Math.abs(adjustment.totalImpactValue))}
                  </span>
                </div>
              </div>
            </div>

            {adjustment.status === 'pending' ? (
              <div className="space-y-3 p-3.5 rounded-xl border border-border-brand/30 bg-brand-light/20">
                <div>
                  <label className="block text-xs font-bold text-text-main mb-1">
                    Lựa chọn tài khoản chi phí hạch toán <span className="text-status-error">*</span>:
                  </label>
                  <Select
                    value={selectedAccount}
                    onChange={(v) =>
                      setAccountMap((prev) => ({ ...prev, [adjId]: v as AccountingAccount }))
                    }
                    options={[
                      {
                        value: 'Hao hụt định mức',
                        label: 'Hao hụt định mức (Vỡ vụn tự nhiên ≤ 1.5% - Ghi nhận TK 632 Giá vốn)',
                      },
                      {
                        value: 'Mất mát',
                        label: 'Mất mát tài sản kho (Thiếu hàng không rõ lý do - Tạm treo TK 1388 quy trách nhiệm)',
                      },
                      {
                        value: 'Hư hỏng',
                        label: 'Hư hỏng nứt vỡ bốc xếp/ẩm mốc (Ghi nhận TK 811 Chi phí khác)',
                      },
                      {
                        value: 'Sai lệch nhập liệu',
                        label: 'Sai lệch nhập liệu (Điều chỉnh trực tiếp giá trị tồn kho TK 1561)',
                      },
                    ]}
                    className="w-full"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-text-main mb-1">
                    Ghi chú quyết định của Store Owner:
                  </label>
                  <Input.TextArea
                    value={approvalNotes}
                    onChange={(e) =>
                      setNotesMap((prev) => ({ ...prev, [adjId]: e.target.value }))
                    }
                    placeholder="VD: Hao hụt nứt vỡ nằm trong tỷ lệ cho phép của quý..."
                    rows={2}
                  />
                </div>
              </div>
            ) : (
              <div className="p-3 bg-white rounded-xl border border-border-divider space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="text-text-muted">Tài khoản đã hạch toán:</span>
                  <strong className="text-brand font-semibold">{adjustment.accountingAccount || 'Chưa định khoản'}</strong>
                </div>
                {adjustment.approvedBy && (
                  <div className="flex justify-between">
                    <span className="text-text-muted">Người phê duyệt:</span>
                    <strong className="text-text-main">{adjustment.approvedBy} ({adjustment.approvalDate})</strong>
                  </div>
                )}
                {adjustment.approvalNotes && (
                  <div className="flex justify-between">
                    <span className="text-text-muted">Ghi chú duyệt:</span>
                    <span className="text-text-secondary">{adjustment.approvalNotes}</span>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Tab 4: Source Document */}
        {activeTab === 'source' && (
          <div className="space-y-3 text-xs">
            <div className="p-3.5 bg-bg-neutral/40 rounded-xl border border-border-divider space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-text-muted">Loại chứng từ nguồn:</span>
                <strong className="text-text-main">
                  {adjustment.sourceDocType === 'stocktake'
                    ? 'Đợt kiểm kê định kỳ'
                    : adjustment.sourceDocType === 'transfer_discrepancy'
                    ? 'Biên bản chênh lệch chuyển kho'
                    : adjustment.sourceDocType === 'defect_note'
                    ? 'Biên bản kiểm tra hàng lỗi'
                    : 'Biên bản điều chỉnh kiểm đếm'}
                </strong>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-text-muted">Mã chứng từ:</span>
                <span className="font-mono font-bold text-brand">{adjustment.sourceDoc}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-text-muted">Kho áp dụng:</span>
                <span className="font-semibold text-text-main">{adjustment.warehouseName}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-text-muted">Người khởi tạo:</span>
                <span className="text-text-main">{adjustment.createdBy || 'Thủ kho'}</span>
              </div>
            </div>

            <div className="p-3 rounded-lg border border-border-divider bg-white text-xs space-y-1">
              <div className="font-semibold text-text-main">Ghi nhận từ nhân sự kho:</div>
              <p className="text-text-secondary">
                {adjustment.notes || 'Không có ghi nhận bổ sung từ nhân viên lập biên bản.'}
              </p>
            </div>
          </div>
        )}

        {/* Tab 5: Audit Trail */}
        {activeTab === 'audit' && (
          <div className="space-y-3 text-xs">
            <div className="p-3 bg-white rounded-xl border border-border-divider space-y-2">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-brand" />
                <strong>Tạo yêu cầu điều chỉnh:</strong>
                <span className="text-text-muted">{adjustment.createdAt}</span>
              </div>
              <p className="text-text-secondary pl-4">
                Khởi tạo từ chứng từ nguồn {adjustment.sourceDoc} tại {adjustment.warehouseName} bởi {adjustment.createdBy || 'nhân viên kho'}.
              </p>
            </div>

            {adjustment.approvalDate && (
              <div className="p-3 bg-white rounded-xl border border-border-divider space-y-2">
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-brand" />
                  <strong>Đã phê duyệt & hạch toán thẻ kho:</strong>
                  <span className="text-text-muted">{adjustment.approvalDate}</span>
                </div>
                <p className="text-text-secondary pl-4">
                  Phê duyệt bởi: <strong>{adjustment.approvedBy}</strong> • Tài khoản: {adjustment.accountingAccount}
                </p>
              </div>
            )}

            {adjustment.rejectionReason && (
              <div className="p-3 bg-status-error/5 rounded-xl border border-status-error/20 space-y-2 text-status-error">
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-status-error" />
                  <strong>Đã từ chối phiếu điều chỉnh:</strong>
                </div>
                <p className="pl-4">
                  Lý do: <strong>{adjustment.rejectionReason}</strong>
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </Drawer>
  );
};

