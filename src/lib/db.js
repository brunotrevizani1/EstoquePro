import { supabase, hasSupabase } from './supabase'

/* ============================================================
   Camada de dados.

   - Com o .env do Supabase preenchido -> fala com o Postgres.
   - Sem .env (modo local) -> guarda tudo no localStorage do
     navegador, com a mesma API. Nenhuma tela precisa saber
     qual dos dois está ativo.
   ============================================================ */

export const TABELAS = [
  'fornecedores',
  'produtos',
  'estoque_movimentos',
  'clientes',
  'anuncios',
  'vendas',
  'despesas',
  'lembretes',
  'metas',
]

export const uid = () =>
  (crypto.randomUUID ? crypto.randomUUID() : `id-${Date.now()}-${Math.random().toString(16).slice(2)}`)

/* ---------------------- backend local ---------------------- */

const chave = (userId) => `estoquepro:dados:${userId || 'local'}`

function lerTudo(userId) {
  try {
    const raw = localStorage.getItem(chave(userId))
    const dados = raw ? JSON.parse(raw) : {}
    for (const t of TABELAS) if (!Array.isArray(dados[t])) dados[t] = []
    return dados
  } catch {
    return Object.fromEntries(TABELAS.map((t) => [t, []]))
  }
}

function gravarTudo(userId, dados) {
  localStorage.setItem(chave(userId), JSON.stringify(dados))
}

/** replica o trigger do Postgres que ajusta produtos.estoque */
function aplicarMovimento(dados, mov, sinal = 1) {
  const p = dados.produtos.find((x) => x.id === mov.produto_id)
  if (!p) return
  const delta = (mov.tipo === 'entrada' ? 1 : -1) * Number(mov.quantidade || 0) * sinal
  p.estoque = Number(p.estoque || 0) + delta
}

const localBackend = {
  async list(userId, tabela) {
    return lerTudo(userId)[tabela] || []
  },
  async insert(userId, tabela, linha) {
    const dados = lerTudo(userId)
    const nova = { id: uid(), created_at: new Date().toISOString(), user_id: userId, ...linha }
    dados[tabela].push(nova)
    if (tabela === 'estoque_movimentos') aplicarMovimento(dados, nova, 1)
    gravarTudo(userId, dados)
    return nova
  },
  async update(userId, tabela, id, patch) {
    const dados = lerTudo(userId)
    const i = dados[tabela].findIndex((x) => x.id === id)
    if (i < 0) throw new Error('Registro não encontrado')
    if (tabela === 'estoque_movimentos') aplicarMovimento(dados, dados[tabela][i], -1)
    dados[tabela][i] = { ...dados[tabela][i], ...patch }
    if (tabela === 'estoque_movimentos') aplicarMovimento(dados, dados[tabela][i], 1)
    gravarTudo(userId, dados)
    return dados[tabela][i]
  },
  async remove(userId, tabela, id) {
    const dados = lerTudo(userId)
    const alvo = dados[tabela].find((x) => x.id === id)
    if (tabela === 'estoque_movimentos' && alvo) aplicarMovimento(dados, alvo, -1)
    dados[tabela] = dados[tabela].filter((x) => x.id !== id)
    // limpezas em cascata (o Postgres faz via FK)
    if (tabela === 'produtos') {
      dados.estoque_movimentos = dados.estoque_movimentos.filter((m) => m.produto_id !== id)
      dados.anuncios = dados.anuncios.filter((a) => a.produto_id !== id)
    }
    gravarTudo(userId, dados)
  },
  async upsertMeta(userId, meta) {
    const dados = lerTudo(userId)
    const i = dados.metas.findIndex((m) => m.mes === meta.mes)
    if (i >= 0) dados.metas[i] = { ...dados.metas[i], ...meta }
    else dados.metas.push({ id: uid(), created_at: new Date().toISOString(), user_id: userId, ...meta })
    gravarTudo(userId, dados)
    return dados.metas[i >= 0 ? i : dados.metas.length - 1]
  },
  async apagarTudo(userId) {
    localStorage.removeItem(chave(userId))
  },
}

/* -------------------- backend Supabase --------------------- */

