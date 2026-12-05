import { acknowledgeRackFit } from '@shared/lib/rackFit';
import { useCallback, useRef, useState } from 'react';
import { uncertainCommand } from '@shared/lib/commandReceipt';

// Preserve the exact command after a network/5xx result: a new key could repeat
// an already committed operation. A definitive 4xx allows editing and retrying.
export function useRetryableCommand() {
  const pending = useRef<{ kind: string; payload: object } | null>(null);
  const [pendingKind, setPendingKind] = useState<string | null>(null);
  const busy = useRef(false);
  const run = useCallback(async <T extends object>(kind: string, payload: T | (() => T), execute: (value: T) => Promise<unknown>) => {
    if (busy.current) throw new Error('Thao tác đang được xử lý.');
    if (pending.current && pending.current.kind !== kind) throw new Error('Thử lại thao tác trước để xác định kết quả trước khi thực hiện việc khác.');
    const request = pending.current ?? { kind, payload: typeof payload === 'function' ? payload() : payload };
    pending.current = request;
    busy.current = true;
    try {
      const result = await execute(request.payload as T);
      pending.current = null;
      setPendingKind(null);
      return result;
    } catch (cause) {
      if (uncertainCommand(cause)) setPendingKind(kind);
      else {
        pending.current = null;
        setPendingKind(null);
      }
      throw cause;
    } finally {busy.current=false;}
  }, []);
  async function runWithRackFit<T extends {body: {idempotencyKey: string}}>(
    kind: string, payload: T, execute: (value: T) => Promise<unknown>,
    reviewedWarning?: string,
  ) {
    try {
      return await run(kind, payload, execute);
    } catch (cause) {
      const acceptedRackFit = await acknowledgeRackFit(cause, reviewedWarning);
      return run(kind, {...payload, body: {...payload.body, acceptedRackFit,
        idempotencyKey: crypto.randomUUID()}}, execute);
    }
  }
  return { run, runWithRackFit, uncertain: pendingKind !== null, pendingKind };
}
