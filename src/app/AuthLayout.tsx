import type { FC } from 'react';
import { Outlet } from 'react-router-dom';

import { branding } from '@config/branding';

export const AuthLayout: FC = () => (
  <main className="flex min-h-screen w-full overflow-hidden bg-bg-card">
    <div className="relative hidden flex-col justify-between overflow-hidden !bg-brand-dark text-white lg:flex lg:w-1/2">
      <div className="relative z-10 flex h-full flex-col p-16">
        <h1 className="mb-6 text-4xl font-bold leading-tight tracking-tight">
          {branding.authHeadline}
        </h1>
        <p className="mt-auto text-sm text-white/60">
          &copy; {new Date().getFullYear()} {branding.copyrightHolder}. Bảo lưu mọi quyền lợi.
        </p>
      </div>
    </div>
    <div className="relative flex w-full items-center justify-center bg-bg-card p-8 sm:p-12 lg:w-1/2 lg:p-24">
      <div className="w-full max-w-[420px]">
        <Outlet />
      </div>
    </div>
  </main>
);
