export const JURO_ATRASO_MENSAL = 15
export const VALOR_MENSALIDADE = 130
export const VALOR_MENSALIDADE_ANTECIPADA = 110
// Desconto vale até o dia anterior ao vencimento; no dia do vencimento já é o valor cheio
export const DIAS_PARA_PAGAR_ANTECIPADO = 1
// A tabela nova (130 / 110 antecipado) vale para as mensalidades deste mês em diante
export const PRIMEIRO_MES_DA_TABELA_NOVA = '2027-01-01'

const FUSO = 'America/Belem'
const DIA_EM_MS = 24 * 60 * 60 * 1000

export function hojeEmBelem(agora = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: FUSO }).format(agora)
}

export function somarDias(dataIso, dias) {
  const data = new Date(`${dataIso}T00:00:00Z`)
  data.setUTCDate(data.getUTCDate() + dias)
  return data.toISOString().slice(0, 10)
}

export function diasEntre(inicioIso, fimIso) {
  return Math.round((Date.parse(`${fimIso}T00:00:00Z`) - Date.parse(`${inicioIso}T00:00:00Z`)) / DIA_EM_MS)
}

export function statusDaMensalidade(mensalidade, hoje = hojeEmBelem()) {
  if (mensalidade.status === 'pago') return 'pago'
  if (mensalidade.data_vencimento < hoje) return 'atrasado'
  if (mensalidade.data_vencimento <= somarDias(hoje, 5)) return 'vencendo'
  return 'pendente'
}

export function mesesDeAtraso(dataVencimento, hoje = hojeEmBelem()) {
  const dias = diasEntre(dataVencimento, hoje)
  return dias <= 0 ? 0 : Math.ceil(dias / 30)
}

export function limiteDoDesconto(mensalidade) {
  return somarDias(mensalidade.data_vencimento, -DIAS_PARA_PAGAR_ANTECIPADO)
}

export function pagamentoAntecipado(mensalidade, hoje = hojeEmBelem()) {
  if (!mensalidade.mes_referencia || mensalidade.mes_referencia < PRIMEIRO_MES_DA_TABELA_NOVA) return false
  if (mensalidade.aluno?.mensalidade_bloqueada) return false // contrato: valor não muda
  return hoje <= limiteDoDesconto(mensalidade)
}

export function valorAPagar(mensalidade, status, hoje = hojeEmBelem()) {
  const valor = Number(mensalidade.valor)
  if (status === 'pago') return valor
  if (status === 'atrasado') return valor + JURO_ATRASO_MENSAL * mesesDeAtraso(mensalidade.data_vencimento, hoje)
  if (pagamentoAntecipado(mensalidade, hoje)) return VALOR_MENSALIDADE_ANTECIPADA
  return valor
}
