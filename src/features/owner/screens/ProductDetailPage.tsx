import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeftOutlined,
  CheckCircleOutlined,
  EditOutlined,
  HistoryOutlined,
  SaveOutlined,
  SettingOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import { Button, Card, Dialog, Input, Select, Table, Tabs, message } from '@shared/ui';
import { ownerStore } from '../ownerStore';
import type { TileProductDetail, TileLot } from '../ownerTypes';

export const ProductDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  // Load product
  const [product, setProduct] = useState<TileProductDetail | undefined>(() => {
    return id ? ownerStore.getProductById(id) : undefined;
  });

  // Edit Mode state
  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState<Partial<TileProductDetail>>({});
  const [activeTab, setActiveTab] = useState('info');

  // Filter state for inventory tab
  const [inventoryWarehouseFilter, setInventoryWarehouseFilter] = useState<string>('all');
  const [movementDocTypeFilter, setMovementDocTypeFilter] = useState<string>('all');

  // Modal confirm toggle business
  const [toggleModalOpen, setToggleModalOpen] = useState(false);

  // If product not found
  if (!product) {
    return (
      <div className="p-8 text-center">
        <h2 className="text-lg font-bold text-text-main mb-2">Không tìm thấy sản phẩm</h2>
        <p className="text-xs text-text-muted mb-4">Sản phẩm với mã này có thể đã bị xoá hoặc không tồn tại.</p>
        <Button variant="primary" onClick={() => navigate('/products')}>
          Về danh sách sản phẩm
        </Button>
      </div>
    );
  }

  const allLots = ownerStore.getLots().filter((l) => l.productId === product.id);
  const filteredLots = inventoryWarehouseFilter === 'all'
    ? allLots
    : allLots.filter((l) => l.warehouseName.includes(inventoryWarehouseFilter));

  const hasInventory = product.currentStockSqm > 0 || allLots.length > 0;
  const hasPackaging = product.packaging && product.packaging.length > 1;

  const handleStartEdit = () => {
    setEditForm({
      name: product.name,
      refPrice: product.refPrice,
      minStockSqm: product.minStockSqm,
      maxStockSqm: product.maxStockSqm,
      oddLotThreshold: product.oddLotThreshold,
      description: product.description || '',
    });
    setIsEditing(true);
  };

  const handleSaveEdit = () => {
    if (!editForm.name?.trim()) {
      message.error('Tên sản phẩm không được để trống!');
      return;
    }

    const priceChanged = editForm.refPrice !== undefined && editForm.refPrice !== product.refPrice;
    const history = product.priceHistory ? [...product.priceHistory] : [];
    if (priceChanged && typeof editForm.refPrice === 'number') {
      history.unshift({
        date: new Date().toLocaleDateString('vi-VN'),
        oldPrice: product.refPrice,
        newPrice: editForm.refPrice,
        changedBy: 'Trần Văn Minh (Chủ CH)',
      });
    }

    const updated: TileProductDetail = {
      ...product,
      name: editForm.name.trim(),
      refPrice: editForm.refPrice !== undefined ? Number(editForm.refPrice) : product.refPrice,
      minStockSqm: editForm.minStockSqm !== undefined ? Number(editForm.minStockSqm) : product.minStockSqm,
      maxStockSqm: editForm.maxStockSqm !== undefined ? Number(editForm.maxStockSqm) : product.maxStockSqm,
      oddLotThreshold: editForm.oddLotThreshold !== undefined ? Number(editForm.oddLotThreshold) : product.oddLotThreshold,
      description: editForm.description,
      priceHistory: history,
    };

    ownerStore.saveProduct(updated);
    setProduct(updated);
    setIsEditing(false);
    message.success('Đã lưu thông tin sản phẩm thành công!');
  };

  const handleToggleBusiness = () => {
    const updated = ownerStore.toggleProductStatus(product.id);
    if (updated) {
      setProduct({ ...updated });
      setToggleModalOpen(false);
      message.success(
        `Đã chuyển trạng thái sang ${updated.status === 'active' ? 'Đang kinh doanh' : 'Ngừng kinh doanh'}`,
      );
    }
  };

  const formatVND = (num: number) => {
    return new Intl.NumberFormat('vi-VN').format(num) + ' đ';
  };

  // Mock purchase history
  const purchaseHistory = [
    {
      key: 'po-1',
      date: '15/08/2026',
      poCode: 'PO-PRI-2026-0812',
      supplier: product.defaultSupplier,
      qty: '1.000 hộp (1.440 m²)',
      unitPrice: 175000,
      receiptCode: 'PNK-2026-0815',
      creator: 'Nguyễn Kế Toán',
    },
    {
      key: 'po-2',
      date: '10/06/2026',
      poCode: 'PO-PRI-2026-0604',
      supplier: product.defaultSupplier,
      qty: '800 hộp (1.152 m²)',
      unitPrice: 172000,
      receiptCode: 'PNK-2026-0610',
      creator: 'Nguyễn Kế Toán',
    },
  ];

  // Mock stock movements
  const stockMovements = [
    {
      key: 'mv-1',
      date: '02/10/2026 14:30',
      docType: 'Phiếu xuất bán (PXK-0842)',
      typeKey: 'export',
      warehouse: 'Kho Hà Nội',
      inQty: '—',
      outQty: '50 hộp (72 m²)',
      balance: `${product.currentBoxes} hộp (${product.currentStockSqm} m²)`,
      performer: 'Vũ Nam (Kho)',
    },
    {
      key: 'mv-2',
      date: '28/09/2026 10:15',
      docType: 'Điều chuyển kho nội bộ (CK-2026-0928)',
      typeKey: 'transfer',
      warehouse: 'Kho Hà Nội → Kho Đông Anh',
      inQty: '—',
      outQty: '100 hộp (144 m²)',
      balance: `${product.currentBoxes + 50} hộp`,
      performer: 'Trần Văn Minh (Chủ CH)',
    },
    {
      key: 'mv-3',
      date: '15/08/2026 09:15',
      docType: 'Phiếu nhập kho NCC (PNK-0815)',
      typeKey: 'import',
      warehouse: 'Kho Hà Nội',
      inQty: '1.000 hộp (1.440 m²)',
      outQty: '—',
      balance: '1.000 hộp (1.440 m²)',
      performer: 'Nguyễn Văn Hùng (Thủ kho)',
    },
  ];

  const filteredMovements = movementDocTypeFilter === 'all'
    ? stockMovements
    : stockMovements.filter((m) => m.typeKey === movementDocTypeFilter);

  // Financial margin computation
  const latestCostPrice = 175000;
  const currentSellPrice = product.refPrice;
  const marginPerSqm = currentSellPrice - latestCostPrice;
  const marginPercent = latestCostPrice > 0 ? Math.round((marginPerSqm / latestCostPrice) * 1000) / 10 : 0;

  return (
    <div className="space-y-6 p-6 max-w-6xl mx-auto">
      {/* Top Bar Navigation */}
      <div className="flex items-center justify-between border-b border-border-divider/60 pb-3">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate('/products')}
          leftIcon={<ArrowLeftOutlined />}
        >
          Quay lại danh sách sản phẩm
        </Button>
        <span className="text-xs text-text-muted">Mã nội bộ SKU: {product.id}</span>
      </div>

      {/* HEADER: Chi tiết SKU */}
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between bg-white rounded-xl border border-border-divider p-5 shadow-xs">
        <div className="flex items-start gap-4">
          <div className="h-16 w-16 rounded-xl bg-brand-light border border-brand/20 flex flex-col items-center justify-center font-bold text-brand">
            <span className="text-sm">{product.dimensions.length}×{product.dimensions.width}</span>
            <span className="text-[10px] text-brand/80 font-normal">mm</span>
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-sm font-extrabold text-brand bg-brand-light px-2.5 py-0.5 rounded">
                {product.sku}
              </span>
              <span className="px-2 py-0.5 text-xs font-semibold rounded bg-bg-neutral-pill border border-border-divider">
                Loại {product.grade}
              </span>
              <span
                className={`px-2 py-0.5 text-xs font-semibold rounded ${
                  product.status === 'active'
                    ? 'bg-status-success/10 text-status-success'
                    : 'bg-status-error/10 text-status-error'
                }`}
              >
                {product.status === 'active' ? 'Đang kinh doanh' : 'Ngừng kinh doanh'}
              </span>
              {!hasPackaging && (
                <span className="px-2 py-0.5 text-xs font-semibold rounded bg-status-error/15 text-status-error">
                  Chưa có quy cách
                </span>
              )}
            </div>
            <h1 className="mt-1.5 text-xl font-black text-text-main">{product.name}</h1>
            <p className="text-xs text-text-muted mt-0.5">
              {product.brand} &bull; {product.category} &bull; Kích thước{' '}
              {product.dimensions.length}×{product.dimensions.width} mm &bull; Xương {product.material} &bull; Men {product.surface}
            </p>
          </div>
        </div>

        {/* Nút hành động */}
        <div className="flex flex-wrap items-center gap-2">
          {!isEditing ? (
            <Button
              variant="outline"
              size="sm"
              leftIcon={<EditOutlined />}
              onClick={handleStartEdit}
            >
              Sửa thông tin
            </Button>
          ) : (
            <Button
              variant="primary"
              size="sm"
              leftIcon={<SaveOutlined />}
              onClick={handleSaveEdit}
            >
              Lưu thay đổi
            </Button>
          )}

          <Button
            variant={hasPackaging ? 'outline' : 'primary'}
            size="sm"
            leftIcon={<SettingOutlined />}
            onClick={() => navigate(`/products/${product.id}/packaging`)}
          >
            Cấu hình quy cách
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => setToggleModalOpen(true)}
          >
            {product.status === 'active' ? 'Ngừng kinh doanh' : 'Kinh doanh lại'}
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate('/products/create')}
          >
            Tạo SKU phẩm cấp khác
          </Button>
        </div>
      </div>

      {/* 5 TABS */}
      <Tabs
        activeKey={activeTab}
        onChange={(k) => setActiveTab(k)}
        items={[
          {
            key: 'info',
            label: 'Thông Tin Sản Phẩm & Giá Bán',
            children: (
              <div className="space-y-4 pt-2">
                {/* Specs and Technical info */}
                <Card className="border-border-divider">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 text-xs">
                    <div>
                      <span className="font-semibold text-text-muted block mb-1">Mã sản phẩm (Khoá vĩnh viễn):</span>
                      <Input value={product.sku} disabled className="bg-bg-neutral-pill font-mono font-bold" />
                    </div>

                    <div className="sm:col-span-2">
                      <span className="font-semibold text-text-muted block mb-1">Tên mẫu sản phẩm:</span>
                      {isEditing ? (
                        <Input
                          value={editForm.name}
                          onChange={(e) => setEditForm((prev) => ({ ...prev, name: e.target.value }))}
                        />
                      ) : (
                        <p className="font-bold text-text-main py-1.5">{product.name}</p>
                      )}
                    </div>

                    <div>
                      <span className="font-semibold text-text-muted block mb-1">Kích thước (D×R mm) (Khoá khi có tồn):</span>
                      <Input
                        value={`${product.dimensions.length} × ${product.dimensions.width} mm`}
                        disabled
                        className="bg-bg-neutral-pill"
                      />
                    </div>

                    <div>
                      <span className="font-semibold text-text-muted block mb-1">ĐVT cơ bản (Khoá cố định):</span>
                      <Input value="Viên" disabled className="bg-bg-neutral-pill font-bold" />
                    </div>

                    <div>
                      <span className="font-semibold text-text-muted block mb-1">m²/viên (Tự tính chuẩn):</span>
                      <Input value={`${product.sqmPerPiece} m²/viên`} disabled className="bg-bg-neutral-pill text-brand font-bold" />
                    </div>

                    <div>
                      <span className="font-semibold text-text-muted block mb-1">Giá bán tham chiếu (đ/m²):</span>
                      {isEditing ? (
                        <Input
                          type="number"
                          value={editForm.refPrice}
                          onChange={(e) => setEditForm((prev) => ({ ...prev, refPrice: Number(e.target.value) }))}
                        />
                      ) : (
                        <p className="font-bold text-brand py-1.5">{formatVND(product.refPrice)}</p>
                      )}
                    </div>

                    <div>
                      <span className="font-semibold text-text-muted block mb-1">Tồn tối thiểu (m²):</span>
                      {isEditing ? (
                        <Input
                          type="number"
                          value={editForm.minStockSqm}
                          onChange={(e) => setEditForm((prev) => ({ ...prev, minStockSqm: Number(e.target.value) }))}
                        />
                      ) : (
                        <p className="font-semibold text-text-main py-1.5">{product.minStockSqm} m²</p>
                      )}
                    </div>

                    <div>
                      <span className="font-semibold text-text-muted block mb-1">Ngưỡng cảnh báo lô lẻ (m²):</span>
                      {isEditing ? (
                        <Input
                          type="number"
                          value={editForm.oddLotThreshold}
                          onChange={(e) => setEditForm((prev) => ({ ...prev, oddLotThreshold: Number(e.target.value) }))}
                        />
                      ) : (
                        <p className="font-semibold text-text-main py-1.5">{product.oddLotThreshold} m²</p>
                      )}
                    </div>

                    <div className="sm:col-span-3">
                      <span className="font-semibold text-text-muted block mb-1">Mô tả chi tiết / Ghi chú kỹ thuật:</span>
                      {isEditing ? (
                        <Input.TextArea
                          value={editForm.description}
                          onChange={(e) => setEditForm((prev) => ({ ...prev, description: e.target.value }))}
                          rows={2}
                        />
                      ) : (
                        <p className="text-text-secondary py-1">{product.description || 'Chưa có ghi chú mô tả.'}</p>
                      )}
                    </div>
                  </div>

                  {/* Profit Margin Analysis Banner */}
                  <div className="mt-5 rounded-xl bg-bg-neutral-pill p-4 border border-border-divider flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs">
                    <div>
                      <span className="text-[11px] text-text-muted uppercase font-bold tracking-wider">
                        Phân tích biên độ lợi nhuận thương mại
                      </span>
                      <div className="mt-1 flex items-baseline gap-3">
                        <span className="text-sm font-bold text-text-main">
                          Giá vốn gần nhất: <strong>{formatVND(latestCostPrice)}</strong>
                        </span>
                        <span>&rarr;</span>
                        <span className="text-sm font-bold text-brand">
                          Giá bán: <strong>{formatVND(currentSellPrice)}</strong>
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <span className="text-[11px] text-text-muted">Chênh lệch gộp:</span>
                        <div className="font-bold text-brand font-mono text-sm">+{formatVND(marginPerSqm)}</div>
                      </div>
                      <span className="px-2.5 py-1 rounded-lg font-bold bg-brand text-white text-xs">
                        +{marginPercent}% Gross Margin
                      </span>
                    </div>
                  </div>

                  {/* Lịch sử đổi giá tham chiếu */}
                  {product.priceHistory && product.priceHistory.length > 0 && (
                    <div className="mt-6 border-t border-border-divider/60 pt-4">
                      <h3 className="text-xs font-bold uppercase text-text-muted mb-2 flex items-center gap-1.5">
                        <HistoryOutlined /> Lịch sử thay đổi giá bán tham chiếu (Không hồi tố các đơn đã lập)
                      </h3>
                      <div className="divide-y divide-border-divider/50 text-xs">
                        {product.priceHistory.map((item, idx) => (
                          <div key={idx} className="py-2 flex justify-between items-center text-text-secondary">
                            <span>
                              Ngày {item.date} &bull; Người đổi: <strong>{item.changedBy}</strong>
                            </span>
                            <span>
                              {formatVND(item.oldPrice)} &rarr;{' '}
                              <strong className="text-brand">{formatVND(item.newPrice)}</strong>
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </Card>
              </div>
            ),
          },
          {
            key: 'packaging',
            label: 'Quy Cách & Quy Đổi',
            children: (
              <div className="space-y-4 pt-2">
                <Card className="border-border-divider">
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <h3 className="text-sm font-bold text-text-main">
                        Cấp Đóng Gói Hiện Tại &bull; 1 Viên = {product.sqmPerPiece} m²
                      </h3>
                      <p className="text-xs text-text-muted">Kho xuất nguyên hộp, không cắt lẻ gạch trong kho</p>
                    </div>
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => navigate(`/products/${product.id}/packaging`)}
                    >
                      Mở trang cấu hình chi tiết &rarr;
                    </Button>
                  </div>

                  <Table
                    columns={[
                      { title: 'Tên Đơn Vị', dataIndex: 'name', key: 'name', render: (n) => <strong className="text-brand">{n}</strong> },
                      { title: 'Hệ Số Quy Đổi Về Viên', dataIndex: 'factor', key: 'factor', render: (f) => `${f} viên` },
                      { title: 'm²/Đơn Vị', dataIndex: 'sqm', key: 'sqm', render: (val) => `${val} m²` },
                      {
                        title: 'Khối Lượng Ước Tính',
                        dataIndex: 'weightKg',
                        key: 'weightKg',
                        render: (w) => (w ? `${w} kg` : '—'),
                      },
                      {
                        title: 'Đơn Vị Nhập Mặc Định',
                        dataIndex: 'isDefaultImport',
                        key: 'isDefaultImport',
                        render: (val) => (val ? <CheckCircleOutlined className="text-brand" /> : '—'),
                      },
                      {
                        title: 'Đơn Vị Xuất Mặc Định',
                        dataIndex: 'isDefaultExport',
                        key: 'isDefaultExport',
                        render: (val) => (val ? <CheckCircleOutlined className="text-brand" /> : '—'),
                      },
                    ]}
                    dataSource={product.packaging}
                    rowKey="id"
                    pagination={false}
                  />
                </Card>
              </div>
            ),
          },
          {
            key: 'inventory',
            label: 'Tồn Theo Lô & Kệ (Toàn Bộ Kho)',
            children: (
              <div className="space-y-4 pt-2">
                <Card className="border-border-divider">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
                    <div>
                      <h3 className="text-sm font-bold text-text-main">
                        Phạm vi xem: Mọi kho trên toàn hệ thống (Độc quyền Store Owner)
                      </h3>
                      <p className="text-xs text-text-muted">
                        Mỗi lô gạch bắt buộc phải cùng Tone màu và Cỡ hạt calibre
                      </p>
                    </div>

                    {/* Filter warehouse */}
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-text-muted">Lọc kho:</span>
                      <Select
                        value={inventoryWarehouseFilter}
                        onChange={(v) => setInventoryWarehouseFilter(v as string)}
                        options={[
                          { value: 'all', label: 'Tất cả các kho' },
                          { value: 'Hà Nội', label: 'Kho Hà Nội' },
                          { value: 'Đông Anh', label: 'Kho Đông Anh' },
                        ]}
                        className="w-44"
                      />
                    </div>
                  </div>

                  <Table
                    columns={[
                      {
                        title: 'Mã Lô',
                        dataIndex: 'lotNumber',
                        key: 'lotNumber',
                        render: (v) => <span className="font-mono font-bold text-brand">{v}</span>,
                      },
                      { title: 'Tone Màu', dataIndex: 'colorTone', key: 'colorTone' },
                      { title: 'Cỡ Gạch (Calibre)', dataIndex: 'calibre', key: 'calibre' },
                      { title: 'Kho Lưu Trữ', dataIndex: 'warehouseName', key: 'warehouseName' },
                      {
                        title: 'Vị Trí Kệ',
                        dataIndex: 'locationName',
                        key: 'locationName',
                        render: (loc) => (
                          <span className="font-mono text-xs px-2 py-0.5 rounded bg-bg-neutral-pill border border-border-divider">
                            {loc}
                          </span>
                        ),
                      },
                      {
                        title: 'Tồn Khả Dụng',
                        key: 'stock',
                        render: (_, record: TileLot) => (
                          <span className="font-semibold text-text-main">
                            {record.remainingBoxes} hộp ({record.remainingSqm} m²)
                          </span>
                        ),
                      },
                      {
                        title: 'Trạng Thái Chất Lượng',
                        dataIndex: 'qualityStatus',
                        key: 'qualityStatus',
                        render: (st: string) => {
                          if (st === 'quarantine') {
                            return <span className="text-status-error font-semibold">Phong toả</span>;
                          }
                          if (st === 'monitoring') {
                            return <span className="text-text-secondary font-semibold">Theo dõi</span>;
                          }
                          return <span className="text-status-success font-semibold">Bình thường</span>;
                        },
                      },
                    ]}
                    dataSource={filteredLots}
                    rowKey="id"
                    pagination={false}
                  />
                </Card>
              </div>
            ),
          },
          {
            key: 'purchase',
            label: 'Lịch Sử Mua Hàng (PO & NCC)',
            children: (
              <div className="space-y-4 pt-2">
                <Card className="border-border-divider">
                  <div className="mb-3">
                    <h3 className="text-sm font-bold text-text-main">Đơn mua hàng (PO) đã nhập kho</h3>
                    <p className="text-xs text-text-muted">Theo dõi lịch sử đơn giá và số lượng nhập từ nhà cung cấp</p>
                  </div>
                  <Table
                    columns={[
                      { title: 'Ngày Nhập', dataIndex: 'date', key: 'date', width: 120 },
                      {
                        title: 'Số Đơn PO',
                        dataIndex: 'poCode',
                        key: 'poCode',
                        width: 170,
                        render: (v) => <span className="font-mono font-bold text-brand">{v}</span>,
                      },
                      { title: 'Nhà Cung Cấp', dataIndex: 'supplier', key: 'supplier' },
                      { title: 'Số Lượng', dataIndex: 'qty', key: 'qty', width: 180 },
                      {
                        title: 'Đơn Giá Mua (đ/m²)',
                        dataIndex: 'unitPrice',
                        key: 'unitPrice',
                        width: 160,
                        render: (p) => <span className="font-mono font-semibold">{formatVND(p)}</span>,
                      },
                      { title: 'Số Phiếu Nhập Kho', dataIndex: 'receiptCode', key: 'receiptCode', width: 160 },
                      { title: 'Người Tạo', dataIndex: 'creator', key: 'creator', width: 150 },
                    ]}
                    dataSource={purchaseHistory}
                    pagination={false}
                  />
                </Card>
              </div>
            ),
          },
          {
            key: 'movements',
            label: 'Biến Động Thẻ Kho (Audit Trail)',
            children: (
              <div className="space-y-4 pt-2">
                <Card className="border-border-divider">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
                    <div>
                      <h3 className="text-sm font-bold text-text-main">Nhật ký nhập - xuất - chuyển kho</h3>
                      <p className="text-xs text-text-muted">Mọi biến động đều được lưu vết chi tiết theo chứng từ</p>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-xs text-text-muted">Loại chứng từ:</span>
                      <Select
                        value={movementDocTypeFilter}
                        onChange={(v) => setMovementDocTypeFilter(v as string)}
                        options={[
                          { value: 'all', label: 'Tất cả loại giao dịch' },
                          { value: 'export', label: 'Xuất bán khách hàng' },
                          { value: 'import', label: 'Nhập mua từ NCC' },
                          { value: 'transfer', label: 'Điều chuyển kho' },
                        ]}
                        className="w-52"
                      />
                    </div>
                  </div>

                  <Table
                    columns={[
                      { title: 'Ngày Giờ', dataIndex: 'date', key: 'date', width: 140 },
                      { title: 'Chứng Từ Gốc', dataIndex: 'docType', key: 'docType' },
                      { title: 'Kho Giao Dịch', dataIndex: 'warehouse', key: 'warehouse' },
                      {
                        title: 'SL Nhập (+)',
                        dataIndex: 'inQty',
                        key: 'inQty',
                        width: 150,
                        render: (v) => (
                          <span className={v !== '—' ? 'text-status-success font-semibold' : 'text-text-muted'}>
                            {v}
                          </span>
                        ),
                      },
                      {
                        title: 'SL Xuất (-)',
                        dataIndex: 'outQty',
                        key: 'outQty',
                        width: 150,
                        render: (v) => (
                          <span className={v !== '—' ? 'text-status-error font-semibold' : 'text-text-muted'}>
                            {v}
                          </span>
                        ),
                      },
                      {
                        title: 'Tồn Sau GD',
                        dataIndex: 'balance',
                        key: 'balance',
                        width: 180,
                        render: (v) => <span className="font-semibold text-brand font-mono">{v}</span>,
                      },
                      { title: 'Người Thực Hiện', dataIndex: 'performer', key: 'performer', width: 160 },
                    ]}
                    dataSource={filteredMovements}
                    pagination={false}
                  />
                </Card>
              </div>
            ),
          },
        ]}
      />

      {/* Confirmation Dialog for Business Status Toggle */}
      <Dialog
        open={toggleModalOpen}
        onClose={() => setToggleModalOpen(false)}
        title="Xác nhận đổi trạng thái kinh doanh"
        width={450}
        footer={
          <div className="flex justify-end gap-2 pt-2 border-t border-border-divider">
            <Button variant="outline" onClick={() => setToggleModalOpen(false)}>
              Huỷ
            </Button>
            <Button variant="danger" onClick={handleToggleBusiness}>
              Đồng ý thay đổi
            </Button>
          </div>
        }
      >
        <div className="py-2 text-xs text-text-main space-y-2">
          {product.status === 'active' && hasInventory && (
            <p className="text-status-error font-semibold flex items-center gap-1.5">
              <WarningOutlined />
              Sản phẩm vẫn còn tồn {product.currentStockSqm.toLocaleString()} m². Khi ngừng kinh doanh, hệ thống sẽ chặn nhập mới nhưng vẫn cho phép kho xuất bán số hàng còn lại.
            </p>
          )}
          <p>
            Bạn có chắc muốn chuyển trạng thái sản phẩm <strong>{product.sku}</strong> sang{' '}
            <strong>{product.status === 'active' ? 'Ngừng kinh doanh' : 'Đang kinh doanh'}</strong>?
          </p>
        </div>
      </Dialog>
    </div>
  );
};
