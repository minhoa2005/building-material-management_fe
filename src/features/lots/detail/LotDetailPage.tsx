import { usePackagingUnit } from '@shared/hooks/usePackagingUnit';
import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeftOutlined,
  CloseOutlined,
  EditOutlined,
  ReloadOutlined,
  LockOutlined,
  SaveOutlined,
  SearchOutlined,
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
  Table,
  Tabs,
  Tag,
  message,
} from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import { useHasPermission } from '@shared/hooks';
import {
  useGetLotByIdQuery,
  useGetLotMovementsQuery,
  useUpdateLotMutation,
  type LotMovementItem,
} from '@features/lots/api/lotsApi';
import { formatQuantity, formatDateTimeVi, formatDayVi } from '@shared/lib/format';

export const LotDetailPage: React.FC = () => {
  const {name: packagingName} = usePackagingUnit();

  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const canUpdate = useHasPermission('product_lot:update');
  const canReadMovements = useHasPermission('stock_movement:read');

  const [activeTab, setActiveTab] = useState<'info' | 'movements'>('info');
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editForm] = Form.useForm();
  const [editErrorMsg, setEditErrorMsg] = useState('');

  const {
    data: lotRes,
    isLoading: isLoadingLot,
    error: lotError,
    refetch: refetchLot,
  } = useGetLotByIdQuery(id || '', { skip: !id });

  const lot = lotRes?.data;

  const {
    data: movementsRes,
    isLoading: isLoadingMovements,
    refetch: refetchMovements,
  } = useGetLotMovementsQuery(
    { lotId: id || '', limit: 50 },
    { skip: !id || !canReadMovements }
  );

  const [updateLot, { isLoading: isUpdating }] = useUpdateLotMutation();

  const movements = movementsRes?.data?.items || [];

  if (isLoadingLot) {
    return <div className="p-6 text-text-muted">Đang tải thông tin định danh lô hàng...</div>;
  }

  if (lotError || !lot) {
    return (
      <div className="p-6">
        <Result
          status="404"
          title="Không tìm thấy lô hàng"
          subTitle="Lô hàng này không tồn tại hoặc đã bị xóa."
          extra={<Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/lots')}>Quay lại</Button>}
        />
      </div>
    );
  }

  const handleOpenEdit = () => {
    setEditErrorMsg('');
    editForm.setFieldsValue({
      manufacturerLot: lot.manufacturerLot,
      tone: lot.tone,
      calibre: lot.calibre,
      identificationStatus: lot.identificationStatus,
      manufacturedOn: lot.manufacturedOn ? lot.manufacturedOn.slice(0, 10) : undefined,
      verificationReference: lot.verificationReference || '',
      notes: lot.notes || '',
    });
    setEditModalOpen(true);
  };

  const handleSaveEdit = async () => {
    setEditErrorMsg('');
    try {
      const values = await editForm.validateFields();

      await updateLot({
        id: lot.id,
        expectedVersion: lot.version,
        expectedUpdatedAt: lot.updatedAt,
        manufacturerLot: values.manufacturerLot?.trim(),
        tone: values.tone?.trim(),
        calibre: values.calibre?.trim(),
        identificationStatus: values.identificationStatus,
        manufacturedOn: values.manufacturedOn || null,
        verificationReference: values.verificationReference?.trim() || null,
        notes: values.notes?.trim() || null,
      }).unwrap();

      message.success('Đã cập nhật thông tin định danh lô.');
      setEditModalOpen(false);
      refetchLot();
    } catch (err: unknown) {
      const apiErr = err as { data?: { message?: string } };
      if (apiErr?.data?.message) {
        setEditErrorMsg(apiErr.data.message);
      } else if (err instanceof Error) {
        setEditErrorMsg(err.message);
      } else {
        setEditErrorMsg('Đã xảy ra lỗi khi cập nhật lô hàng.');
      }
    }
  };

  const movementColumns: ColumnsType<LotMovementItem> = [
    {
      title: 'Thời điểm',
      dataIndex: 'occurredAt',
      key: 'time',
      width: 170,
      render: (d: string) => (
        <span className="text-xs text-text-main font-medium">
          {formatDateTimeVi(d)}
        </span>
      ),
    },
    {
      title: 'Loại giao dịch',
      dataIndex: 'movementType',
      key: 'type',
      width: 150,
      render: (t: string) => <Tag color="blue">{t}</Tag>,
    },
    {
      title: 'Kho / Vị trí',
      key: 'location',
      width: 200,
      render: (_, m) => (
        <div className="text-xs">
          <div className="font-semibold text-text-main">{m.warehouse?.name}</div>
          {m.location && (
            <div className="text-text-muted text-(length:--font-size-sm)">Vị trí: {m.location.code}</div>
          )}
        </div>
      ),
    },
    {
      title: 'Thay đổi (Đơn vị cơ bản)',
      dataIndex: 'changeQtyBase',
      key: 'change',
      width: 160,
      align: 'right',
      render: (val: string) => {
        const isPos = Number(val) > 0;
        return (
          <span
            className={`font-mono text-xs font-bold ${
              isPos ? 'text-status-success' : 'text-status-error'
            }`}
          >
            {formatQuantity(val, lot?.uomName || lot?.uomCode, { signed: true })}
          </span>
        );
      },
    },
    {
      title: 'Tồn sau giao dịch',
      dataIndex: 'resultingBalanceQtyBase',
      key: 'balance',
      width: 160,
      align: 'right',
      render: (val: string) => (
        <span className="font-mono text-xs font-semibold">{formatQuantity(val, lot?.uomName || lot?.uomCode)}</span>
      ),
    },
    {
      title: 'Phiếu liên quan',
      key: 'doc',
      render: (_, m) => {
        if (!m.document || m.document.access === 'UNAVAILABLE') {
          return <span className="text-text-muted text-xs italic">Không thể truy cập</span>;
        }
        return (
          <span className="font-mono text-xs text-brand font-medium">
            {m.document.documentNo} ({m.document.documentKind})
          </span>
        );
      },
    },
  ];

  return (
    <div className="w-full min-w-0 space-y-6 p-6">
      <div className="flex items-center justify-between">
        <Button
          variant="ghost"
          icon={<ArrowLeftOutlined />}
          onClick={() => navigate('/lots')}
        >
          Quay lại
        </Button>

        <div className="flex items-center gap-2">
          {canReadMovements && <Button
            icon={<SearchOutlined />}
            onClick={() => navigate(`/lots/${lot.id}/trace`)}
          >
            Truy xuất
          </Button>}

          <Button
            icon={<ReloadOutlined />}
            onClick={() => {
              refetchLot();
              if (canReadMovements) refetchMovements();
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
        </div>
      </div>

      {lot.stacking && <section className="rounded-xl border border-border-divider p-4">
        <h2>Quy cách xếp theo lô</h2>
        <p>{lot.stacking.cartonsPerLayer} {packagingName.toLocaleLowerCase('vi')}/lớp × {lot.stacking.maxLayers} lớp · {lot.stacking.cartonsPerLayer*lot.stacking.maxLayers} {packagingName.toLocaleLowerCase('vi')}/pallet đầy</p>
        <p>Mặt bằng {lot.stacking.lengthMm} × {lot.stacking.widthMm} mm · Đế {lot.stacking.baseHeightMm} mm · Mỗi lớp {lot.stacking.layerHeightMm} mm</p>
      </section>}
      {/* Header Info */}
      <div className="bg-white rounded-xl border border-border-divider shadow-xs p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-bold text-text-muted bg-bg-neutral px-2 py-0.5 rounded-sm">
                Số lô: {lot.manufacturerLot}
              </span>
              <Tag color={lot.identificationStatus === 'VERIFIED' ? 'green' : 'orange'}>
                {lot.identificationStatus === 'VERIFIED' ? 'Đã kiểm tra' : 'Chưa rõ'}
              </Tag>
              {lot.identityLocked && (
                <Tag color="red" icon={<LockOutlined />}>
                  Đã khóa
                </Tag>
              )}
            </div>
            <h1 className="text-xl font-bold text-text-main mt-2">
              {lot.product?.name || lot.product?.sku || lot.productId || 'Lô hàng'}
              {lot.product?.sku && lot.product?.name ? ` (${lot.product.sku})` : ''}
            </h1>
          </div>

          <div className="flex items-center gap-4 text-xs">
            <div>
              <span className="text-text-muted">Tông màu:</span>
              <div className="font-mono font-bold text-sm text-text-main mt-0.5">
                {lot.tone || '—'}
              </div>
            </div>
            <div className="h-8 w-px bg-border-divider" />
            <div>
              <span className="text-text-muted">Cỡ gạch:</span>
              <div className="font-mono font-bold text-sm text-text-main mt-0.5">
                {lot.calibre || '—'}
              </div>
            </div>
          </div>
        </div>

        {/* Verification facts & References */}
        <div className="pt-4 border-t border-border-divider grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div>
            <span className="text-text-muted">Ngày sản xuất:</span>
            <div className="font-medium text-text-main mt-0.5">
              {lot.manufacturedOn ? formatDayVi(lot.manufacturedOn) : '—'}
            </div>
          </div>
          <div>
            <span className="text-text-muted">Người / Ngày kiểm tra:</span>
            <div className="font-medium text-text-main mt-0.5">
              {lot.verifiedBy?.fullName ? `${lot.verifiedBy.fullName} (${lot.verifiedAt ? formatDayVi(lot.verifiedAt) : ''})` : 'Chưa có'}
            </div>
          </div>
          <div>
            <span className="text-text-muted">Ghi chú xác nhận:</span>
            <div className="font-medium text-text-main mt-0.5">
              {lot.verificationReference || 'Chưa có'}
            </div>
          </div>
        </div>

        {lot.notes && (
          <div className="pt-3 border-t border-border-divider/50 text-xs text-text-secondary">
            <span className="font-medium text-text-main">Ghi chú: </span>
            {lot.notes}
          </div>
        )}
      </div>

      {/* Tabs */}
      <Card className="p-4 space-y-4">
        <Tabs
          activeKey={canReadMovements ? activeTab : 'info'}
          onChange={(k) => setActiveTab(k as 'info' | 'movements')}
          items={[
            {
              key: 'info',
              label: 'Tồn kho hiện tại',
            },
            ...(canReadMovements ? [{
              key: 'movements',
              label: `Lịch sử xuất nhập (${movements.length})`,
            }] : []),
          ]}
        />

        {activeTab === 'info' || !canReadMovements ? (
          <div className="space-y-4">
            {lot.stock && lot.stock.length > 0 ? (
              <Table
                dataSource={lot.stock}
                rowKey={(r) => `${r.warehouse.id}-${r.location?.id || ''}-${r.quality}`}
                pagination={false}
                columns={[
                  {
                    title: 'Kho hàng',
                    key: 'warehouse',
                    render: (_, s) => <strong>{s.warehouse.name} ({s.warehouse.code})</strong>,
                  },
                  {
                    title: 'Vị trí',
                    key: 'location',
                    render: (_, s) => s.location?.name || s.location?.code || '—',
                  },
                  {
                    title: 'Chất lượng',
                    dataIndex: 'quality',
                    key: 'quality',
                  },
                  {
                    title: 'Số lượng',
                    dataIndex: 'quantityBase',
                    key: 'qty',
                    align: 'right',
                    render: (q: string | null) => <span className="font-mono font-bold text-brand">{q == null ? '—' : formatQuantity(q, lot.uomName || lot.uomCode)}</span>,
                  },
                ]}
              />
            ) : (
              <EmptyState description="Không có tồn kho trong các kho được phân công" />
            )}
          </div>
        ) : (
          <Table
            columns={movementColumns}
            dataSource={movements}
            rowKey="id"
            loading={isLoadingMovements}
            pagination={{ pageSize: 10 }}
            locale={{ emptyText: <EmptyState description="Chưa có lịch sử xuất nhập nào cho lô này" /> }}
          />
        )}
      </Card>

      {/* Edit Modal (Owner only) */}
      <Dialog
        open={editModalOpen}
        onClose={() => setEditModalOpen(false)}
        title={`Sửa thông tin lô: ${lot.manufacturerLot}`}
        className="max-w-md"
      >
        <Form form={editForm} layout="vertical" className="space-y-4 p-4">
          {editErrorMsg && <Alert type="error" message={editErrorMsg} showIcon />}

          {lot.identityLocked && (
            <Alert
              type="warning"
              message="Lô đã phát sinh giao dịch hoặc tồn kho nên không thể sửa Số lô nhà máy, Tông màu và Cỡ gạch."
              showIcon
            />
          )}

          <Form.Item
            name="manufacturerLot"
            label="Số lô nhà máy (*)"
            rules={[{ required: true, message: 'Nhập số lô nhà máy.' }]}
          >
            <Input disabled={lot.identityLocked} className="font-mono uppercase" />
          </Form.Item>

          <div className="grid grid-cols-2 gap-3">
            <Form.Item
              name="tone"
              label="Tông màu"
              rules={[
                { required: lot.identificationStatus === 'VERIFIED', whitespace: true, message: 'Nhập mã tone.' },
                { max: 20, message: 'Tối đa 20 ký tự.' },
              ]}
            >
              <Input disabled={lot.identityLocked} className="font-mono" />
            </Form.Item>
            <Form.Item
              name="calibre"
              label="Cỡ gạch"
              rules={[
                { required: lot.identificationStatus === 'VERIFIED', whitespace: true, message: 'Nhập mã cỡ gạch.' },
                { max: 20, message: 'Tối đa 20 ký tự.' },
              ]}
            >
              <Input disabled={lot.identityLocked} className="font-mono" />
            </Form.Item>
          </div>

          <Form.Item name="manufacturedOn" label="Ngày sản xuất">
            <Input type="date" />
          </Form.Item>

          <Form.Item
            name="verificationReference"
            label="Căn cứ xác minh"
            rules={[{ max: 500, message: 'Tối đa 500 ký tự.' }]}
          >
            <Input.TextArea rows={2} placeholder="Số tem nhãn, biên bản kiểm hàng thực tế..." />
          </Form.Item>

          <Form.Item name="notes" label="Ghi chú" rules={[{ max: 500, message: 'Tối đa 500 ký tự.' }]}>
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
    </div>
  );
};

export default LotDetailPage;
