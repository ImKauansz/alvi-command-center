import {defineConfig} from 'vite';
import {createHash} from 'node:crypto';
import {mkdir,writeFile,rename,readdir,stat,unlink,readFile} from 'node:fs/promises';
import {homedir} from 'node:os';
import {join} from 'node:path';

// O servidor Vite guarda copias fora do armazenamento do navegador.
// A API e local e so aceita requisicoes feitas pelo proprio aplicativo.
const base = join(process.env.USERPROFILE || homedir(), 'Documents', 'ALVI_PRIVATE_BACKUPS');
const latest = join(base,'ALVI_ULTIMO_BACKUP.json');
const MAX_BYTES=12*1024*1024;
let running=Promise.resolve();
const json=(res,status,value)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(value))};
function guard(req){
  const host=req.headers.host||'';
  const origin=req.headers.origin||'';
  // Dev server only: only localhost and the same origin.
  if(!/^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(host))return false;
  if(!origin)return req.method==='GET' || req.headers['sec-fetch-site']==='same-origin';
  try{return new URL(origin).host===host && ['http:','https:'].includes(new URL(origin).protocol)}catch{return false}
}
function valid(data){
  return data && data.kind==='alvi-command-center-full-backup' && data.version===15 &&
    Array.isArray(data.leads)&&Array.isArray(data.transfers)&&Array.isArray(data.notifications)&&
    data.overrides&&typeof data.overrides==='object'&&!Array.isArray(data.overrides)&&
    data.captacoes&&Array.isArray(data.captacoes.entries)&&Array.isArray(data.captacoes.brokers);
}
async function saveSnapshot(payload){
  await mkdir(base,{recursive:true});
  const serialized=JSON.stringify({...payload,backupCreatedAt:new Date().toISOString()},null,2);
  const id=createHash('sha256').update(serialized).digest('hex').slice(0,10);
  const now=new Date();
  const timestamp=now.toISOString().replace(/[:.]/g,'-');
  const filename=`ALVI_${timestamp}_${id}.json`;
  const temporary=join(base,`.alvi-${process.pid}-${Date.now()}.tmp`);
  await writeFile(temporary,serialized,'utf8');
  await rename(temporary,join(base,filename));
  const tempLatest=join(base,`.alvi-latest-${process.pid}.tmp`);
  await writeFile(tempLatest,serialized,'utf8');
  await rename(tempLatest,latest);
  const files=(await readdir(base)).filter(x=>/^ALVI_\d{4}-\d\d-\d\dT.*\.json$/.test(x)).sort();
  // Keep a generous rolling history while maintaining the latest copy separately.
  for(const old of files.slice(0,Math.max(0,files.length-200)))await unlink(join(base,old));
  return {ok:true,filename,folder:base,at:now.toISOString(),count:files.length};
}
function autoBackupPlugin(){return {name:'alvi-automatic-backup',configureServer(server){
  server.middlewares.use('/api/alvi-backup',async(req,res)=>{
    if(!guard(req))return json(res,403,{ok:false,error:'Acesso permitido apenas pelo aplicativo local.'});
    if(req.method==='GET'){
      try{const s=await stat(latest);return json(res,200,{ok:true,folder:base,lastModified:s.mtime.toISOString()})}
      catch{return json(res,200,{ok:true,folder:base,lastModified:null})}
    }
    if(req.method!=='POST')return json(res,405,{ok:false,error:'Metodo nao permitido'});
    if(!(req.headers['content-type']||'').startsWith('application/json'))return json(res,415,{ok:false,error:'JSON obrigatorio'});
    try{
      let size=0,parts=[];
      for await(const chunk of req){size+=chunk.length;if(size>MAX_BYTES)return json(res,413,{ok:false,error:'Backup excede 12 MB'});parts.push(chunk)}
      const payload=JSON.parse(Buffer.concat(parts).toString('utf8'));
      if(!valid(payload))return json(res,400,{ok:false,error:'Formato incompleto de backup'});
      // Queue writes to avoid overlapping file operations.
      const job=running.catch(()=>{}).then(()=>saveSnapshot(payload));running=job;
      return json(res,200,await job);
    }catch(err){return json(res,500,{ok:false,error:'Falha ao gravar arquivo: '+(err?.message||'desconhecida')})}
  });
}}}
export default defineConfig({plugins:[autoBackupPlugin()],server:{host:'127.0.0.1'}});