function checar({ data, error }) {
  if (error) throw new Error(error.message)
  return data
}

const supaBackend = {
  async list(userId, tabela) {
    return checar(await supabase.from(tabela).select('*').order('created_at', { ascending: false })) || []
  },
  async insert(userId, tabela, linha) {
    return checar(await supabase.from(tabela).insert({ ...linha, user_id: userId }).select().single())
  },
  async update(userId, tabela, id, patch) {
    return checar(await supabase.from(tabela).update(patch).eq('id', id).select().single())
  },
  async remove(userId, tabela, id) {
    checar(await supabase.from(tabela).delete().eq('id', id))
  },
  async upsertMeta(userId, meta) {
    return checar(
      await supabase.from('metas').upsert({ ...meta, user_id: userId }, { onConflict: 'user_id,mes' }).select().single()
    )
  },
  async apagarTudo(userId) {
    for (const t of [...TABELAS].reverse()) {
      await supabase.from(t).delete().eq('user_id', userId)
    }
  },
}

export const backend = hasSupabase ? supaBackend : localBackend

/* ------------------- upload de imagem ---------------------- */

/** No Supabase envia para o Storage; no modo local converte em data URL. */
export async function enviarFoto(file, userId) {
  if (!file) return null
  if (!hasSupabase) {
    return new Promise((resolve, reject) => {
      const r = new FileReader()
      r.onload = () => resolve(r.result)
      r.onerror = () => reject(new Error('Falha ao ler a imagem'))
      r.readAsDataURL(file)
    })
  }
  const ext = (file.name.split('.').pop() || 'jpg').toLowerCase()
  const caminho = `${userId}/${uid()}.${ext}`
  const { error } = await supabase.storage.from('produtos').upload(caminho, file, { upsert: true })
  if (error) throw new Error(error.message)
  return supabase.storage.from('produtos').getPublicUrl(caminho).data.publicUrl
}

/* --------------------- dados de exemplo -------------------- */

