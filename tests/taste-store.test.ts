import {expect,test} from 'bun:test';
import {BoundedStore} from '../src/lib/social/taste-store';

test('the store stays under its limit and drops the least recently used first',()=>{
  const store=new BoundedStore<{bytes:number}>(100,1000);
  store.set('a',{bytes:40});store.set('b',{bytes:40});
  expect(store.get('a')).toEqual({bytes:40});
  store.set('c',{bytes:40});
  expect(store.get('b')).toBeUndefined();
  expect([store.size,store.bytes]).toEqual([2,80]);
  // Replacing counts once, and something too large pushes nothing out.
  store.set('a',{bytes:10});store.set('huge',{bytes:101});
  expect([store.size,store.bytes]).toEqual([2,50]);
  // A new version that is too large must not leave the old one behind.
  store.set('a',{bytes:101});
  expect(store.get('a')).toBeUndefined();
  expect([store.size,store.bytes]).toEqual([1,40]);
});

test('the store gives back what nobody used for a while',()=>{
  let now=0;
  const store=new BoundedStore<{bytes:number}>(100,1000,()=>now);
  store.set('a',{bytes:10});store.set('b',{bytes:20});
  now=800;store.get('a');
  now=1500;store.sweep();
  expect([store.get('b'),store.size,store.bytes]).toEqual([undefined,1,10]);
  now=4000;store.sweep();
  expect([store.size,store.bytes]).toEqual([0,0]);
});
