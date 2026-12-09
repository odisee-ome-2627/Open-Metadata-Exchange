import { render, screen } from '@testing-library/react';
import { ThemeWrapper } from '@/shared/testing/ThemeWrapper';
import { Button } from './Button';

test('a done button looks like the primary button with a check, whatever its variant', () => {
  render(
    <Button variant="secondary" done>
      Subscribed
    </Button>,
    { wrapper: ThemeWrapper },
  );
  const button = screen.getByRole('button', { name: 'Subscribed' });
  expect(button.className).toMatch(/MuiButton-contained/);
  expect(button.querySelector('svg[data-testid="CheckIcon"]')).toBeTruthy();
});

test('a button that is not done keeps its variant and has no check', () => {
  render(<Button variant="secondary">Subscribe</Button>, { wrapper: ThemeWrapper });
  const button = screen.getByRole('button', { name: 'Subscribe' });
  expect(button.className).toMatch(/MuiButton-outlined/);
  expect(button.querySelector('svg')).toBeNull();
});

test('a done link opens in a new tab', () => {
  render(
    <Button done href="https://dspace.example/items/1" target="_blank" rel="noopener">
      Saved
    </Button>,
    { wrapper: ThemeWrapper },
  );
  const link = screen.getByRole('link', { name: 'Saved' });
  expect(link.getAttribute('target')).toBe('_blank');
  expect(link.getAttribute('rel')).toBe('noopener');
});
