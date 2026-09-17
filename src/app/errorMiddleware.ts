import { isRejectedWithValue, type Middleware } from '@reduxjs/toolkit';
import { message } from 'antd';

export const errorMiddleware: Middleware = () => (next) => (action) => {
  if (isRejectedWithValue(action)) {
    const errorPayload = action.payload as {
      status?: number;
      data?: { message?: string };
    } | undefined;

    const errorMessage =
      errorPayload?.data?.message ||
      (action.error as { message?: string })?.message ||
      'An unexpected error occurred. Please try again.';

    // Display error notification globally without component coupling
    if (typeof window !== 'undefined') {
      message.error(errorMessage);
    }
  }

  return next(action);
};
