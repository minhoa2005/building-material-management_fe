import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeftOutlined,
  DownloadOutlined,
  SaveOutlined,
  UploadOutlined,
} from '@ant-design/icons';
import {
  Alert,
  Button,
  message,
  PageContainer,
  PageHeader,
  Result,
  SectionCard,
  Tabs,
  Upload,
} from '@shared/ui';
import {
  ImportPreviewTable,
  type ImportColumn,
  type ImportTableChangeMeta,
  type RowResult,
} from '@shared/components';
import { checkImportBodySize, type ImportRow } from '@shared/lib/excelImport';
import { errorText } from '@shared/lib/documentError';
import { useGetProductOptionsQuery } from '@features/products/api/productsApi';
import {
  useProductImportMutation,
  useProductImportPreviewMutation,
  type ProductImportResponse,
} from './api';
import {
  downloadProductImportTemplate,
  lotColumns,
  parseProductImportFile,
  productColumns,
  type LotImportCol,
  type ProductImportCol,
} from './file';

function clearEditedField(
  prev: Record<string, RowResult>,
  meta: ImportTableChangeMeta<string>,
): Record<string, RowResult> {
  if (meta.type === 'delete') {
    const next = { ...prev };
    delete next[meta.key];
    return next;
  }
  if (meta.type === 'edit' && prev[meta.key]) {
    const cur = prev[meta.key];
    return {
      ...prev,
      [meta.key]: {
        ...cur,
        errors: cur.errors.filter((e) => e.field !== meta.field),
      },
    };
  }
  return prev;
}

function serializeRows<K extends string>(rows: ImportRow<K>[]) {
  return rows.map((r) => ({ rowNo: r.rowNo, ...r.values }));
}

