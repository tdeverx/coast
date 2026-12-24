import './check-button-ownership.mjs';
import './check-field-ownership.mjs';
// Run from the repository root with node docs/audits/2026-12-14-ui/preview.mjs
import { applyProposal } from './after.mjs';
import { labelScaleStyles } from './label-scale.mjs';
import { geometry } from './geometry.mjs';
import { build } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import tailwind from '@tailwindcss/vite';
import { readFileSync, mkdirSync, writeFileSync, copyFileSync } from 'node:fs';
import { serveReview } from './preview-server.mjs';
import { resolve } from 'node:path';

const here = import.meta.dirname;
const root = resolve(here, '../../..');
const base = '/docs/audits/2026-12-14-ui/';
const host = process.env.COAST_REVIEW_HOST ?? '127.0.0.1';
const port = Number(process.argv[2] === '--snapshot' ? 4359 : process.argv[2] ?? 4359);
const files = new Map([['/label-scale.css',labelScaleStyles]]);
async function compile(after) {
  const prefix = after ? '/after/' : '/before/';
  const result = await build({
    root, base:prefix, configFile:false, publicDir:false, logLevel:'error',
    css:after?{postcss:{plugins:[geometry]}}:undefined,
    plugins:[
      {name:'coast-preview-context', enforce:'pre',
        // Keep artwork local in both bundles. Only the editor's sample data changes.
        transform(code,file){
          // Shelf keys linked items by href. The two demo issues both use "#".
          if(file.endsWith('/ui-preview/demo/fixtures.ts'))
            return code.replace(/(title:'Preview comic #([12])',href:')#'/g,"$1#issue-$2'");
          if(file.endsWith('/cards/editor/examples.ts'))
            return code.replace(/`https:\/\/image\.tmdb\.org[^`]+`/g,"'/docs/screenshots/the-magicians.jpg'");
        },
        resolveId(id){ if(['$app/navigation','$app/state','$app/forms'].includes(id))return resolve(here,'fixture.svelte.js'); }},
      ...(after ? [{name:'coast-proposals', enforce:'pre', transform:applyProposal}] : []),
      svelte({configFile:false}),tailwind()
    ],
    build:{write:false,target:'esnext',cssCodeSplit:false,rollupOptions:{input:resolve(here,'mount.js'),
      output:{entryFileNames:'mount.js',assetFileNames:'assets/[name][extname]'}}}
  });
  for(const asset of result.output)files.set(prefix+asset.fileName,asset.type==='chunk'?asset.code:asset.source);
  const css = result.output.find(file=>file.fileName.endsWith('.css')).fileName;
  const cardCss=readFileSync(resolve(root,'src/lib/ui/components/MediaCard.svelte'),'utf8');
  // Lift the actual card geometry and badge motion into the shared After scope.
  const cardTokens=['card-primary-size','card-control-hover-scale','card-hover-duration']
    .map(name=>cardCss.match(new RegExp('--'+name+':[^;]+;'))[0]).join('');
  return `<!doctype html><html lang="en" data-coast-glass="on"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="stylesheet" href="${prefix}${css}"><link rel="stylesheet" href="/canvas.css">
${after ? `<style>:root{${cardTokens}}</style><link rel="stylesheet" href="/proposal.css"><link rel="stylesheet" href="/label-scale.css"><link rel="stylesheet" href="/button-owned.css">` : ''}
</head><body><script type="module" src="${prefix}mount.js"></script></body></html>`;
}
const before = await compile(false);
const after = await compile(true);
const materialEntry = resolve(here,'material-lab/index.html');
const materialBuild = await build({
  root, base:'/materials/', configFile:false, publicDir:false, logLevel:'error',
  plugins:[svelte({configFile:false})], worker:{format:'es'},
  build:{write:false,target:'es2023',rollupOptions:{input:materialEntry}}
});
const materialDocument = materialBuild.output.find(file => file.type==='asset' && file.fileName.endsWith('/index.html'));
if (!materialDocument) throw new Error('Material lab HTML was not emitted');
for(const file of materialBuild.output) if(file!==materialDocument)
  files.set('/materials/'+file.fileName,file.type==='chunk'?file.code:file.source);
files.set('/materials/index.html',materialDocument.source);

const allowed=new Map(['index.html','review.css','review.js','inventory.js','review-families.js','proposals.js','examples.js','migrations.html','migrations.js','register.html','inventory-register.js','register-view.js','UI-REGISTER.md','UI-REGISTER.json','field-feedback-policy.js','field-preview.js'].map(file=>[base+file,resolve(here,file)]));
allowed.set('/canvas.css',resolve(here,'canvas.css'));
allowed.set('/proposal.css',resolve(here,'proposal.css'));
allowed.set('/button-owned.css',resolve(here,'button-owned.css'));
for(const file of ['static/fonts/InterVariable.woff2','static/coast-mark.png','docs/screenshots/the-magicians.jpg']){
  for(const prefix of ['/','/before/','/after/'])allowed.set(prefix+file.replace(/^static\//,''),resolve(root,file));
  allowed.set('/'+file,resolve(root,file));
}
for(const [path,file] of allowed) if(!files.has(path)) files.set(path,readFileSync(file));
files.set('/__before_sample',before);
files.set('/__after_sample',after);
if(process.argv[2] === '--snapshot'){
  const target=resolve(process.argv[3]);
  mkdirSync(target,{recursive:true});
  const manifest=Object.fromEntries([...files].map(([path,payload])=>[path,Buffer.from(payload).toString('base64')]));
  writeFileSync(resolve(target,'preview-files.json'),JSON.stringify(manifest));
  copyFileSync(resolve(here,'preview-server.mjs'),resolve(target,'preview-server.mjs'));
  writeFileSync(resolve(target,'server.mjs'),`import {readFileSync} from "node:fs";
import {serveReview} from "./preview-server.mjs";
const data=JSON.parse(readFileSync(new URL("./preview-files.json",import.meta.url)));
serveReview(new Map(Object.entries(data).map(([k,v])=>[k,Buffer.from(v,"base64")])),{port:Number(process.argv[2]??4359)});
`);
  console.log('Review snapshot: '+target);
}else serveReview(files,{host,port});
