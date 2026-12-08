import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AppstoreOutlined,
  CloseCircleOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import { Button, Input, Spin, Tag, type InputRef } from '@shared/ui';
import { useDebounce } from '@shared/hooks/useDebounce';
import { formatMetreDimensions } from '@shared/lib/units';
import { useUnitName } from '@shared/lib/useUnitName';

export interface ProductSearchItem {
  id: string;
  sku?: string | null;
  name: string;
  baseUnit?: string | null;
  lengthMm?: string | number | null;
  widthMm?: string | number | null;
  imageUrls?: string[];
}

export interface ProductRemoteSearchResult<T extends ProductSearchItem> {
  items: T[];
  isFetching: boolean;
  isError: boolean;
  refetch: () => void;
}

export interface ProductSearchInputProps<T extends ProductSearchItem> {
  products?: T[];
  useRemoteSearch?: (term: string, skip: boolean) => ProductRemoteSearchResult<T>;
  loading?: boolean;
  disabled?: boolean;
  selectedProductIds?: ReadonlySet<string>;
  ariaLabel?: string;
  placeholder?: string;
  onSelectProduct: (product: T) => void;
}

function useNoopRemoteSearch<T extends ProductSearchItem>(): ProductRemoteSearchResult<T> {
  return { items: [], isFetching: false, isError: false, refetch: () => {} };
}

