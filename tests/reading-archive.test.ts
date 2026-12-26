import {test,expect} from 'bun:test';
import {ZipWriter,BlobWriter,TextReader,type FileEntry} from '@zip.js/zip.js';
import {extractEpubEntry,openEpubArchive} from '../src/lib/reading/reader/epub-archive';

test('EPUB extraction enforces actual output and aggregate limits before retaining chunks',async()=>{
 const signal=new AbortController().signal;
 const entry=(size:number)=>({getData:async(writable:WritableStream)=>{const writer=writable.getWriter();try{await writer.write(new Uint8Array(size));await writer.close();}finally{writer.releaseLock();}}}) as Pick<FileEntry,'getData'>;
 await expect(extractEpubEntry(entry(9),signal,{used:0},8)).rejects.toThrow('too large');
 const budget={used:256*1024**2-8};
 await expect(extractEpubEntry(entry(9),signal,budget)).rejects.toThrow('too large');
 expect(budget.used).toBe(256*1024**2-8);
 expect((await extractEpubEntry(entry(8),signal,{used:0},8)).size).toBe(8);
 const closed=new AbortController();closed.abort();
 await expect(extractEpubEntry(entry(1),closed.signal,{used:0})).rejects.toMatchObject({name:'AbortError'});
});

async function zipped(files:Record<string,string>){
 const writer=new ZipWriter(new BlobWriter(),{useWebWorkers:false,level:0});
 for(const [name,text] of Object.entries(files))await writer.add(name,new TextReader(text));
 return writer.close();
}
test('an EPUB gives every file as it is, once it is asked for',async()=>{
 const files={'META-INF/container.xml':'container','OPS/package.opf':'package','OPS/chapter.xhtml':'<html><body>Read me</body></html>','OPS/style.css':'p { color: red }'};
 const archive=await openEpubArchive(await zipped(files),new AbortController().signal);
 try{
  for(const [name,text] of Object.entries(files)){expect(archive.has(name)).toBe(true);expect(archive.size(name)).toBe(text.length);expect(await(await archive.read(name)).text()).toBe(text);}
  expect(archive.has('OPS/other.xhtml')).toBe(false);await expect(archive.read('OPS/other.xhtml')).rejects.toThrow('invalid package');
  expect(archive.read('OPS/style.css')).toBe(archive.read('OPS/style.css'));
 }finally{await archive.close();}
});
test('an EPUB with paths that lead out of it is refused, and a closed one gives nothing',async()=>{
 for(const name of ['../outside.xhtml','/root.xhtml','a:b.xhtml'])await expect(openEpubArchive(await zipped({[name]:'x'}),new AbortController().signal)).rejects.toThrow(/invalid archive path|Unsafe filename/);
 const owner=new AbortController();owner.abort();
 await expect(openEpubArchive(await zipped({'a.xhtml':'x'}),owner.signal)).rejects.toMatchObject({name:'AbortError'});
});
