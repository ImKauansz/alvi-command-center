import {createServer} from 'node:http';
import {createHash,timingSafeEqual,randomUUID} from 'node:crypto';
import {readFile,stat,mkdir,writeFile,rename,readdir,unlink} from 'node:fs/promises';
import {resolve,join,sep,extname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {configured,getShared,writeShared,normalizeSnapshot} from './shared-db.mjs';

const dist=fileURLToPath(new URL('./dist/',import.meta.url));
const username=process.env.ALVI_USER;
const password=process.env.ALVI_PASSWORD;
if(!username || username.includes(':') || !password || password.length<16){
  throw Error('Defina ALVI_USER (sem dois-pontos) e ALVI_PASSWORD (16 ou mais caracteres).');
}
const digest=value=>createHash('sha256').update(value).digest();
const expected=digest(username+':'+password);
const base=process.env.ALVI_BACKUP_DIR ? resolve(process.env.ALVI_BACKUP_DIR) : null;
const latest=base?join(base,'ALVI_ULTIMO_BACKUP.json'):null;
const maxBytes=12*1024*1024;
const origin=process.env.ALVI_ORIGIN || process.env.RENDER_EXTERNAL_URL;
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.ico':'image/x-icon','.woff2':'font/woff2'};
let queue=Promise.resolve();
function json(res,status,data){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(data))}
function authorized(req){
  const match=/^Basic ([A-Za-z0-9+/=]+)$/i.exec(req.headers.authorization||'');
  return !!match && timingSafeEqual(digest(Buffer.from(match[1],'base64')),expected);
}
function valid(data){
  return data?.kind==='alvi-command-center-full-backup' && data.version===15 &&
    Array.isArray(data.leads)&&Array.isArray(data.transfers)&&Array.isArray(data.notifications)&&
    data.overrides&&typeof data.overrides==='object'&&!Array.isArray(data.overrides)&&
    Array.isArray(data.captacoes?.entries)&&Array.isArray(data.captacoes?.brokers);
}
async function save(payload){
  const now=new Date();
  const serialized=JSON.stringify({...payload,backupCreatedAt:now.toISOString()},null,2);
  const filename='ALVI_'+now.toISOString().replace(/[:.]/g,'-')+'_'+randomUUID()+'.json';
  await mkdir(base,{recursive:true,mode:0o700});
  const tmp=join(base,'.'+randomUUID()+'.tmp');
  const tmpLatest=join(base,'.'+randomUUID()+'.tmp');
  try{
    await writeFile(tmp,serialized,{mode:0o600});
    await rename(tmp,join(base,filename));
    await writeFile(tmpLatest,serialized,{mode:0o600});
    await rename(tmpLatest,latest);
  }finally{
    await Promise.allSettled([unlink(tmp),unlink(tmpLatest)]);
  }
  const files=(await readdir(base)).filter(x=>/^ALVI_\d{4}-\d\d-\d\dT.*\.json$/.test(x)).sort();
  for(const file of files.slice(0,Math.max(0,files.length-200)))await unlink(join(base,file));
  return {ok:true,folder:'Disco persistente do servidor',filename,at:now.toISOString()};
}
const server=createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('X-Frame-Options','DENY');
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('X-Robots-Tag','noindex, nofollow');
  let pathname;
  try{pathname=new URL(req.url,'http://localhost').pathname}catch{return json(res,400,{error:'Caminho inválido'})}
  if(pathname==='/health'&&req.method==='GET')return json(res,200,{ok:true});
  if(!authorized(req)){
    res.setHeader('WWW-Authenticate','Basic realm="ALVI Private Command Center", charset="UTF-8"');
    return json(res,401,{error:'Acesso restrito'});
  }
  try{
    if(pathname==='/api/shared'){
      if(!configured)return json(res,503,{error:'Banco de dados não configurado. Defina DATABASE_URL no Render.'});
      if(req.method==='GET'){
        const known=new URL(req.url,'http://localhost').searchParams.get('revision');
        return json(res,200,await getShared(known!==null&&/^\d+$/.test(known)&&Number(known)<=2147483647?Number(known):undefined));
      }
      if(req.method!=='PUT')return json(res,405,{error:'Método não permitido'});
      const allowedOrigin=origin?new URL(origin).origin:'http://'+req.headers.host;
      if(req.headers.origin!==allowedOrigin)return json(res,403,{error:'Origem não permitida'});
      if(!(req.headers['content-type']||'').startsWith('application/json'))return json(res,415,{error:'JSON obrigatório'});
      if(Number(req.headers['content-length'])>maxBytes)return json(res,413,{error:'Limite de 12 MB'});
      let size=0,parts=[];
      for await(const chunk of req){size+=chunk.length;if(size>maxBytes)return json(res,413,{error:'Limite de 12 MB'});parts.push(chunk)}
      let body,data;
      try{body=JSON.parse(Buffer.concat(parts).toString('utf8'));data=normalizeSnapshot(body.data);
        if(!Number.isInteger(body.revision)||body.revision<0||body.revision>=2147483647)throw Error('Revisão inválida.');
      }catch(e){return json(res,400,{error:e.message})}
      const saved=await writeShared(body.revision,data);
      return saved?json(res,200,saved):json(res,409,await getShared());
    }
    // O ATLAS legado usa localStorage próprio e não faz parte da sincronização.
    if(pathname==='/atlas-captacoes.html'&&configured){
      res.writeHead(302,{Location:'/'});return res.end();
    }
    if(pathname==='/api/alvi-backup'||pathname==='/api/alvi-backup/latest'){
      if(!base)return json(res,503,{ok:false,error:'Backup no servidor desativado. Baixe uma cópia manual.'});
      if(req.method==='GET'){
        if(pathname.endsWith('/latest')){
          let content;
          try{content=await readFile(latest)}catch(e){if(e.code==='ENOENT')return json(res,404,{error:'Nenhum backup disponível'});throw e}
          res.setHeader('Content-Disposition','attachment; filename="ALVI_ULTIMO_BACKUP.json"');
          res.writeHead(200,{'Content-Type':'application/json; charset=utf-8'});
          return res.end(content);
        }
        let lastModified=null;
        try{lastModified=(await stat(latest)).mtime.toISOString()}catch(e){if(e.code!=='ENOENT')throw e}
        return json(res,200,{ok:true,folder:'Disco persistente do servidor',lastModified});
      }
      if(req.method!=='POST'||pathname.endsWith('/latest'))return json(res,405,{ok:false,error:'Método não permitido'});
      const allowedOrigin=origin?new URL(origin).origin:'http://'+req.headers.host;
      if(req.headers.origin!==allowedOrigin)return json(res,403,{ok:false,error:'Origem não permitida'});
      if(!(req.headers['content-type']||'').startsWith('application/json'))return json(res,415,{ok:false,error:'JSON obrigatório'});
      if(Number(req.headers['content-length'])>maxBytes)return json(res,413,{ok:false,error:'Backup excede 12 MB'});
      let size=0,parts=[];
      for await(const chunk of req){size+=chunk.length;if(size>maxBytes)return json(res,413,{ok:false,error:'Backup excede 12 MB'});parts.push(chunk)}
      let payload;
      try{payload=JSON.parse(Buffer.concat(parts).toString('utf8'))}catch{return json(res,400,{ok:false,error:'JSON inválido'})}
      if(!valid(payload))return json(res,400,{ok:false,error:'Formato incompleto de backup'});
      const job=queue.catch(()=>{}).then(()=>save(payload));queue=job;
      return json(res,200,await job);
    }
    if(pathname.startsWith('/api/'))return json(res,404,{error:'Não encontrado'});
    if(!['GET','HEAD'].includes(req.method))return json(res,405,{error:'Método não permitido'});
    let path;
    try{path=resolve(dist,'.'+decodeURIComponent(pathname==='/'?'/index.html':pathname))}catch{return json(res,400,{error:'Caminho inválido'})}
    if(!path.startsWith(resolve(dist)+sep))return json(res,404,{error:'Não encontrado'});
    let content;
    try{content=await readFile(path)}catch(e){if(['ENOENT','EISDIR','ENOTDIR'].includes(e.code))return json(res,404,{error:'Não encontrado'});throw e}
    res.writeHead(200,{'Content-Type':mime[extname(path)]||'application/octet-stream','Content-Length':content.length});
    res.end(req.method==='HEAD'?undefined:content);
  }catch(err){
    console.error('Falha no servidor:',err.code||err.name);
    if(!res.headersSent)json(res,500,{ok:false,error:'Falha no servidor'});
    else res.end();
  }
});
await stat(join(dist,'index.html'));
server.listen(Number(process.env.PORT||10000),'0.0.0.0',()=>console.log('ALVI pronto'));
