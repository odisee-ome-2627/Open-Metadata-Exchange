// The routes of the app, relative to where it is mounted (see mountOme).
export const routes = {
  home: '/',
  explore: '/explore',
  channels: '/channels',
  // Today's channel page still needs the card id in its URL. It moves to /channels/:channel
  // when the channel page is rebuilt.
  channelPage: '/collection-details/:name/:id/resources',
  resource: '/channels/:channel/resources/:id',
  search: '/search',
  library: '/libraries/:name',
  myLibrary: '/my-library',
} as const;

// The routes of the OERX frontend this app comes from.
const OLD_PREFIX = /^\/imls(?=\/|$)/;

const oldRoutes: [RegExp, (...groups: string[]) => string][] = [
  [/^\/?$/, () => routes.home],
  [/^\/explore-oer-exchange\/?$/, () => routes.explore],
  [/^\/browse\/?$/, () => routes.channels],
  [
    /^\/collection-details\/([^/]+)\/([^/]+)\/resources\/?$/,
    (name, id) => `/collection-details/${name}/${id}/resources`,
  ],
  [/^\/search\/?$/, () => routes.search],
  [/^\/asset\/([^/]+)\/materials\/([^/]+)\/?$/, (channel, id) => `/channels/${channel}/resources/${id}`],
  [/^\/microsite\/([^/]+)\/?$/, (name) => `/libraries/${name}`],
  [/^\/site-collections(\/.*)?$/, (rest = '') => `${routes.myLibrary}${rest.replace(/\/$/, '')}`],
];

// The new path for a link to an old route, with or without its /imls prefix, or null when the
// path is not an old route.
export function newPathForOldRoute(pathname: string): string | null {
  const hadPrefix = OLD_PREFIX.test(pathname);
  const path = pathname.replace(OLD_PREFIX, '');
  for (const [pattern, toNewPath] of oldRoutes) {
    const match = pattern.exec(path);
    if (match) {
      const newPath = toNewPath(...match.slice(1));
      return hadPrefix || newPath !== path ? newPath : null;
    }
  }
  return null;
}
