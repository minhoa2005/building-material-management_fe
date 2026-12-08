import { SESSION_PROFILE_KEY } from '@shared/lib/authSession';
import { configureStore } from '@reduxjs/toolkit';
import { render } from '@testing-library/react';
import type React from 'react';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { baseApi } from '@shared/lib/apiClient';

export function loginAs(permissions: string[], role = 'warehouse') {
  localStorage.setItem(SESSION_PROFILE_KEY, JSON.stringify({ id: 'u1', name: 'Tester', role, roles: [role], permissions, warehouseIds: ['wh1'] }));
}

function LocationProbe() {
  const location = useLocation();
  return <div data-testid="location">{location.pathname + location.search}</div>;
}

export function renderPage(routes: Record<string, React.ReactNode>, initialEntry: string) {
  const store = configureStore({
    reducer: { [baseApi.reducerPath]: baseApi.reducer },
    middleware: (getDefault) => getDefault().concat(baseApi.middleware),
  });
  return render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <LocationProbe />
        <Routes>
          {Object.entries(routes).map(([path, element]) => <Route key={path} path={path} element={element} />)}
          <Route path="*" element={<div>other page</div>} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  );
}
