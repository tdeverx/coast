import { ZipReader, BlobReader, type FileEntry } from '@zip.js/zip.js';

const MiB=1024**2;
const maximumExpanded=256*MiB;

/** Count actual decoder output before retaining it, including metadata documents. */
export async function extractEpubEntry(entry:Pick<FileEntry,'getData'>,signal:AbortSignal,budget:{used:number},limit=32*MiB) {
  let size=0;
  const chunks:Uint8Array<ArrayBuffer>[]=[];
  await entry.getData(new WritableStream<Uint8Array>({write(chunk){
    signal.throwIfAborted();
    if(chunk.byteLength>limit-size||chunk.byteLength>maximumExpanded-budget.used)throw new Error('This EPUB archive is too large.');
    size+=chunk.byteLength;budget.used+=chunk.byteLength;
    chunks.push(new Uint8Array(chunk));
  }}),{signal,useWebWorkers:false,checkSignature:true});
  return new Blob(chunks);
}

export type EpubArchive={has(path:string):boolean;size(path:string):number;read(path:string):Promise<Blob>;close():Promise<void>};
/** What is in the file, each part only taken out once it is asked for, inside the same bounds for all of them together. */
export async function openEpubArchive(blob:Blob,signal:AbortSignal):Promise<EpubArchive> {
  signal.throwIfAborted();
  const archive=new ZipReader(new BlobReader(blob));
  try {
    const entries=new Map<string,FileEntry>(),out=new Map<string,Promise<Blob>>(),budget={used:0};
    let count=0,declared=0;
    for await(const entry of archive.getEntriesGenerator()){
      signal.throwIfAborted();declared+=entry.uncompressedSize;
      if(++count>10000||declared>maximumExpanded||entry.uncompressedSize>32*MiB)throw new Error('This EPUB archive is too large.');
      if(entry.directory)continue;
      const name=entry.filename;
      if(name.length>1024||name.startsWith('/')||name.includes('\\')||/[\u0000-\u001f:]/.test(name)||name.split('/').some(part=>part==='.'||part==='..'))throw new Error('This EPUB has an invalid archive path.');
      if(entries.has(name))throw new Error('This EPUB has duplicate archive entries.');
      entries.set(name,entry);
    }
    return {
      has:path=>entries.has(path),
      size:path=>entries.get(path)?.uncompressedSize??0,
      read(path){
        let file=out.get(path);
        if(!file){
          const entry=entries.get(path);
          if(!entry)return Promise.reject(new Error('This EPUB has an invalid package.'));
          out.set(path,file=extractEpubEntry(entry,signal,budget));
        }
        return file;
      },
      close:()=>archive.close(),
    };
  } catch(cause) {
    await archive.close().catch(()=>{});
    throw cause;
  }
}
