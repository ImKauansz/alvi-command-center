import {parseLead} from './src/leadParser.js';
import assert from 'node:assert/strict';
const sample=`# FM200936\nHoje 14:11\n**Zap**\n# Cliente gostaria de mais informações sobre o imóvel\nVanessa Ivo se interessou pelo imóvel e gostaria de mais informações. Entre em contato com o cliente para garantir uma boa experiência.\n**Vanessa Ivo**\nOlá, gostaria de ter mais informações para alugar: apartamento, R$ 6.000, Rua Cajaíba, 458 - Pompéia, São Paulo - SP que encontrei no Zap. Aguardo seu contato, obrigado.\n**Dados de contato**\n(27) 99696-5269\nvanessaivo@outlook.com`;
const r=parseLead(sample);
assert.equal(r.name,'Vanessa Ivo');assert.equal(r.reference,'FM200936');assert.equal(r.phone,'(27) 99696-5269');assert.equal(r.email,'vanessaivo@outlook.com');assert.equal(r.intent,'Locação');assert.equal(r.price,6000);assert.equal(r.portal,'Zap Imóveis');assert.match(r.address,/Cajaíba/);
const s=parseLead('Nome: Maria Souza\nTelefone: (11) 98888-9999\nReferência: FM202570');assert.equal(s.name,'Maria Souza');assert.equal(s.reference,'FM202570');
console.log('Testes de extração de leads: OK',r);
