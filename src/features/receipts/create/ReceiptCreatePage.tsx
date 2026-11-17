import { Navigate, useSearchParams } from 'react-router-dom';
import { ArrowLeftOutlined } from '@ant-design/icons';
import { Alert, Button, PageContainer, PageHeader, SectionCard, Select } from '@shared/ui';
import { useHasPermission, useNavigateBack } from '@shared/hooks';
import { GOODS_RECEIPT_KINDS, receiptCreatePermission, useGetGenericReceiptDetailQuery, type GoodsReceiptKind } from '../api/receiptsApi';
import { OtherReceiptForm } from './OtherReceiptForm';
import { SourceReceiptForm, SourceReceiptPicker } from './SourceReceiptForm';

type DirectReceiptKind = Exclude<GoodsReceiptKind, 'PURCHASE'>;

const titles: Record<DirectReceiptKind, string> = {
  OTHER: 'Phiếu nhập khác',
  CUSTOMER_RETURN: 'Phiếu nhập hàng khách trả',
  FAILED_DELIVERY: 'Phiếu nhập giao thất bại',
  TRANSFER: 'Phiếu nhập điều chuyển',
};

export function ReceiptCreatePage() {
  const [params, setParams] = useSearchParams();
  const goBack = useNavigateBack('/receipts');
  const canPurchase = useHasPermission(receiptCreatePermission.PURCHASE);
  const canReturn = useHasPermission(receiptCreatePermission.CUSTOMER_RETURN);
  const canFailed = useHasPermission(receiptCreatePermission.FAILED_DELIVERY);
  const canTransfer = useHasPermission(receiptCreatePermission.TRANSFER);
  const canOther = useHasPermission(receiptCreatePermission.OTHER);
  const allowed: Record<GoodsReceiptKind, boolean> = {
    PURCHASE: canPurchase,
    CUSTOMER_RETURN: canReturn,
    FAILED_DELIVERY: canFailed,
    TRANSFER: canTransfer,
    OTHER: canOther,
  };
  const directOptions = GOODS_RECEIPT_KINDS.filter(
    (item): item is { value: DirectReceiptKind; label: string } => item.value !== 'PURCHASE' && allowed[item.value],
  );
  const requested = params.get('kind');
  const requestedKind = GOODS_RECEIPT_KINDS.find(item => item.value === requested)?.value;
  const fallbackKind: DirectReceiptKind | undefined = canOther ? 'OTHER' : directOptions[0]?.value;
  const kind: DirectReceiptKind | undefined =
    requestedKind && requestedKind !== 'PURCHASE' ? requestedKind : fallbackKind;
  const id = params.get('sourceId') ?? '';
  const locked = Boolean(id && params.get('locked') !== 'false');
  const editId = kind === 'OTHER' ? params.get('editId') ?? '' : '';
  const editQuery = useGetGenericReceiptDetailQuery(editId, { skip: !editId || !canOther });
  const editing = editQuery.currentData?.data;

  if (requestedKind === 'PURCHASE') {
    return canPurchase ? (
      <Navigate to="/inspections/create" replace />
    ) : (
      <Alert type="warning" title="Bạn không có quyền lập loại phiếu nhập này" />
    );
  }

  if (!kind || !allowed[kind]) {
    if (!requestedKind && canPurchase) {
      return (
        <PageContainer>
          <PageHeader
            title="Tạo phiếu nhập kho"
            breadcrumbItems={[{ title: 'Phiếu nhập kho', path: '/receipts' }, 'Tạo phiếu']}
            extra={<Button variant="outline" leftIcon={<ArrowLeftOutlined />} onClick={goBack}>Quay lại</Button>}
          />
          <Alert
            type="info"
            showIcon
            title="Nhập hàng theo đơn mua (PO) cần thực hiện kiểm hàng trước khi lập phiếu nhập."
            action={<Button type="primary" to="/inspections/create">Kiểm hàng PO</Button>}
          />
        </PageContainer>
      );
    }
    return <Alert type="warning" title="Bạn không có quyền lập loại phiếu nhập này" />;
  }

  return (
    <PageContainer>
      <PageHeader
        title={editing ? `Sửa ${editing.documentNo}` : titles[kind]}
        breadcrumbItems={[{ title: 'Phiếu nhập kho', path: '/receipts' }, editing ? 'Sửa bản nháp' : 'Tạo phiếu']}
        extra={<Button variant="outline" leftIcon={<ArrowLeftOutlined />} onClick={goBack}>Quay lại</Button>}
      />
      <SectionCard title="Loại phiếu nhập" className="!mb-0">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <label className="block space-y-1.5">
            <span className="block text-xs font-medium text-text-secondary">
              Loại phiếu nhập <span className="text-status-danger">*</span>
            </span>
            <Select
              aria-label="Loại phiếu nhập"
              className="w-full"
              options={directOptions}
              value={kind}
              disabled={Boolean(editId) || locked}
              onChange={value => setParams({ kind: value })}
            />
          </label>
          {kind !== 'OTHER' && (
            <label className="block space-y-1.5">
              <span className="block text-xs font-medium text-text-secondary">
                Chứng từ nguồn <span className="text-status-danger">*</span>
              </span>
              <SourceReceiptPicker
                key={kind}
                kind={kind}
                id={id}
                locked={locked}
                className="w-full"
                onChange={next => setParams(next ? { kind, sourceId: next, locked: 'false' } : { kind }, { replace: true })}
              />
            </label>
          )}
        </div>
        {!editId && !locked && canPurchase && (
          <Alert
            type="info"
            showIcon
            className="mt-4"
            title="Nhập hàng theo đơn mua (PO) cần thực hiện kiểm hàng trước khi lập phiếu nhập."
            action={<Button size="small" variant="outline" to="/inspections/create">Kiểm hàng PO</Button>}
          />
        )}
      </SectionCard>
      {kind === 'OTHER' ? !editId ? <OtherReceiptForm />
        : editQuery.isFetching && !editing ? <p>Đang tải bản nháp…</p>
        : editing?.documentKind === 'OTHER' && editing.capabilities?.edit ? <OtherReceiptForm key={editId} receipt={editing} />
        : <Alert type="warning" title="Không thể sửa phiếu này" />
        : <SourceReceiptForm key={`${kind}:${id}`} kind={kind} id={id} />}
    </PageContainer>
  );
}
