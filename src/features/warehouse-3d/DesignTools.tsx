import { useId, type ReactNode } from 'react';
import {
  AppstoreAddOutlined, BlockOutlined, BorderInnerOutlined, BorderOuterOutlined, BorderOutlined, ClearOutlined, CodeSandboxOutlined,
  DragOutlined, EditOutlined, EyeInvisibleOutlined, EyeOutlined, FormOutlined, LoginOutlined, SelectOutlined,
} from '@ant-design/icons';
import { Button } from '@shared/ui';
import { PALLET_COLORS, SLOT_COLORS } from './plan-colors';

export type DesignMode = '2d' | 'split' | '3d';
export type ActiveTool = 'select' | 'edit' | 'pan' | 'outline' | 'door' | 'zone' | 'slot';

type Props = {
  mode: DesignMode;
  onMode: (mode: DesignMode) => void;
  can3d: boolean;
  showWalls: boolean;
  onToggleWalls: () => void;
  active: ActiveTool;
  closed: boolean;
  editable: boolean;
  hasZone: boolean;
  onSelect: () => void;
  onEdit: () => void;
  onPan: () => void;
  onRectangle: () => void;
  onRedraw: () => void;
  onDoor: () => void;
  onDrawZone: () => void;
  onTypeZone: () => void;
  onDrawSlot: () => void;
  zones: { id: string; name: string }[];
  layer: string;
  onLayer: (zoneId: string) => void;
};

function Tool({ icon, label, active = false, disabled, hint, onClick }: { icon: ReactNode; label: string; active?: boolean; disabled?: boolean; hint?: string; onClick: () => void }) {
  return (
    <Button variant={active ? 'primary' : 'ghost'} className="design-tool" leftIcon={icon} aria-pressed={active}
      disabled={disabled} title={hint} onClick={onClick}>
      {label}
    </Button>
  );
}

/** What the colours on the plan and the 3D model mean. Zone colours are the ones picked for each zone. */
export function PlanLegend() {
  const items: [string, string, string?][] = [
    ['Ô đã gán vị trí', SLOT_COLORS.linked],
    ['Ô chưa gán vị trí', SLOT_COLORS.unlinked],
    ['Pallet', PALLET_COLORS.normal],
    ['Pallet vượt chiều cao', PALLET_COLORS.over],
  ];
  return (
    <ul className="design-legend" aria-label="Chú thích màu">
      {items.map(([label, color]) => (
        <li key={label}><span className="design-swatch" style={{ background: color }} aria-hidden />{label}</li>
      ))}
      <li><span className="design-swatch design-swatch-zone" aria-hidden />Nền khu vực: màu chọn cho từng khu</li>
    </ul>
  );
}

