import { ProductSearchInput, type ProductRemoteSearchResult } from '@shared/components';
import { useSearchReplenishmentProductsQuery } from '../api/replenishmentsApi';
import type { ReplenishmentOptionProduct } from '@shared/types/replenishments/replenishment.types';

export interface ReplenishmentProductSearchProps {
  products?: ReplenishmentOptionProduct[];
  loading?: boolean;
  disabled?: boolean;
  onSelectProduct: (product: ReplenishmentOptionProduct) => void;
}

function useReplenishmentRemoteSearch(
  term: string,
  skip: boolean,
): ProductRemoteSearchResult<ReplenishmentOptionProduct> {
  const search = useSearchReplenishmentProductsQuery(term, { skip });
  return {
    items: (search.currentData?.data.items ?? []) as ReplenishmentOptionProduct[],
    isFetching: search.isFetching,
    isError: search.isError,
    refetch: () => {
      void search.refetch();
    },
  };
}

export const ReplenishmentProductSearch = ({
  products,
  loading = false,
  disabled = false,
  onSelectProduct,
}: ReplenishmentProductSearchProps) => (
  <ProductSearchInput
    products={products}
    useRemoteSearch={useReplenishmentRemoteSearch}
    loading={loading}
    disabled={disabled}
    onSelectProduct={onSelectProduct}
  />
);
