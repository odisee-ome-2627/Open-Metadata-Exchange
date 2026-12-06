import { QueryClientProvider } from '@tanstack/react-query';
import type { AxiosInstance } from 'axios';
import { createContext, useContext, useState, type ReactNode } from 'react';
import { createApiClient } from './client';
import { createQueryClient } from './queryClient';

const ApiClientContext = createContext<AxiosInstance | null>(null);

export interface ApiProviderProps {
  apiUrl: string;
  children: ReactNode;
}

export function ApiProvider({ apiUrl, children }: ApiProviderProps) {
  const [client] = useState(() => createApiClient(apiUrl));
  const [queryClient] = useState(createQueryClient);
  return (
    <ApiClientContext.Provider value={client}>
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </ApiClientContext.Provider>
  );
}

// For the query hooks of a feature, not for components.
export function useApiClient(): AxiosInstance {
  const client = useContext(ApiClientContext);
  if (!client) throw new Error('useApiClient needs an ApiProvider above it');
  return client;
}
