import { mesDe, mesAtual, ultimosMeses } from './format'

const n = (v) => Number(v) || 0

/* =====================  VENDAS  ===================== */

/** Venda devolvida não gera receita nem consome custo (o produto volta),
 *  mas o frete já pago continua sendo prejuízo. */
export function receitaVenda(v) {
  if (v.status_envio === 'devolvido') return 0
  return n(v.quantidade) * n(v.valor_unitario)
}

export function custoVenda(v) {
  if (v.status_envio === 'devolvido') return 0
  return n(v.quantidade) * n(v.custo_unitario)
}

export function taxasVenda(v) {
  if (v.status_envio === 'devolvido') return n(v.frete)
  return n(v.taxa_plataforma) + n(v.frete)
}

export function lucroVenda(v) {
  return receitaVenda(v) - custoVenda(v) - taxasVenda(v)
}

export function margemVenda(v) {
  const r = receitaVenda(v)
  return r > 0 ? (lucroVenda(v) / r) * 100 : 0
}

export const somaLucro = (vendas) => vendas.reduce((s, v) => s + lucroVenda(v), 0)
export const somaReceita = (vendas) => vendas.reduce((s, v) => s + receitaVenda(v), 0)

export const vendasDoMes = (vendas, mes = mesAtual()) => vendas.filter((v) => mesDe(v.data) === mes)
export const despesasDoMes = (despesas, mes = mesAtual()) => despesas.filter((d) => mesDe(d.data) === mes)

/* =====================  ESTOQUE  ===================== */

export const valorEstoqueCusto = (produtos) =>
  produtos.reduce((s, p) => s + n(p.custo) * n(p.estoque), 0)

export const valorEstoqueVenda = (produtos) =>
  produtos.reduce((s, p) => s + n(p.preco_venda) * n(p.estoque), 0)

export const estoqueBaixo = (produtos) =>
  produtos.filter((p) => n(p.estoque) <= n(p.estoque_minimo))

export const semEstoque = (produtos) => produtos.filter((p) => n(p.estoque) <= 0)

/* =====================  RESUMOS  ===================== */

export function resumoMes(vendas, despesas, mes = mesAtual()) {
  const vs = vendasDoMes(vendas, mes)
  const ds = despesasDoMes(despesas, mes)
  const receita = somaReceita(vs)
  const custo = vs.reduce((s, v) => s + custoVenda(v), 0)
  const taxas = vs.reduce((s, v) => s + taxasVenda(v), 0)
  const lucroBruto = receita - custo - taxas
  const despesasTotal = ds.reduce((s, d) => s + n(d.valor), 0)
  const despesasFixas = ds.filter((d) => d.tipo === 'fixa').reduce((s, d) => s + n(d.valor), 0)
  return {
    mes,
    qtdVendas: vs.length,
    itensVendidos: vs.reduce((s, v) => s + n(v.quantidade), 0),
    receita,
    custo,
    taxas,
    lucroBruto,
    despesas: despesasTotal,
    despesasFixas,
    lucroLiquido: lucroBruto - despesasTotal,
    margem: receita > 0 ? (lucroBruto / receita) * 100 : 0,
    ticketMedio: vs.length ? receita / vs.length : 0,
  }
}

/** série dos últimos `meses` meses para os gráficos */
export function serieMensal(vendas, despesas, meses = 6) {
  return ultimosMeses(meses).map((m) => {
    const r = resumoMes(vendas, despesas, m)
    return {
      mes: m,
      receita: +r.receita.toFixed(2),
      lucro: +r.lucroLiquido.toFixed(2),
      vendas: r.qtdVendas,
    }
  })
}

export function maisVendido(vendas, produtos) {
  const mapa = new Map()
  for (const v of vendas) {
    if (v.status_envio === 'devolvido' || !v.produto_id) continue
    const at = mapa.get(v.produto_id) || { qtd: 0, receita: 0, lucro: 0 }
    at.qtd += n(v.quantidade)
    at.receita += receitaVenda(v)
    at.lucro += lucroVenda(v)
    mapa.set(v.produto_id, at)
  }
  let melhor = null
  for (const [id, d] of mapa) {
    if (!melhor || d.qtd > melhor.qtd) melhor = { id, ...d, produto: produtos.find((p) => p.id === id) }
  }
  return melhor
}

