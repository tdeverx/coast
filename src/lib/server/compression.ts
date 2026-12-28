import {pipeline,Readable} from 'node:stream';
import {constants,createGzip} from 'node:zlib';

// Live streams and lines that arrive one by one have types of their own and stay as they are.
const packs=/^(?:application\/json|text\/(?:html|sveltekit-data))\b/i;

export function acceptsGzip(header:string|null){
  return (header??'').split(',').some(part=>{
    const [name,...rest]=part.trim().toLowerCase().split(/\s*;\s*/);
    return name==='gzip'&&!rest.some(value=>/^q=0(?:\.0*)?$/.test(value));
  });
}

/** Packs pages and answers for the way to the browser. Every part is passed on as it comes, so a page
 * that fills in later is not held back. Files and anything packed already stay as they are. */
export function compressed(request:Request,response:Response){
  const {headers}=response;
  if(request.method!=='GET'||response.status!==200||!response.body||!packs.test(headers.get('content-type')??'')||
    ['content-encoding','content-range','content-disposition'].some(name=>headers.has(name)))return response;
  headers.append('Vary','Accept-Encoding');
  if(!acceptsGzip(request.headers.get('accept-encoding')))return response;
  const packer=createGzip({level:5,flush:constants.Z_SYNC_FLUSH});
  // Whoever leaves early ends the reading as well.
  pipeline(Readable.fromWeb(response.body as unknown as Parameters<typeof Readable.fromWeb>[0]),packer,()=>{});
  headers.set('Content-Encoding','gzip');
  headers.delete('Content-Length');
  return new Response(Readable.toWeb(packer) as unknown as ReadableStream,{status:response.status,headers});
}
