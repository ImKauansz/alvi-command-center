import pg from 'pg';
import {validateCaptacoesBackup} from './src/captacoesBackup.js';
import {ensureActiveBrokers} from './src/activeBrokers.js';

export function normalizeSnapshot(body){
  if(body?.kind!=='alvi-command-center-full-backup'||body.version!==15||
     !body.overrides||typeof body.overrides!=='object'||Array.isArray(body.overrides))throw Error('Formato completo ALVI inválido.');
  for(const key of ['leads','transfers','notifications']){
    if(!Array.isArray(body[key])||body[key].length>100000||body[key].some(x=>!x||typeof x.id!=='string'||!x.id||typeof x!=='object')||new Set(body[key].map(x=>x.id)).size!==body[key].length)throw Error('Registros inválidos em '+key);
  }
  if(Object.values(body.overrides).some(x=>!x||typeof x!=='object'||Array.isArray(x)))throw Error('Responsáveis inválidos.');
  return {kind:body.kind,version:15,leads:body.leads,transfers:body.transfers,notifications:body.notifications,overrides:body.overrides,captacoes:ensureActiveBrokers(validateCaptacoesBackup(body.captacoes))};
}
const testMemory=process.env.NODE_ENV==='test'&&process.env.ALVI_TEST_MEMORY==='1';
const pool=process.env.DATABASE_URL?new pg.Pool({connectionString:process.env.DATABASE_URL,max:3,connectionTimeoutMillis:15000,idleTimeoutMillis:10000}):null;
pool?.on('error',()=>console.error('Conexão ociosa do banco encerrada.'));
export const configured=!!pool||testMemory;
let ready;
let memory={revision:0,data:null};
async function init(){
  if(!pool)return;
  if(!ready)ready=pool.query('CREATE TABLE IF NOT EXISTS alvi_shared_state (id integer PRIMARY KEY CHECK (id=1), revision integer NOT NULL, data jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now())').catch(e=>{ready=null;throw e});
  await ready;
}
export async function getShared(known){
  if(testMemory)return known===memory.revision?{revision:known,unchanged:true}:memory;
  await init();
  const r=await pool.query('SELECT revision, CASE WHEN revision = $1 THEN NULL ELSE data END AS data FROM alvi_shared_state WHERE id=1',[known??-1]);
  if(!r.rows.length)return {revision:0,data:null};
  const row=r.rows[0];
  return row.revision===known?{revision:known,unchanged:true}:row;
}
export async function writeShared(revision,data){
  if(testMemory){
    if(memory.revision!==revision)return null;
    return memory={revision:revision+1,data};
  }
  await init();
  const result=revision===0
    ?await pool.query('INSERT INTO alvi_shared_state (id,revision,data) VALUES (1,1,$1::jsonb) ON CONFLICT DO NOTHING RETURNING revision,data',[JSON.stringify(data)])
    :await pool.query('UPDATE alvi_shared_state SET revision=revision+1,data=$2::jsonb,updated_at=now() WHERE id=1 AND revision=$1 RETURNING revision,data',[revision,JSON.stringify(data)]);
  return result.rows[0]??null;
}
