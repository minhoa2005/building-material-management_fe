import { ProductSpecificationCell, type ProductSpecInfo } from '@shared/components';
import type { Line } from './api';

export function ReturnRequestProductCell({ sku, name, unit, productSpec, productImageUrl }: {
  sku?: string;
  name?: string;
  unit?: string;
  productSpec?: ProductSpecInfo | null;
  productImageUrl?: string;
}) {
  return <div className="min-w-0 space-y-1">
    <ProductSpecificationCell sku={sku} name={name} productSpec={productSpec} productImageUrl={productImageUrl}
      fallbackText="Chưa chọn sản phẩm" showThumbnail />
    {unit && <div className="text-sm text-text-secondary">Đơn vị gốc: {unit}</div>}
  </div>;
}

export function ReturnProductCell({ line }: { line: Line }) {
  return <ProductSpecificationCell sku={line.productSku} name={line.productNameSnapshot} productImageUrl={line.productImageUrl} showThumbnail />;
}
