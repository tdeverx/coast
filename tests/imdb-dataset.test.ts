import {test,expect} from 'bun:test';
import {principalCast,datasetPerson,uniqueIdentity} from '../src/lib/providers/imdb/dataset';
import {TmdbAdapter} from '../src/lib/providers/tmdb/adapter.server';
test('principal credits deduplicate by stable person ID while retaining all roles',()=>{
 const rows=['tt1\t1\tnm1\tactor\t\\N\t["Hero"]','tt1\t2\tnm1\tactor\t\\N\t["Hero","Other"]','tt1\t3\tnm2\tdirector\t\\N\t\\N','tt2\t1\tnm3\tactor\t\\N\t["Wrong game"]'];
 expect(principalCast(rows,new Set(['tt1'])).get('tt1')).toEqual([{imdbId:'nm1',characters:['Hero','Other']}]);
});
test('missing principal roles remain empty and malformed roles cannot replace a snapshot',()=>{
 expect(principalCast(['tt1\t1\tnm1\tactress\t\\N\t\\N'],new Set(['tt1'])).get('tt1')).toEqual([{imdbId:'nm1',characters:[]}]);
 expect(()=>principalCast(['tt1\t1\tnm1\tactor\t\\N\t[7]'],new Set(['tt1']))).toThrow();
});
test('name joins select only requested IMDb identities, without matching names',()=>{
 expect(datasetPerson('nm1\tSame Name\t1970\t\\N\tactor\tt1',new Set(['nm1']))).toEqual({imdbId:'nm1',name:'Same Name'});
 expect(datasetPerson('nm2\tSame Name',new Set(['nm1']))).toBeNull();
 expect(datasetPerson('nm1\t\\N',new Set(['nm1']))).toBeNull();
});
test('only one distinct identity is accepted, including duplicate rows',()=>{
 expect(uniqueIdentity([{id:'nm1'},{id:'nm1'}])).toEqual({id:'nm1'});
 expect(uniqueIdentity([{id:'nm1'},{id:'nm2'}])).toBeUndefined();expect(uniqueIdentity([])).toBeUndefined();
});
test('TMDB person matching uses the exact IMDb ID rather than person name search',async()=>{
 let called='';const adapter=new TmdbAdapter(async path=>{called=path;return {person_results:[{id:42,name:'Different display name',profile_path:null}]};});
 expect(await adapter.findPersonByImdb('nm123')).toEqual([{id:42,name:'Different display name',portrait:undefined}]);
 expect(called).toContain('/3/find/nm123');expect(called).toContain('external_source=imdb_id');
 await expect(adapter.findPersonByImdb('tt123')).rejects.toThrow('Invalid IMDb person ID');
});

test('streaming IMDb reads handle UTF-8/chunk boundaries and discard unrelated rows',async()=>{
 const {scanImdbRows}=await import('../src/lib/providers/imdb/stream.server');
 const text='nconst\tprimaryName\tbirthYear\tdeathYear\tprimaryProfession\tknownForTitles\nnm1\tZoë\t\\N\t\\N\tactor\tt1\nnm2\tOther\t\\N\t\\N\tactor\tt2\n';
 const gzip=await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();const bytes=new Uint8Array(gzip);
 const stream=new ReadableStream<Uint8Array<ArrayBuffer>>({start(c){for(let i=0;i<bytes.length;i+=3)c.enqueue(bytes.slice(i,i+3));c.close();}});
 const result=await scanImdbRows('name.basics',stream,new Set(['nm1']),new AbortController().signal);expect(result.rows).toEqual(['nm1\tZoë\t\\N\t\\N\tactor\tt1']);
});
test('empty or corrupt compressed datasets fail before replacing stored credits',async()=>{
 const {scanImdbRows}=await import('../src/lib/providers/imdb/stream.server');
 const empty=new Blob(['nconst\tprimaryName\tbirthYear\tdeathYear\tprimaryProfession\tknownForTitles\n']).stream().pipeThrough(new CompressionStream('gzip'));
 await expect(scanImdbRows('name.basics',empty,new Set(['nm1']),new AbortController().signal)).rejects.toThrow('empty');
 const bad=new Blob(['not a gzip']).stream();await expect(scanImdbRows('name.basics',bad,new Set(['nm1']),new AbortController().signal)).rejects.toThrow();
});

test('person profile identity conflicts remain unresolved rather than poisoning the import',async()=>{
 const {verifiedPersonProfile}=await import('../src/lib/providers/imdb/dataset');
 expect(verifiedPersonProfile('nm42',42,{id:42,imdbId:'nm42'})).toEqual({id:42,imdbId:'nm42'});
 expect(verifiedPersonProfile('nm42',42,{id:43,imdbId:'nm42'})).toBeNull();
 expect(verifiedPersonProfile('nm42',42,{id:42,imdbId:'nm43'})).toBeNull();
 expect(verifiedPersonProfile('nm42',undefined,{id:42})).toBeNull();
});
