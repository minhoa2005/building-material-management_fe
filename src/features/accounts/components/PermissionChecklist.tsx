import { useState } from 'react';
import { Checkbox, Input } from '@shared/ui';

export interface CataloguePermission { id: string; code: string; name: string; description?: string }
const GROUP_NAMES: Record<string, string> = {
  user: 'Tài khoản', access_control: 'Vai trò và phân quyền', product: 'Sản phẩm',
  product_lot: 'Lô hàng', warehouse_location: 'Kho và vị trí', inventory: 'Tồn kho',
  stock_movement: 'Lịch sử tồn kho', stock_transfer: 'Chuyển kho', stock_relocation: 'Chuyển vị trí',
  supplier: 'Nhà cung cấp', customer: 'Khách hàng', purchase_order: 'Đơn mua hàng',
  replenishment_request: 'Đề nghị bổ sung hàng', sales_order: 'Đơn bán hàng',
  goods_receipt_inspection: 'Kiểm nhận và nhập hàng', putaway_task: 'Xếp hàng vào kho',
  issue_request: 'Đề nghị xuất kho', outbound_delivery: 'Lệnh giao hàng', picking_task: 'Soạn hàng',
  goods_issue: 'Xuất hàng', customer_return: 'Khách trả hàng', supplier_return: 'Trả nhà cung cấp',
  defect: 'Hàng lỗi', stocktake: 'Kiểm kê', stock_adjustment: 'Điều chỉnh tồn', report: 'Báo cáo',
  delivery_confirmation: 'Xác nhận giao hàng', payment_confirmation: 'Xác nhận thanh toán',
  external_reference: 'Chứng từ ngoài', fulfilment_option: 'Phương án giao hàng',
  purchase_custody: 'Hàng giữ hộ', uom: 'Đơn vị tính', conversion: 'Quy đổi', warehouse_layout_function: 'Chức năng khu vực Kho 3D',
};

export function PermissionChecklist({ catalogue, value = [], onChange, disabled = false }: {
  catalogue: CataloguePermission[]; value?: string[]; onChange?: (value: string[]) => void; disabled?: boolean;
}) {
  const [search, setSearch] = useState('');
  const [onlySelected, setOnlySelected] = useState(false);
  const selected = new Set(value);
  const query = search.trim().toLocaleLowerCase('vi');
  const all = [...catalogue, ...value.filter(code => !catalogue.some(p => p.code === code))
    .map(code => ({ id: code, code, name: code, description: 'Quyền đã gán nhưng không còn trong danh mục đang hoạt động.' }))];
  const grouped: Record<string, CataloguePermission[]> = {};
  for (const p of all) {
    const group = p.code.split(':')[0];
    if ((!onlySelected || selected.has(p.code)) && `${p.name} ${p.code} ${p.description ?? ''} ${GROUP_NAMES[group] ?? ''}`.toLocaleLowerCase('vi').includes(query)) {
      (grouped[group] ??= []).push(p);
    }
  }
  const groups = Object.entries(grouped).sort(([a], [b]) => (GROUP_NAMES[a] ?? a).localeCompare(GROUP_NAMES[b] ?? b, 'vi'));
  const toggle = (codes: string[], checked: boolean) => {
    const next = new Set(value);
    codes.forEach(code => checked ? next.add(code) : next.delete(code));
    onChange?.([...next]);
  };
  return <div className="permission-checklist">
    <div className="admin-toolbar">
      <Input aria-label="Tìm quyền" placeholder="Tìm tên quyền hoặc chức năng…" value={search} onChange={e => setSearch(e.target.value)} />
      <Checkbox checked={onlySelected} onChange={e => setOnlySelected(e.target.checked)}>Chỉ quyền đã chọn</Checkbox>
      <span className="admin-count">{value.length} quyền đã chọn</span>
    </div>
    {groups.length === 0 && <p className="admin-muted">Không có quyền phù hợp với bộ lọc.</p>}
    <div className="permission-matrix-scroll">
      <table className="permission-matrix" aria-label="Bảng phân quyền">
        <thead><tr><th>Chức năng</th><th>Chọn cả nhóm</th><th>Xem</th><th>Tạo mới</th><th>Chỉnh sửa</th><th>Quyền khác</th></tr></thead>
        <tbody>{groups.map(([group, items]) => {
          const count = items.filter(p => selected.has(p.code)).length;
          const renderPermission = (p: CataloguePermission) => <Checkbox key={p.code} disabled={disabled} checked={selected.has(p.code)} onChange={e => toggle([p.code], e.target.checked)} aria-label={p.name || p.code}>{p.name || p.code}</Checkbox>;
          const cell = (action: string) => {
            const p = items.find(item => item.code === `${group}:${action}`);
            return p ? <Checkbox disabled={disabled} checked={selected.has(p.code)} onChange={e => toggle([p.code], e.target.checked)} aria-label={p.name || p.code} /> : <span className="permission-unavailable" aria-label="Không có quyền này">—</span>;
          };
          const others = items.filter(p => !['read', 'create', 'update'].includes(p.code.split(':')[1]));
          return <tr key={group}>
            <th scope="row">{GROUP_NAMES[group] ?? items[0]?.name ?? group}</th>
            <td className="permission-tick-cell"><Checkbox disabled={disabled} checked={count === items.length} indeterminate={count > 0 && count < items.length} onChange={e => toggle(items.map(p => p.code), e.target.checked)} aria-label={`Chọn nhóm ${GROUP_NAMES[group] ?? group}`} /></td>
            <td className="permission-tick-cell">{cell('read')}</td><td className="permission-tick-cell">{cell('create')}</td><td className="permission-tick-cell">{cell('update')}</td>
            <td><div className="permission-extra-actions">{others.length ? others.map(renderPermission) : <span className="permission-unavailable">—</span>}</div></td>
          </tr>;
        })}</tbody>
      </table>
    </div>
    <p className="admin-muted">Tick nhóm chỉ thay đổi các quyền đang hiển thị trong nhóm đó.</p>
  </div>;
}