export function rankingProdutos(vendas, produtos) {
  const mapa = new Map()
  for (const v of vendas) {
    if (!v.produto_id) continue
    const at = mapa.get(v.produto_id) || { qtd: 0, receita: 0, lucro: 0 }
    at.qtd += v.status_envio === 'devolvido' ? 0 : n(v.quantidade)
    at.receita += receitaVenda(v)
    at.lucro += lucroVenda(v)
    mapa.set(v.produto_id, at)
  }
  return [...mapa.entries()]
    .map(([id, d]) => ({ ...d, produto: produtos.find((p) => p.id === id), id }))
    .sort((a, b) => b.qtd - a.qtd)
}

/**
 * Ponto de equilíbrio: quanto precisa faturar no mês para cobrir as
 * despesas fixas, considerando a margem de contribuição média das vendas.
 */
export function pontoEquilibrio(vendas, despesas, mes = mesAtual()) {
  const r = resumoMes(vendas, despesas, mes)
  const margemContrib = r.receita > 0 ? (r.receita - r.custo - r.taxas) / r.receita : 0
  const custosFixos = r.despesas
  const receitaNecessaria = margemContrib > 0 ? custosFixos / margemContrib : 0
  return {
    custosFixos,
    margemContrib: margemContrib * 100,
    receitaNecessaria,
    receitaAtual: r.receita,
    falta: Math.max(0, receitaNecessaria - r.receita),
    atingido: r.receita >= receitaNecessaria && receitaNecessaria > 0,
    progresso: receitaNecessaria > 0 ? Math.min(100, (r.receita / receitaNecessaria) * 100) : 0,
  }
}

/* =====================  MARGEM  ===================== */

/**
 * Preço de venda a partir do custo, considerando taxas em % sobre o
 * preço final (marketplace) e custos fixos por unidade (frete/embalagem).
 */
export function precificar({ custo = 0, frete = 0, extras = 0, taxaPct = 0, margemPct = 30 }) {
  const base = n(custo) + n(frete) + n(extras)
  const divisor = 1 - (n(taxaPct) + n(margemPct)) / 100
  if (divisor <= 0) return { preco: 0, lucro: 0, margemReal: 0, taxaValor: 0, base, invalido: true }
  const preco = base / divisor
  const taxaValor = preco * (n(taxaPct) / 100)
  const lucro = preco - base - taxaValor
  return {
    preco,
    lucro,
    taxaValor,
    base,
    margemReal: preco > 0 ? (lucro / preco) * 100 : 0,
    markup: base > 0 ? ((preco - base) / base) * 100 : 0,
    invalido: false,
  }
}

/** margem sugerida: quanto menor o ticket, maior a margem necessária */
export function margemSugerida(custo) {
  const c = n(custo)
  if (c <= 0) return 40
  if (c < 20) return 65
  if (c < 50) return 55
  if (c < 100) return 45
  if (c < 300) return 35
  return 28
}

/* =====================  COMPARADOR  ===================== */

export function totalItemComparacao(item, quantidade = 1) {
  const qtd = Math.max(1, n(quantidade))
  const base = n(item.preco_base) * qtd
  const total = base + n(item.frete)
  return { base, frete: n(item.frete), total, unitario: total / qtd }
}

/**
 * Ranking custo-benefício: 75% preço + 25% prazo, normalizados pelo
 * melhor valor de cada critério (quanto menor a nota, melhor).
 */
export function rankearComparacao(itens, quantidade = 1) {
  if (!itens.length) return []
  const calc = itens.map((i) => ({ ...i, ...totalItemComparacao(i, quantidade) }))
  const menorTotal = Math.min(...calc.map((c) => c.total)) || 1
  const menorPrazo = Math.min(...calc.map((c) => n(c.prazo_dias))) || 0
  const maiorPrazo = Math.max(...calc.map((c) => n(c.prazo_dias)))
  const faixaPrazo = maiorPrazo - menorPrazo
  return calc
    .map((c) => {
      const notaPreco = c.total / menorTotal
      const notaPrazo = faixaPrazo > 0 ? (n(c.prazo_dias) - menorPrazo) / faixaPrazo : 0
      return {
        ...c,
        nota: notaPreco * 0.75 + (1 + notaPrazo * 0.5) * 0.25,
        maisBarato: c.total === menorTotal,
        maisRapido: n(c.prazo_dias) === menorPrazo,
        economia: c.total - menorTotal,
      }
    })
    .sort((a, b) => a.nota - b.nota)
}
