import { useState } from 'react'
import { HardDrive, Loader } from 'lucide-react'
import Logo from '../components/Logo'
import { useAuth } from '../context/AuthContext'

export default function Login() {
  const { entrar, cadastrar, modoLocal } = useAuth()
  const [modo, setModo] = useState('entrar')
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')
  const [enviando, setEnviando] = useState(false)

  async function enviar(e) {
    e.preventDefault()
    setErro(''); setAviso(''); setEnviando(true)
    const r = modo === 'entrar' ? await entrar(email, senha) : await cadastrar(email, senha)
    if (!r.ok) setErro(r.erro || 'Não foi possível continuar.')
    else if (r.aviso) setAviso(r.aviso)
    setEnviando(false)
  }

  return (
    <div className="login">
      <form className="login__card" onSubmit={enviar}>
        <div style={{ display: 'grid', placeItems: 'center', marginBottom: 4 }}>
          <Logo size={26} />
        </div>
        <h2 className="login__title">{modo === 'entrar' ? 'Bem-vindo de volta' : 'Criar sua conta'}</h2>
        <p className="login__sub">Controle de estoque, vendas e lucro em um lugar só.</p>

        {modoLocal && (
          <div className="demo-note">
            <HardDrive />
            <span>
              <strong>Modo local ativo.</strong> Ainda não há Supabase configurado, então os dados ficam
              salvos neste navegador. Entre com qualquer e-mail para começar — depois é só preencher o
              <code style={{ margin: '0 3px' }}>.env</code> que tudo passa a sincronizar na nuvem.
            </span>
          </div>
        )}

        {erro && <div className="login__err">{erro}</div>}
        {aviso && <div className="login__ok">{aviso}</div>}

        <div className="field">
          <label>E-mail</label>
          <input
            className="input"
            type="email"
            required
            autoComplete="email"
            placeholder="voce@email.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>

        <div className="field">
          <label>Senha</label>
          <input
            className="input"
            type="password"
            required={!modoLocal}
            minLength={modoLocal ? 0 : 6}
            autoComplete={modo === 'entrar' ? 'current-password' : 'new-password'}
            placeholder={modoLocal ? 'opcional no modo local' : '••••••••'}
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
          />
        </div>

        <button className="btn btn--primary btn--block" disabled={enviando} type="submit">
          {enviando && <Loader className="spin" />}
          {modo === 'entrar' ? 'Entrar' : 'Criar conta'}
        </button>

        {!modoLocal && (
          <div className="login__foot">
            {modo === 'entrar' ? 'Ainda não tem conta? ' : 'Já tem conta? '}
            <button type="button" onClick={() => { setModo(modo === 'entrar' ? 'cadastrar' : 'entrar'); setErro(''); setAviso('') }}>
              {modo === 'entrar' ? 'Criar agora' : 'Entrar'}
            </button>
          </div>
        )}
      </form>
    </div>
  )
}
