import React, { useState, useMemo } from 'react';
import {
  ExclamationCircleOutlined,
  HistoryOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import { Button, Card, Dialog, Input, Table, message } from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import { ownerStore } from '../ownerStore';
import type { SupplierPartner } from '../ownerTypes';

export const SuppliersListPage: React.FC = () => {
  const [suppliers, setSuppliers] = useState<SupplierPartner[]>(() => ownerStore.getSuppliers());
  const [searchQuery, setSearchQuery] = useState('');

  // Modal toggle partnership
  const [toggleModalOpen, setToggleModalOpen] = useState(false);
  const [selectedSupplier, setSelectedSupplier] = useState<SupplierPartner | null>(null);
  const [reason, setReason] = useState('');

  // Modal view detail
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [detailSupplier, setDetailSupplier] = useState<SupplierPartner | null>(null);

  const filtered = useMemo(() => {
    return suppliers.filter((s) => {
      const q = searchQuery.trim().toLowerCase();
      if (!q) return true;
      return (
        s.code.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q) ||
        s.categories.toLowerCase().includes(q)
      );
    });
  }, [suppliers, searchQuery]);

  // Aggregate stats
  const stats = useMemo(() => {
    const totalCount = suppliers.length;
    const activeCount = suppliers.filter((s) => s.status === 'active').length;
    const suspendedCount = suppliers.filter((s) => s.status === 'suspended').length;
    const avgDefect = suppliers.length > 0
      ? Math.round((suppliers.reduce((acc, s) => acc + s.defectRate90d, 0) / suppliers.length) * 10) / 10
      : 1.4;
    return { totalCount, activeCount, suspendedCount, avgDefect };
  }, [suppliers]);

  const handleOpenToggle = (sup: SupplierPartner) => {
    setSelectedSupplier(sup);
    setReason(sup.statusReason || '');
    setToggleModalOpen(true);
  };

  const handleConfirmToggle = () => {
    if (!selectedSupplier) return;
    if (selectedSupplier.status === 'active' && !reason.trim()) {
      message.error('Vui lòng nhập lý do tạm dừng hợp tác với nhà cung cấp!');
      return;
    }

    ownerStore.toggleSupplierStatus(selectedSupplier.id, reason);
    setSuppliers(ownerStore.getSuppliers());
    setToggleModalOpen(false);
    message.success(
      `Đã ${selectedSupplier.status === 'active' ? 'ngừng hợp tác với' : 'kích hoạt lại'} ${selectedSupplier.name}`,
    );
  };

  const columns: ColumnsType<SupplierPartner> = [
    {
      title: 'Mã NCC',
      dataIndex: 'code',
      key: 'code',
      width: 130,
      render: (v) => <span className="font-mono font-bold text-brand">{v}</span>,
    },
    {
      title: 'Tên Nhà Cung Cấp',
      dataIndex: 'name',
      key: 'name',
      render: (name, record) => (
        <div>
          <span
            onClick={() => {
              setDetailSupplier(record);
              setDetailModalOpen(true);
            }}
            className="font-semibold text-text-main hover:text-brand cursor-pointer"
          >
            {name}
          </span>
          <span className="block text-[11px] text-text-muted">{record.categories}</span>
        </div>
      ),
    },
    {
      title: 'Điện Thoại & Email',
      key: 'contact',
      width: 220,
      render: (_, r) => (
        <div className="text-xs">
          <p className="font-medium text-text-main">{r.phone}</p>
          <p className="text-text-muted">{r.email}</p>
        </div>
      ),
    },
    {
      title: 'Tỉ Lệ Hàng Lỗi 90 Ngày',
      dataIndex: 'defectRate90d',
      key: 'defectRate90d',
      width: 190,
      render: (rate: number) => {
        const isHigh = rate > 2.0;
        return (
          <span className={isHigh ? 'font-bold text-status-error flex items-center gap-1' : 'font-semibold text-text-main'}>
            {isHigh && <ExclamationCircleOutlined />}
            {rate}% {isHigh && '(Vượt ngưỡng)'}
          </span>
        );
      },
    },
    {
      title: 'Trạng Thái',
      dataIndex: 'status',
      key: 'status',
      width: 150,
      render: (status: string) => {
        if (status === 'suspended') {
          return (
            <span className="px-2 py-0.5 rounded text-xs font-semibold bg-status-error/10 text-status-error">
              Tạm ngừng hợp tác
            </span>
          );
        }
        return (
          <span className="px-2 py-0.5 rounded text-xs font-semibold bg-status-success/10 text-status-success">
            Đang hợp tác
          </span>
        );
      },
    },
    {
      title: 'Thao Tác (Store Owner)',
      key: 'actions',
      width: 180,
      render: (_, record) => (
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setDetailSupplier(record);
              setDetailModalOpen(true);
            }}
          >
            Chi tiết
          </Button>
          <Button
            variant={record.status === 'active' ? 'danger-outline' : 'outline'}
            size="sm"
            onClick={() => handleOpenToggle(record)}
          >
            {record.status === 'active' ? 'Ngừng hợp tác' : 'Kích hoạt lại'}
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4 p-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-light px-3 py-1 text-xs font-semibold text-brand">
              M-O07 &bull; UC-18, 19, 22
            </span>
            <span className="text-xs text-text-muted">Đối tác cung ứng vật tư</span>
          </div>
          <h1 className="mt-1 text-2xl font-black tracking-tight text-text-main">
            Danh Sách Nhà Cung Cấp
          </h1>
          <p className="text-xs text-text-secondary">
            Store Owner chỉ xem và bật/tắt quyền hợp tác (tạo mới/sửa thuộc thẩm quyền Kế toán M-K04).
          </p>
        </div>
      </div>

      {/* KPI METRIC STRIP */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-xl border border-border-divider bg-white p-3.5 shadow-xs">
          <span className="text-[11px] font-semibold text-text-muted uppercase">Tổng số NCC</span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-black text-brand">{stats.totalCount}</span>
            <span className="text-xs text-text-muted">nhà máy đối tác</span>
          </div>
        </div>

        <div className="rounded-xl border border-border-divider bg-white p-3.5 shadow-xs">
          <span className="text-[11px] font-semibold text-status-success uppercase">Đang hợp tác tích cực</span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-black text-status-success">{stats.activeCount}</span>
            <span className="text-xs text-text-muted">được phép đặt PO</span>
          </div>
        </div>

        <div className="rounded-xl border border-border-divider bg-white p-3.5 shadow-xs">
          <span className="text-[11px] font-semibold text-status-error uppercase">Tạm dừng hợp tác</span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-black text-status-error">{stats.suspendedCount}</span>
            <span className="text-xs text-text-muted">chặn tạo đơn mua</span>
          </div>
        </div>

        <div className="rounded-xl border border-border-divider bg-white p-3.5 shadow-xs">
          <span className="text-[11px] font-semibold text-text-muted uppercase">Tỷ lệ lỗi bình quân 90d</span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-black text-text-main">{stats.avgDefect}%</span>
            <span className="text-xs text-text-muted">toàn bộ danh mục</span>
          </div>
        </div>
      </div>

      <Card className="border-border-divider">
        <div className="max-w-md">
          <Input
            placeholder="Tìm theo tên NCC, mã NCC, nhóm hàng..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            prefix={<SearchOutlined className="text-text-muted" />}
            allowClear
          />
        </div>
      </Card>

      <Card className="border-border-divider p-0 overflow-hidden">
        <Table<SupplierPartner>
          columns={columns}
          dataSource={filtered}
          rowKey="id"
          pagination={false}
        />
      </Card>

      {/* Modal toggle partnership (UC-22) */}
      <Dialog
        open={toggleModalOpen}
        onClose={() => setToggleModalOpen(false)}
        title={selectedSupplier?.status === 'active' ? 'Ngừng hợp tác với nhà cung cấp' : 'Kích hoạt lại hợp tác'}
        width={460}
        footer={
          <div className="flex justify-end gap-2 pt-2 border-t border-border-divider">
            <Button variant="outline" onClick={() => setToggleModalOpen(false)}>
              Huỷ
            </Button>
            <Button
              variant={selectedSupplier?.status === 'active' ? 'danger' : 'primary'}
              onClick={handleConfirmToggle}
            >
              Xác nhận
            </Button>
          </div>
        }
      >
        {selectedSupplier && (
          <div className="space-y-3 py-2 text-xs">
            <p>
              Nhà cung cấp: <strong>{selectedSupplier.name}</strong> ({selectedSupplier.code})
            </p>
            <div>
              <label className="block font-semibold text-text-main mb-1">
                Lý do {selectedSupplier.status === 'active' ? 'ngừng hợp tác' : 'kích hoạt lại'}:
              </label>
              <Input.TextArea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="VD: Tỉ lệ nứt vỡ vượt quy định; hoặc đã cải thiện kiểm định chất lượng..."
                rows={3}
              />
            </div>
          </div>
        )}
      </Dialog>

      {/* Detail Modal (UC-19) */}
      <Dialog
        open={detailModalOpen}
        onClose={() => setDetailModalOpen(false)}
        title="Thông tin nhà cung cấp (UC-19 Chế độ xem)"
        width={520}
        footer={
          <div className="flex justify-end pt-2 border-t border-border-divider">
            <Button variant="outline" onClick={() => setDetailModalOpen(false)}>
              Đóng
            </Button>
          </div>
        }
      >
        {detailSupplier && (
          <div className="space-y-3 py-2 text-xs divide-y divide-border-divider/60">
            <div className="pb-2">
              <span className="text-text-muted block">Mã &amp; Tên NCC:</span>
              <p className="font-bold text-text-main text-base">
                <span className="font-mono text-brand mr-2">{detailSupplier.code}</span>
                {detailSupplier.name}
              </p>
              <span className="text-text-secondary mt-0.5 block">{detailSupplier.categories}</span>
            </div>

            <div className="py-2 grid grid-cols-2 gap-2">
              <div>
                <span className="text-text-muted block">Điện thoại liên hệ:</span>
                <span className="font-semibold text-text-main">{detailSupplier.phone}</span>
              </div>
              <div>
                <span className="text-text-muted block">Email đặt hàng:</span>
                <span className="font-semibold text-text-main">{detailSupplier.email}</span>
              </div>
            </div>

            <div className="py-2">
              <span className="text-text-muted block">Danh mục vật tư cung cấp:</span>
              <span className="font-semibold text-text-main">{detailSupplier.categories}</span>
            </div>

            <div className="py-2 grid grid-cols-2 gap-2">
              <div className="p-2.5 rounded bg-bg-neutral-pill border border-border-divider">
                <span className="text-[11px] text-text-muted block">Tỉ lệ lỗi hàng 90 ngày:</span>
                <span className="font-bold text-status-error text-sm">{detailSupplier.defectRate90d}%</span>
              </div>
              <div className="p-2.5 rounded bg-bg-neutral-pill border border-border-divider">
                <span className="text-[11px] text-text-muted block">Trạng thái hợp tác:</span>
                <span className="font-bold text-brand text-sm">
                  {detailSupplier.status === 'active' ? 'Đang hợp tác' : 'Tạm ngừng'}
                </span>
              </div>
            </div>

            {/* Lịch sử giao dịch tóm lược */}
            <div className="pt-2 space-y-1">
              <span className="font-semibold text-text-main flex items-center gap-1">
                <HistoryOutlined /> Lịch sử hợp tác &amp; đơn đặt hàng (PO):
              </span>
              <div className="text-[11px] text-text-secondary space-y-0.5">
                <div>&bull; Đã thực hiện <strong>12 đơn PO</strong> hoàn tất trong năm 2026.</div>
                <div>&bull; Doanh số mua hàng tích lũy: <strong>4.850.000.000 đ</strong>.</div>
                <div>&bull; Công nợ hiện hành cần đối soát: <strong>1.250.000.000 đ</strong>.</div>
              </div>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
};
