import { useRef } from 'react';
import { useStocktakeCommandMutation, type CommandReceipt } from './api';

/**
 * Runs stocktake commands with a stable idempotency key per exact request: a retry after an unknown result
 * (network error or 5xx) reuses the key, so a committed command is replayed instead of repeated. A definitive
 * refusal (4xx) or a success forgets the key, so an edited request becomes a new operation.
 */
export function useStocktakeCommand() {
  const [send, state] = useStocktakeCommandMutation();
  const keys = useRef(new Map<string, string>());

  const run = async (url: string, payload: object, version?: number): Promise<CommandReceipt> => {
    const fingerprint = `${url}|${version ?? ''}|${JSON.stringify(payload)}`;
    const idempotencyKey = keys.current.get(fingerprint) ?? crypto.randomUUID();
    keys.current.set(fingerprint, idempotencyKey);
    try {
      const receipt = await send({ url, body: { ...payload, idempotencyKey, ...(version != null && { expectedVersion: version }) } }).unwrap();
      keys.current.delete(fingerprint);
      return receipt;
    } catch (error) {
      const status = (error as { status?: number | string })?.status;
      if (typeof status === 'number' && status < 500) keys.current.delete(fingerprint);
      throw error;
    }
  };

  return { run, isLoading: state.isLoading };
}
