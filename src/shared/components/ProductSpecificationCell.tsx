import { useMemo, useState } from 'react';
import { useGetProductsQuery } from '@features/products/api/productsApi';
import { useHasPermission } from '@shared/hooks';
import { formatMetreDimensions, formatNominalSize } from '@shared/lib/units';

export interface ProductSpecInfo {
  wholeBaseUnits?: boolean;
  sku?: string | null;
  name?: string | null;
  manufacturerCode?: string | null;
  material?: string | null;
  surface?: string | null;
  color?: string | null;
  nominalSize?: string | null;
  lengthMm?: string | number | null;
  widthMm?: string | number | null;
  heightMm?: string | number | null;
  description?: string | null;
  baseUnit?: string | null;
  imageUrl?: string | null;
}

export interface LotSpecInfo {
  manufacturerLot?: string | null;
  tone?: string | null;
  calibre?: string | null;
  piecesPerCarton?: number | string | null;
}

export interface ProductSpecificationCellProps {
  sku?: string | null;
  name?: string | null;
  productSpec?: ProductSpecInfo | null;
  lotSpec?: LotSpecInfo | null;
  packagingSnapshot?: {
    packageUnit?: string | null;
    baseUnitsPerPackage?: string | number | null;
  } | null;
  baseUnit?: string | null;
  note?: string | null;
  noteLabel?: string;
  fallbackText?: string | null;
  compact?: boolean;
  showThumbnail?: boolean;
  productImageUrl?: string | null;
}

function ProductThumbnail({ url, sku }: { url?: string | null; sku: string }) {
  const [failed, setFailed] = useState(false);
  return url && !failed
    ? <img src={url} alt="" onError={() => setFailed(true)} className="h-9 w-9 shrink-0 rounded-md border border-border-divider object-cover" />
    : <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-border-divider bg-bg-app text-xs">
      {sku.slice(0, 3) || 'SP'}
    </span>;
}

function formatDimensionValue(val: string | number | null | undefined): string {
  if (val == null || val === '') return '';
  const n = Number(val);
  if (!Number.isFinite(n)) return String(val);
  return Number.isInteger(n) ? String(n) : String(val);
}

/**
 * Tra cứu bổ sung thông số sản phẩm từ danh mục khi DTO chưa có sẵn `productSpec`.
 * Tự động bỏ qua nếu toàn bộ dòng đã được BE enrich hoặc người dùng không có quyền `product:read`.
 */
export function useProductSpecLookup(
  items: ReadonlyArray<{ productId?: string | null; productSpec?: ProductSpecInfo | null } | null | undefined>,
): Map<string, ProductSpecInfo> {
  const canReadProducts = useHasPermission('product:read');
  const needsFallback = useMemo(
    () => items.some((item) => Boolean(item?.productId) && !item?.productSpec),
    [items],
  );

  const { data } = useGetProductsQuery(
    { limit: 100 },
    { skip: !canReadProducts || !needsFallback },
  );

  return useMemo(() => {
    const map = new Map<string, ProductSpecInfo>();
    for (const product of data?.data?.items ?? []) {
      if (!product?.id) continue;
      map.set(product.id, {
        sku: product.sku,
        name: product.name,
        manufacturerCode: product.manufacturerCode ?? product.brand ?? null,
        material: product.material ?? null,
        surface: product.surface ?? null,
        color: product.color ?? null,
        nominalSize: product.nominalSize ?? null,
        lengthMm: product.lengthMm ?? null,
        widthMm: product.widthMm ?? null,
        heightMm: product.heightMm ?? product.thicknessMm ?? null,
        description: product.description ?? null,
        baseUnit: product.baseUnit ?? product.baseUom?.code ?? null,
        imageUrl: product.imageUrls?.[0] ?? null,
      });
    }
    return map;
  }, [data]);
}

/**
 * Ghép kích thước sản phẩm ngắn gọn để hiển thị đồng nhất cùng SKU và tên sản phẩm.
 */
export function formatProductSpecSummary(
  spec?: ProductSpecInfo | null,
  _options?: {
    piecesPerCarton?: number | string | null;
    packageUnit?: string | null;
    baseUnit?: string | null;
  },
): string[] {
  if (!spec) return [];
  const parts: string[] = [];

  const length = formatDimensionValue(spec.lengthMm);
  const width = formatDimensionValue(spec.widthMm);
  if (length && width) {
    parts.push(`KT: ${formatMetreDimensions(length, width)}`);
  } else if (spec.nominalSize?.trim()) {
    parts.push(`KT: ${formatNominalSize(spec.nominalSize)}`);
  }

  return parts;
}

/**
 * Ô hiển thị tên hàng hoá chuẩn hoá (SKU - Tên sản phẩm + Kích thước)
 * giúp đối chiếu trực tiếp với hóa đơn nhà cung cấp và danh mục gạch.
 */
export function ProductSpecificationCell({
  sku,
  name,
  productSpec,
  note,
  noteLabel = 'Ghi chú',
  fallbackText,
  showThumbnail,
  productImageUrl,
}: ProductSpecificationCellProps) {
  const resolvedSku = (sku || productSpec?.sku || '').trim();
  const resolvedName = (name || productSpec?.name || '').trim();
  const displayName = resolvedName || (!resolvedSku ? fallbackText || '—' : '');

  const specParts = formatProductSpecSummary(productSpec);
  const noteText = note?.trim();

  const content = (
    <div className="space-y-1 min-w-0">
      <div className="font-medium text-text-main text-(length:--font-size-md) break-words">
        {resolvedSku ? (
          <>
            <span>{resolvedSku}</span>
            {displayName ? (
              <>
                {' - '}
                <span>{displayName}</span>
              </>
            ) : null}
          </>
        ) : (
          <span>{displayName || fallbackText || '—'}</span>
        )}
      </div>

      {specParts.length > 0 && (
        <div className="text-(length:--font-size-sm) text-text-secondary break-words">
          {specParts.join(', ')}
        </div>
      )}

      {noteText && (
        <div className="text-(length:--font-size-sm) text-text-secondary break-words">
          {noteLabel}: {noteText}
        </div>
      )}
    </div>
  );
  const image = productImageUrl || productSpec?.imageUrl;
  return showThumbnail
    ? <div className="flex min-w-0 items-center gap-2"><ProductThumbnail key={image} url={image} sku={resolvedSku} />{content}</div>
    : content;
}
