import {expect,test} from 'bun:test';
import * as v from 'valibot';
import {feedOptionsSchema} from '../src/lib/social/queries.server';
test('Activity cursors accept canonical PostgreSQL digest IDs while work IDs retain RFC UUID validation', () => {
  const digest='139c256e-dbdd-420c-60e8-1a8859b9be5c';
  expect(v.parse(feedOptionsSchema,{beforeId:digest}).beforeId).toBe(digest);
  expect(v.safeParse(feedOptionsSchema,{workId:digest}).success).toBe(false);
  for(const beforeId of ['not-an-id', digest+'extra', digest.replace('139c','zzzz')])
    expect(v.safeParse(feedOptionsSchema,{beforeId}).success).toBe(false);
});