export function ProductSearchInput<T extends ProductSearchItem>({
  products,
  useRemoteSearch,
  loading = false,
  disabled = false,
  selectedProductIds,
  ariaLabel = 'Tìm kiếm sản phẩm',
  placeholder = 'Tìm kiếm sản phẩm theo tên, mã hàng, kích thước để thêm vào bảng...',
  onSelectProduct,
}: ProductSearchInputProps<T>) {
  const unitName = useUnitName();
  const [searchTerm, setSearchTerm] = useState('');
  const [instantSearchTerm, setInstantSearchTerm] = useState<string | null>(null);
  const debouncedSearchTerm = useDebounce(searchTerm, 300);
  const effectiveSearchTerm =
    instantSearchTerm !== null
      ? instantSearchTerm
      : searchTerm.trim()
        ? debouncedSearchTerm
        : '';
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<InputRef>(null);

  const remote = products === undefined;
  const term = effectiveSearchTerm.trim();
  const waitingForDebounce = remote && searchTerm.trim() !== term;
  const showResults = isOpen && !disabled && Boolean(remote ? searchTerm.trim() : term);

  const remoteHook = (useRemoteSearch ?? useNoopRemoteSearch) as (
    q: string,
    skip: boolean,
  ) => ProductRemoteSearchResult<T>;
  const remoteSearch = remoteHook(term, !remote || !showResults || waitingForDebounce || !term);

  const filteredProducts = useMemo(() => {
    const query = effectiveSearchTerm.trim().toLowerCase();
    if (!products || !query) {
      return [];
    }
    return products
      .filter((p) => {
        const matchSku = p.sku?.toLowerCase().includes(query);
        const matchName = p.name?.toLowerCase().includes(query);
        const matchDim =
          p.lengthMm && p.widthMm && `${p.lengthMm}x${p.widthMm}`.toLowerCase().includes(query);
        return matchSku || matchName || matchDim;
      })
      .slice(0, 20);
  }, [products, effectiveSearchTerm]);

  const results = remote ? remoteSearch.items : filteredProducts;
  const loadingResults = remote ? waitingForDebounce || remoteSearch.isFetching : loading;

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const handleSelect = (product: T) => {
    if (selectedProductIds?.has(product.id)) {
      return;
    }
    onSelectProduct(product);
    setSearchTerm('');
    setInstantSearchTerm(null);
    setIsOpen(false);
    inputRef.current?.blur();
  };

  return (
    <div ref={containerRef} className="relative w-full">
      <div className="relative">
        <Input
          ref={inputRef}
          value={searchTerm}
          onChange={(e) => {
            const nextValue = e.target.value;
            setSearchTerm(nextValue);
            setInstantSearchTerm(null);
            setIsOpen(Boolean(nextValue.trim()));
          }}
          onFocus={() => {
            if (searchTerm.trim()) {
              setIsOpen(true);
            }
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              setInstantSearchTerm(searchTerm);
              if (searchTerm.trim()) {
                setIsOpen(true);
              }
            }
          }}
          placeholder={placeholder}
          aria-label={ariaLabel}
          maxLength={remote ? 200 : undefined}
          disabled={disabled}
          prefix={<SearchOutlined className="text-text-secondary" />}
          suffix={
            searchTerm ? (
              <button
                type="button"
                onClick={() => {
                  setSearchTerm('');
                  setInstantSearchTerm(null);
                  setIsOpen(false);
                }}
                className="text-text-secondary hover:text-text-main transition-colors"
                aria-label="Đặt lại từ khóa tìm kiếm"
              >
                <CloseCircleOutlined />
              </button>
            ) : null
          }
          className="h-10 text-(length:--font-size-md) rounded-md bg-bg-card"
        />
      </div>

      {showResults && (
        <div
          className="absolute left-0 right-0 top-full mt-2 z-30 max-h-80 overflow-y-auto rounded-md border border-border-divider bg-bg-card shadow-lg divide-y divide-border-divider"
          role="listbox"
          aria-label="Danh sách kết quả tìm kiếm sản phẩm"
        >
          {loadingResults ? (
            <div role="status" className="flex items-center justify-center gap-2 p-4 text-(length:--font-size-md) text-text-secondary">
              <Spin size="small" />
              <span>Đang tải danh sách sản phẩm...</span>
            </div>
          ) : remote && remoteSearch.isError ? (
            <div className="flex items-center justify-center gap-2 p-4 text-(length:--font-size-md) text-text-secondary">
              <span role="status">Không thể tải kết quả tìm kiếm</span>
              <Button variant="ghost" size="small" onClick={() => remoteSearch.refetch()}>
                Thử lại
              </Button>
            </div>
          ) : results.length === 0 ? (
            <div className="p-4 text-center text-(length:--font-size-md) text-text-secondary">
              Không tìm thấy sản phẩm phù hợp
            </div>
          ) : (
            results.map((product) => {
              const isAdded = Boolean(selectedProductIds?.has(product.id));
              const imageUrl = product.imageUrls?.[0];
              const dimensions =
                product.lengthMm && product.widthMm
                  ? formatMetreDimensions(product.lengthMm, product.widthMm)
                  : null;
              const fullTitle = product.sku ? `${product.sku} - ${product.name}` : product.name;

              return (
                <div
                  key={product.id}
                  onClick={() => handleSelect(product)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleSelect(product);
                    }
                  }}
                  tabIndex={isAdded ? -1 : 0}
                  role="option"
                  aria-selected={isAdded}
                  aria-disabled={isAdded || undefined}
                  className={
                    isAdded
                      ? 'flex items-center justify-between gap-3 p-3 bg-bg-app opacity-75 cursor-not-allowed'
                      : 'group flex items-center justify-between gap-3 p-3 bg-bg-card hover:bg-bg-row-active cursor-pointer transition-colors duration-150 focus:bg-bg-row-active focus:outline-none'
                  }
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="w-11 h-11 shrink-0 rounded-sm border border-border-divider overflow-hidden bg-bg-app flex items-center justify-center group-hover:border-brand/40 transition-colors">
                      {imageUrl ? (
                        <img
                          src={imageUrl}
                          alt={product.name}
                          className="w-full h-full object-cover"
                          loading="lazy"
                        />
                      ) : (
                        <AppstoreOutlined className="text-(length:--font-size-xl) text-text-secondary group-hover:text-brand transition-colors" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div
                        className="flex flex-wrap items-baseline gap-x-1.5 text-(length:--font-size-md) font-medium text-text-main group-hover:text-brand transition-colors"
                        title={fullTitle}
                      >
                        <span className="truncate">{product.name}</span>
                        {product.sku && (
                          <span className="text-(length:--font-size-sm) text-text-secondary font-normal shrink-0">
                            ({product.sku})
                          </span>
                        )}
                      </div>
                      {(dimensions || product.baseUnit) && (
                        <div className="flex items-center gap-2 flex-wrap">
                          {dimensions && (
                            <span className="text-(length:--font-size-sm) text-text-secondary">
                              KT: {dimensions}
                            </span>
                          )}
                          {product.baseUnit && (
                            <span className="text-(length:--font-size-sm) text-text-secondary">
                              Đơn vị gốc:{' '}
                              <strong className="text-text-main font-medium">
                                {unitName(product.baseUnit)}
                              </strong>
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                  {isAdded && (
                    <Tag className="m-0 shrink-0 text-(length:--font-size-sm) text-text-main!">
                      Đã thêm
                    </Tag>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
