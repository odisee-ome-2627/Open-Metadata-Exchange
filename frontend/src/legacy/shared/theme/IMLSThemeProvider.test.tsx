import { render, screen } from '@testing-library/react';
import Dialog from '@mui/material/Dialog';
import Tooltip from '@mui/material/Tooltip';
import axios from 'axios';
import { vi } from 'vitest';
import IMLSThemeProvider from './IMLSThemeProvider';

vi.mock('axios');

// Popups of the old pages must keep their styles, and never take those of a CMS page
test('dialogs and tooltips of the old pages open inside their root, not in <body>', async () => {
  vi.mocked(axios.get).mockResolvedValue({ data: {} });
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  render(
    <div className="ome-legacy">
      <IMLSThemeProvider>
        <Dialog open aria-label="A dialog">
          <p>Dialog text</p>
        </Dialog>
        <Tooltip open title="A tooltip">
          <button type="button">Hover me</button>
        </Tooltip>
      </IMLSThemeProvider>
    </div>,
  );
  const root = document.querySelector('.ome-legacy');
  expect(root?.contains(await screen.findByRole('dialog'))).toBe(true);
  expect(root?.contains(await screen.findByRole('tooltip'))).toBe(true);
});
