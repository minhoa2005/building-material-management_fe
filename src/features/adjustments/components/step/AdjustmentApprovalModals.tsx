import React, { useState } from 'react';
import {
  ArrowLeftOutlined,
  ArrowRightOutlined,
  AuditOutlined,
  CameraOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  CloseOutlined,
  FilePdfOutlined,
  PrinterOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons';
import { Button, Dialog, Input, Select, Table, message } from '@shared/ui';
import type { AdjustmentItem, StockAdjustment } from '@features/adjustments/types';
import { type AccountingAccount, type EvidencePhoto, formatVND } from '../types';

export interface QuickApproveModalProps {
  open: boolean;
  onClose: () => void;
  adjustment: StockAdjustment | null;
  onConfirm: (adjustment: StockAdjustment, account: AccountingAccount, notes: string) => void;
}

export const QuickApproveModal: React.FC<QuickApproveModalProps> = ({
  open,
  onClose,
  adjustment,
  onConfirm,
}) => {
  const [account, setAccount] = useState<AccountingAccount>('Hao hụt định mức');
  const [notes, setNotes] = useState('');

  if (!adjustment) return null;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={
        <span className="flex items-center gap-2">
          <ThunderboltOutlined className="text-brand" />
          Duyệt nhanh phiếu điều chỉnh tồn kho
        </span>
      }
      width={480}
      footer={
        <div className="flex justify-end gap-2 pt-2 border-t border-border-divider">
          <Button variant="outline" size="sm" onClick={onClose} leftIcon={<CloseOutlined />}>
            Huỷ
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => {
              onConfirm(adjustment, account, notes);
            }}
            leftIcon={<CheckCircleOutlined />}
          >
            Xác nhận duyệt
          </Button>
        </div>
      }
    >
      <div className="space-y-3 py-2 text-xs">
        <p className="text-text-secondary">
          Bạn đang phê duyệt phiếu <strong className="font-mono text-brand">{adjustment.code}</strong> với tác động tài chính{' '}
          <strong className="text-status-error font-mono">{formatVND(adjustment.totalImpactValue)}</strong> ({adjustment.totalImpactSqm} m²).
        </p>

        <div>
          <label className="block font-semibold text-text-main mb-1">
            Tài khoản hạch toán chi phí <span className="text-status-error">*</span>:
          </label>
          <Select
            value={account}
            onChange={(v) => setAccount(v as AccountingAccount)}
            options={[
              { value: 'Hao hụt định mức', label: 'Hao hụt định mức kho (vỡ vụn tự nhiên ≤ 1.5%)' },
              { value: 'Mất mát', label: 'Mất mát tài sản (tạm treo TK 1388)' },
              { value: 'Hư hỏng', label: 'Hư hỏng nứt vỡ do bốc dỡ kho' },
              { value: 'Sai lệch nhập liệu', label: 'Sai lệch nhập liệu kiểm đếm' },
            ]}
            className="w-full"
          />
        </div>

        <div>
          <label className="block font-semibold text-text-main mb-1">Ghi chú (tuỳ chọn):</label>
          <Input.TextArea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Ghi chú phê duyệt..."
            rows={2}
          />
        </div>
      </div>
    </Dialog>
  );
};

export interface RejectModalProps {
  open: boolean;
  onClose: () => void;
  adjustment: StockAdjustment | null;
  onConfirm: (adjustment: StockAdjustment, reason: string) => void;
}

