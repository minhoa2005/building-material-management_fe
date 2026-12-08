import { isDocumentKindVisible, isReceiptCreateKindVisible } from '@config/salesVisibility';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { ArrowLeftOutlined, InfoCircleOutlined } from '@ant-design/icons';
import { Alert, Button, DetailPageSkeleton, PageContainer, PageHeader, SectionCard, Select } from '@shared/ui';
import { useHasPermission, useNavigateBack } from '@shared/hooks';
import { GOODS_RECEIPT_KINDS, receiptCreatePermission, useGetGenericReceiptDetailQuery } from '../api/receiptsApi';
import type { GoodsReceiptKind } from '@shared/types/receipts/receipt.types';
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
    CUSTOMER_RETURN: canReturn && isDocumentKindVisible('CUSTOMER_RETURN'),
    FAILED_DELIVERY: canFailed && isReceiptCreateKindVisible('FAILED_DELIVERY'),
    TRANSFER: canTransfer && isReceiptCreateKindVisible('TRANSFER'),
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
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button variant="outline" leftIcon={<ArrowLeftOutlined />} onClick={goBack}>Quay lại</Button>
          </div>
          <Alert
            type="info"
            showIcon
            title="Nhập hàng theo đơn mua dùng màn Tạo phiếu nhập kho."
            action={<Button type="primary" to="/inspections/create">Mở màn Tạo phiếu nhập kho</Button>}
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
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="outline" leftIcon={<ArrowLeftOutlined />} onClick={goBack}>Quay lại</Button>
      </div>
      <SectionCard title="Loại phiếu nhập" className="!mb-0">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <label className="block space-y-2">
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
            <label className="block space-y-2">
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
          <p className="mt-4 flex flex-wrap items-center gap-2 border-t border-border-divider pt-3 text-xs leading-relaxed text-text-secondary">
            <InfoCircleOutlined className="shrink-0 text-brand" aria-hidden />
            <span>Muốn nhập hàng từ đơn mua?</span>
            <Link className="font-medium text-brand hover:underline" to="/inspections/create">
              Mở màn Tạo phiếu nhập kho
            </Link>
            <span>để nhập kho theo đơn mua.</span>
          </p>
        )}
      </SectionCard>
      {kind === 'OTHER' ? !editId ? <OtherReceiptForm />
        : editQuery.isFetching && !editing ? (
          <DetailPageSkeleton compact ariaLabel="Đang tải bản nháp phiếu nhập" tableRows={4} tableColumns={6} />
        )
        : editing?.documentKind === 'OTHER' && editing.capabilities?.edit ? <OtherReceiptForm key={editId} receipt={editing} onVersionConflict={() => { void editQuery.refetch(); }} />
        : <Alert type="warning" title="Không thể sửa phiếu này" />
        : <SourceReceiptForm key={`${kind}:${id}`} kind={kind} id={id} />}
    </PageContainer>
  );
}
