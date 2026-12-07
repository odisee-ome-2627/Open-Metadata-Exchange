import { documentTitle, pageFor } from './navigation';

describe('pageFor', () => {
  test.each([
    ['/', 'Home', 'home'],
    ['/explore', 'Explore', 'explore'],
    ['/channels', 'Channels', 'explore'],
    ['/collection-details/ome.openstax/1/resources', 'Channel', 'explore'],
    ['/channels/ome.openstax/resources/1', 'Resource', 'explore'],
    ['/libraries/ome.odisee', 'Library', 'explore'],
    ['/search', 'Search', null],
    ['/my-library', 'My Library', 'myLibrary'],
    ['/my-library/shared-collections', 'My Library', 'myLibrary'],
    ['/accessibility', 'Accessibility statement', null],
    ['/does-not-exist', 'Page not found', null],
  ])('%s is %s, under tab %s', (pathname, title, tab) => {
    expect(pageFor(pathname)).toEqual({ title, tab });
  });
});

test('documentTitle names the page and OME', () => {
  expect(documentTitle('Explore')).toBe('Explore · OME');
});
