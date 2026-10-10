import React, { useState, useMemo, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  AccountBookOutlined,
  AppstoreOutlined,
  ArrowLeftOutlined,
  AuditOutlined,
  CameraOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  CloseCircleOutlined,
  CloseOutlined,
  ExclamationCircleOutlined,
  PlusCircleOutlined,
  ShopOutlined,
  SwapOutlined,
  UserOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import {
  Button,
  Card,
  Dialog,
  EmptyState,
  Input,
  PageHeader,
  Select,
  Table,
  Tag,
  message,
} from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import { useCurrentRole } from '@shared/hooks';
import { ownerStore } from '@features/owner/ownerStore';
import type { AdjustmentItem, StockAdjustment } from '@features/owner/ownerTypes';

type AccountingAccount = NonNullable<StockAdjustment['accountingAccount']>;

const formatVND = (num: number): string => {
  return new Intl.NumberFormat('vi-VN').format(Math.round(num)) + ' đ';
};

export const AdjustmentDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const userRole = useCurrentRole();
  const canApprove = userRole === 'owner';

  const [adjustment, setAdjustment] = useState<StockAdjustment | undefined>(() => {
    return id ? ownerStore.getAdjustmentById(id) : undefined;
  });

  const [approveModalOpen, setApproveModalOpen] = useState(false);
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [account, setAccount] = useState<AccountingAccount>('Hao hụt định mức');
  const [notes, setNotes] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');

  const isPending = adjustment?.status === 'pending';
  const isHighValue = adjustment ? Math.abs(adjustment.totalImpactValue) >= 5000000 : false;

  const handleConfirmApprove = useCallback(() => {
    if (!id || !account || !adjustment) return;
    ownerStore.approveAdjustment(id, account, notes.trim() || undefined);
    const updated = ownerStore.getAdjustmentById(id);
    setAdjustment(updated ? { ...updated } : undefined);
    setApproveModalOpen(false);
    message.success(
      `Đã phê duyệt và áp dụng điều chỉnh tồn kho ${adjustment.code}! Đã cập nhật thẻ kho và định khoản vào TK [${account}].`,
    );
  }, [id, account, notes, adjustment]);

  const handleConfirmReject = useCallback(() => {
    if (!id || !adjustment) return;
    if (!rejectionReason.trim()) {
      message.error('Bắt buộc phải nhập lý do từ chối yêu cầu điều chỉnh!');
      return;
    }
    ownerStore.rejectAdjustment(id, rejectionReason.trim());
    const updated = ownerStore.getAdjustmentById(id);
    setAdjustment(updated ? { ...updated } : undefined);
    setRejectModalOpen(false);
    message.warning(`Đã từ chối phiếu điều chỉnh ${adjustment.code}. Tồn kho giữ nguyên số liệu ban đầu.`);
  }, [id, rejectionReason, adjustment]);

  const netImpactSqm = useMemo(() => {
    if (!adjustment) return 0;
    if (adjustment.totalImpactSqm !== undefined) {
      return adjustment.totalImpactSqm;
    }
    return Math.round((adjustment.totalIncreaseQty - adjustment.totalDecreaseQty) * 1.44 * 100) / 100;
  }, [adjustment]);

  const columns: ColumnsType<AdjustmentItem> = useMemo(
    () => [
      {
        title: 'Mã SP & Lô Gạch',
        key: 'product',
        render: (_, r) => (
          <div className="space-y-1">
            <span className="font-semibold text-text-main text-xs">{r.productName}</span>
            <div className="text-[11px] text-text-muted flex flex-wrap items-center gap-1.5">
              SKU: <strong className="font-mono text-brand">{r.productSku}</strong>
              <span>•</span>
              Lô: <strong className="font-mono text-text-main">{r.lotNumber}</strong>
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
                Vị trí kệ: <span className="font-mono font-medium text-text-main">{r.locationCode}</span>
              </div>
            )}
            {r.reason && (
              <div className="text-[11px] text-status-error bg-status-error/10 p-1.5 rounded border border-status-error/20">
                Lý do chênh lệch: {r.reason}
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
            <span className="font-mono text-text-main">{v} hộp</span>
            <div className="text-[10px] text-text-muted">({sqm} m²)</div>
          </div>
        );
      },
    },
    {
      title: 'Tồn Thực Tế (Kiểm Kê)',
      dataIndex: 'actualQty',
      key: 'actualQty',
      width: 140,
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
            <span className={`font-bold font-mono ${isNeg ? 'text-status-error' : 'text-brand'}`}>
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
      render: (p) => <span className="font-mono text-xs text-text-main">{formatVND(p)}</span>,
    },
    {
      title: 'Trị Giá Ảnh Hưởng',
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
  ], []);

  if (!adjustment) {
    return (
      <div className="p-8 text-center">
        <EmptyState
          description="Không tìm thấy yêu cầu điều chỉnh tồn kho này hoặc dữ liệu đã bị xóa!"
          action={
            <Button variant="primary" onClick={() => navigate('/adjustments')}>
              Về danh sách điều chỉnh
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div className="w-full min-w-0 space-y-6 p-6">
        {/* Page Header */}
        <PageHeader
          title={
            <div className="flex items-center gap-2.5">
              <span>Phiếu Điều Chỉnh Tồn Kho</span>
              <span className="font-mono text-base font-extrabold text-brand bg-brand-light px-2.5 py-0.5 rounded-lg border border-border-brand/30">
                {adjustment.code}
              </span>
              <Tag
                className={`font-semibold text-xs px-2.5 py-0.5 rounded-md inline-flex items-center gap-1.5 ${
                  adjustment.status === 'pending'
                    ? 'bg-brand-light text-brand border-border-brand/40'
                    : adjustment.status === 'applied'
                    ? 'bg-bg-neutral text-text-secondary border-border-divider'
                    : 'bg-status-error/10 text-status-error border-status-error/20'
                }`}
              >
                {adjustment.status === 'pending' && <ClockCircleOutlined className="text-[11px]" />}
                {adjustment.status === 'applied' && <CheckCircleOutlined className="text-[11px]" />}
                {adjustment.status === 'rejected' && <CloseCircleOutlined className="text-[11px]" />}
                {adjustment.status === 'pending'
                  ? 'Chờ Duyệt Thẩm Quyền'
                  : adjustment.status === 'applied'
                  ? 'Đã Duyệt / Đã Cập Nhật Thẻ Kho'
                  : 'Đã Từ Chối'}
              </Tag>
              {adjustment.severity === 'critical' && (
                <Tag className="bg-status-error/10 text-status-error border-status-error/20 text-xs font-semibold">
                  Mức độ: Nghiêm trọng
                </Tag>
              )}
            </div>
          }
          breadcrumbItems={[
            { title: 'Quản lý kho', path: '/stocktakes' },
            { title: 'Duyệt điều chỉnh', path: '/adjustments' },
            { title: adjustment.code },
          ]}
          subtitle={
            <div className="flex flex-wrap items-center gap-2 text-xs text-text-muted mt-1">
              <span className="inline-flex items-center gap-1">
                <ShopOutlined className="text-text-muted text-xs" />
                Kho: <strong className="text-text-main">{adjustment.warehouseName}</strong>
              </span>
              <span>•</span>
              <span className="inline-flex items-center gap-1">
                <AppstoreOutlined className="text-text-muted text-xs" />
                Khu vực: <strong className="text-text-main">{adjustment.warehouseZone || 'Toàn kho'}</strong>
              </span>
              <span>•</span>
              <span className="inline-flex items-center gap-1">
                <AuditOutlined className="text-text-muted text-xs" />
                Chứng từ nguồn:{' '}
                {adjustment.sourceDocType === 'stocktake' ? (
                  <Button
                    variant="link"
                    size="sm"
                    className="!p-0 !h-auto font-mono text-brand font-bold inline"
                    onClick={() => navigate('/stocktakes')}
                  >
                    {adjustment.sourceDoc}
                  </Button>
                ) : adjustment.sourceDocType === 'transfer_discrepancy' ? (
                  <Button
                    variant="link"
                    size="sm"
                    className="!p-0 !h-auto font-mono text-brand font-bold inline"
                    onClick={() => navigate('/transfers')}
                  >
                    {adjustment.sourceDoc}
                  </Button>
                ) : (
                  <strong className="font-mono text-brand">{adjustment.sourceDoc}</strong>
                )}
              </span>
              {adjustment.createdBy && (
                <>
                  <span>•</span>
                  <span className="inline-flex items-center gap-1">
                    <UserOutlined className="text-text-muted text-xs" />
                    Đề xuất bởi: <strong className="text-text-main">{adjustment.createdBy}</strong>
                  </span>
                </>
              )}
              <span>•</span>
              <span className="inline-flex items-center gap-1">
                <ClockCircleOutlined className="text-text-muted text-xs" />
                Ngày lập: <strong className="text-text-main">{adjustment.createdAt}</strong>
              </span>
            </div>
          }
        extra={
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate('/adjustments')}
              leftIcon={<ArrowLeftOutlined />}
            >
              Danh sách điều chỉnh
            </Button>
            {isPending && canApprove && (
              <>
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
                  Phê duyệt điều chỉnh
                </Button>
              </>
            )}
          </div>
        }
      />

      {/* KPI METRIC STRIP (4 Standard Cards - 60-30-10) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Tổng SL Tăng */}
        <div className="rounded-xl border border-border-divider bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-text-muted uppercase">Tổng SL Tăng</span>
            <span className="rounded-full bg-brand-light p-1.5 text-brand">
              <PlusCircleOutlined className="text-xs" />
            </span>
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-black text-brand font-mono">
              +{adjustment.totalIncreaseQty}
            </span>
            <span className="text-xs text-text-muted">hộp</span>
          </div>
          <div className="text-[11px] text-text-muted mt-1">Hàng thừa phát hiện khi kiểm đếm</div>
        </div>

        {/* Card 2: Tổng SL Giảm */}
        <div className="rounded-xl border border-border-divider bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-status-error uppercase">Tổng SL Giảm</span>
            <span className="rounded-full bg-status-error/10 p-1.5 text-status-error">
              <WarningOutlined className="text-xs" />
            </span>
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-black text-status-error font-mono">
              -{adjustment.totalDecreaseQty}
            </span>
            <span className="text-xs text-text-muted">hộp</span>
          </div>
          <div className="text-[11px] text-text-muted mt-1">Nứt vỡ, bể cạnh, hao hụt lưu kho</div>
        </div>

        {/* Card 3: Tác Động m² Ròng */}
        <div className="rounded-xl border border-border-divider bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-text-muted uppercase">Tác Động m² Ròng</span>
            <span className="rounded-full bg-brand-light p-1.5 text-brand">
              <SwapOutlined className="text-xs" />
            </span>
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-black text-text-main font-mono">
              {netImpactSqm > 0 ? `+${netImpactSqm}` : netImpactSqm}
            </span>
            <span className="text-xs text-text-muted">m²</span>
          </div>
          <div className="text-[11px] text-text-muted mt-1">Quy đổi diện tích gạch ốp lát thực tế</div>
        </div>

        {/* Card 4: Trị Giá Ảnh Hưởng Ròng */}
        <div className="rounded-xl border border-border-divider bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-text-muted uppercase">Trị Giá Ảnh Hưởng Ròng</span>
            <span className="rounded-full bg-brand-light p-1.5 text-brand">
              <AccountBookOutlined className="text-xs" />
            </span>
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className={`text-2xl font-black font-mono ${adjustment.totalImpactValue < 0 ? 'text-status-error' : 'text-brand'}`}>
              {formatVND(adjustment.totalImpactValue)}
            </span>
          </div>
          <div className="text-[11px] text-text-muted mt-1">Ghi nhận chi phí hao hụt vào KQKD</div>
        </div>
      </div>

      {/* Cảnh báo hạn mức thẩm quyền (Nếu trị giá lệch >= 5.000.000đ) */}
      {isHighValue && isPending && (
        <div className="rounded-xl border border-status-error/30 bg-status-error/5 p-4 flex items-center gap-3 text-xs text-status-error">
          <ExclamationCircleOutlined className="text-lg flex-shrink-0" />
          <div>
            <strong>Cảnh báo hạn mức thẩm quyền:</strong> Giá trị chênh lệch tuyệt đối vượt 5.000.000 đ. Yêu cầu kiểm tra kỹ biên bản kiểm kê vật lý, hình ảnh chụp kiện gạch nứt vỡ trước khi duyệt xuất kho điều chỉnh.
          </div>
        </div>
      )}

      {/* Thông tin hạch toán hoặc lý do từ chối (nếu có) */}
      {adjustment.accountingAccount && (
        <Card className="border-border-divider bg-bg-neutral/40 p-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs">
            <div>
              <span className="text-text-muted inline-flex items-center gap-1">
                <AccountBookOutlined className="text-brand text-xs" />
                Tài khoản hạch toán chi phí:
              </span>{' '}
              <strong className="text-brand font-semibold">{adjustment.accountingAccount}</strong>
            </div>
            {adjustment.approvedBy && (
              <div className="text-text-muted">
                Phê duyệt bởi: <strong className="text-text-main">{adjustment.approvedBy}</strong> ({adjustment.approvalDate})
              </div>
            )}
          </div>
          {(adjustment.approvalNotes || adjustment.notes) && (
            <div className="mt-2 text-xs text-text-secondary border-t border-border-divider/50 pt-2">
              <span className="font-semibold text-text-main">Ghi chú phê duyệt:</span> {adjustment.approvalNotes || adjustment.notes}
            </div>
          )}
        </Card>
      )}

      {adjustment.rejectionReason && (
        <div className="rounded-xl border border-status-error/30 bg-status-error/5 p-4 text-xs text-status-error space-y-1">
          <strong className="block">Lý do từ chối phiếu điều chỉnh:</strong>
          <p>{adjustment.rejectionReason}</p>
        </div>
      )}

      {/* Bảng Dòng Điều Chỉnh Chi Tiết */}
      <Card className="border-border-divider p-0 overflow-hidden shadow-xs">
        <div className="px-5 py-4 border-b border-border-divider flex justify-between items-center bg-bg-neutral/30">
          <div>
            <h2 className="text-sm font-bold uppercase text-text-main flex items-center gap-1.5">
              <AppstoreOutlined className="text-brand text-sm" />
              Chi Tiết Từng Lô Gạch Điều Chỉnh
            </h2>
            <p className="text-xs text-text-muted mt-0.5">
              Cập nhật số dư chi tiết từng vị trí kệ, quy đổi đồng thời số hộp và mét vuông (m²)
            </p>
          </div>
          <span className="text-xs font-semibold text-text-secondary">
            {adjustment.items?.length || 0} dòng sản phẩm
          </span>
        </div>

        <Table<AdjustmentItem>
          columns={columns}
          dataSource={adjustment.items}
          rowKey="id"
          pagination={false}
          locale={{
            emptyText: <EmptyState description="Không có dòng hàng nào trong phiếu điều chỉnh tồn kho này" />,
          }}
        />
      </Card>

        {/* Bằng Chứng Hiện Trường & Biên Bản Nứt Vỡ (Nếu Có) */}
        {adjustment.evidencePhotos && adjustment.evidencePhotos.length > 0 && (
          <Card className="border-border-divider p-0 overflow-hidden shadow-xs">
            <div className="px-5 py-4 border-b border-border-divider flex justify-between items-center bg-bg-neutral/30">
              <div>
                <h2 className="text-sm font-bold uppercase text-text-main flex items-center gap-1.5">
                  <CameraOutlined className="text-brand text-sm" />
                  Bằng Chứng Hiện Trường & Biên Bản Xác Minh Lệch Gạch
                </h2>
                <p className="text-xs text-text-muted mt-0.5">
                  Hình ảnh và ghi nhận thực tế từ thủ kho / tổ kiểm kê tại vị trí lưu kho
                </p>
              </div>
              <Tag className="bg-brand-light text-brand border-border-brand/30 text-xs font-semibold">
                {adjustment.evidencePhotos.length} ghi nhận hiện trường
              </Tag>
            </div>
            <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
              {adjustment.evidencePhotos.map((photo) => (
                <div
                  key={photo.id}
                  className="rounded-lg border border-border-divider p-3.5 bg-bg-neutral/20 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-text-main text-xs flex items-center gap-1.5">
                      <CameraOutlined className="text-brand text-xs" />
                      {photo.title}
                    </span>
                    <Tag className="bg-bg-neutral text-text-secondary border-border-divider text-[10px]">
                      {photo.tag}
                    </Tag>
                  </div>
                  <p className="text-xs text-text-secondary leading-relaxed">{photo.description}</p>
                </div>
              ))}
            </div>
          </Card>
        )}

        {/* Modal Duyệt kèm xem trước định khoản kế toán */}
        <Dialog
          open={approveModalOpen}
          onClose={() => setApproveModalOpen(false)}
          title={
            <span className="flex items-center gap-2">
              <CheckCircleOutlined className="text-brand" />
              Phê duyệt điều chỉnh tồn kho
            </span>
          }
          width={540}
          footer={
            <div className="flex justify-end gap-2 pt-2 border-t border-border-divider">
              <Button variant="outline" onClick={() => setApproveModalOpen(false)} leftIcon={<CloseOutlined />}>
                Huỷ
              </Button>
              <Button variant="primary" onClick={handleConfirmApprove} leftIcon={<CheckCircleOutlined />}>
                Xác nhận duyệt & áp dụng
              </Button>
            </div>
          }
        >
          <div className="space-y-4 py-2 text-xs">
            <p className="text-text-secondary leading-relaxed">
              Xác nhận duyệt sẽ ngay lập tức <strong>cập nhật tồn kho thực tế</strong> của kho {adjustment.warehouseName}, đồng bộ thẻ kho điện tử và hạch toán tự động vào sổ cái kế toán.
            </p>

            {/* Sơ đồ định khoản kế toán tự động */}
            <div className="p-3.5 rounded-xl border border-border-brand/30 bg-brand-light/20 space-y-2 text-xs">
              <div className="font-bold text-text-main flex items-center gap-1.5">
                <AccountBookOutlined className="text-brand" />
                Bút toán định khoản kế toán tự động:
              </div>
              <div className="flex justify-between text-text-secondary font-mono">
                <span>Nợ TK 632 (Giá vốn hàng bán - Hao hụt kho):</span>
                <span className="font-bold text-status-error">{formatVND(Math.abs(adjustment.totalImpactValue))}</span>
              </div>
              <div className="flex justify-between text-text-secondary font-mono">
                <span>Có TK 1561 (Hàng hóa kho gạch ốp lát):</span>
                <span className="font-bold text-status-error">{formatVND(Math.abs(adjustment.totalImpactValue))}</span>
              </div>
            </div>

            <div>
              <label className="block font-semibold text-text-main mb-1.5">
                Bắt buộc chọn tài khoản hạch toán chi phí <span className="text-status-error">*</span>:
              </label>
              <Select
                value={account}
                onChange={(v) => setAccount(v as AccountingAccount)}
                options={[
                  { value: 'Hao hụt định mức', label: 'Hao hụt định mức kho gạch (vỡ vụn bình quân ≤ 1.5%)' },
                  { value: 'Mất mát', label: 'Mất mát tài sản kho (chờ xử lý cá nhân - TK 1388)' },
                  { value: 'Hư hỏng', label: 'Hư hỏng nứt vỡ trong quá trình bảo quản kho' },
                  { value: 'Sai lệch nhập liệu', label: 'Sai lệch số liệu kiểm đếm lúc nhập kho ban đầu' },
                ]}
                className="w-full"
              />
            </div>

            <div>
              <label className="block font-semibold text-text-main mb-1.5">Ghi chú phê duyệt:</label>
              <Input.TextArea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="VD: Hao hụt nứt vỡ nằm trong tỉ lệ 0.3% cho phép của Quý III, duyệt xuất thẻ kho..."
                rows={2}
              />
            </div>
          </div>
        </Dialog>

        {/* Modal Từ chối */}
        <Dialog
          open={rejectModalOpen}
          onClose={() => setRejectModalOpen(false)}
          title={
            <span className="flex items-center gap-2">
              <CloseCircleOutlined className="text-status-error" />
              Từ chối yêu cầu điều chỉnh tồn kho
            </span>
          }
          width={480}
          footer={
            <div className="flex justify-end gap-2 pt-2 border-t border-border-divider">
              <Button variant="outline" onClick={() => setRejectModalOpen(false)} leftIcon={<CloseOutlined />}>
                Huỷ
              </Button>
              <Button variant="danger" onClick={handleConfirmReject} leftIcon={<CloseCircleOutlined />}>
                Xác nhận từ chối
              </Button>
            </div>
          }
        >
          <div className="space-y-3 py-2 text-xs">
            <p className="text-text-secondary leading-relaxed">
              Bắt buộc phải nhập lý do từ chối để thủ kho giữ nguyên số liệu tồn sổ sách ban đầu hoặc tiến hành kiểm đếm lại kiện hàng.
            </p>
            <div>
              <label className="block font-semibold text-text-main mb-1.5">
                Lý do từ chối <span className="text-status-error">*</span>:
              </label>
              <Input.TextArea
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="VD: Số lượng hao hụt quá lớn so với định mức 1.5%, yêu cầu thủ kho đếm lại kiện hàng tại kệ..."
                rows={3}
              />
            </div>
          </div>
        </Dialog>
      </div>
  );
};
