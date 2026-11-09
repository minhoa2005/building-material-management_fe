export function commandErrorMessage(error: unknown): string {
  if (error && typeof error === 'object' && 'data' in error) {
    const data = error.data as { message?: string; fieldErrors?: Array<{ message: string }> } | undefined;
    return [data?.message, ...(data?.fieldErrors?.map(field => field.message) ?? [])]
      .filter(Boolean).join(' ') || 'Không thể thực hiện thao tác. Vui lòng thử lại.';
  }
  return 'Không thể kết nối máy chủ. Vui lòng thử lại cùng yêu cầu.';
}

export function commandResultUncertain(error: unknown): boolean {
  if (!error || typeof error !== 'object' || !('status' in error)) return true;
  return typeof error.status !== 'number' || error.status >= 500;
}
