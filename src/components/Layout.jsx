import { useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import {
  LayoutDashboard, Package, Boxes, Wallet, ShoppingCart, Megaphone,
  StickyNote, GitCompareArrows, Calculator, Menu, LogOut, Database, HardDrive,
} from 'lucide-react'
import Logo from './Logo'
import { Toasts } from './ui'
import { useAuth } from '../context/AuthContext'
import { useDados } from '../context/DataContext'
import { estoqueBaixo } from '../lib/calc'
import { iniciais } from '../lib/format'

const PRINCIPAL = [
  { to: '/', icone: LayoutDashboard, texto: 'Dashboard', titulo: 'Dashboard', sub: 'Visão geral do seu negócio' },
  { to: '/produtos', icone: Package, texto: 'Produtos', titulo: 'Produtos', sub: 'Catálogo, custos e preços' },
  { to: '/estoque', icone: Boxes, texto: 'Estoque', titulo: 'Estoque', sub: 'Entradas, saídas e alertas' },
  { to: '/financeiro', icone: Wallet, texto: 'Financeiro', titulo: 'Financeiro', sub: 'Lucro, despesas e relatórios' },
  { to: '/vendas', icone: ShoppingCart, texto: 'Vendas', titulo: 'Vendas', sub: 'Pedidos, envios e devoluções' },
  { to: '/anuncios', icone: Megaphone, texto: 'Anúncios', titulo: 'Anúncios', sub: 'Status por plataforma' },
  { to: '/lembretes', icone: StickyNote, texto: 'Lembretes', titulo: 'Lembretes', sub: 'Anotações e informações gerais' },
]

const FERRAMENTAS = [
  { to: '/comparador', icone: GitCompareArrows, texto: 'Comparador de fornecedores', titulo: 'Comparador de fornecedores', sub: 'Compare preço, frete e prazo de entrega' },
  { to: '/calculadora', icone: Calculator, texto: 'Calculadora de margem', titulo: 'Calculadora de margem', sub: 'Descubra o preço de venda ideal' },
]

const TODOS = [...PRINCIPAL, ...FERRAMENTAS]

export default function Layout() {
  const [aberto, setAberto] = useState(false)
  const { user, sair, modoLocal } = useAuth()
  const { produtos, toasts } = useDados()
  const { pathname } = useLocation()

  const atual = TODOS.find((i) => i.to === pathname) || TODOS[0]
  const baixos = estoqueBaixo(produtos).length

  const item = (i) => (
    <NavLink
      key={i.to}
      to={i.to}
      end={i.to === '/'}
      className={({ isActive }) => `nav__item ${isActive ? 'nav__item--active' : ''}`}
      onClick={() => setAberto(false)}
    >
      <i.icone />
      <span>{i.texto}</span>
      {i.to === '/estoque' && baixos > 0 && <span className="nav__badge">{baixos}</span>}
    </NavLink>
  )

  return (
    <div className="app">
      {aberto && <div className="scrim" onClick={() => setAberto(false)} />}

      <aside className={`sidebar ${aberto ? 'sidebar--open' : ''}`}>
        <div className="sidebar__brand"><Logo size={19} /></div>

        <nav className="nav">
          {PRINCIPAL.map(item)}
          <div className="nav__label">Ferramentas</div>
          {FERRAMENTAS.map(item)}
        </nav>

        <div className="sidebar__foot">
          <div
            className="row small muted"
            style={{ padding: '0 8px 10px', gap: 7, fontSize: 11 }}
            title={modoLocal
              ? 'Os dados ficam salvos neste navegador. Preencha o .env do Supabase para sincronizar na nuvem.'
              : 'Conectado ao Supabase'}
          >
            {modoLocal ? <HardDrive size={13} /> : <Database size={13} />}
            {modoLocal ? 'Modo local (este navegador)' : 'Supabase conectado'}
          </div>
          <button className="userchip" onClick={sair} title="Sair da conta">
            <span className="userchip__av">{iniciais(user?.email)}</span>
            <span style={{ minWidth: 0, flex: 1 }}>
              <span className="userchip__mail" style={{ display: 'block' }}>{user?.email}</span>
              <span style={{ fontSize: 11, color: 'var(--text-3)' }}>Sair</span>
            </span>
            <LogOut size={15} style={{ color: 'var(--text-3)' }} />
          </button>
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <button className="btn btn--icon btn--ghost topbar__burger" onClick={() => setAberto((v) => !v)} aria-label="Menu">
            <Menu />
          </button>
          <div>
            <h1>{atual.titulo}</h1>
            <div className="topbar__sub">{atual.sub}</div>
          </div>
        </header>

        <main className="page"><Outlet /></main>
      </div>

      <Toasts itens={toasts} />
    </div>
  )
}