export function ProductImportPage() {
  const navigate = useNavigate();
  const optionsQuery = useGetProductOptionsQuery();
  const [runPreview, previewState] = useProductImportPreviewMutation();
  const [runImport, importState] = useProductImportMutation();

  const [productRows, setProductRows] = useState<ImportRow<ProductImportCol>[]>([]);
  const [lotRows, setLotRows] = useState<ImportRow<LotImportCol>[]>([]);
  const [productResults, setProductResults] = useState<Record<string, RowResult>>({});
  const [lotResults, setLotResults] = useState<Record<string, RowResult>>({});
  const [previewResponse, setPreviewResponse] = useState<ProductImportResponse>();
  const [savedResponse, setSavedResponse] = useState<ProductImportResponse>();
  const [dirty, setDirty] = useState(false);
  const [fileBusy, setFileBusy] = useState(false);
  const [error, setError] = useState('');

  const busy = fileBusy || previewState.isLoading || importState.isLoading;

  const productColumnDefs = useMemo<ImportColumn<ProductImportCol>[]>(() => {
    const categories = optionsQuery.data?.data.categories ?? [];
    const uoms = optionsQuery.data?.data.uoms ?? [];
    return [
      { key: 'sku', title: productColumns.sku, required: true, width: 140 },
      { key: 'name', title: productColumns.name, required: true, width: 220 },
      { key: 'manufacturerCode', title: productColumns.manufacturerCode, required: true, width: 120 },
      { key: 'color', title: productColumns.color, required: true, width: 130 },
      {
        key: 'categoryCode',
        title: productColumns.categoryCode,
        required: true,
        width: 170,
        input: { options: categories.map((c) => ({ value: c.code, label: `${c.code} - ${c.name}` })) },
      },
      {
        key: 'baseUnit',
        title: productColumns.baseUnit,
        required: true,
        width: 150,
        input: { options: uoms.map((u) => ({ value: u.code, label: `${u.code} - ${u.name}` })) },
      },
      { key: 'lengthMm', title: productColumns.lengthMm, required: true, width: 110, input: 'number' },
      { key: 'widthMm', title: productColumns.widthMm, required: true, width: 110, input: 'number' },
      { key: 'heightMm', title: productColumns.heightMm, required: true, width: 110, input: 'number' },
      { key: 'material', title: productColumns.material, width: 140 },
      { key: 'surface', title: productColumns.surface, width: 140 },
      { key: 'origin', title: productColumns.origin, width: 130 },
      { key: 'description', title: productColumns.description, width: 200 },
    ];
  }, [optionsQuery.data]);

  const lotColumnDefs = useMemo<ImportColumn<LotImportCol>[]>(
    () => [
      { key: 'sku', title: lotColumns.sku, required: true, width: 140 },
      { key: 'manufacturerCode', title: lotColumns.manufacturerCode, width: 120 },
      { key: 'color', title: lotColumns.color, width: 130 },
      { key: 'manufacturerLot', title: lotColumns.manufacturerLot, required: true, width: 140 },
      { key: 'tone', title: lotColumns.tone, required: true, width: 100 },
      { key: 'calibre', title: lotColumns.calibre, required: true, width: 100 },
      { key: 'piecesPerCarton', title: lotColumns.piecesPerCarton, required: true, width: 120, input: 'number' },
      { key: 'cartonLengthMm', title: lotColumns.cartonLengthMm, required: true, width: 130, input: 'number' },
      { key: 'cartonWidthMm', title: lotColumns.cartonWidthMm, required: true, width: 130, input: 'number' },
      { key: 'cartonHeightMm', title: lotColumns.cartonHeightMm, required: true, width: 130, input: 'number' },
      { key: 'manufacturedOn', title: lotColumns.manufacturedOn, width: 130 },
      { key: 'notes', title: lotColumns.notes, width: 180 },
    ],
    [],
  );

  const buildPayload = () => ({
    products: serializeRows(productRows),
    lots: serializeRows(lotRows),
  });

  // Save = preview, then import only when the preview has no errors.
  const handleSave = async () => {
    setError('');
    const body = buildPayload();
    const sizeErr = checkImportBodySize(body);
    if (sizeErr) {
      setError(sizeErr);
      return;
    }
    try {
      const res = await runPreview(body).unwrap();
      const nextProd: Record<string, RowResult> = {};
      res.products.forEach((item) => {
        const row = productRows[item.index];
        if (row) nextProd[row._key] = { status: item.status, errors: item.errors };
      });
      const nextLot: Record<string, RowResult> = {};
      res.lots.forEach((item) => {
        const row = lotRows[item.index];
        if (row) nextLot[row._key] = { status: item.status, errors: item.errors };
      });
      setProductResults(nextProd);
      setLotResults(nextLot);
      setPreviewResponse(res);
      setDirty(false);
      if (!res.valid) return;
      setSavedResponse(await runImport(body).unwrap());
    } catch (err) {
      setError(errorText(err));
    }
  };

  const hasRows = productRows.length > 0 || lotRows.length > 0;
  const canSave = hasRows && !busy;

  if (savedResponse) {
    return (
      <PageContainer>
        <Result
          status="success"
          title="Import danh mục thành công"
          subTitle={`Tạo mới ${savedResponse.summary.newProducts} sản phẩm, ${savedResponse.summary.newLots} lô; bỏ qua ${savedResponse.summary.existingProducts} sản phẩm và ${savedResponse.summary.existingLots} lô đã có.`}
          extra={[
            <Button key="list" type="primary" onClick={() => navigate('/products')}>
              Về danh sách sản phẩm
            </Button>,
            <Button
              key="more"
              onClick={() => {
                setSavedResponse(undefined);
                setPreviewResponse(undefined);
                setProductRows([]);
                setLotRows([]);
                setProductResults({});
                setLotResults({});
                setDirty(false);
              }}
            >
              Import tiếp
            </Button>,
          ]}
        />
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button
          variant="ghost"
          leftIcon={<ArrowLeftOutlined aria-hidden="true" />}
          onClick={() => navigate('/products')}
        >
          Danh sách sản phẩm
        </Button>
      </div>

      <PageHeader
        title="Nhập danh mục sản phẩm & lô"
        subtitle="Tải file mẫu Excel hoặc nhập trực tiếp trên bảng. Dữ liệu được kiểm tra khi lưu vào danh mục."
        extra={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              leftIcon={<DownloadOutlined aria-hidden="true" />}
              disabled={!optionsQuery.data || busy}
              onClick={() => {
                const opts = optionsQuery.data?.data;
                if (!opts) return;
                void downloadProductImportTemplate(opts.categories, opts.uoms).catch((e) =>
                  setError(errorText(e)),
                );
              }}
            >
              Tải file mẫu
            </Button>
            <Upload
              accept=".xlsx"
              showUploadList={false}
              disabled={busy}
              beforeUpload={(file) => {
                setFileBusy(true);
                setError('');
                setPreviewResponse(undefined);
                setProductResults({});
                setLotResults({});
                void parseProductImportFile(file)
                  .then(({ products, lots }) => {
                    setProductRows(products);
                    setLotRows(lots);
                    setDirty(true);
                    message.success(
                      `Đã nạp file: ${file.name} (${products.length} dòng sản phẩm, ${lots.length} dòng lô)`,
                    );
                  })
                  .catch((e: Error) => setError(e.message))
                  .finally(() => setFileBusy(false));
                return false;
              }}
            >
              <Button
                type="primary"
                leftIcon={<UploadOutlined aria-hidden="true" />}
                loading={fileBusy}
                disabled={busy}
              >
                Chọn file Excel
              </Button>
            </Upload>
          </div>
        }
      />

      {optionsQuery.error && (
        <Alert type="error" showIcon message={errorText(optionsQuery.error)} />
      )}
      {error && <Alert type="error" showIcon message={error} />}

      {previewResponse && !dirty && (
        <Alert
          type={previewResponse.valid ? 'success' : 'error'}
          showIcon
          message={
            previewResponse.valid
              ? `Dữ liệu hợp lệ: ${previewResponse.summary.newProducts} sản phẩm mới, ${previewResponse.summary.existingProducts} sản phẩm đã có, ${previewResponse.summary.newLots} lô mới, ${previewResponse.summary.existingLots} lô đã có.`
              : `Còn ${previewResponse.summary.errors} dòng lỗi, chưa lưu. Sửa trực tiếp trên bảng rồi bấm Lưu vào hệ thống.`
          }
        />
      )}

      <SectionCard>
        <Tabs
          items={[
            {
              key: 'products',
              label: `Sản phẩm (${productRows.length})`,
              children: (
                <ImportPreviewTable
                  columns={productColumnDefs}
                  rows={productRows}
                  resultsByKey={productResults}
                  disabled={busy}
                  addLabel="Thêm dòng sản phẩm"
                  onChange={(next, meta) => {
                    setProductRows(next);
                    setProductResults((prev) => clearEditedField(prev, meta));
                    setDirty(true);
                  }}
                />
              ),
            },
            {
              key: 'lots',
              label: `Lô (${lotRows.length})`,
              children: (
                <ImportPreviewTable
                  columns={lotColumnDefs}
                  rows={lotRows}
                  resultsByKey={lotResults}
                  disabled={busy}
                  addLabel="Thêm dòng lô"
                  onChange={(next, meta) => {
                    setLotRows(next);
                    setLotResults((prev) => clearEditedField(prev, meta));
                    setDirty(true);
                  }}
                />
              ),
            },
          ]}
        />

        <div className="mt-4 flex flex-wrap justify-end gap-2 border-t border-slate-200 pt-4">
          <Button
            type="primary"
            leftIcon={<SaveOutlined aria-hidden="true" />}
            loading={previewState.isLoading || importState.isLoading}
            disabled={!canSave}
            onClick={() => void handleSave()}
          >
            Lưu vào hệ thống
          </Button>
        </div>
      </SectionCard>
    </PageContainer>
  );
}
