import { useState } from 'react';
import { Alert, Button } from '@shared/ui';
import type { PutawayFit } from '@shared/lib/rackFit';

/** Body of a 400 RACK_FIT_WARNING from the BF04 putaway confirm (07/12/2026). */
type ServerFit = { token: string; changed?: boolean; warnings: { locationId: string; locationCode: string; deficitMm: string;
  availableMm: string; loadHeightMm: string; rackHeightMm: string; liftMm: string }[] };

function rackFitError(cause: unknown): ServerFit | undefined {
  const data = (cause as { data?: { code?: string; details?: ServerFit } })?.data;
  return data?.code === 'RACK_FIT_WARNING' && data.details?.token ? data.details : undefined;
}
const signature = (rows: { locationId: string; deficitMm?: number | string }[]) =>
  rows.map(row => `${row.locationId}:${Number(row.deficitMm)}`).sort().join('|');

/**
 * Lift-clearance warnings for the chosen bins and the one-click override. The warning is checked once: clicking
 * "Bỏ qua cảnh báo và cất hàng" completes the putaway when the server reports exactly the conditions shown;
 * if the real conditions differ, the new ones are shown and the user must check them again.
 */
export function usePutawayFit(client: PutawayFit[]) {
  const [server, setServer] = useState<ServerFit>();
  const [changed, setChanged] = useState(false);
  const fromServer: PutawayFit[] = (server?.warnings ?? []).map(row => ({ kind: 'lift', locationId: row.locationId, code: row.locationCode,
    deficitMm: Number(row.deficitMm),
    text: `Tầng cao ${row.rackHeightMm} mm, chừa ${row.liftMm} mm cho xe nâng, còn ${row.availableMm} mm. Pallet cao ${row.loadHeightMm} mm gồm cả đế.` }));
  const base = client.filter(row => row.kind === 'base');
  const lift = server ? fromServer : client.filter(row => row.kind === 'lift');
  const reset = () => { setServer(undefined); setChanged(false); };
  /** Sends the confirm; `send(token)` must use a new idempotency key. Resolves true once the server confirmed it. */
  const confirm = async (send: (acceptedRackFit?: string) => Promise<unknown>, override: boolean) => {
    const shown = signature(lift);
    let token = override && server && signature(fromServer) === shown ? server.token : undefined;
    for (;;) {
      try {
        await send(token);
        reset();
        return true;
      } catch (cause) {
        const fit = rackFitError(cause);
        if (!fit) throw cause;
        if (override && !token && signature(fit.warnings) === shown) { token = fit.token; continue; }
        setServer(fit);
        setChanged(override || fit.changed === true);
        return false;
      }
    }
  };
  return { base, lift, changed, reset, confirm };
}

export function PutawayFitAlerts({ fit, onPickOther }: { fit: ReturnType<typeof usePutawayFit>; onPickOther: (locationId: string) => void }) {
  return <div className="space-y-2" aria-live="polite">
    {fit.base.map(row => <Alert key={`base-${row.locationId}`} type="error" showIcon title={row.text}
      action={<Button size="sm" variant="outline" onClick={() => onPickOther(row.locationId)}>Chọn ô khác</Button>} />)}
    {fit.changed && <Alert type="warning" showIcon title="Điều kiện thực tế đã thay đổi. Kiểm tra lại cảnh báo trước khi cất hàng." />}
    {fit.lift.map(row => <Alert key={`lift-${row.locationId}`} type="warning" showIcon
      title={`Ô ${row.code}: Thiếu ${row.deficitMm} mm khoảng nâng`} description={row.text}
      action={<Button size="sm" variant="outline" onClick={() => onPickOther(row.locationId)}>Chọn ô khác</Button>} />)}
  </div>;
}
