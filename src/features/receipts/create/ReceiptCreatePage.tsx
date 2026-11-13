import { Navigate, useSearchParams } from 'react-router-dom';
import { ArrowLeftOutlined } from '@ant-design/icons';
import { Alert, Button, PageContainer, PageHeader, Select } from '@shared/ui';
import { InboundProcessBar } from '@shared/components';
import { useHasPermission, useNavigateBack } from '@shared/hooks';
import { GOODS_RECEIPT_KINDS, receiptCreatePermission, useGetGenericReceiptDetailQuery, type GoodsReceiptKind } from '../api/receiptsApi';
import { OtherReceiptForm } from './OtherReceiptForm';
import { SourceReceiptForm, SourceReceiptPicker } from './SourceReceiptForm';

const titles = { OTHER: 'Phiếu nhập khác', CUSTOMER_RETURN: 'Phiếu nhập hàng khách trả',
  FAILED_DELIVERY: 'Phiếu nhập giao thất bại', TRANSFER: 'Phiếu nhập điều chuyển', PURCHASE: 'Phiếu nhập mua hàng' };

export function ReceiptCreatePage() {
  const [params, setParams] = useSearchParams();
  const goBack = useNavigateBack('/receipts');
  const canPurchase = useHasPermission(receiptCreatePermission.PURCHASE);
  const canReturn = useHasPermission(receiptCreatePermission.CUSTOMER_RETURN);
  const canFailed = useHasPermission(receiptCreatePermission.FAILED_DELIVERY);
  const canTransfer = useHasPermission(receiptCreatePermission.TRANSFER);
  const canOther = useHasPermission(receiptCreatePermission.OTHER);
  const allowed: Record<GoodsReceiptKind, boolean> = { PURCHASE: canPurchase, CUSTOMER_RETURN: canReturn,
    FAILED_DELIVERY: canFailed, TRANSFER: canTransfer, OTHER: canOther };
  const options = GOODS_RECEIPT_KINDS.filter(kind => allowed[kind.value]);
  const requested = params.get('kind');
  const kind = GOODS_RECEIPT_KINDS.find(kind => kind.value === requested)?.value ?? (canOther ? 'OTHER' : options[0]?.value ?? 'OTHER');
  const id = params.get('sourceId') ?? '';
  const locked = Boolean(id && params.get('locked') !== 'false');
  const editId = kind === 'OTHER' ? params.get('editId') ?? '' : '';
  const editQuery = useGetGenericReceiptDetailQuery(editId, { skip: !editId || !canOther });
  const editing = editQuery.currentData?.data;
  if (!allowed[kind]) return <Alert type="warning" message="Bạn không có quyền lập loại phiếu nhập này" />;
  if (kind === 'PURCHASE') return <Navigate to="/inspections/create" replace />;

  const selection = <Select aria-label="Loại phiếu nhập" options={options} value={kind} disabled={Boolean(editId) || locked}
    className="min-w-44" onChange={value => setParams({ kind: value })} />;
  return <PageContainer>
    <InboundProcessBar activeKeyOverride="receipts" />
    <PageHeader title={<div className="flex flex-wrap items-center gap-3">
      <span>{editing ? `Sửa ${editing.documentNo}` : titles[kind]}</span>{selection}
      {kind !== 'OTHER' && <SourceReceiptPicker key={kind} kind={kind} id={id} locked={locked}
        onChange={next => setParams(next ? { kind, sourceId: next, locked: 'false' } : { kind }, { replace: true })} />}
    </div>} breadcrumbItems={[{ title: 'Phiếu nhập kho', path: '/receipts' }]} />
    <div className="flex flex-wrap items-center justify-between gap-3">
      <Button variant="outline" leftIcon={<ArrowLeftOutlined />} onClick={goBack}>Quay lại</Button>
    </div>
    {kind === 'OTHER' ? !editId ? <OtherReceiptForm />
      : editQuery.isFetching && !editing ? <p>Đang tải bản nháp…</p>
      : editing?.documentKind === 'OTHER' && editing.capabilities?.edit ? <OtherReceiptForm key={editId} receipt={editing} />
      : <Alert type="warning" message="Không thể sửa phiếu này" />
      : <SourceReceiptForm key={`${kind}:${id}`} kind={kind} id={id} />}
  </PageContainer>;
}
