import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AppstoreOutlined,
  CloseCircleOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import { Button, Input, Spin, type InputRef } from '@shared/ui';
import { useDebounce } from '@shared/hooks/useDebounce';
import { useSearchReplenishmentProductsQuery } from '../api/replenishmentsApi';
import type { ReplenishmentOptionProduct } from '@shared/types/replenishments/replenishment.types';
import { formatMetreDimensions } from '@shared/lib/units';

export interface ReplenishmentProductSearchProps {
  products?: ReplenishmentOptionProduct[];
  loading?: boolean;
  disabled?: boolean;
  onSelectProduct: (product: ReplenishmentOptionProduct) => void;
}

export const ReplenishmentProductSearch = ({
  products,
  loading = false,
  disabled = false,
  onSelectProduct,
}: ReplenishmentProductSearchProps) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [instantSearchTerm, setInstantSearchTerm] = useState<string | null>(null);
  const debouncedSearchTerm = useDebounce(searchTerm, 300);
  const effectiveSearchTerm = instantSearchTerm !== null ? instantSearchTerm : (searchTerm.trim() ? debouncedSearchTerm : '');
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<InputRef>(null);
  const remote = products === undefined;
  const term = effectiveSearchTerm.trim();
  const waitingForDebounce = remote && searchTerm.trim() !== term;
  const showResults = isOpen && !disabled && Boolean(remote ? searchTerm.trim() : term);
  const search = useSearchReplenishmentProductsQuery(term, {
    skip: !remote || !showResults || waitingForDebounce || !term,
  });

  const filteredProducts = useMemo(() => {
    const term = effectiveSearchTerm.trim().toLowerCase();
    if (!products || !term) {
      return [];
    }
    return products
      .filter((p) => {
        const matchSku = p.sku?.toLowerCase().includes(term);
        const matchName = p.name?.toLowerCase().includes(term);
        const matchDim =
          p.lengthMm && p.widthMm && `${p.lengthMm}x${p.widthMm}`.toLowerCase().includes(term);
        return matchSku || matchName || matchDim;
      })
      .slice(0, 20);
  }, [products, effectiveSearchTerm]);
  const results = remote ? search.currentData?.data.items ?? [] : filteredProducts;
  const loadingResults = remote ? waitingForDebounce || search.isFetching : loading;

  // Đóng dropdown khi click ra ngoài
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

  const handleSelect = (product: ReplenishmentOptionProduct) => {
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
            if (nextValue.trim()) {
              setIsOpen(true);
            } else {
              setIsOpen(false);
            }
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
          placeholder="Tìm kiếm sản phẩm theo tên, mã hàng, kích thước để thêm vào bảng..."
          aria-label="Tìm kiếm sản phẩm"
          maxLength={remote ? 200 : undefined}
          disabled={disabled}
          prefix={<SearchOutlined className="text-text-tertiary" />}
          suffix={
            searchTerm ? (
              <button
                type="button"
                onClick={() => {
                  setSearchTerm('');
                  setInstantSearchTerm(null);
                  setIsOpen(false);
                }}
                className="text-text-tertiary hover:text-text-main transition-colors"
                aria-label="Xóa tìm kiếm"
              >
                <CloseCircleOutlined />
              </button>
            ) : null
          }
          className="h-10 text-sm rounded-md shadow-2xs bg-white"
        />
      </div>

      {showResults && (
        <div
          className="absolute left-0 right-0 top-full mt-2 z-30 max-h-80 overflow-y-auto rounded-md border border-border-divider bg-white shadow-lg divide-y divide-border-divider"
          role="listbox"
          aria-label="Danh sách kết quả tìm kiếm sản phẩm"
        >
          {loadingResults ? (
            <div role="status" className="flex items-center justify-center gap-2 p-4 text-sm text-text-secondary">
              <Spin size="small" />
              <span>Đang tải danh sách sản phẩm...</span>
            </div>
          ) : remote && search.isError ? (
            <div className="flex items-center justify-center gap-2 p-4 text-sm text-text-secondary">
              <span role="status">Không thể tải kết quả tìm kiếm</span>
              <Button variant="ghost" size="sm" onClick={() => void search.refetch()}>Thử lại</Button>
            </div>
          ) : results.length === 0 ? (
            <div className="p-4 text-center text-sm text-text-secondary">
              Không tìm thấy sản phẩm phù hợp
            </div>
          ) : (
            results.map((product) => {
              const imageUrl = product.imageUrls?.[0];
              const dimensions =
                product.lengthMm && product.widthMm
                  ? formatMetreDimensions(product.lengthMm, product.widthMm)
                  : null;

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
                  tabIndex={0}
                  role="option"
                  aria-selected={false}
                  className="group flex items-center justify-between gap-3 p-3 bg-white hover:bg-[#f6f5fe] cursor-pointer transition-colors duration-150 focus:bg-[#f6f5fe] focus:outline-none"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    {/* Thumbnail ảnh */}
                    <div className="w-11 h-11 flex-shrink-0 rounded-sm border border-border-divider overflow-hidden bg-[#f8f9fc] flex items-center justify-center group-hover:border-brand-primary/40 transition-colors">
                      {imageUrl ? (
                        <img
                          src={imageUrl}
                          alt={product.name}
                          className="w-full h-full object-cover"
                          loading="lazy"
                        />
                      ) : (
                        <AppstoreOutlined className="text-lg text-text-tertiary group-hover:text-brand-primary transition-colors" />
                      )}
                    </div>

                    {/* Thông tin cơ bản */}
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div
                        className="text-sm font-medium text-text-main truncate group-hover:text-brand-primary transition-colors"
                        title={product.sku ? `${product.sku} - ${product.name}` : product.name}
                      >
                        {product.sku ? `${product.sku} - ${product.name}` : product.name}
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                        {dimensions && (
                          <span className="text-xs text-text-secondary">KT: {dimensions}</span>
                        )}
                        <span className="text-xs text-text-tertiary">
                          Đơn vị gốc: <strong className="text-text-secondary font-medium">{product.baseUnit}</strong>
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};
