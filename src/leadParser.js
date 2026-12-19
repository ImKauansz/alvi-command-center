// Extracao local: nunca envia o texto do cliente a servicos externos.
const plain = input => String(input || '').replace(/\r/g, '').replace(/\u00a0/g, ' ');
const cleaned = input => plain(input).replace(/\*\*/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1');
const valueBR = input => {
  const v = String(input || '').replace(/\s/g, '').replace(/[^\d,.]/g, '');
  if (!v) return null;
  return Number(v.includes(',') ? v.replace(/\./g, '').replace(',', '.') : v.replace(/\./g, '')) || null;
};
export function parseLead(source) {
  const text = cleaned(source);
  const lines = text.split('\n').map(x => x.trim()).filter(Boolean);
  const reference = (text.match(/\b(?:FM|ZE|AP|CA|CO|IM|REF)[-\s]?\d{4,}\b/i) || [])[0]?.replace(/[-\s]/g, '').toUpperCase() || '';
  const portal = /\b(?:zap|grupo olx)\b/i.test(text) ? 'Zap Imóveis' : /viva\s?real/i.test(text) ? 'Viva Real' : /quinto\s?andar/i.test(text) ? 'QuintoAndar' : /imovelweb/i.test(text) ? 'Imovelweb' : 'Não identificada';
  const phone = (text.match(/(?:\+?55[\s.-]?)?\(?\d{2}\)?[\s.-]*9?\d{4}[\s.-]*\d{4}\b/) || [])[0]?.trim() || '';
  const email = (text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/) || [])[0] || '';
  let name = '';
  const interests = lines.findIndex(s => /se interessou pelo im[oó]vel/i.test(s));
  if (interests >= 0) name = lines[interests].match(/^(.+?)\s+se interessou pelo im[oó]vel/i)?.[1]?.trim() || '';
  if (!name) {
    const trigger = lines.findIndex(s => /dados de contato|cliente gostaria de mais informa[cç][oõ]es/i.test(s));
    if (trigger >= 0) name = lines.slice(trigger + 1).find(s => /^[\p{L}][\p{L} .'’-]{3,70}$/u.test(s) && !/^(Ol[aá]|Aguardo|Obrigado|Contato|Zap|Grupo|Telefone)/i.test(s)) || '';
  }
  const message = lines.find(s => /R\$\s*[\d.]+/.test(s) && /alugar|comprar|apartamento|casa|im[oó]vel/i.test(s)) || lines.find(s => /(?:gostaria|tenho interesse|quero saber).*(?:alugar|comprar|apartamento|casa)/i.test(s)) || '';
  if (!name && message) {
    const index = lines.indexOf(message);
    name = lines.slice(Math.max(0,index-2), index).reverse().find(s => /^[\p{L}][\p{L} .'’-]{3,70}$/u.test(s) && !/^(Contato|Nome|Dados|Zap)/i.test(s)) || '';
  }
  if (!name) name = lines.find(s => /^Nome\s*:/i.test(s))?.replace(/^Nome\s*:\s*/i,'') || '';
  const price = (message || text).match(/R\$\s*([\d.]+(?:,\d{1,2})?)/i);
  const addressSource = (message || '').split(/\s+que encontrei\b|\s+aguardo seu contato\b/i)[0];
  const address = addressSource.match(/\b((?:Rua|R\.|Avenida|Av\.|Alameda|Travessa|Praça|Estrada)\s+[^,\n]+,\s*\d+\s*(?:-\s*[^,\n]+)?(?:,\s*[^,\n]+)?)/i)?.[1] || '';
  const intent = /\b(?:alugar|aluguel|loca[cç][aã]o)\b/i.test(message) ? 'Locação' : /\b(?:comprar|compra|venda)\b/i.test(message) ? 'Venda' : 'Não identificado';
  return { name, phone, email, reference, portal, message, price: price ? valueBR(price[1]) : null, address, intent, raw: plain(source) };
}
