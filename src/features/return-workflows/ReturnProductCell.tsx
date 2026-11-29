import { AppstoreOutlined } from '@ant-design/icons';
import { ProductSpecificationCell, type ProductSpecInfo } from '@shared/components';
import type { Line } from './api';

export function ReturnRequestProductCell({ sku, name, unit, productSpec }: {
  sku?: string;
  name?: string;
  unit?: string;
  productSpec?: ProductSpecInfo | null;
}) {
  return <div className="flex min-w-0 items-start gap-3">
    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-sm border border-border-divider bg-bg-app text-lg text-text-secondary">
      <AppstoreOutlined aria-hidden />
    </span>
    <div className="min-w-0 space-y-1">
      <ProductSpecificationCell sku={sku} name={name} productSpec={productSpec} fallbackText="Chưa chọn sản phẩm" />
      {unit && <div className="text-sm text-text-secondary">Đơn vị gốc: {unit}</div>}
    </div>
  </div>;
}

export function ReturnProductCell({ line }: { line: Line }) {
  return <div className="flex min-w-0 items-center gap-3 py-1">
    {line.productImageUrl
      ? <img src={line.productImageUrl} alt="" className="h-10 w-10 shrink-0 rounded-md border border-border-divider object-cover" />
      : <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-border-divider bg-bg-app text-sm">{line.productSku?.slice(0, 3) || 'SP'}</span>}
    <span className="break-words font-medium">{line.productSku && line.productSku + ' - '}{line.productNameSnapshot || '—'}</span>
  </div>;
}
