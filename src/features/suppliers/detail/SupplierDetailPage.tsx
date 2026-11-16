import React, { useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  ArrowLeftOutlined,
  CheckOutlined,
  CloseOutlined,
  EditOutlined,
  ReloadOutlined,
  SaveOutlined,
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
import { useHasPermission, useNavigateBack } from '@shared/hooks';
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
  const goBack = useNavigateBack('/suppliers');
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
          subTitle="Chỉ Chủ cửa hàng hoặc Kế toán mới có quyền xem thông tin Nhà cung cấp."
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
          subTitle="Nhà cung cấp này không tồn tại hoặc đã bị xóa."
          extra={<Button icon={<ArrowLeftOutlined />} onClick={goBack}>Quay lại</Button>}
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

  const DOC_STATUS_LABELS: Record<string, string> = {
    DRAFT: 'Bản nháp',
    OPEN: 'Chờ nhận',
    PARTIALLY_RECEIVED: 'Nhận một phần',
    COMPLETED: 'Hoàn tất',
    CLOSED: 'Đã đóng',
    CANCELLED: 'Đã hủy',
    POSTED: 'Đã nhập kho',
    PENDING_REVIEW: 'Chờ duyệt',
    REVERSED: 'Đã hoàn tác',
    RETURNED: 'Đã trả hàng',
  };

  const HISTORY_ACTION_LABELS: Record<string, string> = {
    CREATE_SUPPLIER: 'Tạo nhà cung cấp',
    UPDATE_SUPPLIER: 'Cập nhật thông tin',
    CHANGE_COOPERATION_STATUS: 'Đổi trạng thái',
    UPDATE_COOPERATION_STATUS: 'Đổi trạng thái',
  };

  const formatHistoryDetails = (details?: Record<string, unknown> | null) => {
    if (!details) return '—';
    if (typeof details.reason === 'string' && details.reason.trim()) {
      return `Lý do: ${details.reason}`;
    }
    if (typeof details.name === 'string' && details.name.trim()) {
      return `Tên: ${details.name}`;
    }
    const entries = Object.entries(details).filter(([, v]) => v !== null && v !== undefined && v !== '');
    if (entries.length === 0) return '—';
    return entries.map(([k, v]) => `${k}: ${typeof v === 'string' ? v : JSON.stringify(v)}`).join(' · ');
  };

  const docColumns: ColumnsType<SupplierDocumentItem> = [
    {
      title: 'Số phiếu',
      dataIndex: 'documentNo',
      key: 'documentNo',
      width: 170,
      render: (no: string) => <span className="font-mono font-bold text-brand">{no}</span>,
    },
    {
      title: 'Kho',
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
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      width: 150,
      render: (st: string) => <Tag>{DOC_STATUS_LABELS[st] || st}</Tag>,
    },
    {
      title: 'Số dòng',
      dataIndex: 'lineCount',
      key: 'lineCount',
      render: (cnt?: number) => (cnt ? `${cnt} mặt hàng` : '—'),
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
      title: 'Thao tác',
      dataIndex: 'action',
      key: 'action',
      width: 180,
      render: (a: string) => <Tag color="blue">{HISTORY_ACTION_LABELS[a] || a}</Tag>,
    },
    {
      title: 'Người thực hiện',
      key: 'actor',
      width: 180,
      render: (_, h) => h.actor?.fullName || 'Hệ thống',
    },
    {
      title: 'Nội dung',
      key: 'details',
      render: (_, h) => (
        <span className="text-xs text-text-secondary">
          {formatHistoryDetails(h.details as Record<string, unknown> | undefined)}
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
          onClick={goBack}
        >
          Quay lại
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
              Sửa
            </Button>
          )}

          {canActivate && (
            <Button
              variant="outline"
              icon={<SwapOutlined />}
              onClick={handleOpenStatusModal}
            >
              Trạng thái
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
                  ? 'Đang hợp tác'
                  : supplier.cooperationStatus === 'SUSPENDED'
                  ? 'Tạm dừng'
                  : 'Ngừng hợp tác'}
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
              label: 'Thông tin chung',
            },
            {
              key: 'documents',
              label: `Phiếu liên quan (${documents.length})`,
            },
            {
              key: 'history',
              label: `Lịch sử thay đổi (${historyEvents.length})`,
            },
          ]}
        />

        {activeTab === 'info' ? (
          <div className="space-y-4 text-xs text-text-main p-2">
            <div>
              <span className="font-semibold text-text-muted uppercase tracking-wider">
                Ghi chú:
              </span>
              <div className="mt-1 p-3 bg-bg-neutral rounded border border-border-divider">
                {supplier.notes || 'Chưa có ghi chú cho nhà cung cấp này.'}
              </div>
            </div>
          </div>
        ) : activeTab === 'documents' ? (
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <span className="text-xs text-text-muted">Loại phiếu:</span>
              <Select
                value={docKind}
                onChange={setDocKind}
                options={[
                  { value: 'PO', label: 'Đơn mua hàng', disabled: !canReadPO },
                  { value: 'GR_PURCHASE', label: 'Phiếu nhập kho', disabled: !canReadReceipts },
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
                ? 'Không có phiếu nào trong các kho được phân công'
                : 'Bạn không có quyền xem loại phiếu này'} /> }}
            />
          </div>
        ) : (
          <Table
            columns={historyColumns}
            dataSource={historyEvents}
            rowKey="id"
            loading={isLoadingHistory}
            pagination={{ pageSize: 10 }}
            locale={{ emptyText: <EmptyState description="Chưa có lịch sử thay đổi nào" /> }}
          />
        )}
      </Card>

      {/* Edit Modal (Accountant only) */}
      <Dialog
        open={editModalOpen && canUpdate}
        onClose={() => setEditModalOpen(false)}
        title={`Sửa thông tin: ${supplier.name}`}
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
            <Button variant="outline" leftIcon={<CloseOutlined />} onClick={() => setEditModalOpen(false)}>
              Hủy
            </Button>
            <Button leftIcon={<SaveOutlined />} loading={isUpdating} onClick={handleSaveEdit}>
              Lưu
            </Button>
          </div>
        </Form>
      </Dialog>

      {/* Status Modal (Owner only) */}
      <Dialog
        open={statusModalOpen && canActivate}
        onClose={() => setStatusModalOpen(false)}
        title={`Đổi trạng thái: ${supplier.name}`}
        className="max-w-md"
      >
        <div className="space-y-4 p-4">
          {statusErrorMsg && <Alert type="error" message={statusErrorMsg} showIcon />}

          <div className="space-y-2">
            <label className="text-sm font-semibold text-text-main">
              Trạng thái mới (*):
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
                  Đang hợp tác (cho phép tạo đơn mua mới)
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
                  Tạm dừng (tạm ngưng tạo đơn mua mới)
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
                  Ngừng hợp tác (chặn tạo đơn mua mới)
                </span>
              </label>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-text-main">
              Lý do thay đổi (*):
            </label>
            <Input.TextArea
              rows={3}
              maxLength={300}
              showCount
              placeholder="Nhập lý do (ví dụ: nhà máy bảo trì, hết hợp đồng, hợp tác lại...)"
              value={statusReason}
              onChange={(e) => setStatusReason(e.target.value)}
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="outline" leftIcon={<CloseOutlined />} onClick={() => setStatusModalOpen(false)}>
              Hủy
            </Button>
            <Button leftIcon={<CheckOutlined />} loading={isChangingStatus} onClick={handleSaveStatus}>
              Cập nhật
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
};

export default SupplierDetailPage;