export const RejectModal: React.FC<RejectModalProps> = ({
  open,
  onClose,
  adjustment,
  onConfirm,
}) => {
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState('');

  if (!adjustment) return null;

  const handleClose = () => {
    setReason('');
    setReasonError('');
    onClose();
  };

  const handleConfirm = () => {
    if (!reason.trim()) {
      setReasonError('Vui lòng nhập lý do từ chối phiếu điều chỉnh');
      message.error('Vui lòng nhập lý do từ chối phiếu điều chỉnh!');
      return;
    }
    setReasonError('');
    onConfirm(adjustment, reason.trim());
    setReason('');
  };

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      title={
        <span className="flex items-center gap-2">
          <CloseCircleOutlined className="text-status-error" />
          Từ chối yêu cầu điều chỉnh tồn kho
        </span>
      }
      width={480}
      footer={
        <div className="flex justify-end gap-2 pt-2 border-t border-border-divider">
          <Button variant="outline" size="sm" onClick={handleClose} leftIcon={<CloseOutlined />}>
            Huỷ
          </Button>
          <Button variant="danger" size="sm" onClick={handleConfirm} leftIcon={<CloseCircleOutlined />}>
            Xác nhận từ chối
          </Button>
        </div>
      }
    >
      <div className="space-y-3 py-2 text-xs">
        <p className="text-text-secondary">
          Từ chối phiếu <strong className="font-mono text-brand">{adjustment.code}</strong> sẽ giữ nguyên số dư tồn kho sổ sách và yêu cầu thủ kho kiểm tra lại hiện trường.
        </p>

        <div>
          <label className="block font-semibold text-text-main mb-1">
            Lý do từ chối <span className="text-status-error">*</span>:
          </label>
          <Input.TextArea
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              if (reasonError && e.target.value.trim()) {
                setReasonError('');
              }
            }}
            status={reasonError ? 'error' : undefined}
            placeholder="VD: Số lượng hao hụt vượt dung sai, yêu cầu kiểm đếm lại pallet tầng 2..."
            rows={3}
          />
          {reasonError && (
            <span className="text-status-error text-xs mt-1 block">
              {reasonError}
            </span>
          )}
        </div>
      </div>
    </Dialog>
  );
};

export interface BatchApproveModalProps {
  open: boolean;
  onClose: () => void;
  selectedCount: number;
  onConfirm: (account: AccountingAccount, notes: string) => void;
}

export const BatchApproveModal: React.FC<BatchApproveModalProps> = ({
  open,
  onClose,
  selectedCount,
  onConfirm,
}) => {
  const [account, setAccount] = useState<AccountingAccount>('Hao hụt định mức');
  const [notes, setNotes] = useState('');

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={
        <span className="flex items-center gap-2">
          <AuditOutlined className="text-brand" />
          Duyệt đồng loạt {selectedCount} phiếu điều chỉnh
        </span>
      }
      width={500}
      footer={
        <div className="flex justify-end gap-2 pt-2 border-t border-border-divider">
          <Button variant="outline" size="sm" onClick={onClose} leftIcon={<CloseOutlined />}>
            Huỷ
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => onConfirm(account, notes)}
            leftIcon={<CheckCircleOutlined />}
          >
            Xác nhận duyệt đồng loạt
          </Button>
        </div>
      }
    >
      <div className="space-y-3 py-2 text-xs">
        <div className="rounded-xl border border-border-divider bg-bg-neutral/40 p-3 space-y-1">
          <div className="font-bold text-xs text-brand flex items-center gap-1.5">
            <AuditOutlined /> Xác nhận phê duyệt {selectedCount} phiếu điều chỉnh
          </div>
          <p className="text-[11px] text-text-secondary leading-relaxed">
            Toàn bộ các phiếu được chọn sẽ chuyển sang trạng thái Đã áp dụng, trừ tồn kho và hạch toán vào tài khoản chi phí đã chọn.
          </p>
        </div>

        <div>
          <label className="block font-semibold text-text-main mb-1">
            Phân bổ vào tài khoản chi phí <span className="text-status-error">*</span>:
          </label>
          <Select
            value={account}
            onChange={(v) => setAccount(v as AccountingAccount)}
            options={[
              { value: 'Hao hụt định mức', label: 'Hao hụt định mức (Tỷ lệ cho phép ≤ 1.5%)' },
              { value: 'Hư hỏng', label: 'Hư hỏng nứt vỡ trong lưu kho và bốc dỡ' },
              { value: 'Mất mát', label: 'Mất mát hàng hoá kho' },
              { value: 'Sai lệch nhập liệu', label: 'Sai lệch nhập liệu ban đầu' },
            ]}
            className="w-full"
          />
        </div>

        <div>
          <label className="block font-semibold text-text-main mb-1">Ghi chú đợt duyệt:</label>
          <Input.TextArea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="VD: Duyệt cân đối sau đợt kiểm kê định kỳ tháng 10..."
            rows={2}
          />
        </div>
      </div>
    </Dialog>
  );
};

