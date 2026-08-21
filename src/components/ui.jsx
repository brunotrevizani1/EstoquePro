import { useEffect } from 'react'
import { X, Inbox, TrendingUp, TrendingDown } from 'lucide-react'
import { brl } from '../lib/format'

/* ---------------------- Card ---------------------- */

export function Card({ titulo, sub, acoes, icone: Icone, children, className = '', semCorpo = false }) {
  return (
    <section className={`card ${className}`}>
      {(titulo || acoes) && (
        <header className="card__head">
          {Icone && <Icone size={16} style={{ color: 'var(--roxo-3)' }} />}
          <div style={{ minWidth: 0 }}>
            {titulo && <h3>{titulo}</h3>}
            {sub && <div className="card__sub">{sub}</div>}
          </div>
          {acoes && <div className="card__actions">{acoes}</div>}
        </header>
      )}
      {semCorpo ? children : <div className="card__body">{children}</div>}
    </section>
  )
}

/* ---------------------- Stat ---------------------- */

export function Stat({ label, valor, icone: Icone, tom = '', rodape, variacao }) {
  return (
    <div className={`card stat ${tom ? `stat--${tom}` : ''}`}>
      <div className="stat__top">
        <div style={{ minWidth: 0 }}>
          <div className="stat__label">{label}</div>
          <div className="stat__value">{valor}</div>
        </div>
        {Icone && <div className="stat__icon"><Icone /></div>}
      </div>
      {(rodape || variacao != null) && (
        <div className="stat__foot">
          {variacao != null && Number.isFinite(variacao) && (
            <span className={`trend ${variacao >= 0 ? 'trend--up' : 'trend--down'}`}>
              {variacao >= 0 ? <TrendingUp /> : <TrendingDown />}
              {Math.abs(variacao).toFixed(0)}%
            </span>
          )}
          {rodape}
        </div>
      )}
    </div>
  )
}

/* ---------------------- Modal ---------------------- */

export function Modal({ titulo, aberto, aoFechar, children, rodape, largo = false }) {
  useEffect(() => {
    if (!aberto) return
    const esc = (e) => e.key === 'Escape' && aoFechar()
    window.addEventListener('keydown', esc)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', esc)
      document.body.style.overflow = ''
    }
  }, [aberto, aoFechar])

  if (!aberto) return null
  return (
    <div className="modal-bg" onMouseDown={(e) => e.target === e.currentTarget && aoFechar()}>
      <div className={`modal ${largo ? 'modal--lg' : ''}`} role="dialog" aria-modal="true">
        <header className="modal__head">
          <h3>{titulo}</h3>
          <button className="btn btn--icon btn--ghost" onClick={aoFechar} aria-label="Fechar">
            <X />
          </button>
        </header>
        <div className="modal__body">{children}</div>
        {rodape && <footer className="modal__foot">{rodape}</footer>}
      </div>
    </div>
  )
}

/* ---------------------- Form ---------------------- */

export function Campo({ label, hint, children, full = false }) {
  return (
    <div className={`field ${full ? 'full' : ''}`}>
      {label && <label>{label}</label>}
      {children}
      {hint && <span className="field__hint">{hint}</span>}
    </div>
  )
}

export function Entrada({ label, hint, full, ...props }) {
  return (
    <Campo label={label} hint={hint} full={full}>
      <input className="input" {...props} />
    </Campo>
  )
}

export function Moeda({ label, hint, full, value, onChange, ...props }) {
  return (
    <Campo label={label} hint={hint} full={full}>
      <input
        className="input"
        type="number"
        step="0.01"
        min="0"
        inputMode="decimal"
        value={value}
        onChange={onChange}
        {...props}
      />
    </Campo>
  )
}

export function Selecao({ label, hint, full, children, ...props }) {
  return (
    <Campo label={label} hint={hint} full={full}>
      <select className="select" {...props}>{children}</select>
    </Campo>
  )
}

export function Texto({ label, hint, full, ...props }) {
  return (
    <Campo label={label} hint={hint} full={full}>
      <textarea className="textarea" {...props} />
    </Campo>
  )
}

/* ---------------------- Badge ---------------------- */

const TONS = {
  ativo: 'ok', entregue: 'ok', pago: 'ok',
  pausado: 'warn', pendente: 'warn',
  vendido: 'roxo', enviado: 'info',
  devolvido: 'bad', trocado: 'warn',
  entrada: 'ok', saida: 'bad',
  fixa: 'info', variavel: 'roxo',
}

export function Badge({ children, tom, ponto = false }) {
  const t = tom || TONS[String(children).toLowerCase()] || ''
  return (
    <span className={`badge ${t ? `badge--${t}` : ''}`}>
      {ponto && <span className="badge__dot" />}
      {children}
    </span>
  )
}

/* ---------------------- Vazio ---------------------- */

export function Vazio({ titulo = 'Nada por aqui ainda', texto, icone: Icone = Inbox, acao }) {
  return (
    <div className="empty">
      <div className="empty__icon"><Icone size={20} /></div>
      <strong>{titulo}</strong>
      {texto && <p>{texto}</p>}
      {acao}
    </div>
  )
}

/* ---------------------- Barra de progresso ---------------------- */

export function Progresso({ valor = 0, ok = false }) {
  return (
    <div className="progress">
      <div
        className={`progress__bar ${ok ? 'progress__bar--ok' : ''}`}
        style={{ width: `${Math.max(0, Math.min(100, valor))}%` }}
      />
    </div>
  )
}

/* ---------------------- Dinheiro colorido ---------------------- */

export function Dinheiro({ valor, colorir = false, className = '' }) {
  const n = Number(valor) || 0
  const cor = colorir ? (n > 0 ? 'pos' : n < 0 ? 'neg' : '') : ''
  return <span className={`money ${cor} ${className}`}>{brl(n)}</span>
}

/* ---------------------- Toasts ---------------------- */

export function Toasts({ itens = [] }) {
  if (!itens.length) return null
  return (
    <div className="toast-wrap">
      {itens.map((t) => (
        <div key={t.id} className={`toast toast--${t.tipo}`}>{t.texto}</div>
      ))}
    </div>
  )
}

/* ---------------------- Confirmação ---------------------- */

export function Confirmar({ aberto, titulo = 'Confirmar exclusão', texto, aoFechar, aoConfirmar }) {
  return (
    <Modal
      aberto={aberto}
      titulo={titulo}
      aoFechar={aoFechar}
      rodape={
        <>
          <button className="btn" onClick={aoFechar}>Cancelar</button>
          <button className="btn btn--primary" onClick={aoConfirmar}>Sim, excluir</button>
        </>
      }
    >
      <p style={{ margin: 0, color: 'var(--text-2)' }}>{texto}</p>
    </Modal>
  )
}
