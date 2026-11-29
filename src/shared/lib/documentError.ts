export const errorText = (e: unknown) => (e as {
    data?: {
        message?: string;
    };
    message?: string;
})?.data?.message || (e as Error)?.message || 'Không tải/lưu được dữ liệu. Hãy thử lại.';
