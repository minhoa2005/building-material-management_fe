import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeftOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  ExclamationCircleOutlined,
} from '@ant-design/icons';
import { Button, Card, Dialog, Input, Select, Table, message } from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import { ownerStore } from '../ownerStore';
import type { AdjustmentItem, StockAdjustment } from '../ownerTypes';

export const AdjustmentDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [adjustment, setAdjustment] = useState<StockAdjustment | undefined>(() => {
    return id ? ownerStore.getAdjustmentById(id) : undefined;
  });

  const [approveModalOpen, setApproveModalOpen] = useState(false);
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [account, setAccount] = useState<StockAdjustment['accountingAccount']>('Hao hụt định mức');
  const [notes, setNotes] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');

  if (!adjustment) {
    return (
      <div className="p-8 text-center">
        <h2 className="text-lg font-bold text-text-main mb-2">Không tìm thấy yêu cầu điều chỉnh</h2>
        <Button variant="primary" onClick={() => navigate('/adjustments')}>
          Về danh sách điều chỉnh
        </Button>
      </div>
    );
  }

  const isPending = adjustment.status === 'pending';
  const isHighValue = Math.abs(adjustment.totalImpactValue) >= 5000000;

  const handleConfirmApprove = () => {
    if (!id || !account) return;
    ownerStore.approveAdjustment(id, account, notes);
    const updated = ownerStore.getAdjustmentById(id);
    setAdjustment(updated ? { ...updated } : undefined);
    setApproveModalOpen(false);
    message.success(
      `Đã phê duyệt và áp dụng điều chỉnh tồn kho ${adjustment.code}! Đã cập nhật thẻ kho.`,
    );
  };

  const handleConfirmReject = () => {
    if (!id) return;
    if (!rejectionReason.trim()) {
      message.error('Bắt buộc phải nhập lý do từ chối yêu cầu điều chỉnh!');
      return;
    }
    ownerStore.rejectAdjustment(id, rejectionReason.trim());
    const updated = ownerStore.getAdjustmentById(id);
    setAdjustment(updated ? { ...updated } : undefined);
    setRejectModalOpen(false);
    message.warning(`Đã từ chối phiếu điều chỉnh ${adjustment.code}. Tồn kho giữ nguyên.`);
  };

  const formatVND = (num: number) => {
    return new Intl.NumberFormat('vi-VN').format(num) + ' đ';
  };

  const columns: ColumnsType<AdjustmentItem> = [
    {
      title: 'Mã SP & Lô Gạch',
      key: 'product',
      render: (_, r) => (
        <div className="space-y-1">
          <span className="font-semibold text-text-main text-xs">{r.productName}</span>
          <div className="text-[11px] text-text-muted flex flex-wrap items-center gap-1.5">
            SKU: <strong className="font-mono text-brand">{r.productSku}</strong>
            &bull; Lô: <strong className="font-mono">{r.lotNumber}</strong>
            {r.colorTone && (
              <span className="bg-brand-light text-brand px-1.5 py-0.5 rounded font-semibold text-[10px]">
                Tone: {r.colorTone}
              </span>
            )}
            {r.calibre && (
              <span className="bg-bg-neutral text-text-secondary px-1.5 py-0.5 rounded font-mono text-[10px]">
                Calibre: {r.calibre}
              </span>
            )}
          </div>
          {r.locationCode && (
            <div className="text-[11px] text-text-secondary">
              Vị trí kệ: <span className="font-mono font-medium">{r.locationCode}</span>
            </div>
          )}
          {r.reason && (
            <div className="text-[11px] text-status-error bg-red-50 p-1.5 rounded border border-red-100">
              Lý do: {r.reason}
            </div>
          )}
        </div>
      ),
    },
    {
      title: 'Tồn Sổ Sách',
      dataIndex: 'bookQty',
      key: 'bookQty',
      width: 125,
      render: (v, r) => {
        const sqm = Math.round(v * (r.sqmPerBox || 1.44) * 100) / 100;
        return (
          <div className="text-xs">
            <span className="font-mono">{v} hộp</span>
            <div className="text-[10px] text-text-muted">({sqm} m²)</div>
          </div>
        );
      },
    },
    {
      title: 'Tồn Thực Tế (Kiểm Kê)',
      dataIndex: 'actualQty',
      key: 'actualQty',
      width: 135,
      render: (v, r) => {
        const sqm = Math.round(v * (r.sqmPerBox || 1.44) * 100) / 100;
        return (
          <div className="text-xs">
            <strong className="text-text-main font-mono">{v} hộp</strong>
            <div className="text-[10px] text-text-secondary">({sqm} m²)</div>
          </div>
        );
      },
    },
    {
      title: 'Chênh Lệch Điều Chỉnh',
      dataIndex: 'diffQty',
      key: 'diffQty',
      width: 140,
      render: (diff: number, r) => {
        const isNeg = diff < 0;
        const sqm = r.diffSqm ?? Math.round(diff * (r.sqmPerBox || 1.44) * 100) / 100;
        return (
          <div className="text-xs">
            <span className={`font-bold font-mono ${isNeg ? 'text-status-error' : 'text-status-success'}`}>
              {diff > 0 ? `+${diff}` : diff} hộp
            </span>
            <div className="text-[10px] text-text-muted">
              ({diff > 0 ? `+${sqm}` : sqm} m²)
            </div>
          </div>
        );
      },
    },
    {
      title: 'Giá Vốn Quy Chuẩn',
      dataIndex: 'costPrice',
      key: 'costPrice',
      width: 130,
      render: (p) => <span className="font-mono text-xs">{formatVND(p)}</span>,
    },
    {
      title: 'Giá Trị Ảnh Hưởng',
      dataIndex: 'impactValue',
      key: 'impactValue',
      width: 160,
      render: (val: number) => (
        <span className={`font-bold font-mono text-sm ${val < 0 ? 'text-status-error' : 'text-brand'}`}>
          {formatVND(val)}
        </span>
      ),
    },
    {
      title: 'Lịch Sử Lệch (90 ngày)',
      dataIndex: 'diffHistory90d',
      key: 'diffHistory90d',
      width: 140,
      render: (hist) => <span className="text-xs text-text-muted">{hist}</span>,
    },
  ];

  return (
    <div className="w-full max-w-full space-y-5 px-4 sm:px-6 py-4">
      {/* Top Bar */}
      <div className="flex items-center justify-between border-b border-border-divider/60 pb-3">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate('/adjustments')}
          leftIcon={<ArrowLeftOutlined />}
        >
          Quay lại danh sách điều chỉnh
        </Button>
        <span className="text-xs text-text-muted">Phê duyệt điều chỉnh tồn kho</span>
      </div>

      {/* Header Info */}
      <Card className="border-border-divider">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-base font-extrabold text-brand bg-brand-light px-2.5 py-0.5 rounded">
                {adjustment.code}
              </span>
              <span
                className={`px-2 py-0.5 text-xs font-semibold rounded ${
                  adjustment.status === 'pending'
                    ? 'bg-brand-light text-brand'
                    : 'bg-status-success/10 text-status-success'
                }`}
              >
                {adjustment.status === 'pending' ? 'Chờ Chủ cửa hàng duyệt' : 'Đã duyệt / Áp dụng'}
              </span>
            </div>
            <h1 className="mt-2 text-xl font-black text-text-main">
              Chi Tiết Điều Chỉnh Tồn Kho &bull; {adjustment.warehouseName}
            </h1>
            <p className="text-xs text-text-muted">
              Chứng từ nguồn: <strong className="text-brand font-mono">{adjustment.sourceDoc}</strong> &bull; Ngày tạo:{' '}
              {adjustment.createdAt}
            </p>
          </div>

          {isPending && (
            <div className="flex items-center gap-2">
              <Button
                variant="danger-outline"
                leftIcon={<CloseCircleOutlined />}
                onClick={() => setRejectModalOpen(true)}
              >
                Từ chối
              </Button>
              <Button
                variant="primary"
                leftIcon={<CheckCircleOutlined />}
                onClick={() => setApproveModalOpen(true)}
              >
                Duyệt điều chỉnh
              </Button>
            </div>
          )}
        </div>

        {/* THẺ TỔNG HỢP: TỔNG SL TĂNG, TỔNG SL GIẢM, TỔNG GIÁ TRỊ ẢNH HƯỞNG, TÁC ĐỘNG M2 */}
        <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-bg-neutral/40 p-3 rounded-xl border border-border-divider">
            <span className="text-[11px] text-text-muted block uppercase font-semibold">Tổng SL Tăng:</span>
            <span className="text-lg font-bold text-status-success font-mono">
              +{adjustment.totalIncreaseQty} hộp
            </span>
            <span className="block text-[11px] text-text-muted">Thừa hàng khi kiểm đếm</span>
          </div>

          <div className="bg-bg-neutral/40 p-3 rounded-xl border border-border-divider">
            <span className="text-[11px] text-text-muted block uppercase font-semibold">Tổng SL Giảm:</span>
            <span className="text-lg font-bold text-status-error font-mono">
              -{adjustment.totalDecreaseQty} hộp
            </span>
            <span className="block text-[11px] text-text-muted">Nứt vỡ, hao hụt lưu kho</span>
          </div>

          <div className="bg-bg-neutral/40 p-3 rounded-xl border border-border-divider">
            <span className="text-[11px] text-text-muted block uppercase font-semibold">Tác Động m² Ròng:</span>
            <span className="text-lg font-bold text-text-main font-mono">
              {adjustment.totalImpactSqm !== undefined ? (
                <span>{adjustment.totalImpactSqm > 0 ? `+${adjustment.totalImpactSqm}` : adjustment.totalImpactSqm} m²</span>
              ) : (
                <span>{Math.round((adjustment.totalIncreaseQty - adjustment.totalDecreaseQty) * 1.44 * 100) / 100} m²</span>
              )}
            </span>
            <span className="block text-[11px] text-text-muted">Quy đổi diện tích lát nền</span>
          </div>

          <div className="bg-bg-neutral/40 p-3 rounded-xl border border-border-divider">
            <span className="text-[11px] text-text-muted block font-semibold uppercase">
              Tác động tài chính ròng:
            </span>
            <span className="text-lg font-black text-status-error font-mono">
              {formatVND(adjustment.totalImpactValue)}
            </span>
            <span className="block text-[11px] text-text-muted">Chi phí phân bổ vào KQKD</span>
          </div>
        </div>

        {/* High value warning */}
        {isHighValue && isPending && (
          <div className="mt-3 bg-status-error/10 border border-status-error/20 rounded-xl p-3 text-xs flex items-center gap-2 text-status-error">
            <ExclamationCircleOutlined className="text-base flex-shrink-0" />
            <span>
              <strong>Cảnh báo hạn mức thẩm quyền:</strong> Giá trị chênh lệch vượt 5.000.000 đ. Yêu cầu kiểm tra kỹ biên bản kiểm kê vật lý trước khi duyệt.
            </span>
          </div>
        )}

        {adjustment.accountingAccount && (
          <div className="mt-3 text-xs text-text-secondary bg-white p-3 rounded-lg border border-border-divider flex flex-col sm:flex-row justify-between gap-1">
            <div>
              <span>Tài khoản hạch toán chi phí:</span>{' '}
              <strong className="text-brand font-semibold">{adjustment.accountingAccount}</strong>
            </div>
            {adjustment.approvedBy && (
              <div className="text-text-muted">
                Phê duyệt bởi: <strong className="text-text-main">{adjustment.approvedBy}</strong> ({adjustment.approvalDate})
              </div>
            )}
          </div>
        )}

        {adjustment.rejectionReason && (
          <div className="mt-3 text-xs text-status-error bg-red-50 p-3 rounded-lg border border-red-200">
            <strong>Lý do từ chối:</strong> {adjustment.rejectionReason}
          </div>
        )}
      </Card>

      {/* Bảng Dòng Điều Chỉnh */}
      <Card className="border-border-divider p-0 overflow-hidden">
        <div className="p-3 border-b border-border-divider flex justify-between items-center">
          <h2 className="text-sm font-bold uppercase text-text-main">
            Chi Tiết Từng Lô Hàng Điều Chỉnh
          </h2>
          <span className="text-xs text-text-muted">Cập nhật chính xác số dư từng vị trí kệ</span>
        </div>

        <Table<AdjustmentItem>
          columns={columns}
          dataSource={adjustment.items}
          rowKey="id"
          pagination={false}
        />
      </Card>

      {/* Modal Duyệt kèm xem trước định khoản kế toán */}
      <Dialog
        open={approveModalOpen}
        onClose={() => setApproveModalOpen(false)}
        title="Phê duyệt điều chỉnh tồn kho"
        width={520}
        footer={
          <div className="flex justify-end gap-2 pt-2 border-t border-border-divider">
            <Button variant="outline" onClick={() => setApproveModalOpen(false)}>
              Huỷ
            </Button>
            <Button variant="primary" onClick={handleConfirmApprove}>
              Xác nhận duyệt &amp; áp dụng
            </Button>
          </div>
        }
      >
        <div className="space-y-4 py-2 text-xs">
          <p className="text-text-secondary">
            Xác nhận duyệt sẽ ngay lập tức <strong>cập nhật tồn kho thực tế</strong> và ghi nhận thẻ kho cũng như chuyển dữ liệu sang phân hệ kế toán.
          </p>

          {/* Sơ đồ định khoản kế toán dự kiến */}
          <div className="p-3 rounded-lg border border-border-divider bg-bg-neutral-pill space-y-1 text-xs">
            <div className="font-semibold text-text-main">Bút toán định khoản kế toán tự động:</div>
            <div className="flex justify-between text-text-secondary">
              <span>Nợ TK 632 (Giá vốn hàng bán - Hao hụt kho):</span>
              <span className="font-mono font-bold text-status-error">{formatVND(Math.abs(adjustment.totalImpactValue))}</span>
            </div>
            <div className="flex justify-between text-text-secondary">
              <span>Có TK 1561 (Hàng hóa kho gạch ốp lát):</span>
              <span className="font-mono font-bold text-status-error">{formatVND(Math.abs(adjustment.totalImpactValue))}</span>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-text-main mb-1">
              Bắt buộc chọn tài khoản hạch toán chi phí <span className="text-status-error">*</span>:
            </label>
            <Select
              value={account}
              onChange={(v) => setAccount(v as StockAdjustment['accountingAccount'])}
              options={[
                { value: 'Hao hụt định mức', label: 'Hao hụt định mức kho gạch (vỡ vụn bình quân)' },
                { value: 'Mất mát', label: 'Mất mát tài sản kho (chờ xử lý cá nhân)' },
                { value: 'Hư hỏng', label: 'Hư hỏng nứt vỡ trong quá trình bảo quản kho' },
                { value: 'Sai lệch nhập liệu', label: 'Sai lệch số liệu kiểm đếm lúc nhập kho ban đầu' },
              ]}
              className="w-full"
            />
          </div>

          <div>
            <label className="block font-semibold text-text-main mb-1">Ghi chú phê duyệt:</label>
            <Input.TextArea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="VD: Hao hụt nứt vỡ nằm trong tỉ lệ 0.3% cho phép của Quý III..."
              rows={2}
            />
          </div>
        </div>
      </Dialog>

      {/* Modal Từ chối */}
      <Dialog
        open={rejectModalOpen}
        onClose={() => setRejectModalOpen(false)}
        title="Từ chối yêu cầu điều chỉnh tồn kho"
        width={450}
        footer={
          <div className="flex justify-end gap-2 pt-2 border-t border-border-divider">
            <Button variant="outline" onClick={() => setRejectModalOpen(false)}>
              Huỷ
            </Button>
            <Button variant="danger" onClick={handleConfirmReject}>
              Xác nhận từ chối
            </Button>
          </div>
        }
      >
        <div className="space-y-3 py-2 text-xs">
          <p className="text-text-secondary">
            Bắt buộc phải nhập lý do từ chối để thủ kho giữ nguyên số liệu tồn sổ sách ban đầu.
          </p>
          <div>
            <label className="block font-semibold text-text-main mb-1">
              Lý do từ chối <span className="text-status-error">*</span>:
            </label>
            <Input.TextArea
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="VD: Số lượng hao hụt quá lớn so với định mức, yêu cầu thủ kho đếm lại kiện hàng..."
              rows={3}
            />
          </div>
        </div>
      </Dialog>
    </div>
  );
};
