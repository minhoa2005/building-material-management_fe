import { mockStore } from '@shared/lib';
import type { PackagingLevel, TileProductDetail } from './types';

export const productsStore = {
  getProducts(): TileProductDetail[] {
    return mockStore.getProducts();
  },
  getProductById(id: string): TileProductDetail | undefined {
    return mockStore.getProductById(id);
  },
  saveProduct(product: TileProductDetail): void {
    mockStore.saveProduct(product);
  },
  toggleProductStatus(id: string): TileProductDetail | undefined {
    return mockStore.toggleProductStatus(id);
  },
  updatePackaging(productId: string, packaging: PackagingLevel[]): void {
    mockStore.updatePackaging(productId, packaging);
  },
};
