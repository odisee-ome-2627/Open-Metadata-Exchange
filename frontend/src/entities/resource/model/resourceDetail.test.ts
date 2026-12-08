import { biologyPage } from './fixtures';
import { isResourceId, licenceOf, resourceDetailOf } from './resourceDetail';

describe('isResourceId', () => {
  it('takes the number of a card only', () => {
    expect(isResourceId('12')).toBe(true);
    expect(isResourceId('abc')).toBe(false);
    expect(isResourceId('1x')).toBe(false);
    expect(isResourceId('')).toBe(false);
  });
});

describe('licenceOf', () => {
  test.each([
    ['CC-BY-4.0', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/'],
    ['CC-BY-NC-SA-4.0', 'CC BY-NC-SA 4.0', 'https://creativecommons.org/licenses/by-nc-sa/4.0/'],
    ['cc-by-nd-3.0', 'CC BY-ND 3.0', 'https://creativecommons.org/licenses/by-nd/3.0/'],
    ['CC0-1.0', 'CC0 1.0', 'https://creativecommons.org/publicdomain/zero/1.0/'],
  ])('names %s as a reader knows it, with a link to its terms', (spdx, name, url) => {
    expect(licenceOf(spdx)).toEqual({ name, url });
  });

  test('keeps another licence as it is, without a link', () => {
    expect(licenceOf('MIT')).toEqual({ name: 'MIT', url: null });
  });

  test('a card without a licence has none', () => {
    expect(licenceOf('  ')).toBeNull();
  });
});

test('resourceDetailOf takes what the page shows from the answer', () => {
  expect(resourceDetailOf(biologyPage)).toEqual({
    id: 1,
    channel: 'ome.openstax',
    title: 'Biology 2e',
    abstract: 'A textbook.',
    authors: ['Clark, Mary Ann'],
    subjects: ['biology'],
    levels: [],
    languages: ['en'],
    materialTypes: [],
    published: '2026-12-01T10:00:00Z',
    updated: null,
    licence: { name: 'CC BY 4.0', url: 'https://creativecommons.org/licenses/by/4.0/' },
    sourceUrl: null,
    history: [],
  });
});
