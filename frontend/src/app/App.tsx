import ScopedCssBaseline from '@mui/material/ScopedCssBaseline';
import { ThemeProvider } from '@mui/material/styles';
import { useState } from 'react';
import { RouterProvider } from 'react-router';
import { ApiProvider } from '@/api';
import { createOmeTheme } from '@/shared/theme';
import { createAppRouter } from './router';

export interface AppProps {
  basePath: string;
  apiUrl: string;
}

export function App({ basePath, apiUrl }: AppProps) {
  const [router] = useState(() => createAppRouter(basePath));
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