/** Left column: what the pointer does on the drawing, grouped in the order a warehouse is designed. */
export function DesignTools(p: Props) {
  const layerId = useId();
  const views: [DesignMode, string, ReactNode][] = [
    ['2d', 'Mặt bằng 2D', <BorderOutlined aria-hidden key="2d" />],
    ['split', 'Song song 2D & 3D', <BlockOutlined aria-hidden key="split" />],
    ['3d', 'Mô hình 3D', <CodeSandboxOutlined aria-hidden key="3d" />],
  ];
  return (
    <aside className="design-tools" aria-label="Công cụ thiết kế">
      <section>
        <h2>Chế độ xem</h2>
        <div className="design-tool-list">
          {views.map(([value, label, icon]) => (
            <Tool key={value} icon={icon} label={label} active={p.mode === value} disabled={value !== '2d' && !p.can3d}
              hint={value !== '2d' && !p.can3d ? 'Khép kín mặt bằng hợp lệ để xem 3D' : undefined} onClick={() => p.onMode(value)} />
          ))}
          {p.mode !== '2d' && (
            <Tool icon={p.showWalls ? <EyeInvisibleOutlined aria-hidden /> : <EyeOutlined aria-hidden />}
              label={p.showWalls ? 'Ẩn tường' : 'Hiện tường'} onClick={p.onToggleWalls} />
          )}
        </div>
      </section>

      <section>
        <h2>Thao tác</h2>
        <div className="design-tool-list">
          {p.closed
            ? <>
              <Tool icon={<SelectOutlined aria-hidden />} label="Chọn" active={p.active === 'select'} hint="Bấm để xem chi tiết, không làm xê dịch bản vẽ" onClick={p.onSelect} />
              <Tool icon={<FormOutlined aria-hidden />} label="Chỉnh sửa" active={p.active === 'edit'} disabled={!p.editable}
                hint="Kéo để di chuyển, kéo tay nắm để đổi kích thước" onClick={p.onEdit} />
            </>
            : <Tool icon={<EditOutlined aria-hidden />} label="Vẽ đường bao" active={p.active === 'outline'} disabled={!p.editable} onClick={p.onSelect} />}
          <Tool icon={<DragOutlined aria-hidden />} label="Kéo khung nhìn" active={p.active === 'pan'} onClick={p.onPan} />
        </div>
      </section>

      <section>
        <h2>1–2 · Mặt bằng và cửa</h2>
        <div className="design-tool-list">
          <Tool icon={<BorderOutlined aria-hidden />} label="Tạo hình chữ nhật theo kho" disabled={!p.editable} onClick={p.onRectangle} />
          <Tool icon={<ClearOutlined aria-hidden />} label="Vẽ lại từ đầu" disabled={!p.editable || !p.closed} onClick={p.onRedraw} />
          <Tool icon={<LoginOutlined aria-hidden />} label="Đặt cửa" active={p.active === 'door'} disabled={!p.editable || !p.closed}
            hint={!p.closed ? 'Khép kín mặt bằng trước' : undefined} onClick={p.onDoor} />
        </div>
      </section>

      <section>
        <h2>3 · Khu vực và ô</h2>
        <div className="design-tool-list">
          <Tool icon={<BorderOuterOutlined aria-hidden />} label="Vẽ khu vực" active={p.active === 'zone'} disabled={!p.editable || !p.closed} onClick={p.onDrawZone} />
          <Tool icon={<AppstoreAddOutlined aria-hidden />} label="Nhập khu vực" disabled={!p.editable || !p.closed} onClick={p.onTypeZone} />
        </div>
        <div className="design-layer">
          <label htmlFor={layerId}>Lớp khu vực của ô</label>
          <select id={layerId} value={p.layer} disabled={!p.zones.length} onChange={e => p.onLayer(e.target.value)}>
            <option value="">{p.zones.length ? 'Chọn khu vực' : 'Chưa có khu vực'}</option>
            {p.zones.map(zone => <option key={zone.id} value={zone.id}>{zone.name}</option>)}
          </select>
        </div>
        <div className="design-tool-list">
          <Tool icon={<BorderInnerOutlined aria-hidden />} label="Vẽ ô" active={p.active === 'slot'} disabled={!p.editable || !p.hasZone}
            hint={!p.hasZone ? 'Chọn lớp khu vực trước' : undefined} onClick={p.onDrawSlot} />
        </div>
        {p.editable && p.closed && <p className="design-note">{p.hasZone ? 'Ô vẽ ra thuộc lớp khu vực đã chọn. Khi lưu, ô mới thành vị trí trong danh sách vị trí.' : 'Chọn lớp khu vực (hoặc bấm vào khu vực trên sơ đồ) rồi vẽ ô bên trong.'}</p>}
      </section>

      <p className="design-shortcuts">Cuộn chuột: thu phóng · Chuột phải hoặc Ctrl + kéo: di chuyển · Bấm chỗ trống hoặc Esc: bỏ chọn, hủy thao tác · Mũi tên: dịch mục hoặc tường đang chọn 10 cm (Shift 1 m, Alt 1 cm) · Shift + kéo khung hoặc Shift/Ctrl + bấm ô: chọn nhiều ô · Ctrl+Shift+D: nhân bản ô đang chọn</p>
    </aside>
  );
}
