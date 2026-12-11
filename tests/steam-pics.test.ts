import {test,expect} from 'bun:test';
import {EventEmitter} from 'node:events';
import {createPicsReader} from '../src/lib/providers/steam/pics.server';
class Client extends EventEmitter {
 calls=0;logins=0;closed=0;
 logOn(){this.logins++;queueMicrotask(()=>this.emit('loggedOn'));}
 logOff(){this.closed++;}
 async getProductInfo(){this.calls++;return {apps:{'10':{appinfo:{common:{name:'A playtest',type:'Beta',parent:'20'}}},'11':{missingToken:true}},unknownApps:[12]};}
}
test('anonymous appinfo serializes requests, retains exact parent evidence and omits token-denied records',async()=>{
 const client=new Client(),reader=createPicsReader(()=>client);
 try{
  const [first,second]=await Promise.all([reader.read(['10','11','12']),reader.read(['10'])]);
  expect(first).toEqual([{appId:'10',name:'A playtest',type:'Beta',parentAppId:'20'},{appId:'12',name:null,type:null,parentAppId:null}]);
  expect(second[0].parentAppId).toBe('20');expect(client.logins).toBe(1);expect(client.calls).toBe(2);
  await expect(reader.read(['https://example.com'])).rejects.toThrow('Invalid Steam');
  await expect(reader.read(['4294967296'])).rejects.toThrow('Invalid Steam');
 }finally{reader.close();}
 expect(client.closed).toBe(1);
});

test('disconnected anonymous sessions reconnect on the next bounded request',async()=>{
 const clients:Client[]=[],reader=createPicsReader(()=>{const client=new Client();clients.push(client);return client;});
 try{
  await reader.read(['10']);clients[0].emit('disconnected');
  expect((await reader.read(['10']))[0].parentAppId).toBe('20');
  expect(clients).toHaveLength(2);expect(clients[0].closed).toBe(1);
 }finally{reader.close();}
});
