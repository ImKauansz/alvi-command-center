import {hosted,cloudData,useCloud,importShared,downloadCloud} from './sharedClient.js';
import React,{useState,useEffect,useRef} from 'react';
import {ShieldCheck,Download,RefreshCw,AlertTriangle,FolderOpen} from 'lucide-react';
import {validateCaptacoesBackup} from './captacoesBackup.js';
import initialCaptacoes from './captacoes-inicial.json';
import './autobackup.css';

const SETTINGS='alvi.autobackup.settings.v15';
const CAP='alvi.captacoes.v12';
const read=(key,def)=>{try{const value=localStorage.getItem(key);return value===null?def:JSON.parse(value)}catch{return def}};
const defaultCap={...initialCaptacoes,demo:false};
export const getFullBackup=()=>hosted?{...cloudData(),createdAt:new Date().toISOString()}:({
  kind:'alvi-command-center-full-backup',version:15,createdAt:new Date().toISOString(),
  leads:read('alvi.leads.v1',[]),transfers:read('alvi.transfers.v1',[]),
  notifications:read('alvi.notifications.v1',[]),overrides:read('alvi.property.overrides.v1',{}),
  captacoes:read(CAP,read('atlas-captacoes-premium-v1',defaultCap))
});
export function validateFullBackup(d){
  if(!d||d.kind!=='alvi-command-center-full-backup'||d.version!==15||
    !Array.isArray(d.leads)||!Array.isArray(d.transfers)||!Array.isArray(d.notifications)||
    !d.overrides||typeof d.overrides!=='object'||Array.isArray(d.overrides))throw Error('Backup completo ALVI invalido');
  const captacoes=validateCaptacoesBackup(d.captacoes);
  return {...d,captacoes};
}
const download=(obj)=>{
  const url=URL.createObjectURL(new Blob([JSON.stringify(obj,null,2)],{type:'application/json'}));
  const a=document.createElement('a');a.href=url;a.download='ALVI_BACKUP_COMPLETO_'+new Date().toISOString().slice(0,19).replaceAll(':','-')+'.json';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);
};
let saveTimer;

