import { toggled } from './ChannelFilter';

test.each([
  [[], 'ome.openstax', ['ome.openstax']],
  [['ome.odisee'], 'ome.openstax', ['ome.odisee', 'ome.openstax']],
  [['ome.odisee', 'ome.openstax'], 'ome.odisee', ['ome.openstax']],
])('toggled(%o, %s) is %o', (selected, slug, result) => {
  expect(toggled(selected, slug)).toEqual(result);
});
