import {spawn} from 'node:child_process';
import {mkdtemp,rm} from 'node:fs/promises';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {once} from 'node:events';
const dir=await mkdtemp(join(process.cwd(),'.alvi-test-'));
const host='http://127.0.0.1:18378';
const authorization='Basic '+Buffer.from('test:password-test-1234').toString('base64');
const request=(path,options={})=>fetch(host+path,options);
const auth={Authorization:authorization};
const payload={kind:'alvi-command-center-full-backup',version:15,leads:[],transfers:[],notifications:[],overrides:{},captacoes:{entries:[],brokers:[]}};
async function test(backupDir){
  const env={...process.env,PORT:'18378',ALVI_USER:'test',ALVI_PASSWORD:'password-test-1234',ALVI_ORIGIN:host};
  delete env.ALVI_BACKUP_DIR;
  if(backupDir)env.ALVI_BACKUP_DIR=backupDir;
  const child=spawn(process.execPath,['server.mjs'],{env,stdio:['ignore','pipe','inherit']});
  try{
    await Promise.race([once(child.stdout,'data'),once(child,'exit').then(()=>{throw Error('Servidor encerrou antes de iniciar')})]);
    assert.equal((await request('/health')).status,200);
    for(const path of ['/','/imoveis.json','/atlas-captacoes.html','/api/alvi-backup','/api/alvi-backup/latest'])assert.equal((await request(path)).status,401);
    assert.equal((await request('/',{headers:auth})).status,200);
    assert.equal((await request('/imoveis.json',{headers:auth})).status,200);
    assert.equal((await request('/server.mjs',{headers:auth})).status,404);
    assert.equal((await request('/api/alvi-backup',{headers:auth})).status,backupDir?200:503);
    if(backupDir){
      const post=(origin,body)=>request('/api/alvi-backup',{method:'POST',headers:{...auth,Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(body)});
      assert.equal((await post('https://other.example',payload)).status,403);
      assert.equal((await post(host,{})).status,400);
      assert.equal((await post(host,payload)).status,200);
      const latest=await request('/api/alvi-backup/latest',{headers:auth});
      assert.equal(latest.status,200);
      assert.equal((await latest.json()).kind,payload.kind);
    }
  }finally{child.kill();await once(child,'exit')}
}
try{await test(null);await test(dir);console.log('Render: autenticação, arquivos, modo gratuito, gravação e recuperação de backup OK.')}finally{await rm(dir,{recursive:true,force:true})}
