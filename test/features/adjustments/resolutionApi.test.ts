import { afterEach, describe, expect, it } from 'vitest';
import { http, HttpResponse } from 'msw';
import { server } from '@test/msw/server';
import { store } from '@app/store';
import { baseApi } from '@shared/lib';
import { resolutionApi } from '@features/adjustments/resolutionApi';

afterEach(() => store.dispatch(baseApi.util.resetApiState()));

describe('resolution plan read endpoints', () => {
  it('sends the filters and the default page size, then unwraps the response envelope', async () => {
    let url: URL | undefined;
    server.use(http.get('*/stocktakes/resolution-plans', ({ request }) => {
      url = new URL(request.url);
      return HttpResponse.json({ success: true, data: { items: [], total: 0, page: 2, limit: 20, lookups: { warehouses: [], users: [] } } });
    }));
    const result = await store.dispatch(resolutionApi.endpoints.resolutionPlanList.initiate({ page: 2, status: 'APPROVED', lotId: 'l1' }));
    expect(result.data).toEqual({ items: [], total: 0, page: 2, limit: 20, lookups: { warehouses: [], users: [] } });
    expect(url!.searchParams.get('limit')).toBe('20');
    expect(url!.searchParams.get('page')).toBe('2');
    expect(url!.searchParams.get('status')).toBe('APPROVED');
    expect(url!.searchParams.get('lotId')).toBe('l1');
    expect(url!.searchParams.has('q')).toBe(false);
  });

  it('reads one plan by id and keeps quantities as exact decimal strings', async () => {
    server.use(http.get('*/stocktakes/resolution-plans/:planId', ({ params }) => HttpResponse.json({ success: true, data: { plan: { id: params.planId, items: [{ qtyBase: '0.10' }] } } })));
    const result = await store.dispatch(resolutionApi.endpoints.resolutionPlanDetail.initiate('abc123'));
    expect((result.data as unknown as { plan: { id: string; items: { qtyBase: string }[] } }).plan.id).toBe('abc123');
    expect((result.data as unknown as { plan: { items: { qtyBase: string }[] } }).plan.items[0].qtyBase).toBe('0.10');
  });

  it('surfaces a refusal as a status error instead of data', async () => {
    server.use(http.get('*/stocktakes/resolution-plans/:planId', () => HttpResponse.json({ success: false, message: 'Not found' }, { status: 404 })));
    const result = await store.dispatch(resolutionApi.endpoints.resolutionPlanDetail.initiate('missing'));
    expect(result.data).toBeUndefined();
    expect((result.error as { status: number }).status).toBe(404);
  });
});
