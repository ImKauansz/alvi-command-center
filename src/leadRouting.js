// Encaminhamento inspirado na mensagem do sistema original ALVI.
import {brokerKey} from './activeBrokers.js';
export const normalizeRef = value => String(value || '').toUpperCase().replace(/[\s-]/g, '').match(/(?:FM|ZE)\d{4,}/)?.[0] || '';
const validPerson = value => String(value || '').trim() && !/^(?:-|n[aã]o informado|sem respons[aá]vel)$/i.test(String(value).trim());
export function personOptions(raw) {
  const candidates=String(raw || '').split(/\s*\/\s*|\s*;\s*|\s*\|\s*/).map(x=>x.trim()).filter(validPerson);
  // A base pode repetir o mesmo corretor com o mesmo codigo duas vezes.
  const seen=new Set();
  return candidates.filter(name=>{const key=brokerKey(name);if(!key||seen.has(key))return false;seen.add(key);return true});
}
export function resolveLeadProperty(reference, byId) {
  const id = normalizeRef(reference);
  const property = id ? byId[id] : null;
  if (!property) return {reference:id, property:null, options:[], suggested:'', source:'', confirmed:false};
  // O HTML original priorizava a coluna 'Promoção'; quando vazia,
  // a indicação/captação é apenas uma sugestão, não uma confirmação.
  const promotion = personOptions(property.promotion);
  const capture = personOptions(property.agent);
  const options = promotion.length ? promotion : capture;
  return {reference:id,property,options,suggested:options.length===1?options[0]:'',source:promotion.length?'Promoção':'Indicação / captação',confirmed:promotion.length>0 && options.length===1};
}
export function formatForwardMessage(lead, property) {
  const lines = [
    `📌 *Novo lead — ${lead.name || 'Nome não identificado'}*`,
    '',
    `*Imóvel:* ${lead.reference || 'Não identificado'}`,
    `*Endereço:* ${property?.address || lead.address || 'Não informado'}`,
    '',
    `*Telefone:* ${lead.phone || 'Não informado'}`,
    `*E-mail:* ${lead.email || 'Não informado'}`,
    '',
    '> ⚠️ Entrar em contato o quanto antes para fornecer mais informações e dar andamento ao atendimento'
  ];
  return lines.join('\n');
}
