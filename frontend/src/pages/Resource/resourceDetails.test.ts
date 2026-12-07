import type { ResourceDetail } from '@/entities/resource';
import { publishedLine, textDetails, updatesText } from './resourceDetails';

describe('publishedLine', () => {
  test.each([
    ['2026-11-21T10:00:00Z', '2026-11-23T10:00:00Z', 'Published 21 Nov 2026 · updated 23 Nov 2026'],
    ['2026-11-21T10:00:00Z', '2026-11-21T18:00:00Z', 'Published 21 Nov 2026'],
    ['2026-11-21T10:00:00Z', null, 'Published 21 Nov 2026'],
    [null, '2026-11-23T10:00:00Z', 'Updated 23 Nov 2026'],
    [null, null, ''],
  ])('published %s and updated %s gives "%s"', (published, updated, line) => {
    expect(publishedLine({ published, updated })).toBe(line);
  });
});

describe('updatesText', () => {
  test('says there are no changes since the day it was published', () => {
    expect(updatesText({ history: [], published: '2026-11-21T10:00:00Z' })).toBe(
      'No changes since it was published on 21 Nov 2026.',
    );
    expect(updatesText({ history: [], published: null })).toBe('No changes yet.');
  });

  test('gives no text when there is a history to list', () => {
    expect(updatesText({ history: ['New edition'], published: null })).toBeNull();
  });
});

test('textDetails leaves out the facts a card does not have, and counts the authors', () => {
  const resource = {
    authors: ['Downey, Allen B.'],
    subjects: ['Python', 'Programming'],
    levels: [],
    languages: ['en'],
    materialTypes: [],
  } as unknown as ResourceDetail;
  expect(textDetails(resource)).toEqual([
    { term: 'Author', values: ['Downey, Allen B.'] },
    { term: 'Subject', values: ['Python', 'Programming'] },
    { term: 'Language', values: ['en'] },
  ]);
  expect(textDetails({ ...resource, authors: ['A', 'B'] })[0]?.term).toBe('Authors');
});
