const canonical=x=>x===undefined?'undefined':x===null||typeof x!=='object'?JSON.stringify(x):Array.isArray(x)?'['+x.map(canonical).join(',')+']':'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}';
export const equal=(a,b)=>a===b||canonical(a)===canonical(b);
function mergeMap(base,local,remote,conflicts,name){
  const result=new Map(remote);
  for(const key of new Set([...base.keys(),...local.keys()])){
    const old=base.get(key),edit=local.get(key),current=remote.get(key);
    if(equal(old,edit))continue;
    if(!equal(old,current)&&!equal(edit,current)){conflicts.push(name);continue}
    if(local.has(key))result.set(key,edit);else result.delete(key);
  }
  return result;
}
function records(base,local,remote,conflicts,name){
  const map=arr=>new Map(arr.map(item=>[item.id,item]));
  const merged=mergeMap(map(base),map(local),map(remote),conflicts,name);
  // Preserve both new local and remote records. Newest local records keep their ordering.
  const oldIds=new Set(base.map(x=>x.id));
  const ordered=[...local.filter(x=>!oldIds.has(x.id)).map(x=>x.id),...remote.map(x=>x.id),...local.map(x=>x.id)];
  return [...new Set(ordered)].filter(id=>merged.has(id)).map(id=>merged.get(id));
}
export function mergeSnapshots(base,local,remote){
  if(!base||!remote)return {data:local,conflicts:['base inicial']};
  const conflicts=[];
  const data={...remote};
  for(const k of ['leads','transfers','notifications'])data[k]=records(base[k],local[k],remote[k],conflicts,k);
  data.overrides=Object.fromEntries(mergeMap(new Map(Object.entries(base.overrides)),new Map(Object.entries(local.overrides)),new Map(Object.entries(remote.overrides)),conflicts,'responsáveis'));
  data.captacoes={...remote.captacoes,brokers:records(base.captacoes.brokers,local.captacoes.brokers,remote.captacoes.brokers,conflicts,'corretores'),entries:records(base.captacoes.entries,local.captacoes.entries,remote.captacoes.entries,conflicts,'captações')};
  return {data,conflicts:[...new Set(conflicts)]};
}
