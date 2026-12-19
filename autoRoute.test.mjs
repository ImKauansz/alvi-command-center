import assert from 'node:assert/strict';
import fs from 'node:fs';
import {resolveLeadProperty} from './src/leadRouting.js';
import {canonicalBroker} from './src/activeBrokers.js';
const properties=JSON.parse(fs.readFileSync('./public/imoveis.json','utf8'));
const byId=Object.fromEntries(properties.map(p=>[p.id,p]));
assert.equal(canonicalBroker('EDINALDO(FM0573)'), 'Edinaldo');
assert.equal(canonicalBroker('MAURICIO SANTOS (FM0618)'), 'Mauricio Santos');
assert.equal(canonicalBroker('NIVIA MARIA(FM0622)'), 'Nivia Maria');
assert.equal(canonicalBroker('MATHEUS ENRIQUE (FM0527)'), 'Matheus Enrique');
assert.equal(canonicalBroker('ALVI(FM0483)'), '');
for(const [ref,name] of [['FM202570','Edinaldo'],['FM202569','Nivia Maria']]){
  const route=resolveLeadProperty(ref,byId);
  assert.equal(canonicalBroker(route.suggested),name,ref);
  assert.equal(route.confirmed,ref==='FM202570');
}
const duplicated=resolveLeadProperty('FM999999', {FM999999:{promotion:'NIVIA MARIA(FM0622) / NIVIA MARIA(FM0622)',agent:''}});
assert.equal(duplicated.options.length,1);
assert.equal(duplicated.confirmed,true);
const multiple=resolveLeadProperty('FM999999', {FM999999:{promotion:'EDINALDO(FM0573) / VIVIAN(FM0031)',agent:''}});
assert.equal(multiple.suggested,'');assert.equal(multiple.confirmed,false);
const absent=resolveLeadProperty('FM200936',byId);
assert.equal(absent.suggested,'');assert.equal(absent.confirmed,false);
console.log('Roteamento automatico FM/ZE e nomes NIDOImovel: OK');
