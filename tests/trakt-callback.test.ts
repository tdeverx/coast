import {expect,test} from 'bun:test';
import {isTraktCallbackUri,traktCallbackPath} from '../src/lib/providers/trakt/callback';
import {TraktAdapter} from '../src/lib/providers/trakt/adapter.server';

test('Trakt callbacks permit HTTPS and exact loopback HTTP while rejecting other HTTP and altered callback URLs',()=>{
  for(const origin of ['https://coast.example','http://localhost:5291','http://127.0.0.1:5291','http://[::1]:5291'])
    expect(isTraktCallbackUri(origin+traktCallbackPath)).toBe(true);
  for(const origin of ['http://coast.example','http://192.168.0.18:5291','http://0.0.0.0:5291','http://127.0.0.2:5291',
    'http://127.1:5291','http://localhost.evil.example','http://user:password@localhost:5291','ftp://localhost'])
    expect(isTraktCallbackUri(origin+traktCallbackPath)).toBe(false);
  for(const suffix of ['/','?redirect=elsewhere','#fragment','/../callback','%2f'])
    expect(isTraktCallbackUri('http://127.0.0.1:5291'+traktCallbackPath+suffix)).toBe(false);
});

test('Trakt exchanges and refreshes reject invalid callbacks before sending credentials',async()=>{
  let calls=0;
  const adapter=new TraktAdapter(async()=>{calls++;throw Error('Unexpected token request');},'client');
  for(const callback of ['http://coast.example','http://192.168.0.18:5291','http://0.0.0.0:5291'].map(origin=>origin+traktCallbackPath)){
    await expect(adapter.exchangeCode('code','verifier',callback)).rejects.toMatchObject({code:'invalid-request'});
    await expect(adapter.refresh('refresh',callback)).rejects.toMatchObject({code:'invalid-request'});
  }
  expect(calls).toBe(0);
});
