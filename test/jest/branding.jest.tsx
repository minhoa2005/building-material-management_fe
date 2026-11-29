import { expect, test } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import { branding } from '@config/branding';

test('renders the configured application name', () => {
  render(<h1>{branding.appName}</h1>);

  expect(screen.getByRole('heading', { name: branding.appName })).toBeInTheDocument();
});
