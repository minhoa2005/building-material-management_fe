import { describe, expect, it } from 'vitest';

import {
  BaseMapper,
  camelToSnake,
  mapArray,
  mapKeysToCamelCase,
  mapKeysToSnakeCase,
  mapObject,
  snakeToCamel,
} from './mapper';

interface TestDTO {
  userName: string;
  userAge: number;
}

class TestMapper extends BaseMapper<TestDTO> {
  protected fieldMappings = {
    userName: 'user_name',
    userAge: 'user_age',
  };
}

describe('mapper utils', () => {
  it('converts snake_case to camelCase', () => {
    expect(snakeToCamel('ma_doi_tac')).toBe('maDoiTac');
    expect(snakeToCamel('ten_chi_nhanh_1')).toBe('tenChiNhanh1');
  });

  it('converts camelCase to snake_case', () => {
    expect(camelToSnake('partnerCode')).toBe('partner_code');
    expect(camelToSnake('claimId')).toBe('claim_id');
  });

  it('mapKeysToCamelCase recursively converts keys', () => {
    const raw = {
      ma_doi_tac: 'PJICO',
      chi_tiet: {
        so_tien: 1000,
        danh_sach: [{ ma_hs: 'HS01' }],
      },
    };
    const result = mapKeysToCamelCase(raw);
    expect(result).toEqual({
      maDoiTac: 'PJICO',
      chiTiet: {
        soTien: 1000,
        danhSach: [{ maHs: 'HS01' }],
      },
    });
  });

  it('mapKeysToSnakeCase recursively converts keys', () => {
    const raw = {
      partnerCode: 'PJICO',
      detailInfo: {
        totalAmount: 1000,
        itemsList: [{ claimNo: 'HS01' }],
      },
    };
    const result = mapKeysToSnakeCase(raw);
    expect(result).toEqual({
      partner_code: 'PJICO',
      detail_info: {
        total_amount: 1000,
        items_list: [{ claim_no: 'HS01' }],
      },
    });
  });

  it('BaseMapper converts raw object to DTO', () => {
    const mapper = new TestMapper();
    const raw = { user_name: 'test', user_age: 30, extra: 'ignored' };
    const dto = mapper.toDTO(raw);
    expect(dto).toEqual({ userName: 'test', userAge: 30 });

    const dtos = mapper.toDTOs([raw, { user_name: 'test2', user_age: 25 }]);
    expect(dtos).toEqual([
      { userName: 'test', userAge: 30 },
      { userName: 'test2', userAge: 25 },
    ]);
  });

  it('mapObject and mapArray map fields by dictionary', () => {
    const raw = { id: 1, name: 'Sample' };
    const mapped = mapObject<{ title: string }>(raw, { title: 'name' });
    expect(mapped.title).toBe('Sample');

    const mappedArr = mapArray<{ title: string }>([raw], { title: 'name' });
    expect(mappedArr[0].title).toBe('Sample');
  });
});
