import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {loadCatalog,resolveAccount as sharedResolveAccount,identity as sharedIdentity,configureWorktree as sharedConfigureWorktree,hookCommand as sharedHookCommand} from './worktree-identity.mjs';
export const sourceRoot=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
export const home=()=>os.homedir();
// Catalog, account resolution, Git identity, worktree setup and the afterCreate hook come from
// worktree-identity.mjs (PR #17). config/repositories.psd1 is the single catalog source.
export const aiRoot=()=>path.dirname(loadCatalog().TeamRoot);
export const readJson=p=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^\uFEFF/,''));
export const catalog=()=>loadCatalog();
export function specification(name){const c=catalog(), p=path.join(sourceRoot,c.SpecificationDirectory,name);return fs.existsSync(p)?p:path.join(c.TeamRoot,c.SpecificationDirectory,name);}
export const normalized=p=>{let v=path.resolve(p);return process.platform==='win32'?v.toLowerCase():v;};
export const resolveAccount=p=>sharedResolveAccount(p,loadCatalog());
export function run(cmd,args,{cwd,env=process.env,inherit=false}={}){const r=spawnSync(cmd,args,{cwd,env,encoding:'utf8',stdio:inherit?'inherit':['ignore','pipe','pipe'],windowsHide:true});return {code:r.status??1,out:(r.stdout??'').trim(),err:(r.stderr??r.error?.message??'').trim()};}
export function checked(cmd,args,opts){const r=run(cmd,args,opts);if(r.code)throw Error(`${cmd} ${args[0]??''} 실패: ${r.err||r.out}`);return r.out;}
export const git=(cwd,...args)=>checked('git',['-C',cwd,...args]);
export const gitRead=(cwd,...args)=>{const r=run('git',['-C',cwd,...args]);if(r.code!==0&&r.code!==1)throw Error('Git 설정 조회 실패: '+r.err);return r.out;};
export const identity=login=>sharedIdentity(login,loadCatalog());
export function atomicWrite(p,data){fs.mkdirSync(path.dirname(p),{recursive:true});const t=path.join(path.dirname(p),'.'+randomUUID()+'.tmp');try{fs.writeFileSync(t,data,{flag:'wx',mode:0o600});fs.renameSync(t,p);}finally{fs.rmSync(t,{force:true});}}
export const writeJson=(p,v)=>atomicWrite(p,JSON.stringify(v,null,2)+'\n');
export function lock(p,fn){fs.mkdirSync(path.dirname(p),{recursive:true});const l=p+'.lock';try{fs.mkdirSync(l);}catch(e){if(e.code==='EEXIST')throw Error('잠금 사용 중: '+l+' (중단된 프로세스인지 확인 후 수동 해제)');throw e;}try{return fn();}finally{fs.rmdirSync(l);}}
export function assertRepo(p){if(normalized(fs.realpathSync(git(p,'rev-parse','--show-toplevel')))!==normalized(fs.realpathSync(p)))throw Error('Git 저장소 루트를 지정하세요.');}
export const configureWorktree=(projectRoot,cwd=process.cwd())=>sharedConfigureWorktree(path.resolve(projectRoot),path.resolve(cwd),loadCatalog());
export function options(args,spec){const result={};for(let i=0;i<args.length;i++){const raw=args[i];if(!raw.startsWith('--'))throw Error('알 수 없는 인자: '+raw);const [key,...rest]=raw.slice(2).split('=');if(!Object.hasOwn(spec,key))throw Error('알 수 없는 옵션: '+raw);if(spec[key]==='bool'){if(rest.length)throw Error('값 없는 옵션: '+raw);result[key]=true;}else{const v=rest.length?rest.join('='):args[++i];if(v===undefined||v.startsWith('--'))throw Error('값 필요: '+key);result[key]=v;}}return result;}
export function cli(fn){try{fn();}catch(e){console.error(e.message);process.exitCode=1;}}
export const hookCommand=projectRoot=>sharedHookCommand(projectRoot,loadCatalog());
