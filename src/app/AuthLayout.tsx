import type { FC } from 'react';
import { Outlet } from 'react-router-dom';

export const AuthLayout: FC = () => (
  <main className="flex min-h-screen w-full items-center justify-center bg-bg-card p-6 sm:p-10">
    <div className="w-full max-w-110">
      <Outlet />
    </div>
  </main>
);
