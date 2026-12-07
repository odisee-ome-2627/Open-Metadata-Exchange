import { routes } from '@/shared/config/routes';

export interface GetStartedTask {
  title: string;
  description: string;
  to: string;
}

// Sub-paths of the legacy My Library routes in routeConfig.tsx: rename them together
export const getStarted: GetStartedTask[] = [
  {
    title: 'Search for resources',
    description: 'Find open material from every library on the network.',
    to: routes.search,
  },
  {
    title: 'Discover channels',
    description: 'Browse the channels libraries share and subscribe to them.',
    to: routes.explore,
  },
  {
    title: 'Manage what you share',
    description: 'See the resources your library shares with the network.',
    to: `${routes.myLibrary}/shared-collections`,
  },
  {
    title: 'Stay updated',
    description: 'Follow channels and see what changed since your last visit.',
    to: `${routes.myLibrary}/subscribed-updates`,
  },
];
