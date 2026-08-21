import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Megaphone, Plus, Pencil, Trash2, ExternalLink, Package,
  CheckCircle2, PauseCircle, ShoppingBag,
} from 'lucide-react'
import { Card, Stat, Modal, Confirmar, Entrada, Moeda, Selecao, Badge, Vazio } from '../components/ui'
import { useDados } from '../context/DataContext'
import { brl, num, pct } from '../lib/format'

const PLATAFORMAS = ['Mercado Livre', 'Shopee', 'Amazon', 'Magalu', 'OLX', 'Instagram', 'Facebook Marketplace', 'Site próprio']
const STATUS = ['ativo', 'pausado', 'vendido']

export default function Anuncios() {
  const { anuncios, produtos, criar, atualizar, remover, avisar } = useDados()
  const [status, setStatus] = useState('')
  const [editando, setEditando] = useState(null)
  const [excluindo, setExcluindo] = useState(null)

  const lista = useMemo(() => {
    return anuncios
      .filter((a) => (status ? a.status === status : true))
      .sort((a, b) => (a.plataforma || '').localeCompare(b.plataforma || '', 'pt-BR'))
  }, [anuncios, status])

  const contar = (s) => anuncios.filter((a) => a.status === s).length

  async function salvar(form) {
    const linha = {
      produto_id: form.produto_id || null,
      plataforma: form.plataforma.trim(),
      status: form.status || 'ativo',
      link: form.link.trim() || null,
      preco: Number(form.preco) || 0,
    }
    if (form.id) {
      await atualizar('anuncios', form.id, linha)
      avisar('Anúncio atualizado')
    } else {
      await criar('anuncios', linha)
      avisar('Anúncio cadastrado')
    }
    setEditando(null)
  }

  if (!produtos.length) {
    return (
      <Card>
        <Vazio
          icone={Megaphone}
          titulo="Cadastre um produto primeiro"
          texto="Cada anúncio aponta para um produto do seu catálogo — assim dá para comparar o preço anunciado com o preço de venda planejado."
          acao={<Link className="btn btn--primary btn--sm" to="/produtos">Ir para Produtos</Link>}
        />
      </Card>
    )
  }

  return (
    <>
      <div className="grid grid--3">
        <Stat label="Anúncios ativos" valor={num(contar('ativo'))} icone={CheckCircle2} tom="ok" rodape={`${anuncios.length} anúncios no total`} />
        <Stat label="Pausados" valor={num(contar('pausado'))} icone={PauseCircle} tom="warn" rodape="não estão vendendo agora" />
        <Stat label="Vendidos" valor={num(contar('vendido'))} icone={ShoppingBag} tom="info" rodape="anúncios já concluídos" />
      </div>

      <Card
        titulo="Anúncios"
        sub={`${lista.length} de ${anuncios.length} anúncios`}
        icone={Megaphone}
        semCorpo
        acoes={
          <>
            <div className="toggle-group">
              <button data-on={status === ''} onClick={() => setStatus('')}>Todos</button>
              {STATUS.map((s) => (
                <button key={s} data-on={status === s} onClick={() => setStatus(s)} style={{ textTransform: 'capitalize' }}>{s}</button>
              ))}
            </div>
            <button className="btn btn--primary" onClick={() => setEditando({})}><Plus /> Novo anúncio</button>
          </>
        }
      >
        {lista.length === 0 ? (
          <Vazio
            icone={Megaphone}
            titulo={anuncios.length ? 'Nenhum anúncio nesse filtro' : 'Nenhum anúncio cadastrado'}
            texto={anuncios.length
              ? 'Volte para "Todos" para ver os outros anúncios.'
              : 'Registre onde cada produto está anunciado, com link e status, para não se perder entre as plataformas.'}
            acao={<button className="btn btn--primary btn--sm" onClick={() => setEditando({})}><Plus /> Cadastrar anúncio</button>}
          />
        ) : (
          <div className="table-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Produto</th>
                  <th>Plataforma</th>
                  <th>Status</th>
                  <th className="num">Preço anunciado</th>
                  <th className="num">vs. preço de venda</th>
                  <th>Link</th>
                  <th className="acts" />
                </tr>
              </thead>
              <tbody>
                {lista.map((a) => {
                  const p = produtos.find((x) => x.id === a.produto_id)
                  const alvo = Number(p?.preco_venda) || 0
                  const preco = Number(a.preco) || 0
                  const dif = alvo > 0 ? ((preco - alvo) / alvo) * 100 : 0
                  return (
                    <tr key={a.id}>
                      <td>
                        <div className="cell-main">
                          {p?.foto_url ? <img className="thumb" src={p.foto_url} alt="" /> : <div className="thumb"><Package /></div>}
                          <div style={{ minWidth: 0 }}>
                            <strong>{p?.nome || 'Produto removido'}</strong>
                            <div className="cell-sub">{p ? `${num(p.estoque)} un. em estoque` : '—'}</div>
                          </div>
                        </div>
                      </td>
                      <td>{a.plataforma}</td>
                      <td>
                        <select
                          className="select"
                          style={{ width: 'auto', padding: '4px 26px 4px 8px', fontSize: 12 }}
                          value={a.status}
                          onChange={async (e) => {
                            await atualizar('anuncios', a.id, { status: e.target.value })
                            avisar('Status atualizado')
                          }}
                        >
                          {STATUS.map((s) => <option key={s} value={s}>{s}</option>)}
                        </select>
                      </td>
                      <td className="num">{brl(preco)}</td>
                      <td className="num">
                        {alvo > 0
                          ? <Badge tom={Math.abs(dif) < 0.5 ? 'ok' : dif > 0 ? 'roxo' : 'warn'}>
                              {dif > 0 ? '+' : ''}{pct(dif, 0)}
                            </Badge>
                          : <span className="muted">—</span>}
                      </td>
                      <td>
                        {a.link
                          ? <a className="btn btn--sm btn--ghost" href={a.link} target="_blank" rel="noreferrer"><ExternalLink /> Abrir</a>
                          : <span className="muted">sem link</span>}
                      </td>
                      <td className="acts">
                        <button className="btn btn--icon btn--ghost" title="Editar" onClick={() => setEditando(a)}><Pencil /></button>
                        <button className="btn btn--icon btn--ghost btn--danger" title="Excluir" onClick={() => setExcluindo(a)}><Trash2 /></button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {editando && (
        <ModalAnuncio
          inicial={editando}
          produtos={produtos}
          aoFechar={() => setEditando(null)}
          aoSalvar={salvar}
          avisar={avisar}
        />
      )}

      <Confirmar
        aberto={!!excluindo}
        titulo="Excluir anúncio"
        texto="O anúncio será removido do EstoquePro. Isso não mexe no anúncio dentro da plataforma."
        aoFechar={() => setExcluindo(null)}
        aoConfirmar={async () => {
          await remover('anuncios', excluindo.id)
          setExcluindo(null)
          avisar('Anúncio excluído')
        }}
      />
    </>
  )
}

/* ------------------------------------------------------------------ */

function ModalAnuncio({ inicial, produtos, aoFechar, aoSalvar, avisar }) {
  const [form, setForm] = useState({
    id: inicial.id,
    produto_id: inicial.produto_id || produtos[0]?.id || '',
    plataforma: inicial.plataforma || '',
    status: inicial.status || 'ativo',
    link: inicial.link || '',
    preco: inicial.preco ?? (produtos[0]?.preco_venda ?? ''),
  })
  const set = (campo) => (e) => setForm((f) => ({ ...f, [campo]: e.target.value }))
  const produto = produtos.find((p) => p.id === form.produto_id)

  function trocarProduto(e) {
    const id = e.target.value
    const p = produtos.find((x) => x.id === id)
    setForm((f) => ({ ...f, produto_id: id, preco: f.preco || (p?.preco_venda ?? '') }))
  }

  async function enviar() {
    if (!form.produto_id) return avisar('Escolha o produto anunciado', 'bad')
    if (!form.plataforma.trim()) return avisar('Informe a plataforma', 'bad')
    try {
      await aoSalvar(form)
    } catch (e) {
      avisar(e.message, 'bad')
    }
  }

  return (
    <Modal
      aberto
      titulo={form.id ? 'Editar anúncio' : 'Novo anúncio'}
      aoFechar={aoFechar}
      rodape={
        <>
          <button className="btn" onClick={aoFechar}>Cancelar</button>
          <button className="btn btn--primary" onClick={enviar}>Salvar anúncio</button>
        </>
      }
    >
      <div className="form-grid">
        <Selecao full label="Produto" value={form.produto_id} onChange={trocarProduto}>
          <option value="">Selecione...</option>
          {produtos.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
        </Selecao>

        <div className="field">
          <label>Plataforma</label>
          <input className="input" list="lista-plataformas-anuncio" value={form.plataforma} onChange={set('plataforma')} placeholder="Ex.: Mercado Livre" />
          <datalist id="lista-plataformas-anuncio">
            {PLATAFORMAS.map((p) => <option key={p} value={p} />)}
          </datalist>
        </div>

        <Selecao label="Status" value={form.status} onChange={set('status')}>
          {STATUS.map((s) => <option key={s} value={s}>{s}</option>)}
        </Selecao>

        <Moeda
          label="Preço anunciado (R$)"
          value={form.preco}
          onChange={set('preco')}
          placeholder="0,00"
          hint={produto ? `Preço de venda no catálogo: ${brl(produto.preco_venda)}` : null}
        />
        <Entrada label="Link do anúncio" value={form.link} onChange={set('link')} placeholder="https://..." />
      </div>
    </Modal>
  )
}
