import type { ReactNode } from 'react';
import { ApiProvider } from '@/api';
import { ThemeWrapper } from './ThemeWrapper';

// For a page whose buttons call the API, such as Save
export function AppWrapper({ children }: { children: ReactNode }) {
  return (
    <ApiProvider apiUrl="https://node.example">
      <ThemeWrapper>{children}</ThemeWrapper>
    </ApiProvider>
  );
}