export interface PrintAdjustmentModalProps {
  open: boolean;
  onClose: () => void;
  adjustment: StockAdjustment | null;
}

export const PrintAdjustmentModal: React.FC<PrintAdjustmentModalProps> = ({
  open,
  onClose,
  adjustment,
}) => {
  if (!adjustment) return null;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={
        <span className="flex items-center gap-2">
          <PrinterOutlined className="text-brand" />
          Mẫu in Biên Bản Điều Chỉnh Tồn Kho & Xử Lý Hao Hụt
        </span>
      }
      width={780}
      footer={
        <div className="flex justify-between items-center pt-2 border-t border-border-divider">
          <span className="text-[11px] text-text-muted">
            Định dạng chuẩn A4 - In trực tiếp hoặc xuất PDF
          </span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={onClose} leftIcon={<CloseOutlined />}>
              Đóng
            </Button>
            <Button
              variant="outline"
              size="sm"
              leftIcon={<FilePdfOutlined />}
              onClick={() => message.info('Đang kết xuất tệp PDF biên bản điều chỉnh...')}
            >
              Xuất PDF
            </Button>
            <Button
              variant="primary"
              size="sm"
              leftIcon={<PrinterOutlined />}
              onClick={() => {
                window.print();
              }}
            >
              In biên bản ngay
            </Button>
          </div>
        </div>
      }
    >
      <div className="p-6 bg-white border border-border-divider rounded-xl space-y-5 text-xs text-text-main max-h-[75vh] overflow-y-auto">
        {/* Header Document */}
        <div className="flex justify-between items-start pb-4 border-b border-border-divider">
          <div>
            <div className="font-bold text-sm tracking-wide text-brand uppercase">
              CÔNG TY CỔ PHẦN GẠCH MEN & VLXD CERATILE
            </div>
            <div className="text-[11px] text-text-muted mt-0.5">
              Hệ thống Quản lý Kho Thông minh (Ceratile WMS)
            </div>
            <div className="text-[11px] text-text-secondary mt-0.5">
              Kho: {adjustment.warehouseName} ({adjustment.warehouseZone || 'Toàn kho'})
            </div>
          </div>
          <div className="text-right">
            <div className="font-bold font-mono text-sm text-brand">{adjustment.code}</div>
            <div className="text-[11px] text-text-muted mt-0.5">Ngày lập: {adjustment.createdAt}</div>
            <div className="text-[11px] text-text-muted">Căn cứ: {adjustment.sourceDoc}</div>
          </div>
        </div>

        {/* Title */}
        <div className="text-center space-y-1 py-1">
          <h2 className="text-base font-black uppercase text-brand">
            BIÊN BẢN ĐIỀU CHỈNH TỒN KHO & XỬ LÝ HAO HỤT
          </h2>
          <p className="text-[11px] text-text-muted italic">
            (Kèm theo Biên bản kiểm kê / Giám định hàng hóa số {adjustment.sourceDoc})
          </p>
        </div>

        {/* Context Info Table */}
        <div className="grid grid-cols-2 gap-4 p-3 bg-bg-neutral/40 rounded-lg border border-border-divider text-xs">
          <div>
            <div><strong>Người đề xuất:</strong> {adjustment.createdBy || 'Thủ kho phụ trách'}</div>
            <div className="mt-1"><strong>Bộ phận:</strong> {adjustment.department || 'Ban Quản trị Kho'}</div>
            <div className="mt-1"><strong>Lý do chung:</strong> {adjustment.notes || 'Cân đối thẻ kho'}</div>
          </div>
          <div>
            <div><strong>Trạng thái:</strong> {adjustment.status === 'applied' ? 'Đã phê duyệt ghi sổ' : 'Chờ Store Owner phê duyệt'}</div>
            <div className="mt-1"><strong>Tài khoản chi phí:</strong> {adjustment.accountingAccount || 'Chờ chỉ định'}</div>
            <div className="mt-1"><strong>Tổng trị giá lệch:</strong> <span className="font-mono font-bold text-status-error">{formatVND(adjustment.totalImpactValue)}</span></div>
          </div>
        </div>

        {/* Items Table */}
        <div className="space-y-2">
          <span className="font-bold text-xs uppercase text-text-main block">
            BẢNG KÊ CHI TIẾT DÒNG GẠCH ĐIỀU CHỈNH:
          </span>
          <Table<AdjustmentItem>
            columns={[
              {
                title: 'STT',
                key: 'index',
                width: 45,
                render: (_, __, idx) => <span className="text-center font-mono block">{idx + 1}</span>,
              },
              {
                title: 'Mã & Tên Gạch',
                key: 'prod',
                render: (_, item) => (
                  <div>
                    <div className="font-bold text-xs">{item.productName}</div>
                    <div className="text-[10px] text-text-muted font-mono">SKU: {item.productSku}</div>
                  </div>
                ),
              },
              {
                title: 'Lô / Tone / Cal',
                key: 'lotTone',
                width: 110,
                render: (_, item) => (
                  <div className="text-[11px] font-mono">
                    <div>Lô: {item.lotNumber}</div>
                    <div>T:{item.colorTone} / C:{item.calibre}</div>
                  </div>
                ),
              },
              {
                title: 'Vị trí kệ',
                dataIndex: 'locationCode',
                key: 'locationCode',
                width: 85,
                render: (loc) => <span className="font-mono text-xs">{loc || '-'}</span>,
              },
              {
                title: 'Sổ sách',
                dataIndex: 'bookQty',
                key: 'bookQty',
                width: 75,
                render: (v) => <span className="font-mono text-xs">{v} hộp</span>,
              },
              {
                title: 'Thực tế',
                dataIndex: 'actualQty',
                key: 'actualQty',
                width: 75,
                render: (v) => <span className="font-mono text-xs font-bold text-brand">{v} hộp</span>,
              },
              {
                title: 'Chênh lệch',
                dataIndex: 'diffQty',
                key: 'diffQty',
                width: 90,
                render: (v, item) => (
                  <div className="text-xs font-mono font-bold">
                    <span className={v < 0 ? 'text-status-error' : 'text-brand'}>
                      {v > 0 ? `+${v}` : v} hộp
                    </span>
                    <div className="text-[10px] font-normal text-text-muted">
                      ({item.diffSqm} m²)
                    </div>
                  </div>
                ),
              },
              {
                title: 'Thành tiền',
                dataIndex: 'impactValue',
                key: 'impactValue',
                width: 105,
                render: (val) => (
                  <span className={`font-mono text-xs font-bold ${val < 0 ? 'text-status-error' : 'text-brand'}`}>
                    {formatVND(val)}
                  </span>
                ),
              },
            ]}
            dataSource={adjustment.items || []}
            rowKey="id"
            pagination={false}
            size="small"
          />
        </div>

        {/* Accounting Entry */}
        <div className="p-3 rounded-lg border border-border-divider/70 bg-bg-neutral/30 space-y-1">
          <span className="font-bold text-text-main text-xs uppercase block">Định Khoản Sổ Cái:</span>
          <div className="flex justify-between font-mono text-xs">
            <span>Nợ TK 632 / 811 (Chi phí hao hụt hàng tồn kho):</span>
            <span className="font-bold text-status-error">{formatVND(Math.abs(adjustment.totalImpactValue))}</span>
          </div>
          <div className="flex justify-between font-mono text-xs">
            <span>Có TK 1561 (Giảm giá vốn kho gạch ốp lát):</span>
            <span className="font-bold text-status-error">{formatVND(Math.abs(adjustment.totalImpactValue))}</span>
          </div>
        </div>

        {/* Signature Block */}
        <div className="grid grid-cols-4 gap-4 text-center pt-6 pb-4">
          <div>
            <strong className="block text-xs uppercase text-text-main">Người Lập Biên Bản</strong>
            <span className="text-[10px] text-text-muted">(Ký & ghi rõ họ tên)</span>
            <div className="h-14" />
            <span className="text-xs font-semibold text-text-secondary">{adjustment.createdBy || 'Nguyễn Văn Hùng'}</span>
          </div>
          <div>
            <strong className="block text-xs uppercase text-text-main">Thủ Kho Phụ Trách</strong>
            <span className="text-[10px] text-text-muted">(Ký & ghi rõ họ tên)</span>
            <div className="h-14" />
            <span className="text-xs font-semibold text-text-secondary">Trần Tuấn Anh</span>
          </div>
          <div>
            <strong className="block text-xs uppercase text-text-main">Kế Toán Kho</strong>
            <span className="text-[10px] text-text-muted">(Ký & ghi rõ họ tên)</span>
            <div className="h-14" />
            <span className="text-xs font-semibold text-text-secondary">Lê Thị Mai</span>
          </div>
          <div>
            <strong className="block text-xs uppercase text-brand">Store Owner Phê Duyệt</strong>
            <span className="text-[10px] text-text-muted">(Ký duyệt & đóng dấu)</span>
            <div className="h-14" />
            <span className="text-xs font-bold text-brand">Chủ Cửa Hàng</span>
          </div>
        </div>
      </div>
    </Dialog>
  );
};

