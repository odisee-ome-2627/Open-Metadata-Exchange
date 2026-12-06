import { newPathForOldRoute } from './routes';

describe('newPathForOldRoute', () => {
  test.each([
    ['/imls', '/'],
    ['/imls/', '/'],
    ['/imls/explore-oer-exchange', '/explore'],
    ['/imls/explore-oer-exchange/', '/explore'],
    ['/imls/browse', '/channels'],
    ['/imls/browse/', '/channels'],
    ['/imls/collection-details/ome.openstax/1/resources', '/collection-details/ome.openstax/1/resources'],
    ['/imls/search', '/search'],
    ['/imls/asset/ome.openstax/materials/1', '/channels/ome.openstax/resources/1'],
    ['/imls/microsite/ome.odisee', '/libraries/ome.odisee'],
    ['/imls/site-collections', '/my-library'],
    ['/imls/site-collections/', '/my-library'],
    ['/imls/site-collections/shared-collections', '/my-library/shared-collections'],
  ])('%s moves to %s', (oldPath, newPath) => {
    expect(newPathForOldRoute(oldPath)).toBe(newPath);
  });

  // When the app is mounted under /imls, the router sees the old paths without the prefix.
  test.each([
    ['/explore-oer-exchange', '/explore'],
    ['/browse', '/channels'],
    ['/asset/ome.openstax/materials/1', '/channels/ome.openstax/resources/1'],
    ['/site-collections/shared-collections', '/my-library/shared-collections'],
  ])('%s without the prefix moves to %s', (oldPath, newPath) => {
    expect(newPathForOldRoute(oldPath)).toBe(newPath);
  });

  test.each(['/', '/search', '/explore', '/collection-details/ome.openstax/1/resources', '/imlsx', '/unknown'])(
    '%s is not an old route',
    (path) => {
      expect(newPathForOldRoute(path)).toBeNull();
    },
  );
});
