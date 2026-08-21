const brlFmt = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  minimumFractionDigits: 2,
})

export const brl = (v) => brlFmt.format(Number(v) || 0)

export const brlCompact = (v) => {
  const n = Number(v) || 0
  const abs = Math.abs(n)
  if (abs >= 1_000_000) return `R$ ${(n / 1_000_000).toFixed(1).replace('.', ',')}M`
  if (abs >= 1000) return `R$ ${(n / 1000).toFixed(1).replace('.', ',')}k`
  return brl(n)
}

export const pct = (v, casas = 1) =>
  `${(Number(v) || 0).toFixed(casas).replace('.', ',')}%`

export const num = (v) => new Intl.NumberFormat('pt-BR').format(Number(v) || 0)

/** aceita "2026-08-19" ou Date e devolve 19/08/2026 */
export const dataBR = (v) => {
  if (!v) return '—'
  const s = String(v).slice(0, 10)
  const [a, m, d] = s.split('-')
  return d ? `${d}/${m}/${a}` : s
}

export const hoje = () => new Date().toISOString().slice(0, 10)

/** 'YYYY-MM' do mês corrente */
export const mesAtual = () => new Date().toISOString().slice(0, 7)

export const mesDe = (data) => String(data || '').slice(0, 7)

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
const MESES_LONGOS = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
]

/** '2026-08' -> 'ago/26' */
export const mesCurto = (chave) => {
  const [a, m] = String(chave).split('-')
  return `${MESES[Number(m) - 1]}/${a.slice(2)}`
}

/** '2026-08' -> 'Agosto de 2026' */
export const mesLongo = (chave) => {
  const [a, m] = String(chave).split('-')
  return `${MESES_LONGOS[Number(m) - 1]} de ${a}`
}

/** lista dos últimos n meses (mais antigo primeiro) */
export const ultimosMeses = (n = 6) => {
  const out = []
  const d = new Date()
  d.setDate(1)
  for (let i = n - 1; i >= 0; i--) {
    const x = new Date(d.getFullYear(), d.getMonth() - i, 1)
    out.push(`${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}`)
  }
  return out
}

export const iniciais = (texto = '') =>
  texto.trim().slice(0, 2).toUpperCase() || '?'