export interface EvidencePhotoModalProps {
  open: boolean;
  onClose: () => void;
  photos: EvidencePhoto[];
  slipCode: string;
}

export const EvidencePhotoModal: React.FC<EvidencePhotoModalProps> = ({
  open,
  onClose,
  photos,
  slipCode,
}) => {
  const [photoIndex, setPhotoIndex] = useState(0);

  if (!photos || photos.length === 0) return null;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={
        <span className="flex items-center gap-2">
          <CameraOutlined className="text-brand" />
          Ảnh chụp hiện trường biên bản - Phiếu {slipCode}
        </span>
      }
      width={560}
      footer={
        <div className="flex justify-between items-center pt-2 border-t border-border-divider">
          <span className="text-xs text-text-muted">
            Ảnh {photoIndex + 1} / {photos.length}
          </span>
          <div className="flex gap-2">
            {photos.length > 1 && (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={photoIndex === 0}
                  onClick={() => setPhotoIndex(photoIndex - 1)}
                  leftIcon={<ArrowLeftOutlined />}
                >
                  Ảnh trước
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={photoIndex === photos.length - 1}
                  onClick={() => setPhotoIndex(photoIndex + 1)}
                  rightIcon={<ArrowRightOutlined />}
                >
                  Ảnh kế tiếp
                </Button>
              </>
            )}
            <Button variant="outline" size="sm" onClick={onClose} leftIcon={<CloseOutlined />}>
              Đóng
            </Button>
          </div>
        </div>
      }
    >
      {photos[photoIndex] && (
        <div className="space-y-3 py-2 text-xs">
          <div className="h-64 bg-bg-neutral/70 rounded-xl border border-border-divider flex flex-col items-center justify-center p-4">
            <CameraOutlined className="text-4xl text-brand mb-2" />
            <div className="text-sm font-bold text-text-main text-center">
              {photos[photoIndex].title}
            </div>
            <div className="mt-1">
              <span className="bg-status-error/10 text-status-error text-xs font-semibold px-2 py-0.5 rounded">
                {photos[photoIndex].tag}
              </span>
            </div>
          </div>

          <div className="p-3 bg-white rounded-lg border border-border-divider text-xs space-y-1">
            <strong className="text-text-main">Mô tả chi tiết giám định:</strong>
            <p className="text-text-secondary leading-relaxed">
              {photos[photoIndex].description}
            </p>
          </div>
        </div>
      )}
    </Dialog>
  );
};