function LocalBackup({notify,onRestore}){
 const [hours,setHours]=useState(()=>{const n=Number(read(SETTINGS,2));return [1,2,4,6,12,24].includes(n)?n:2});
 const [enabled,setEnabled]=useState(!hosted);
 const [state,setState]=useState({loading:true,available:false,at:null,folder:'',error:''});
 const busy=useRef(false);
 const persist=async(showSuccess=false)=>{
   if(busy.current)return;
   busy.current=true;
   try{
     const response=await fetch('/api/alvi-backup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(getFullBackup()),cache:'no-store'});
     const data=await response.json();if(!response.ok||!data.ok)throw Error(data.error||'Servidor indisponivel');
     setState({loading:false,available:true,at:data.at,folder:data.folder,error:''});
     if(showSuccess)notify?.(hosted?'Backup completo gravado no servidor.':'Backup completo gravado no computador.');
   }catch(err){setState(s=>({...s,loading:false,available:false,error:err.message||'Erro ao salvar'}));if(showSuccess)notify?.('Não foi possível gravar. Baixe uma cópia manual.','error')}
   finally{busy.current=false}
 };
 useEffect(()=>{
   let disposed=false;
   fetch('/api/alvi-backup',{cache:'no-store'}).then(r=>{return r.json().then(d=>{if(!r.ok||!d.ok)throw Error(d.error||'Servidor de backup indisponível');return d})}).then(d=>{if(!disposed)setState({loading:false,available:true,at:d.lastModified,folder:d.folder,error:''})}).catch(err=>{if(!disposed)setState({loading:false,available:false,at:null,folder:'',error:hosted?err.message:'Inicie o projeto pelo npm run dev para ativar as cópias no computador.'})});
   // Initial snapshot after app state has been loaded and persisted.
   const first=hosted?null:setTimeout(()=>persist(),4000);
   return()=>{disposed=true;clearTimeout(first)};
 },[]);
 useEffect(()=>{try{localStorage.setItem(SETTINGS,JSON.stringify(hours))}catch{}},[hours]);
 useEffect(()=>{
   if(!enabled||(hosted&&!state.available))return;
   const onChanged=()=>{clearTimeout(saveTimer);saveTimer=setTimeout(()=>persist(),20000)};
   window.addEventListener('alvi:data-changed',onChanged);
   const interval=setInterval(()=>persist(),hours*60*60*1000);
   return()=>{window.removeEventListener('alvi:data-changed',onChanged);clearInterval(interval);clearTimeout(saveTimer)};
 },[hours,enabled,state.available]);
 const restore=async(e)=>{
   const file=e.target.files?.[0];e.target.value='';if(!file)return;
   try{
     if(file.size>12*1024*1024)throw Error('Arquivo muito grande');
     const data=validateFullBackup(JSON.parse(await file.text()));
     if(!window.confirm(`Restaurar o backup completo?\n\n${data.leads.length} leads, ${data.captacoes.entries.length} captações e ${data.transfers.length} transferências.\n\nOs dados atuais serão substituídos. Faça um backup manual antes. Você confirma?`))return;
     // Disable old pending automatic save before overwriting data.
     clearTimeout(saveTimer);
     localStorage.setItem('alvi.leads.v1',JSON.stringify(data.leads));
     localStorage.setItem('alvi.transfers.v1',JSON.stringify(data.transfers));
     localStorage.setItem('alvi.notifications.v1',JSON.stringify(data.notifications));
     localStorage.setItem('alvi.property.overrides.v1',JSON.stringify(data.overrides));
     localStorage.setItem(CAP,JSON.stringify(data.captacoes));
     window.location.reload();
   }catch(err){notify?.('Falha ao restaurar backup completo: '+err.message,'error')}
 };
 return <section className="surface alvi-backup-auto">
   <div className="alvi-backup-heading"><span className="alvi-backup-icon"><ShieldCheck size={20}/></span><div><span className="section-eyebrow">PROTEÇÃO DOS DADOS</span><h2>Backup automático completo</h2><p>Inclui leads, captações, transferências, responsáveis alterados e notificações.</p></div></div>
   <div className="alvi-backup-status"><span className={state.available?'alvi-ok':'alvi-alert'}>{state.loading?'Verificando…':state.available?(hosted?'● Backup no servidor disponível':'● Backup local disponível'):(hosted?'● Backup no servidor indisponível':'● Backup local indisponível')}</span><span>Última cópia: <strong>{state.at?new Date(state.at).toLocaleString('pt-BR'):'Ainda não realizada'}</strong></span></div>
   {state.folder&&<p className="alvi-backup-folder"><FolderOpen size={15}/> {hosted?'Destino:':'Pasta no computador:'} <strong>{state.folder}</strong></p>}
   {state.error&&<p className="alvi-backup-error"><AlertTriangle size={15}/>{state.error}</p>}
   <div className="alvi-backup-controls"><label>Frequência<select value={hours} onChange={e=>setHours(Number(e.target.value))}>{[1,2,4,6,12,24].map(h=><option value={h} key={h}>A cada {h} {h===1?'hora':'horas'}</option>)}</select></label><label className="alvi-backup-check"><input type="checkbox" checked={enabled} disabled={hosted&&!state.available} onChange={e=>setEnabled(e.target.checked)}/> Ativar cópias periódicas</label></div>
   <div className="alvi-backup-actions"><button className="btn btn-gold" disabled={hosted&&!state.available} onClick={()=>persist(true)}><RefreshCw size={16}/> Fazer backup agora</button><button className="btn btn-outline" onClick={()=>download(getFullBackup())}><Download size={16}/> Baixar cópia completa</button>{hosted&&state.available&&state.at&&<a className="btn btn-outline" href="/api/alvi-backup/latest"><Download size={16}/> Baixar última cópia do servidor</a>}<label className="btn btn-outline alvi-restore">Restaurar cópia<input hidden type="file" accept=".json,application/json" onChange={restore}/></label></div>
   <p className="alvi-backup-help">{hosted?'Os dados de trabalho ficam neste navegador, sem sincronização entre dispositivos. Se houver um backup anterior, baixe e restaure antes de ativar as cópias periódicas. No plano gratuito, baixe cópias manuais regularmente.':'As cópias automáticas são feitas enquanto este aplicativo e o servidor estiverem abertos. Alterações também geram uma cópia após 20 segundos. Os arquivos ficam fora do navegador; não são excluídos ao limpar seus dados de navegação. Mantenha uma cópia adicional em um HD externo ou nuvem.'}</p>
 </section>;
}

function CloudBackup({notify}){
 const state=useCloud(),[working,setWorking]=useState(false);
 async function restore(e){
  const file=e.target.files?.[0];e.target.value='';if(!file)return;
  setWorking(true);
  try{
   if(file.size>12*1024*1024)throw Error('Arquivo muito grande.');
   const data=validateFullBackup(JSON.parse(await file.text()));
   if(!confirm('ATENÇÃO: esta restauração substitui todos os dados da equipe na nuvem. Baixe uma cópia antes. Confirma?'))return;
   await importShared(data);notify?.('Backup restaurado para toda a equipe.');
  }catch(err){notify?.(err.message,'error')}finally{setWorking(false)}
 }
 return <section className="surface alvi-backup-auto">
  <div className="alvi-backup-heading"><span className="alvi-backup-icon"><ShieldCheck size={20}/></span><div><h2>Dados compartilhados na nuvem</h2><p>Leads, captações, transferências, responsáveis e notificações da equipe.</p></div></div>
  <p>{state.message}</p>
  <div className="alvi-backup-actions"><button className="btn btn-outline" onClick={downloadCloud}><Download size={16}/> Baixar cópia completa</button><label className="btn btn-outline alvi-restore">Restaurar cópia para a equipe<input hidden type="file" accept=".json,application/json" disabled={working||state.status!=='saved'} onChange={restore}/></label></div>
  <p className="alvi-backup-help">Os dados são enviados à nuvem após alterações e atualizados periodicamente. Restaure backups somente quando necessário, pois todos os usuários serão afetados.</p>
 </section>;
}
export function AutoBackup(props){return hosted?<CloudBackup {...props}/>:<LocalBackup {...props}/>;}
