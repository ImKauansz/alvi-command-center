import React,{useEffect,useState} from 'react';
import {useCloud,startCloud,refreshCloud,importShared,downloadCloud,discardConflict} from './sharedClient.js';
import {validateFullBackup} from './AutoBackup.jsx';
import './cloud.css';

export function CloudGate({children}){
 const state=useCloud(),[error,setError]=useState(''),[importing,setImporting]=useState(false);
 useEffect(()=>startCloud(),[]);
 async function upload(event){
  const file=event.target.files?.[0];event.target.value='';if(!file)return;
  setImporting(true);setError('');
  try{
   if(file.size>12*1024*1024)throw Error('Arquivo acima de 12 MB.');
   const d=validateFullBackup(JSON.parse(await file.text()));
   if(!confirm('Publicar estes dados para toda a equipe?'))return;
   await importShared(d);
  }catch(e){setError(e.message)}finally{setImporting(false)}
 }
 if(!state.data)return <main className="cloud-gate"><section className="cloud-panel"><h1>ALVI · Command Center</h1><p>{state.message}</p>{state.status==='empty'&&<><p>Importe o backup completo uma única vez. Todos os acessos autorizados terão a mesma base.</p><label className="btn btn-gold">{importing?'Importando…':'Importar backup completo'}<input type="file" hidden disabled={importing} accept=".json,application/json" onChange={upload}/></label></>}{state.status==='error'&&<button className="btn btn-gold" onClick={()=>refreshCloud()}>Tentar novamente</button>}{error&&<p role="alert">{error}</p>}</section></main>;
 return <>{children}<aside className={'cloud-sync cloud-'+state.status} role="status"><span>{state.message}</span>{state.status==='error'&&<button onClick={downloadCloud}>Baixar cópia atual</button>}{state.status==='conflict'&&<><button onClick={downloadCloud}>Baixar minhas alterações</button><button onClick={()=>{if(confirm('Descartar as alterações locais e carregar a base da equipe?'))void discardConflict()}}>Carregar versão da equipe</button></>}</aside>{['conflict','restoring'].includes(state.status)&&<div className="cloud-block" aria-label="Edição bloqueada por conflito"/>}</>;
}
