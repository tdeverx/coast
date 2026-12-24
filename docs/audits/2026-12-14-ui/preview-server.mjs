import {createServer} from 'node:http';
const base='/docs/audits/2026-12-14-ui/';
const mime={json:'application/json; charset=utf-8',md:'text/plain; charset=utf-8',html:'text/html',css:'text/css',js:'text/javascript',mjs:'text/javascript',png:'image/png',jpg:'image/jpeg',woff2:'font/woff2',svg:'image/svg+xml',webp:'image/webp'};
export function serveReview(files, { host = process.env.COAST_REVIEW_HOST ?? '127.0.0.1', port = 4359 } = {}) {
return createServer((req,res)=>{
  const requested=req.url.split('?')[0];
  const path=requested==='/materials/'?'/materials/index.html':requested;
  if(requested==='/materials')return res.writeHead(302,{Location:'/materials/'}).end();
  if(path.startsWith('/materials/')&&new URLSearchParams(req.url.split('?')[1]).has('view')&&!['blur','material'].includes(new URLSearchParams(req.url.split('?')[1]).get('view')))return res.writeHead(404).end();
  if(path==='/')return res.writeHead(302,{Location:base+'index.html'}).end();
  const content=path==='/sample.html'?(new URLSearchParams(req.url.split('?')[1]).has('after')?files.get('/__after_sample'):files.get('/__before_sample')):files.get(path);
  if(content===undefined)return res.writeHead(404).end();
  res.setHeader('Content-Type',(mime[path.split('.').at(-1)]??'application/octet-stream'));
  res.setHeader('Cache-Control','no-cache');
  if(path.startsWith('/materials/'))res.setHeader('Content-Security-Policy',"default-src 'self'; worker-src 'self' blob:; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; form-action 'none'; frame-ancestors 'self'; base-uri 'none'");
  else res.setHeader('Content-Security-Policy',"default-src 'self'; connect-src 'none'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; form-action 'none'; frame-ancestors 'self'; base-uri 'none'");
  res.end(content);
}).listen(port,host,()=>console.log(`Review ready at http://${host}:${port}${base}index.html`));
}
