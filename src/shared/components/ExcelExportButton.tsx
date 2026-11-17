import { useState } from 'react';
import { DownloadOutlined } from '@ant-design/icons';
import { baseApi } from '@shared/lib';
import { Alert, Button } from '@shared/ui';
import { downloadWorkbook, type ExportRow } from '@shared/lib/excel';

type Args = { url: string; params?: Record<string, unknown> };
export function exportPayload(response: unknown): { rows: ExportRow[]; total?: number } {
  const meta = (response as { meta?: { total?: number } })?.meta;
  let value = response as Record<string, unknown>;
  if (value && 'data' in value) value = value.data as Record<string, unknown>;
  if (Array.isArray(value)) return { rows: value as ExportRow[], total: meta?.total };
  const rows = value?.items ?? value?.rows;
  if (!Array.isArray(rows)) throw new Error('Dữ liệu xuất không đúng định dạng.');
  return { rows: rows as ExportRow[], total: typeof value.total === 'number' ? value.total : meta?.total };
}
const api = baseApi.injectEndpoints({ endpoints: b => ({
  excelExportRows: b.mutation<ExportRow[], Args>({ async queryFn({ url, params = {} }, _api, _options, query) {
    const rows: ExportRow[] = [], seen = new Set<string>();
    for (let page = 1; ; page++) {
      const result = await query({ url, params: { ...params, page, limit: params.limit || 20 } });
      if (result.error) return { error: result.error };
      const data = exportPayload(result.data);
      for (const row of data.rows) {
        const id = String(row.id ?? row._id ?? '');
        if (id && seen.has(id)) return { error: { status: 'CUSTOM_ERROR', error: 'Dữ liệu thay đổi khi xuất. Hãy tải lại và thử lại.' } };
        if (id) seen.add(id);
        rows.push(row);
      }
      if (rows.length > 100000) return { error: { status: 'CUSTOM_ERROR', error: 'Kết quả vượt 100.000 bản ghi. Hãy thu hẹp bộ lọc.' } };
      if (data.total === undefined ? data.rows.length < Number(params.limit || 20) : rows.length >= data.total) return { data: rows };
      if (!data.rows.length) return { error: { status: 'CUSTOM_ERROR', error: 'Danh sách đã thay đổi. Hãy xuất lại.' } };
    }
  } }),
}) });
export function ExcelExportButton({ url, params, title, rows, disabled, filterRows }: Args & { title: string; rows?: ExportRow[]; disabled?: boolean; filterRows?: (rows: ExportRow[]) => ExportRow[] }) {
  const [load] = api.useExcelExportRowsMutation();
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const run = async () => {
    setBusy(true); setError('');
    try {
      const fetched = rows ?? await load({ url, params }).unwrap();
      const data = filterRows ? filterRows(fetched) : fetched;
      if (!data.length) throw new Error('Không có dữ liệu phù hợp để xuất.');
      await downloadWorkbook(title, data, params);
    } catch (error) {
      const failure = error as { message?: string; error?: string; data?: { message?: string } };
      setError(failure.data?.message || failure.message || failure.error || 'Không thể xuất Excel. Hãy thử lại.');
    } finally { setBusy(false); }
  };
  return <div className="ml-auto flex w-fit max-w-full flex-col items-end gap-2"><Button className="w-auto shrink-0" variant="outline" aria-label="Xuất Excel" leftIcon={<DownloadOutlined aria-hidden="true" />} loading={busy} disabled={disabled} onClick={() => void run()}>Xuất Excel</Button>{error && <Alert type="error" message={error} />}</div>;
}

export function ExcelDocumentExportButton<T extends object>({ document, title }: { document: T; title: string }) {
  return <ExcelExportButton url="" title={title} rows={[document as ExportRow]} />;
}
