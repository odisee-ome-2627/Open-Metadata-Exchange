import { describe, expect, it } from 'vitest';
import { openstax } from '@/entities/channel/model/fixtures';
import { lookUpChannel } from './channelLookup';

const settled = { isFetching: false, isError: false };

describe('lookUpChannel', () => {
  it('finds a channel of the list, also while the list refreshes or after a failed refresh', () => {
    expect(lookUpChannel([openstax], openstax.slug, settled)).toEqual({ kind: 'found', channel: openstax });
    expect(lookUpChannel([openstax], openstax.slug, { isFetching: true, isError: true })).toEqual({
      kind: 'found',
      channel: openstax,
    });
  });

  it('calls a channel missing only when a fresh list does not have it', () => {
    expect(lookUpChannel([openstax], 'ome.gone', settled)).toEqual({ kind: 'missing' });
  });

  it('waits while an older list without the channel refreshes', () => {
    expect(lookUpChannel([openstax], 'ome.new', { isFetching: true, isError: false })).toEqual({ kind: 'loading' });
  });

  it('says the list failed when the refresh of an older list without the channel fails', () => {
    expect(lookUpChannel([openstax], 'ome.new', { isFetching: false, isError: true })).toEqual({ kind: 'failed' });
  });

  it('loads, then fails, without any list', () => {
    expect(lookUpChannel(undefined, 'ome.new', { isFetching: true, isError: false })).toEqual({ kind: 'loading' });
    expect(lookUpChannel(undefined, 'ome.new', { isFetching: false, isError: true })).toEqual({ kind: 'failed' });
  });
});
