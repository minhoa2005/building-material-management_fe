import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Image } from './Image';

describe('Image', () => {
  it('renders the src with its alt text', () => {
    render(<Image src="data:image/png;base64,AAAA" alt="Ảnh xe" width={48} />);
    expect(screen.getByAltText('Ảnh xe')).toHaveAttribute('src', 'data:image/png;base64,AAAA');
  });
});
