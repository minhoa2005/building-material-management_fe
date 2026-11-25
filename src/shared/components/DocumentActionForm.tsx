import { useState, type ReactNode } from 'react';
import { Alert, Button, Form } from '@shared/ui';
import { errorText } from '@shared/lib/documentError';
import { useDocumentCommandMutation } from '@shared/api/documentCommandApi';
import { useRetryableCommand } from '@shared/hooks/useRetryableCommand';

export function ActionForm({ title, url, version, initial, prepare, children, onDone }: {
    title: string;
    url: string;
    version?: number;
    initial?: object;
    prepare?: (values: Record<string, unknown>) => object;
    children: ReactNode;
    onDone?: (id: string) => void;
}) {
    const [send, { isLoading }] = useDocumentCommandMutation(), [error, setError] = useState('');
    const retry = useRetryableCommand();
    return <section className="border rounded-md p-4 space-y-3 bg-white"><h2 className="font-semibold text-lg">{title}</h2>{error && <Alert type="error" message={error}/>}{retry.uncertain && <Alert type="warning" message="Chưa xác định kết quả. Bấm lại để kiểm tra đúng thao tác vừa gửi."/>}<Form layout="vertical" initialValues={initial} onFinish={async (values: Record<string, unknown>) => {
            try {
                setError('');
                const body = { ...(prepare ? prepare(values) : values), idempotencyKey: crypto.randomUUID(), ...(version != null && { expectedVersion: version }) };
                const result = await retry.run(url, body, payload => send({ url, body: payload }).unwrap()) as {
                    id: string;
                };
                onDone?.(result.id);
            }
            catch (e) {
                setError(errorText(e));
            }
        }}>{children}<Button className="w-full md:w-auto" htmlType="submit" loading={isLoading}>{retry.uncertain ? 'Kiểm tra / thử lại' : title}</Button></Form></section>;
}
