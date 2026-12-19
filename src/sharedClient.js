import {useState,useSyncExternalStore} from 'react';
import {equal,mergeSnapshots} from './sharedMerge.js';

export const hosted=import.meta.env.PROD;
let view={data:null,status:'loading',message:'Conectando à nuvem…'};
let base=null,revision=0,timer,busy=false,started=false,blocked=false,replacing=false;
const listeners=new Set();
const subscribe=fn=>{listeners.add(fn);return()=>listeners.delete(fn)};
const get=()=>view;
function publish(patch){view={...view,...patch};for(const fn of listeners)fn()}
export const useCloud=()=>useSyncExternalStore(subscribe,get);
export const cloudData=()=>view.data;
async function api(method='GET',body,known){
  const response=await fetch('/api/shared'+(known===undefined?'':'?revision='+known),{method,cache:'no-store',credentials:'same-origin',headers:body?{'Content-Type':'application/json'}:undefined,body:body?JSON.stringify(body):undefined});
  const result=await response.json();
  if(!response.ok&&response.status!==409)throw Error(result.error||'Falha na conexão com a nuvem.');
  return {status:response.status,...result};
}
function accept(result){base=result.data;revision=result.revision;blocked=false;publish({data:base,status:base?'saved':'empty',message:base?'Sincronizado na nuvem':'Importe o backup completo para iniciar.'})}
export async function refreshCloud(){
  if(busy||blocked||view.status==='pending'||(view.data&&!equal(view.data,base)))return;
  busy=true;
  try{const data=await api('GET',undefined,view.data?revision:undefined);if(view.data&&!equal(view.data,base))return;if(!data.unchanged)accept(data);else publish({status:'saved',message:'Sincronizado na nuvem'})}
  catch(e){publish({status:'error',message:e.message})}
  finally{busy=false;if(view.data&&!equal(view.data,base)&&!blocked)schedule()}
}
export function startCloud(){
  if(started)return;
  started=true;
  void refreshCloud();
  setInterval(()=>{if(!document.hidden)retryCloud()},10000);
  window.addEventListener('focus',retryCloud);
  window.addEventListener('online',retryCloud);
  window.addEventListener('beforeunload',e=>{if(view.data&&!equal(view.data,base)){e.preventDefault();e.returnValue=''}});
}
function retryCloud(){if(blocked)return;if(view.data&&!equal(view.data,base))void flush();else void refreshCloud()}
function schedule(){clearTimeout(timer);timer=setTimeout(()=>void flush(),500)}
function update(key,value){
  if(!view.data||blocked||replacing)return;
  const next=typeof value==='function'?value(view.data[key]):value;
  if(equal(next,view.data[key]))return;
  publish({data:{...view.data,[key]:next},status:'pending',message:'Salvando alterações…'});
  schedule();
}
export function useSharedState(key,initial){
  const [local,setLocal]=useState(()=>hosted?null:typeof initial==='function'?initial():initial);
  const state=useCloud();
  return hosted?[state.data?.[key],value=>update(key,value)]:[local,setLocal];
}
async function flush(){
  if(busy||blocked||!view.data||equal(view.data,base))return;
  busy=true;clearTimeout(timer);
  try{
    for(let attempt=0;attempt<5;attempt++){
      const sent=view.data,oldBase=base;
      publish({status:'pending',message:'Salvando alterações…'});
      const result=await api('PUT',{revision,data:sent});
      const local=view.data;
      if(result.status===409){
        const merged=mergeSnapshots(oldBase,local,result.data);
        if(merged.conflicts.length){
          blocked=true;publish({status:'conflict',message:'Outra pessoa alterou os mesmos registros. Baixe sua cópia antes de carregar a versão da equipe.'});return;
        }
        base=result.data;revision=result.revision;publish({data:merged.data});
        if(equal(view.data,base)){publish({status:'saved',message:'Sincronizado na nuvem'});return}
        continue;
      }
      base=result.data;revision=result.revision;
      if(equal(local,sent)){publish({data:base,status:'saved',message:'Sincronizado na nuvem'});return}
      const merged=mergeSnapshots(sent,local,base);
      if(merged.conflicts.length){blocked=true;publish({status:'conflict',message:'Não foi possível conciliar as alterações. Baixe sua cópia.'});return}
      publish({data:merged.data});
    }
    publish({status:'error',message:'Muitas alterações simultâneas. Tentaremos novamente.'});
  }catch(e){publish({status:'error',message:'Alterações ainda não salvas: '+e.message})}
  finally{busy=false}
}
export async function importShared(data){
  if(busy||blocked||view.status==='pending'||(view.data&&!equal(view.data,base)))throw Error('Aguarde a sincronização das alterações anteriores.');
  busy=true;replacing=true;publish({status:'restoring',message:'Restaurando base compartilhada…'});
  try{
    const result=await api('PUT',{revision,data});
    if(result.status===409)throw Error('A equipe alterou a base. Atualize os dados e tente novamente.');
    accept(result);
  }catch(e){publish({status:view.data?'saved':'empty',message:view.data?'Sincronizado na nuvem':'Importe o backup completo para iniciar.'});throw e}finally{busy=false;replacing=false}
}
export async function discardConflict(){
  if(!blocked)return;
  busy=true;
  try{accept(await api())}catch(e){publish({message:e.message})}finally{busy=false}
}
export function downloadCloud(){
  if(!view.data)return;
  const u=URL.createObjectURL(new Blob([JSON.stringify({...view.data,createdAt:new Date().toISOString()},null,2)],{type:'application/json'}));
  const a=document.createElement('a');a.href=u;a.download='ALVI_BACKUP_COMPLETO_NUVEM_'+new Date().toISOString().slice(0,10)+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000);
}
