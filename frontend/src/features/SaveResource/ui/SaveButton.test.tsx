import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { ApiError } from '@/api';
import { biology } from '@/entities/resource/model/fixtures';
import { ThemeWrapper } from '@/shared/testing/ThemeWrapper';
import { useSaveResource } from '../api/useSaveResource';
import type { SaveState } from '../model/saveState';
import { stateAfterError } from '../model/saveState';
import { SaveButton } from './SaveButton';

vi.mock('../api/useSaveResource', () => ({ useSaveResource: vi.fn() }));

function inState(state: SaveState, save = vi.fn()) {
  vi.mocked(useSaveResource).mockReturnValue({ state, save });
  render(<SaveButton resource={biology} />, { wrapper: ThemeWrapper });
  return save;
}

test('Save is named with the title of its resource and saves it', async () => {
  const save = inState({ kind: 'idle' });
  await userEvent.click(screen.getByRole('button', { name: 'Save: Biology 2e' }));
  expect(save).toHaveBeenCalledOnce();
});

test('while saving the button says so and cannot be pressed again', () => {
  inState({ kind: 'saving' });
  expect(screen.getByRole('button', { name: 'Saving…: Biology 2e' })).toHaveProperty('disabled', true);
});

test('a saved resource links to its item in the library, in a new tab', () => {
  inState({ kind: 'saved', cmsUrl: 'https://dspace.example/items/1' });
  const link = screen.getByRole('link', { name: /^Saved/ });
  expect(link.getAttribute('href')).toBe('https://dspace.example/items/1');
  expect(link.getAttribute('target')).toBe('_blank');
  expect(screen.queryByRole('button')).toBeNull();
});

test('a saved resource without an address says Saved', () => {
  inState({ kind: 'saved', cmsUrl: null });
  expect(screen.getByRole('status').textContent).toBe('Saved');
});

test('a failure that can be tried again says why and offers Try again', async () => {
  const save = inState({ kind: 'failed', message: 'Saving failed. Try again.', canRetry: true });
  expect(screen.getByRole('alert').textContent).toBe('Saving failed. Try again.');
  await userEvent.click(screen.getByRole('button', { name: 'Try again: Biology 2e' }));
  expect(save).toHaveBeenCalledOnce();
});

test('a failure that a retry cannot fix only says why', () => {
  inState(stateAfterError(new ApiError('501', { kind: 'http', status: 501, body: null })));
  expect(screen.getByRole('alert').textContent).toBe('This node cannot save resources to a library.');
  expect(screen.queryByRole('button')).toBeNull();
});
