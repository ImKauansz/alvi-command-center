// Importador de backup ATLAS / ALVI. Nenhum dado e gravado por estas funcoes.
const key = value => String(value ?? '').trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR').replace(/\s+/g,' ');
const text = value => String(value ?? '').trim();
const uniqueId = () => globalThis.crypto?.randomUUID?.() || `alvi-${Date.now()}-${Math.random().toString(36).slice(2)}`;
export function validateCaptacoesBackup(input) {
  if (!input || typeof input !== 'object' || !Array.isArray(input.brokers) || !Array.isArray(input.entries)) throw Error('O arquivo não é um backup de captações do ATLAS/ALVI.');
  if (input.brokers.length > 10000 || input.entries.length > 100000) throw Error('O backup excede o limite seguro de registros.');
  const brokers = input.brokers.map((b,i) => {
    if (!b || typeof b.id !== 'string' || !text(b.id) || typeof b.name !== 'string' || !text(b.name)) throw Error(`Corretor inválido na posição ${i+1}.`);
    return {id:text(b.id),name:text(b.name)};
  });
  if (new Set(brokers.map(b=>b.id)).size !== brokers.length) throw Error('O arquivo contém IDs de corretores repetidos.');
  const ids=new Set(brokers.map(b=>b.id));
  const entries=input.entries.map((r,i)=>{
    if (!r || typeof r.id !== 'string' || !text(r.id) || typeof r.ref !== 'string' || !text(r.ref) || typeof r.brokerId !== 'string' || !ids.has(r.brokerId) || typeof r.month !== 'string' || !/^(19|20)\d{2}-(0[1-9]|1[0-2])$/.test(r.month) || !['ok','no','pending'].includes(r.status)) throw Error(`Captação inválida na posição ${i+1}. Confira referência, mês, status e corretor.`);
    if (r.obs != null && typeof r.obs !== 'string') throw Error(`Observação inválida na captação ${i+1}.`);
    return {id:text(r.id),ref:text(r.ref).toUpperCase(),month:r.month,brokerId:r.brokerId,status:r.status,obs:text(r.obs)};
  });
  if (new Set(entries.map(r=>r.id)).size !== entries.length) throw Error('O arquivo contém IDs de captações repetidos.');
  return {brokers,entries,demo:false};
}
export function mergeCaptacoes(current, incoming) {
  const brokers=(current?.brokers||[]).map(b=>({...b}));
  const entries=(current?.entries||[]).map(e=>({...e}));
  const byName=new Map(brokers.map(b=>[key(b.name),b.id]));
  const brokerIds=new Set(brokers.map(b=>b.id));
  const entryIds=new Set(entries.map(e=>e.id));
  const mapping=new Map();let addedBrokers=0,addedEntries=0,duplicates=0;
  for (const b of incoming.brokers){
    const normalized=key(b.name);
    let id=byName.get(normalized);
    if(!id){id=brokerIds.has(b.id)?uniqueId():b.id;while(brokerIds.has(id))id=uniqueId();brokers.push({id,name:b.name});brokerIds.add(id);byName.set(normalized,id);addedBrokers++;}
    mapping.set(b.id,id);
  }
  const combinations=new Set(entries.map(e=>[key(e.ref),e.month,e.brokerId].join('|')));
  for(const e of incoming.entries){
    const brokerId=mapping.get(e.brokerId);const composite=[key(e.ref),e.month,brokerId].join('|');
    if(combinations.has(composite)){duplicates++;continue;}
    let id=entryIds.has(e.id)?uniqueId():e.id;while(entryIds.has(id))id=uniqueId();
    entries.push({...e,id,brokerId});entryIds.add(id);combinations.add(composite);addedEntries++;
  }
  return {data:{demo:false,brokers,entries},addedBrokers,addedEntries,duplicates};
}
