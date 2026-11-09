export interface Uom {
  _id: string;
  code: string;
  name: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface UomPaginationResult {
  items: Uom[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface CreateUomDto {
  code: string;
  name: string;
}

export interface UpdateUomDto {
  expectedUpdatedAt: string;
  name: string;
}

export interface ToggleUomStatusDto {
  expectedUpdatedAt: string;
  isActive: boolean;
  reason: string;
}

export interface GetUomsParams {
  page?: number;
  limit?: number;
  isActive?: 'true' | 'false';
}
