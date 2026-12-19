// Equipe vigente. Corretores inativos seguem preservados no historico.
export const ACTIVE_BROKERS = Object.freeze([
  'Vivian',
  'Edinaldo',
  'Mauricio Santos',
  'Matheus Enrique',
  'Leila Ramos',
  'Nivia Maria',
  'Paulo Cesar',
  'Almir',
]);
// NIDOImovel identifica corretores como "EDINALDO(FM0573)".
// O sufixo e um codigo do corretor, nao parte do nome.
export const brokerKey = value => String(value || '')
  .replace(/\s*\(\s*(?:FM|ZE)\s*[- ]?\s*[A-Z0-9 ]+\)\s*$/i, '')
  .trim()
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .replace(/\s+/g, ' ')
  .toLocaleLowerCase('pt-BR');
export const isActiveBroker = value => ACTIVE_BROKERS.some(name => brokerKey(name) === brokerKey(value));
export const canonicalBroker = value => ACTIVE_BROKERS.find(name => brokerKey(name) === brokerKey(value)) || '';
export function ensureActiveBrokers(data) {
  const brokers = Array.isArray(data?.brokers) ? [...data.brokers] : [];
  const existing = new Set(brokers.map(b => brokerKey(b.name)));
  for (const name of ACTIVE_BROKERS) {
    if (!existing.has(brokerKey(name))) {
      brokers.push({id:'alvi-ativo-' + brokerKey(name).replace(/[^a-z0-9]+/g, '-'),name});
      existing.add(brokerKey(name));
    }
  }
  return {...data, brokers};
}
