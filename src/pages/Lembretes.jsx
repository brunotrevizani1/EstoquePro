import { useMemo, useState } from 'react'
import {
  StickyNote, Plus, Pin, PinOff, Check, Undo2, Pencil, Trash2,
} from 'lucide-react'
import { Card, Modal, Confirmar, Entrada, Texto, Vazio } from '../components/ui'
import { useDados } from '../context/DataContext'
import { dataBR } from '../lib/format'

const CORES = [
  { id: 'roxo', nome: 'Roxo', cor: 'var(--roxo-2)' },
  { id: 'verde', nome: 'Verde', cor: 'var(--ok)' },
  { id: 'ambar', nome: 'Âmbar', cor: 'var(--warn)' },
  { id: 'rosa', nome: 'Rosa', cor: 'var(--bad)' },
  { id: 'azul', nome: 'Azul', cor: 'var(--info)' },
]

export default function Lembretes() {
  const { lembretes, criar, atualizar, remover, avisar } = useDados()
  const [editando, setEditando] = useState(null)
  const [excluindo, setExcluindo] = useState(null)

  /* fixados primeiro, depois os pendentes, e os concluídos no fim */
  const lista = useMemo(() => {
    return [...lembretes].sort((a, b) => {
      if (!!b.fixado !== !!a.fixado) return b.fixado ? 1 : -1
      if (!!a.concluido !== !!b.concluido) return a.concluido ? 1 : -1
      return String(b.created_at).localeCompare(String(a.created_at))
    })
  }, [lembretes])

  const pendentes = lembretes.filter((l) => !l.concluido).length

  async function salvar(form) {
    const linha = {
      titulo: form.titulo.trim(),
      conteudo: form.conteudo.trim() || null,
      cor: form.cor || 'roxo',
      fixado: !!form.fixado,
      concluido: !!form.concluido,
    }
    if (form.id) {
      await atualizar('lembretes', form.id, linha)
      avisar('Lembrete atualizado')
    } else {
      await criar('lembretes', linha)
      avisar('Lembrete criado')
    }
    setEditando(null)
  }

  return (
    <>
      <Card
        titulo="Lembretes"
        sub={`${pendentes} pendente(s) de ${lembretes.length} anotações`}
        icone={StickyNote}
        semCorpo
        acoes={
          <button className="btn btn--primary" onClick={() => setEditando({})}><Plus /> Nova anotação</button>
        }
      >
        {lista.length === 0 ? (
          <Vazio
            icone={StickyNote}
            titulo="Nenhuma anotação ainda"
            texto="Use este espaço livre para o que não cabe nas outras abas: combinações com fornecedor, ideias de anúncio, pendências do dia."
            acao={<button className="btn btn--primary btn--sm" onClick={() => setEditando({})}><Plus /> Criar anotação</button>}
          />
        ) : (
          <div style={{ padding: 18 }}>
            <div className="notes">
              {lista.map((l) => (
                <article key={l.id} className={`note note--${l.cor || 'roxo'} ${l.concluido ? 'note--done' : ''}`}>
                  <div className="row" style={{ alignItems: 'flex-start', gap: 8 }}>
                    <h4 style={{ flex: 1, minWidth: 0 }}>{l.titulo}</h4>
                    <button
                      className="btn btn--icon btn--ghost btn--sm"
                      title={l.fixado ? 'Desafixar' : 'Fixar no topo'}
                      onClick={() => atualizar('lembretes', l.id, { fixado: !l.fixado })}
                      style={{ color: l.fixado ? 'var(--roxo-3)' : 'var(--text-3)' }}
                    >
                      {l.fixado ? <Pin size={14} /> : <PinOff size={14} />}
                    </button>
                  </div>

                  {l.conteudo && <p>{l.conteudo}</p>}

                  <div className="note__foot">
                    <span className="small muted">{dataBR(String(l.created_at).slice(0, 10))}</span>
                    <span className="spacer" />
                    <button
                      className="btn btn--icon btn--ghost btn--sm"
                      title={l.concluido ? 'Reabrir' : 'Marcar como concluído'}
                      onClick={() => atualizar('lembretes', l.id, { concluido: !l.concluido })}
                    >
                      {l.concluido ? <Undo2 size={14} /> : <Check size={14} />}
                    </button>
                    <button className="btn btn--icon btn--ghost btn--sm" title="Editar" onClick={() => setEditando(l)}>
                      <Pencil size={14} />
                    </button>
                    <button className="btn btn--icon btn--ghost btn--sm btn--danger" title="Excluir" onClick={() => setExcluindo(l)}>
                      <Trash2 size={14} />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </div>
        )}
      </Card>

      {editando && (
        <ModalLembrete
          inicial={editando}
          aoFechar={() => setEditando(null)}
          aoSalvar={salvar}
          avisar={avisar}
        />
      )}

      <Confirmar
        aberto={!!excluindo}
        titulo="Excluir anotação"
        texto={`Apagar "${excluindo?.titulo}"?`}
        aoFechar={() => setExcluindo(null)}
        aoConfirmar={async () => {
          await remover('lembretes', excluindo.id)
          setExcluindo(null)
          avisar('Anotação excluída')
        }}
      />
    </>
  )
}

/* ------------------------------------------------------------------ */

function ModalLembrete({ inicial, aoFechar, aoSalvar, avisar }) {
  const [form, setForm] = useState({
    id: inicial.id,
    titulo: inicial.titulo || '',
    conteudo: inicial.conteudo || '',
    cor: inicial.cor || 'roxo',
    fixado: !!inicial.fixado,
    concluido: !!inicial.concluido,
  })
  const set = (campo) => (e) => setForm((f) => ({ ...f, [campo]: e.target.value }))

  async function enviar() {
    if (!form.titulo.trim()) return avisar('Dê um título para a anotação', 'bad')
    try {
      await aoSalvar(form)
    } catch (e) {
      avisar(e.message, 'bad')
    }
  }

  return (
    <Modal
      aberto
      titulo={form.id ? 'Editar anotação' : 'Nova anotação'}
      aoFechar={aoFechar}
      rodape={
        <>
          <button className="btn" onClick={aoFechar}>Cancelar</button>
          <button className="btn btn--primary" onClick={enviar}>Salvar</button>
        </>
      }
    >
      <Entrada label="Título" value={form.titulo} onChange={set('titulo')} placeholder="Ex.: Repor capas de iPhone" />
      <Texto
        label="Conteúdo"
        value={form.conteudo}
        onChange={set('conteudo')}
        placeholder="Detalhes, combinações, links..."
        style={{ minHeight: 130 }}
      />

      <div className="field">
        <label>Cor</label>
        <div className="row" style={{ gap: 8 }}>
          {CORES.map((c) => (
            <button
              key={c.id}
              type="button"
              title={c.nome}
              onClick={() => setForm((f) => ({ ...f, cor: c.id }))}
              style={{
                width: 30, height: 30, borderRadius: 9, cursor: 'pointer',
                background: c.cor,
                border: form.cor === c.id ? '2px solid var(--text)' : '2px solid transparent',
                boxShadow: form.cor === c.id ? '0 0 0 3px rgba(124,58,237,.25)' : 'none',
              }}
            />
          ))}
        </div>
      </div>

      <div className="row" style={{ gap: 18 }}>
        <label className="row small" style={{ gap: 8, cursor: 'pointer' }}>
          <input type="checkbox" checked={form.fixado} onChange={(e) => setForm((f) => ({ ...f, fixado: e.target.checked }))} />
          <span>Fixar no topo</span>
        </label>
        <label className="row small" style={{ gap: 8, cursor: 'pointer' }}>
          <input type="checkbox" checked={form.concluido} onChange={(e) => setForm((f) => ({ ...f, concluido: e.target.checked }))} />
          <span>Já concluído</span>
        </label>
      </div>
    </Modal>
  )
}
