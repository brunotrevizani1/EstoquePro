import { createContext, useContext, useEffect, useState } from 'react'
import { supabase, hasSupabase } from '../lib/supabase'

const AuthCtx = createContext(null)
export const useAuth = () => useContext(AuthCtx)

const CHAVE_LOCAL = 'estoquepro:sessao'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [carregando, setCarregando] = useState(true)

  useEffect(() => {
    if (!hasSupabase) {
      try {
        const raw = localStorage.getItem(CHAVE_LOCAL)
        if (raw) setUser(JSON.parse(raw))
      } catch { /* sessão inválida, ignora */ }
      setCarregando(false)
      return
    }
    supabase.auth.getSession().then(({ data }) => {
      setUser(data.session?.user ?? null)
      setCarregando(false)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((_e, sessao) => {
      setUser(sessao?.user ?? null)
    })
    return () => sub.subscription.unsubscribe()
  }, [])

  async function entrar(email, senha) {
    if (!hasSupabase) {
      const u = { id: `local:${email.toLowerCase()}`, email }
      localStorage.setItem(CHAVE_LOCAL, JSON.stringify(u))
      setUser(u)
      return { ok: true }
    }
    const { error } = await supabase.auth.signInWithPassword({ email, password: senha })
    return error ? { ok: false, erro: traduzir(error.message) } : { ok: true }
  }

  async function cadastrar(email, senha) {
    if (!hasSupabase) return entrar(email, senha)
    const { data, error } = await supabase.auth.signUp({ email, password: senha })
    if (error) return { ok: false, erro: traduzir(error.message) }
    if (!data.session) return { ok: true, aviso: 'Conta criada! Confirme o e-mail que enviamos para entrar.' }
    return { ok: true }
  }

  async function sair() {
    if (!hasSupabase) {
      localStorage.removeItem(CHAVE_LOCAL)
      setUser(null)
      return
    }
    await supabase.auth.signOut()
    setUser(null)
  }

  return (
    <AuthCtx.Provider value={{ user, carregando, entrar, cadastrar, sair, modoLocal: !hasSupabase }}>
      {children}
    </AuthCtx.Provider>
  )
}

function traduzir(msg = '') {
  const m = msg.toLowerCase()
  if (m.includes('invalid login')) return 'E-mail ou senha incorretos.'
  if (m.includes('already registered')) return 'Este e-mail já está cadastrado.'
  if (m.includes('password should be')) return 'A senha precisa ter pelo menos 6 caracteres.'
  if (m.includes('email not confirmed')) return 'Confirme seu e-mail antes de entrar.'
  if (m.includes('unable to validate email')) return 'E-mail inválido.'
  return msg
}
