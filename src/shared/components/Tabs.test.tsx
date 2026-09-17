import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { Tabs, type TabItem } from './Tabs';

const items: TabItem[] = [
  { key: 'a', label: 'Tab A', children: <p>Content A</p> },
  { key: 'b', label: 'Tab B', children: <p>Content B</p> },
  { key: 'c', label: 'Tab C', children: <p>Content C</p> },
];

describe('Tabs', () => {
  describe('variant="line" (default)', () => {
    it('renders every tab with role="tab"', () => {
      render(<Tabs items={items} activeKey="a" onChange={vi.fn()} />);

      expect(screen.getByRole('tab', { name: 'Tab A' })).toBeInTheDocument();
      expect(screen.getByRole('tab', { name: 'Tab B' })).toBeInTheDocument();
      expect(screen.getByRole('tab', { name: 'Tab C' })).toBeInTheDocument();
    });

    it('shows only the active panel content', () => {
      render(<Tabs items={items} activeKey="b" onChange={vi.fn()} />);

      expect(screen.getByText('Content B')).toBeInTheDocument();
      expect(screen.queryByText('Content A')).not.toBeInTheDocument();
      expect(screen.queryByText('Content C')).not.toBeInTheDocument();
    });

    it('calls onChange with the key when a tab is clicked', async () => {
      const onChange = vi.fn();
      const user = userEvent.setup();
      render(<Tabs items={items} activeKey="a" onChange={onChange} />);

      await user.click(screen.getByRole('tab', { name: 'Tab B' }));
      expect(onChange).toHaveBeenCalledWith('b');
    });
  });

  describe('variant="sub"', () => {
    it('renders tabs as plain buttons (no tab role)', () => {
      render(<Tabs items={items} activeKey="a" onChange={vi.fn()} variant="sub" />);

      expect(screen.getByRole('button', { name: 'Tab A' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Tab B' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Tab C' })).toBeInTheDocument();
      expect(screen.queryAllByRole('tab')).toHaveLength(0);
    });

    it('calls onChange with the key when a button is clicked', async () => {
      const onChange = vi.fn();
      const user = userEvent.setup();
      render(<Tabs items={items} activeKey="a" onChange={onChange} variant="sub" />);

      await user.click(screen.getByRole('button', { name: 'Tab B' }));
      expect(onChange).toHaveBeenCalledWith('b');
    });

    it('renders only the active item children', () => {
      render(<Tabs items={items} activeKey="c" onChange={vi.fn()} variant="sub" />);

      expect(screen.getByText('Content C')).toBeInTheDocument();
      expect(screen.queryByText('Content A')).not.toBeInTheDocument();
      expect(screen.queryByText('Content B')).not.toBeInTheDocument();
    });

    it('marks the active button with aria-current', () => {
      render(<Tabs items={items} activeKey="b" onChange={vi.fn()} variant="sub" />);

      expect(screen.getByRole('button', { name: 'Tab B' })).toHaveAttribute('aria-current', 'true');
      expect(screen.getByRole('button', { name: 'Tab A' })).not.toHaveAttribute('aria-current');
    });

    it('uses ariaLabel as accessible name when label is not a plain string', () => {
      const iconItems: TabItem[] = [
        { key: 'x', label: <span>🔥</span>, ariaLabel: 'Fire tab', children: <p>Fire</p> },
      ];
      render(<Tabs items={iconItems} activeKey="x" onChange={vi.fn()} variant="sub" />);

      expect(screen.getByRole('button', { name: 'Fire tab' })).toBeInTheDocument();
    });
  });

  describe('extra', () => {
    it('renders extra content', () => {
      render(
        <Tabs items={items} activeKey="a" onChange={vi.fn()} extra={<span>Extra stuff</span>} />,
      );

      expect(screen.getByText('Extra stuff')).toBeInTheDocument();
    });
  });
});
