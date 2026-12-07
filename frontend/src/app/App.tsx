import createCache from '@emotion/cache';
import { CacheProvider } from '@emotion/react';
import ScopedCssBaseline from '@mui/material/ScopedCssBaseline';
import { ThemeProvider } from '@mui/material/styles';
import { useState } from 'react';
import { RouterProvider } from 'react-router';
import { ApiProvider } from '@/api';
import { createOmeTheme } from '@/shared/theme';
import type { LayoutOptions } from './layout/AppLayout';
import { createAppRouter } from './router';

export interface AppProps {
  basePath: string;
  apiUrl: string;
  layout: LayoutOptions;
  nonce?: string;
}

export function App({ basePath, apiUrl, layout, nonce }: AppProps) {
  const [router] = useState(() => createAppRouter(basePath, layout));
  const [theme] = useState(createOmeTheme);
  // Its own key, so a CMS page that also uses Emotion keeps its styles apart
  const [styleCache] = useState(() => createCache({ key: 'ome', nonce }));
  return (
    <CacheProvider value={styleCache}>
      <ThemeProvider theme={theme}>
        <ScopedCssBaseline>
          <ApiProvider apiUrl={apiUrl}>
            <RouterProvider router={router} />
          </ApiProvider>
        </ScopedCssBaseline>
      </ThemeProvider>
    </CacheProvider>
  );
}