export function dadosExemplo(userId) {
  const d = (dias) => {
    const x = new Date()
    x.setDate(x.getDate() - dias)
    return x.toISOString().slice(0, 10)
  }
  const forn = [
    { id: uid(), nome: 'Distribuidora ImportTech', site: 'importtech.com.br' },
    { id: uid(), nome: 'AtacadoSul Acessórios', site: '' },
    { id: uid(), nome: 'MegaFone Peças', site: 'megafone.com' },
  ]
  const prod = [
    { id: uid(), nome: 'Fone Bluetooth TWS Pro', custo: 42, preco_venda: 119.9, estoque: 14, estoque_minimo: 5, fornecedor_id: forn[0].id },
    { id: uid(), nome: 'Smartwatch D20 Plus', custo: 38.5, preco_venda: 99.9, estoque: 3, estoque_minimo: 5, fornecedor_id: forn[0].id },
    { id: uid(), nome: 'Carregador Turbo 33W', custo: 21, preco_venda: 69.9, estoque: 22, estoque_minimo: 8, fornecedor_id: forn[2].id },
    { id: uid(), nome: 'Capa Anti-impacto iPhone 13', custo: 8.9, preco_venda: 39.9, estoque: 2, estoque_minimo: 10, fornecedor_id: forn[1].id },
    { id: uid(), nome: 'Caixa de Som Portátil 10W', custo: 64, preco_venda: 159.9, estoque: 7, estoque_minimo: 3, fornecedor_id: forn[2].id },
  ]
  const venda = (pi, dias, qtd, plataforma, comprador, status, extra = {}) => ({
    id: uid(),
    produto_id: prod[pi].id,
    data: d(dias),
    plataforma,
    comprador,
    quantidade: qtd,
    valor_unitario: prod[pi].preco_venda,
    custo_unitario: prod[pi].custo,
    taxa_plataforma: +(prod[pi].preco_venda * qtd * 0.12).toFixed(2),
    frete: 12,
    status_envio: status,
    codigo_rastreio: status === 'pendente' ? '' : `BR${Math.floor(Math.random() * 9e8 + 1e8)}BR`,
    observacao: '',
    ...extra,
  })
  const vendas = [
    venda(0, 2, 2, 'Mercado Livre', 'Ana Paula', 'enviado'),
    venda(2, 5, 1, 'Shopee', 'Carlos Meireles', 'entregue'),
    venda(0, 9, 1, 'Mercado Livre', 'Juliana Reis', 'entregue'),
    venda(4, 14, 1, 'OLX', 'Marcos Vinícius', 'pendente'),
    venda(1, 21, 2, 'Shopee', 'Fernanda Lima', 'entregue'),
    venda(3, 28, 3, 'Instagram', 'Pedro Henrique', 'entregue'),
    venda(2, 41, 2, 'Mercado Livre', 'Rafael Souza', 'entregue'),
    venda(0, 52, 1, 'Shopee', 'Bianca Alves', 'devolvido'),
    venda(4, 63, 1, 'Mercado Livre', 'Tiago Barros', 'entregue'),
    venda(1, 74, 1, 'OLX', 'Camila Duarte', 'entregue'),
  ]
  const despesas = [
    { id: uid(), descricao: 'Internet', categoria: 'Infraestrutura', tipo: 'fixa', valor: 99.9, data: d(10) },
    { id: uid(), descricao: 'Embalagens e plástico bolha', categoria: 'Materiais', tipo: 'variavel', valor: 74.5, data: d(18) },
    { id: uid(), descricao: 'Gasolina (entregas)', categoria: 'Transporte', tipo: 'variavel', valor: 120, data: d(6) },
    { id: uid(), descricao: 'Assinatura loja Shopee', categoria: 'Plataformas', tipo: 'fixa', valor: 49.9, data: d(12) },
  ]
  const anuncios = [
    { id: uid(), produto_id: prod[0].id, plataforma: 'Mercado Livre', status: 'ativo', link: 'https://mercadolivre.com.br/anuncio-1', preco: 119.9 },
    { id: uid(), produto_id: prod[1].id, plataforma: 'Shopee', status: 'ativo', link: 'https://shopee.com.br/anuncio-2', preco: 99.9 },
    { id: uid(), produto_id: prod[3].id, plataforma: 'OLX', status: 'pausado', link: '', preco: 39.9 },
    { id: uid(), produto_id: prod[4].id, plataforma: 'Mercado Livre', status: 'vendido', link: 'https://mercadolivre.com.br/anuncio-4', preco: 159.9 },
  ]
  const lembretes = [
    { id: uid(), titulo: 'Repor capas de iPhone', conteudo: 'Estoque baixo. Pedir 20 unidades na AtacadoSul.', cor: 'ambar', fixado: true, concluido: false },
    { id: uid(), titulo: 'Negociar frete', conteudo: 'ImportTech ofereceu frete grátis acima de R$ 800 — confirmar por e-mail.', cor: 'roxo', fixado: false, concluido: false },
    { id: uid(), titulo: 'Fotos novas dos fones', conteudo: 'Refazer fotos com fundo branco para o anúncio do Mercado Livre.', cor: 'azul', fixado: false, concluido: false },
  ]
  const metas = [{ id: uid(), mes: new Date().toISOString().slice(0, 7), meta_lucro: 2500, meta_vendas: 6000 }]

  const carimbo = (arr) => arr.map((x) => ({ created_at: new Date().toISOString(), user_id: userId, ...x }))

  return {
    fornecedores: carimbo(forn),
    produtos: carimbo(prod),
    estoque_movimentos: [],
    clientes: [],
    anuncios: carimbo(anuncios),
    vendas: carimbo(vendas),
    despesas: carimbo(despesas),
    lembretes: carimbo(lembretes),
    metas: carimbo(metas),
  }
}

/** Insere os dados de exemplo no backend ativo. */
export async function semearExemplos(userId) {
  const exemplo = dadosExemplo(userId)
  if (!hasSupabase) {
    gravarTudo(userId, exemplo)
    return
  }
  for (const t of TABELAS) {
    const linhas = exemplo[t]
    if (linhas.length) {
      const { error } = await supabase.from(t).insert(linhas.map((l) => ({ ...l, user_id: userId })))
      if (error) throw new Error(`${t}: ${error.message}`)
    }
  }
}
