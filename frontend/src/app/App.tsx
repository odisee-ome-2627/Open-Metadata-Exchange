import ScopedCssBaseline from '@mui/material/ScopedCssBaseline';
import { ThemeProvider } from '@mui/material/styles';
import { useState } from 'react';
import { RouterProvider } from 'react-router';
import { ApiProvider } from '@/api';
import { createOmeTheme } from '@/shared/theme';
import type { LayoutOptions } from './layout/AppLayout';
import { createAppRouter } from './router';

export interface AppProps extends LayoutOptions {
  basePath: string;
  apiUrl: string;
}

export function App({ basePath, apiUrl, embedded, cmsUrl }: AppProps) {
  const [router] = useState(() => createAppRouter(basePath, { embedded, cmsUrl }));
  const [theme] = useState(createOmeTheme);
  return (
    <ThemeProvider theme={theme}>
      <ScopedCssBaseline>
        <ApiProvider apiUrl={apiUrl}>
          <RouterProvider router={router} />
        </ApiProvider>
      </ScopedCssBaseline>
    </ThemeProvider>
  );
}
