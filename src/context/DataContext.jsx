import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { backend, TABELAS, semearExemplos } from '../lib/db'
import { useAuth } from './AuthContext'

const DataCtx = createContext(null)
export const useDados = () => useContext(DataCtx)

const vazio = () => Object.fromEntries(TABELAS.map((t) => [t, []]))

export function DataProvider({ children }) {
  const { user } = useAuth()
  const [dados, setDados] = useState(vazio)
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState(null)
  const [toasts, setToasts] = useState([])
  const timers = useRef([])

  const avisar = useCallback((texto, tipo = 'ok') => {
    const id = Math.random().toString(16).slice(2)
    setToasts((t) => [...t, { id, texto, tipo }])
    const timer = setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200)
    timers.current.push(timer)
  }, [])

  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  const carregar = useCallback(async () => {
    if (!user) {
      setDados(vazio())
      setCarregando(false)
      return
    }
    setCarregando(true)
    try {
      const pares = await Promise.all(
        TABELAS.map(async (t) => [t, await backend.list(user.id, t)])
      )
      setDados(Object.fromEntries(pares))
      setErro(null)
    } catch (e) {
      setErro(e.message)
    } finally {
      setCarregando(false)
    }
  }, [user])

  useEffect(() => { carregar() }, [carregar])

  const recarregarTabela = useCallback(async (tabela) => {
    const linhas = await backend.list(user.id, tabela)
    setDados((d) => ({ ...d, [tabela]: linhas }))
  }, [user])

  const criar = useCallback(async (tabela, linha) => {
    const nova = await backend.insert(user.id, tabela, linha)
    setDados((d) => ({ ...d, [tabela]: [nova, ...d[tabela]] }))
    if (tabela === 'estoque_movimentos') await recarregarTabela('produtos')
    return nova
  }, [user, recarregarTabela])

  const atualizar = useCallback(async (tabela, id, patch) => {
    const nova = await backend.update(user.id, tabela, id, patch)
    setDados((d) => ({ ...d, [tabela]: d[tabela].map((x) => (x.id === id ? { ...x, ...nova } : x)) }))
    if (tabela === 'estoque_movimentos') await recarregarTabela('produtos')
    return nova
  }, [user, recarregarTabela])

  const remover = useCallback(async (tabela, id) => {
    await backend.remove(user.id, tabela, id)
    setDados((d) => {
      const novo = { ...d, [tabela]: d[tabela].filter((x) => x.id !== id) }
      if (tabela === 'produtos') {
        novo.estoque_movimentos = d.estoque_movimentos.filter((m) => m.produto_id !== id)
        novo.anuncios = d.anuncios.filter((a) => a.produto_id !== id)
      }
      return novo
    })
    if (tabela === 'estoque_movimentos') await recarregarTabela('produtos')
  }, [user, recarregarTabela])

  const salvarMeta = useCallback(async (meta) => {
    const nova = await backend.upsertMeta(user.id, meta)
    setDados((d) => {
      const resto = d.metas.filter((m) => m.mes !== meta.mes)
      return { ...d, metas: [...resto, nova ?? { ...meta, user_id: user.id }] }
    })
  }, [user])

  const carregarExemplos = useCallback(async () => {
    await semearExemplos(user.id)
    await carregar()
    avisar('Dados de exemplo carregados')
  }, [user, carregar, avisar])

  const limparTudo = useCallback(async () => {
    await backend.apagarTudo(user.id)
    await carregar()
    avisar('Todos os dados foram apagados')
  }, [user, carregar, avisar])

  /* atalhos com nomes amigáveis usados pelas telas */
  const valor = useMemo(() => ({
    ...dados,
    dados,
    carregando,
    erro,
    criar,
    atualizar,
    remover,
    salvarMeta,
    recarregar: carregar,
    carregarExemplos,
    limparTudo,
    avisar,
    toasts,
    produtoPorId: (id) => dados.produtos.find((p) => p.id === id),
    fornecedorPorId: (id) => dados.fornecedores.find((f) => f.id === id),
  }), [dados, carregando, erro, criar, atualizar, remover, salvarMeta, carregar, carregarExemplos, limparTudo, avisar, toasts])

  return <DataCtx.Provider value={valor}>{children}</DataCtx.Provider>
}
