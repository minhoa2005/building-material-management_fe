import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeftOutlined,
  EditOutlined,
  ReloadOutlined,
  SwapOutlined,
} from '@ant-design/icons';
import {
  Alert,
  Button,
  Card,
  Dialog,
  EmptyState,
  Form,
  Input,
  Result,
  Select,
  Table,
  Tabs,
  Tag,
  message,
} from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import { useHasPermission } from '@shared/hooks';
import {
  useGetSupplierByIdQuery,
  useGetSupplierDocumentsQuery,
  useGetSupplierHistoryQuery,
  useUpdateSupplierMutation,
  useChangeSupplierStatusMutation,
  type SupplierCooperationStatus,
  type SupplierDocumentItem,
  type SupplierHistoryEvent,
} from '@features/suppliers/api/suppliersApi';

export const SupplierDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isAuthorized = useHasPermission('supplier:read');
  const canUpdate = useHasPermission('supplier:update');
  const canActivate = useHasPermission('supplier:activate');
  const canReadPO = useHasPermission('purchase_order:read');
  const canReadReceipts = useHasPermission('goods_receipt_inspection:read');
  const canReadReturns = useHasPermission('supplier_return:read');

  const [activeTab, setActiveTab] = useState<'info' | 'documents' | 'history'>('info');
  const [docKind, setDocKind] = useState<'PO' | 'GR_PURCHASE' | 'SUPPLIER_RETURN'>('PO');
  const canReadDocuments = { PO: canReadPO, GR_PURCHASE: canReadReceipts, SUPPLIER_RETURN: canReadReturns }[docKind];

  // Modals state
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [newStatus, setNewStatus] = useState<SupplierCooperationStatus>('ACTIVE');
  const [statusReason, setStatusReason] = useState('');
  const [statusErrorMsg, setStatusErrorMsg] = useState('');

  const [editForm] = Form.useForm();
  const [editErrorMsg, setEditErrorMsg] = useState('');

  // Queries
  const {
    data: supplierRes,
    isLoading: isLoadingSupplier,
    error: supplierError,
    refetch: refetchSupplier,
  } = useGetSupplierByIdQuery(id || '', { skip: !id || !isAuthorized });

  const supplier = supplierRes?.data;

  const {
    data: docsRes,
    isLoading: isLoadingDocs,
    refetch: refetchDocs,
  } = useGetSupplierDocumentsQuery(
    { supplierId: id || '', kind: docKind, limit: 50 },
    { skip: !id || !isAuthorized || !canReadDocuments }
  );

  const {
    data: historyRes,
    isLoading: isLoadingHistory,
    refetch: refetchHistory,
  } = useGetSupplierHistoryQuery(
    { supplierId: id || '', limit: 50 },
    { skip: !id || !isAuthorized }
  );

  // Mutations
  const [updateSupplier, { isLoading: isUpdating }] = useUpdateSupplierMutation();
  const [changeStatus, { isLoading: isChangingStatus }] = useChangeSupplierStatusMutation();

  const documents = docsRes?.data?.items || [];
  const historyEvents = historyRes?.data?.items || [];

  if (!isAuthorized) {
    return (
      <div className="p-6">
        <Result
          status="403"
          title="Truy cập bị từ chối"
          subTitle="Chỉ Chủ cửa hàng (Owner) hoặc Kế toán (Accountant) mới có quyền xem chi tiết Nhà cung cấp."
        />
      </div>
    );
  }

  if (isLoadingSupplier) {
    return <div className="p-6 text-text-muted">Đang tải thông tin nhà cung cấp...</div>;
  }

  if (supplierError || !supplier) {
    return (
      <div className="p-6">
        <Result
          status="404"
          title="Không tìm thấy nhà cung cấp"
          subTitle="Hồ sơ nhà cung cấp không tồn tại hoặc đã bị xóa."
          extra={<Button onClick={() => navigate('/suppliers')}>Về danh sách</Button>}
        />
      </div>
    );
  }

  const handleOpenEdit = () => {
    setEditErrorMsg('');
    editForm.setFieldsValue({
      name: supplier.name,
      taxCode: supplier.taxCode || '',
      contactPerson: supplier.contactPerson || '',
      phone: supplier.phone || '',
      email: supplier.email || '',
      address: supplier.address || '',
      notes: supplier.notes || '',
    });
    setEditModalOpen(true);
  };

  const handleSaveEdit = async () => {
    setEditErrorMsg('');
    try {
      const values = await editForm.validateFields();
      await updateSupplier({
        id: supplier.id,
        expectedVersion: supplier.version,
        name: values.name.trim(),
        taxCode: values.taxCode?.trim() || undefined,
        contactPerson: values.contactPerson?.trim() || undefined,
        phone: values.phone?.trim() || undefined,
        email: values.email?.trim() || undefined,
        address: values.address?.trim() || undefined,
        notes: values.notes?.trim() || undefined,
      }).unwrap();

      message.success('Đã cập nhật hồ sơ nhà cung cấp thành công.');
      setEditModalOpen(false);
      refetchSupplier();
    } catch (err: unknown) {
      const apiErr = err as { data?: { message?: string } };
      setEditErrorMsg(apiErr?.data?.message || 'Đã xảy ra lỗi khi lưu thông tin.');
    }
  };

  const handleOpenStatusModal = () => {
    setStatusErrorMsg('');
    setNewStatus(supplier.cooperationStatus);
    setStatusReason('');
    setStatusModalOpen(true);
  };

  const handleSaveStatus = async () => {
    setStatusErrorMsg('');
    if (!statusReason.trim()) {
      setStatusErrorMsg('Bắt buộc nhập lý do thay đổi trạng thái hợp tác.');
      return;
    }

    try {
      await changeStatus({
        id: supplier.id,
        expectedVersion: supplier.version,
        cooperationStatus: newStatus,
        reason: statusReason.trim(),
      }).unwrap();

      message.success('Đã cập nhật trạng thái hợp tác của nhà cung cấp.');
      setStatusModalOpen(false);
      refetchSupplier();
      refetchHistory();
    } catch (err: unknown) {
      const apiErr = err as { data?: { message?: string } };
      setStatusErrorMsg(apiErr?.data?.message || 'Đã xảy ra lỗi khi đổi trạng thái.');
    }
  };

  const docColumns: ColumnsType<SupplierDocumentItem> = [
    {
      title: 'Mã chứng từ',
      dataIndex: 'documentNo',
      key: 'documentNo',
      width: 170,
      render: (no: string) => <span className="font-mono font-bold text-brand">{no}</span>,
    },
    {
      title: 'Kho nhận / phát sinh',
      key: 'warehouse',
      width: 200,
      render: (_, d) => d.warehouse?.name || '—',
    },
    {
      title: 'Ngày lập',
      dataIndex: 'date',
      key: 'date',
      width: 140,
      render: (dt: string) => (dt ? new Date(dt).toLocaleDateString('vi-VN') : '—'),
    },
    {
      title: 'Trạng thái chứng từ',
      dataIndex: 'status',
      key: 'status',
      width: 150,
      render: (st: string) => <Tag>{st}</Tag>,
    },
    {
      title: 'Quy mô',
      dataIndex: 'lineCount',
      key: 'lineCount',
      render: (cnt?: number) => (cnt ? `${cnt} dòng sản phẩm` : '—'),
    },
  ];

  const historyColumns: ColumnsType<SupplierHistoryEvent> = [
    {
      title: 'Thời điểm',
      dataIndex: 'occurredAt',
      key: 'time',
      width: 180,
      render: (d: string) => new Date(d).toLocaleString('vi-VN'),
    },
    {
      title: 'Hành động',
      dataIndex: 'action',
      key: 'action',
      width: 180,
      render: (a: string) => <Tag color="blue">{a}</Tag>,
    },
    {
      title: 'Người thực hiện',
      key: 'actor',
      width: 180,
      render: (_, h) => h.actor?.fullName || 'Hệ thống',
    },
    {
      title: 'Chi tiết thay đổi',
      key: 'details',
      render: (_, h) => (
        <span className="text-xs text-text-secondary font-mono">
          {h.details ? JSON.stringify(h.details) : '—'}
        </span>
      ),
    },
  ];

  return (
    <div className="w-full min-w-0 space-y-6 p-6">
      <div className="flex items-center justify-between">
        <Button
          variant="ghost"
          icon={<ArrowLeftOutlined />}
          onClick={() => navigate('/suppliers')}
        >
          Quay lại danh sách
        </Button>

        <div className="flex items-center gap-2">
          <Button
            icon={<ReloadOutlined />}
            onClick={() => {
              refetchSupplier();
              if (canReadDocuments) refetchDocs();
              refetchHistory();
            }}
          >
            Làm mới
          </Button>

          {canUpdate && (
            <Button
              type="primary"
              icon={<EditOutlined />}
              onClick={handleOpenEdit}
            >
              Chỉnh sửa hồ sơ
            </Button>
          )}

          {canActivate && (
            <Button
              variant="outline"
              icon={<SwapOutlined />}
              onClick={handleOpenStatusModal}
            >
              Đổi trạng thái hợp tác
            </Button>
          )}
        </div>
      </div>

      {/* Header Info */}
      <div className="bg-white rounded-xl border border-border-divider shadow-xs p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-bold text-text-muted bg-bg-neutral px-2 py-0.5 rounded">
                Mã: {supplier.code}
              </span>
              <Tag color="blue">Phiên bản v{supplier.version}</Tag>
              <Tag
                color={
                  supplier.cooperationStatus === 'ACTIVE'
                    ? 'green'
                    : supplier.cooperationStatus === 'SUSPENDED'
                    ? 'orange'
                    : 'red'
                }
              >
                {supplier.cooperationStatus === 'ACTIVE'
                  ? 'ACTIVE - Đang hợp tác'
                  : supplier.cooperationStatus === 'SUSPENDED'
                  ? 'SUSPENDED - Tạm dừng'
                  : 'TERMINATED - Chấm dứt'}
              </Tag>
            </div>
            <h1 className="text-xl font-bold text-text-main mt-1.5">{supplier.name}</h1>
          </div>

          {supplier.taxCode && (
            <div className="text-xs">
              <span className="text-text-muted">Mã số thuế:</span>
              <div className="font-mono font-bold text-sm text-text-main mt-0.5">
                {supplier.taxCode}
              </div>
            </div>
          )}
        </div>

        {/* Contact fields FastTab */}
        <div className="pt-4 border-t border-border-divider grid grid-cols-1 sm:grid-cols-4 gap-4 text-xs">
          <div>
            <span className="text-text-muted">Người liên hệ:</span>
            <div className="font-semibold text-text-main mt-0.5">
              {supplier.contactPerson || '—'}
            </div>
          </div>
          <div>
            <span className="text-text-muted">Số điện thoại:</span>
            <div className="font-mono font-semibold text-text-main mt-0.5">
              {supplier.phone || '—'}
            </div>
          </div>
          <div>
            <span className="text-text-muted">Email liên hệ:</span>
            <div className="text-text-main mt-0.5 truncate">{supplier.email || '—'}</div>
          </div>
          <div>
            <span className="text-text-muted">Địa chỉ trụ sở / kho:</span>
            <div className="text-text-main mt-0.5 truncate">{supplier.address || '—'}</div>
          </div>
        </div>

        {supplier.statusReason && (
          <div className="pt-3 border-t border-border-divider/50 text-xs">
            <span className="font-medium text-text-main">Lý do trạng thái hiện hành: </span>
            <span className="text-text-secondary">{supplier.statusReason}</span>
          </div>
        )}
      </div>

      {/* Tabs Section */}
      <Card className="p-4 space-y-4">
        <Tabs
          activeKey={activeTab}
          onChange={(k) => setActiveTab(k as 'info' | 'documents' | 'history')}
          items={[
            {
              key: 'info',
              label: 'Hồ sơ chi tiết & Ghi chú',
            },
            {
              key: 'documents',
              label: `Chứng từ liên quan (${documents.length})`,
            },
            {
              key: 'history',
              label: `Lịch sử kiểm toán (${historyEvents.length})`,
            },
          ]}
        />

        {activeTab === 'info' ? (
          <div className="space-y-4 text-xs text-text-main p-2">
            <div>
              <span className="font-semibold text-text-muted uppercase tracking-wider">
                Ghi chú điều khoản / nghiệp vụ:
              </span>
              <div className="mt-1 p-3 bg-bg-neutral rounded border border-border-divider">
                {supplier.notes || 'Chưa ghi nhận ghi chú đặc biệt cho nhà cung cấp này.'}
              </div>
            </div>
          </div>
        ) : activeTab === 'documents' ? (
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <span className="text-xs text-text-muted">Lọc loại chứng từ:</span>
              <Select
                value={docKind}
                onChange={setDocKind}
                options={[
                  { value: 'PO', label: 'Đơn mua hàng (PO)', disabled: !canReadPO },
                  { value: 'GR_PURCHASE', label: 'Phiếu nhập kho mua hàng (GR)', disabled: !canReadReceipts },
                  { value: 'SUPPLIER_RETURN', label: 'Phiếu trả hàng NCC', disabled: !canReadReturns },
                ]}
              />
            </div>

            <Table
              columns={docColumns}
              dataSource={canReadDocuments ? documents : []}
              rowKey="id"
              loading={isLoadingDocs}
              pagination={{ pageSize: 10 }}
              locale={{ emptyText: <EmptyState description={canReadDocuments
                ? 'Không có chứng từ nào thuộc phạm vi kho được phân công'
                : 'Bạn không có quyền xem loại chứng từ này'} /> }}
            />
          </div>
        ) : (
          <Table
            columns={historyColumns}
            dataSource={historyEvents}
            rowKey="id"
            loading={isLoadingHistory}
            pagination={{ pageSize: 10 }}
            locale={{ emptyText: <EmptyState description="Chưa có bản ghi kiểm toán nào" /> }}
          />
        )}
      </Card>

      {/* Edit Modal (Accountant only) */}
      <Dialog
        open={editModalOpen && canUpdate}
        onClose={() => setEditModalOpen(false)}
        title={`Chỉnh sửa hồ sơ nhà cung cấp: ${supplier.name} (v${supplier.version})`}
        className="max-w-md"
      >
        <Form form={editForm} layout="vertical" className="space-y-4 p-4">
          {editErrorMsg && <Alert type="error" message={editErrorMsg} showIcon />}

          <Form.Item
            name="name"
            label="Tên nhà cung cấp (*)"
            rules={[{ required: true, whitespace: true, message: 'Nhập tên nhà cung cấp.' }]}
          >
            <Input />
          </Form.Item>

          <div className="grid grid-cols-2 gap-3">
            <Form.Item name="taxCode" label="Mã số thuế">
              <Input className="font-mono" />
            </Form.Item>
            <Form.Item name="contactPerson" label="Người liên hệ">
              <Input />
            </Form.Item>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Form.Item name="phone" label="Số điện thoại">
              <Input className="font-mono" />
            </Form.Item>
            <Form.Item name="email" label="Email liên hệ">
              <Input />
            </Form.Item>
          </div>

          <Form.Item name="address" label="Địa chỉ">
            <Input.TextArea rows={2} />
          </Form.Item>

          <Form.Item name="notes" label="Ghi chú">
            <Input.TextArea rows={2} />
          </Form.Item>

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="outline" onClick={() => setEditModalOpen(false)}>
              Hủy
            </Button>
            <Button loading={isUpdating} onClick={handleSaveEdit}>
              Lưu thay đổi
            </Button>
          </div>
        </Form>
      </Dialog>

      {/* Status Modal (Owner only) */}
      <Dialog
        open={statusModalOpen && canActivate}
        onClose={() => setStatusModalOpen(false)}
        title={`Thay đổi trạng thái hợp tác: ${supplier.name} (v${supplier.version})`}
        className="max-w-md"
      >
        <div className="space-y-4 p-4">
          {statusErrorMsg && <Alert type="error" message={statusErrorMsg} showIcon />}

          <div className="space-y-2">
            <label className="text-sm font-semibold text-text-main">
              Trạng thái hợp tác mới (*):
            </label>
            <div className="flex flex-col gap-2">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="cooperationStatus"
                  value="ACTIVE"
                  checked={newStatus === 'ACTIVE'}
                  onChange={() => setNewStatus('ACTIVE')}
                />
                <span className="text-sm font-medium text-status-success">
                  ACTIVE - Đang hợp tác (cho phép tạo PO mới)
                </span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="cooperationStatus"
                  value="SUSPENDED"
                  checked={newStatus === 'SUSPENDED'}
                  onChange={() => setNewStatus('SUSPENDED')}
                />
                <span className="text-sm font-medium text-status-warning">
                  SUSPENDED - Tạm dừng hợp tác (chặn tạo PO mới)
                </span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="cooperationStatus"
                  value="TERMINATED"
                  checked={newStatus === 'TERMINATED'}
                  onChange={() => setNewStatus('TERMINATED')}
                />
                <span className="text-sm font-medium text-status-error">
                  TERMINATED - Chấm dứt hợp tác (chặn tạo PO mới)
                </span>
              </label>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-text-main">
              Lý do thay đổi trạng thái (*):
            </label>
            <Input.TextArea
              rows={3}
              maxLength={300}
              showCount
              placeholder="Nhập nguyên nhân thay đổi (bảo trì nhà máy, vi phạm hợp đồng, tiếp tục hợp tác lại...)"
              value={statusReason}
              onChange={(e) => setStatusReason(e.target.value)}
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="outline" onClick={() => setStatusModalOpen(false)}>
              Hủy
            </Button>
            <Button loading={isChangingStatus} onClick={handleSaveStatus}>
              Cập nhật trạng thái
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
};

export default SupplierDetailPage;
