import { expect, test } from 'bun:test';
import { decideSync, planSyncBatch } from '../src/lib/sync/values.server';

test('sync distinguishes remote edits, local edits, and simultaneous conflicts', () => {
  const baseline = { remote: { value: 2 }, agreed: { value: 2 }, conflict: false };
  expect(decideSync({ value: 2 }, { value: 3 }, baseline)).toBe('remote');
  expect(decideSync({ value: 4 }, { value: 2 }, baseline)).toBe('local');
  expect(decideSync({ value: 4 }, { value: 3 }, baseline)).toBe('conflict');
  expect(decideSync({ value: 4 }, { value: 4 }, baseline)).toBe('agree');
  expect(decideSync({ value: null }, { value: 3 })).toBe('remote');
  expect(decideSync({ value: 4 }, { value: 3 })).toBe('conflict');
});
test('converged values clear an obsolete conflict without selecting a winner', () => {
  expect(
    decideSync(
      { value: true },
      { value: true },
      { remote: { value: false }, agreed: { value: false }, conflict: true }
    )
  ).toBe('agree');
});
test('empty destinations and provider resume precision do not invent conflicts',()=>{
 expect(decideSync({value:true},{value:false})).toBe('local');
 expect(decideSync({positionSeconds:0,durationSeconds:3250.706},{positionSeconds:0,durationSeconds:3251})).toBe('agree');
 expect(decideSync({positionSeconds:2037.125,durationSeconds:3251},{positionSeconds:2037,durationSeconds:3249})).toBe('agree');
 expect(decideSync({positionSeconds:2037,durationSeconds:3251},{positionSeconds:2200,durationSeconds:3251})).toBe('conflict');
 expect(decideSync({positionSeconds:0,durationSeconds:1},{positionSeconds:0.3,durationSeconds:1})).toBe('remote');
});
test('music occurrence watermarks are internal metadata rather than competing user values',()=>{
 expect(decideSync({value:true,playCount:3},{value:true,playCount:3,importedPlayCount:2})).toBe('agree');
 expect(decideSync({value:true,playCount:3},{value:true,playCount:4,importedPlayCount:2})).toBe('conflict');
 expect(decideSync({value:true,playCount:3},{value:false,playCount:0,importedPlayCount:2})).toBe('local');
 expect(decideSync({value:false,playCount:0},{value:false,playCount:0,importedPlayCount:0,ignoredRemovedPlayCount:3})).toBe('agree');
 expect(decideSync({value:true,playCount:3},{value:true,playCount:3,importedPlayCount:3,activeImportedPlayCount:2})).toBe('agree');
});

test('batch planning isolates blocked and conflicting keys for adds, changes and removals', () => {
  const baseline = (value: number | null) => ({remote:{value}, agreed:{value}, conflict:false});
  const changes = {
    add: {local:{value:null}, remote:{value:3}},
    edit: {local:{value:3}, remote:{value:4}, previous:baseline(3)},
    remove: {local:{value:4}, remote:{value:null}, previous:baseline(4)},
    same: {local:{value:3}, remote:{value:3}, previous:baseline(3)},
    pending: {local:{value:null}, remote:{value:3}, blocked:true},
    local: {local:{value:4}, remote:{value:3}, previous:baseline(3)},
    conflict: {local:{value:5}, remote:{value:null}, previous:baseline(3)},
    missingReceipt: {local:{value:4}, remote:{value:4}},
  };
  expect(planSyncBatch(Object.keys(changes) as (keyof typeof changes)[], key => changes[key])).toEqual({
    unchanged: ['same'],
    writes: ['add','edit','remove'],
    reconcile: ['pending','local','conflict','missingReceipt'],
  });
});
