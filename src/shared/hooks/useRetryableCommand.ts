import { useCallback, useRef, useState } from 'react';

// Preserve the exact command after a network/5xx result: a new key could repeat
// an already committed operation. A definitive 4xx allows editing and retrying.
export function useRetryableCommand() {
  const pending = useRef<{ kind: string; payload: object } | null>(null);
  const [uncertain, setUncertain] = useState(false);
  const busy = useRef(false);
  const run = useCallback(async <T extends object>(kind: string, payload: T, execute: (value: T) => Promise<unknown>) => {
    if (busy.current) throw new Error('Thao tác đang được xử lý.');
    if (pending.current && pending.current.kind !== kind) throw new Error('Thử lại thao tác trước để xác định kết quả trước khi thực hiện việc khác.');
    const request = pending.current || {kind,payload}; pending.current = request; busy.current = true;
    try {
      const result = await execute(request.payload as T);
      pending.current = null; setUncertain(false); return result;
    } catch (cause) {
      const status = (cause as {status?:number|string})?.status;
      if(typeof status === 'number' && status < 500) {pending.current=null;setUncertain(false);}
      else setUncertain(true);
      throw cause;
    } finally {busy.current=false;}
  }, []);
  return {run,uncertain};
}
