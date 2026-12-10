import { render, screen } from '@testing-library/react';
import { ThemeWrapper } from '@/shared/testing/ThemeWrapper';
import { NodeLibraryLabel } from './NodeLibraryLabel';

test('says Your library as text, not as a button and not in the Tab order', () => {
  render(<NodeLibraryLabel />, { wrapper: ThemeWrapper });
  const label = screen.getByText('Your library');
  expect(screen.queryByRole('button')).toBeNull();
  expect(label.hasAttribute('tabindex')).toBe(false);
});
