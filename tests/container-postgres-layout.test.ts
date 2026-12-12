import {test,expect} from 'bun:test';
import {mkdtemp,mkdir,writeFile,rm,symlink,access} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
async function layout(setup:(root:string)=>Promise<void>){
 const root=await mkdtemp(join(tmpdir(),'coast-pg-layout-'));
 try{
  await mkdir(join(root,'postgres'));await setup(root);
  const child=Bun.spawn(['/bin/bash','-c','set -Eeuo pipefail; source scripts/container-storage.sh; check_bundled_postgres_version "$1"; bundled_postgres_directory "$1"','_',root],{stdout:'pipe',stderr:'pipe'});
  const [status,output,error]=await Promise.all([child.exited,new Response(child.stdout).text(),new Response(child.stderr).text()]);
  return {status,path:output.trim().replace(root,'ROOT'),error};
 }finally{await rm(root,{recursive:true,force:true});}
}
test('fresh filesystem recovery directory is retained while PostgreSQL uses an empty child',async()=>{
 const result=await layout(async root=>{await mkdir(join(root,'postgres/lost+found'));await access(join(root,'postgres/lost+found'));});
 expect(result).toEqual({status:0,path:'ROOT/postgres/19',error:''});
 expect((await layout(async()=>{})).path).toBe('ROOT/postgres');
});
test('recovery files, unknown data, partial clusters and symlinks never become fresh clusters',async()=>{
 const cases=[
  async(root:string)=>{await mkdir(join(root,'postgres/lost+found'));await writeFile(join(root,'postgres/lost+found/recovered'),'data');},
  async(root:string)=>{await mkdir(join(root,'postgres/lost+found'));await writeFile(join(root,'postgres/unknown'),'data');},
  async(root:string)=>{await mkdir(join(root,'postgres/lost+found'));await mkdir(join(root,'postgres/17'));await writeFile(join(root,'postgres/17/postgresql.conf'),'data');},
  async(root:string)=>{await mkdir(join(root,'outside'));await symlink(join(root,'outside'),join(root,'postgres/lost+found'));},
  async(root:string)=>{await mkdir(join(root,'postgres/lost+found'));await mkdir(join(root,'outside'));await symlink(join(root,'outside'),join(root,'postgres/17'));},
  async(root:string)=>{await mkdir(join(root,'postgres/lost+found'));await mkdir(join(root,'postgres-upgrade'));},
 ];
 for(const setup of cases){const result=await layout(setup);expect(result.status).not.toBe(0);expect(result.error).toContain('Coast storage:');}
});
test('versioned and legacy clusters retain their established locations',async()=>{
 for(const major of ['17','19'])for(const versioned of [true,false]){
  const result=await layout(async root=>{const path=join(root,versioned?'postgres/'+major:'postgres');if(versioned)await mkdir(path);await writeFile(join(path,'PG_VERSION'),major);});
  expect(result.status).toBe(0);expect(result.path).toBe(versioned?'ROOT/postgres/'+major:'ROOT/postgres');
 }
});
