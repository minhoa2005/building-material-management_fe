import { isRejectedWithValue, type Middleware } from '@reduxjs/toolkit';
import { message } from '@shared/ui';

export const errorMiddleware: Middleware = () => (next) => (action) => {
  if (isRejectedWithValue(action)) {
    const errorPayload = action.payload as {
      status?: number | string;
      error?: string;
      data?: { message?: string };
    } | undefined;

    const rawMessage = (action.error as { message?: string })?.message;
    const errorMessage =
      errorPayload?.data?.message ||
      // queryFn endpoints (e.g. Excel export) return Vietnamese messages under CUSTOM_ERROR.
      (errorPayload?.status === 'CUSTOM_ERROR' ? errorPayload.error : undefined) ||
      (rawMessage && rawMessage !== 'Rejected' ? rawMessage : undefined) ||
      'Có lỗi xảy ra trong quá trình xử lý. Vui lòng thử lại.';

    // Display error notification globally without component coupling
    if (typeof window !== 'undefined') {
      message.error(errorMessage);
    }
  }

  return next(action);
};
