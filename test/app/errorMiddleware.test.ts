import { configureStore } from '@reduxjs/toolkit';
import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query';
import { http, HttpResponse } from 'msw';
import { beforeEach, expect, it, vi } from 'vitest';
import { errorMiddleware } from '@app/errorMiddleware';
import { server } from '@test/msw/server';

const notify = vi.hoisted(() => vi.fn());
vi.mock('@shared/ui', () => ({ message: { error: notify } }));

const url = 'http://localhost/api/validation-check';
const api = createApi({
  baseQuery: fetchBaseQuery({ baseUrl: url }),
  endpoints: (build) => ({
    command: build.mutation<unknown, FormData | void>({
      query: (body) => ({ url: '', method: 'POST', body }),
    }),
    export: build.mutation<unknown, void>({
      queryFn: () => ({ error: { status: 'CUSTOM_ERROR', error: 'Không xuất được dữ liệu.' } }),
    }),
  }),
});

const makeStore = () => configureStore({
  reducer: { [api.reducerPath]: api.reducer },
  middleware: (defaults) => defaults().concat(api.middleware, errorMiddleware),
});

beforeEach(() => notify.mockClear());

it.each([400, 409, 422, 500])('notifies once for RTK HTTP %s', async (status) => {
  server.use(http.post(url, () => HttpResponse.json({ message: 'Lệnh thất bại.' }, { status })));
  await expect(makeStore().dispatch(api.endpoints.command.initiate()).unwrap()).rejects.toMatchObject({ status });
  expect(notify.mock.calls).toEqual([['Lệnh thất bại.']]);
});

it('notifies once when the connection fails', async () => {
  server.use(http.post(url, () => HttpResponse.error()));
  await expect(makeStore().dispatch(api.endpoints.command.initiate()).unwrap()).rejects.toMatchObject({ status: 'FETCH_ERROR' });
  expect(notify).toHaveBeenCalledTimes(1);
});

it('notifies once when uploading evidence fails', async () => {
  server.use(http.post(url, () => HttpResponse.json({ message: 'Không tải được tệp.' }, { status: 422 })));
  const body = new FormData();
  body.append('file', new File(['file'], 'evidence.pdf', { type: 'application/pdf' }));
  await expect(makeStore().dispatch(api.endpoints.command.initiate(body)).unwrap()).rejects.toMatchObject({ status: 422 });
  expect(notify.mock.calls).toEqual([['Không tải được tệp.']]);
});

it('notifies once for a queryFn error', async () => {
  await expect(makeStore().dispatch(api.endpoints.export.initiate()).unwrap()).rejects.toMatchObject({ status: 'CUSTOM_ERROR' });
  expect(notify.mock.calls).toEqual([['Không xuất được dữ liệu.']]);
});
