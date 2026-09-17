import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';

import { branding } from '@config/branding';

import { AuthLayout } from './AuthLayout';

describe('AuthLayout', () => {
  it('renders the branding headline and the nested route content', () => {
    render(
      <MemoryRouter initialEntries={['/login']}>
        <Routes>
          <Route element={<AuthLayout />}>
            <Route path="/login" element={<p>Form đăng nhập</p>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText(branding.authHeadline)).toBeInTheDocument();
    expect(screen.getByText('Form đăng nhập')).toBeInTheDocument();
  });
});
