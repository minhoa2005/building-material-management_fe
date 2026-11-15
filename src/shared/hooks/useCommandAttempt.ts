import { useRef, useState } from 'react';
import { uncertainCommand } from '@shared/lib/commandReceipt';

export function useCommandAttempt<Input>() {
  const pending = useRef<Input | undefined>(undefined);
  const [retry, setRetry] = useState(false);
  const run = async <Result,>(input: () => Input, send: (body: Input) => Promise<Result>) => {
    pending.current ??= input();
    try {
      const result = await send(pending.current);
      pending.current = undefined;
      setRetry(false);
      return result;
    } catch (error) {
      const uncertain = uncertainCommand(error);
      if (!uncertain) pending.current = undefined;
      setRetry(uncertain);
      throw error;
    }
  };
  return { run, retry };
}
