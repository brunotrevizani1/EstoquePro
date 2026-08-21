import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ShoppingCart, Plus, Pencil, Trash2, Package, Truck, Copy,
  CircleDollarSign, TrendingUp, Undo2,
} from 'lucide-react'
import { Card, Stat, Modal, Confirmar, Entrada, Moeda, Selecao, Badge, Vazio } from '../components/ui'
import { useDados } from '../context/DataContext'
import { lucroVenda, receitaVenda, taxasVenda, custoVenda, resumoMes } from '../lib/calc'
import { brl, dataBR, hoje, mesAtual, mesDe, mesLongo, num, pct, ultimosMeses } from '../lib/format'

const PLATAFORMAS = [
  { nome: 'Mercado Livre', taxa: 12 },
  { nome: 'Shopee', taxa: 20 },
  { nome: 'Amazon', taxa: 15 },
  { nome: 'Magalu', taxa: 16 },
  { nome: 'OLX', taxa: 0 },
  { nome: 'Instagram', taxa: 0 },
  { nome: 'WhatsApp', taxa: 0 },
  { nome: 'Venda direta', taxa: 0 },
]

const STATUS = ['pendente', 'enviado', 'entregue', 'devolvido', 'trocado']

export default function Vendas() {
  const {
    vendas, produtos, despesas, estoque_movimentos: movimentos,
    criar, atualizar, remover, avisar,
  } = useDados()
  const [mes, setMes] = useState(mesAtual())
  const [editando, setEditando] = useState(null)
  const [excluindo, setExcluindo] = useState(null)

  const meses = useMemo(() => {
    const doDados = [...new Set(vendas.map((v) => mesDe(v.data)).filter(Boolean))]
    return [...new Set([...doDados, ...ultimosMeses(6)])].sort().reverse()
  }, [vendas])

  const r = useMemo(() => resumoMes(vendas, despesas, mes), [vendas, despesas, mes])

  const lista = useMemo(() => {
    return vendas
      .filter((v) => (mes === 'todos' ? true : mesDe(v.data) === mes))
      .sort((a, b) => String(b.data).localeCompare(String(a.data)))
  }, [vendas, mes])

  const devolvidas = vendas.filter((v) => v.status_envio === 'devolvido').length

  /* ---- estoque ligado à venda ---------------------------------- */

  const movimentosDaVenda = (vendaId) => movimentos.filter((m) => m.venda_id === vendaId)

  async function baixarEstoque(venda) {
    await criar('estoque_movimentos', {
      produto_id: venda.produto_id,
      tipo: 'saida',
      quantidade: Number(venda.quantidade) || 0,
      motivo: 'Venda',
      observacao: `${venda.plataforma || 'Venda'}${venda.comprador ? ` — ${venda.comprador}` : ''}`,
      data: venda.data,
      venda_id: venda.id,
    })
  }

  /** devolvido = produto volta para o estoque; qualquer outro status = não volta */
  async function sincronizarDevolucao(venda) {
    const ligados = movimentosDaVenda(venda.id)
    const saida = ligados.find((m) => m.tipo === 'saida')
    const retorno = ligados.find((m) => m.tipo === 'entrada')
    if (!saida) return
    if (venda.status_envio === 'devolvido' && !retorno) {
      await criar('estoque_movimentos', {
        produto_id: venda.produto_id,
        tipo: 'entrada',
        quantidade: Number(saida.quantidade) || 0,
        motivo: 'Devolução de cliente',
        observacao: `Devolução — ${venda.comprador || venda.plataforma || 'venda'}`,
        data: hoje(),
        venda_id: venda.id,
      })
    }
    if (venda.status_envio !== 'devolvido' && retorno) {
      await remover('estoque_movimentos', retorno.id)
    }
  }

  async function salvar(form, darBaixa) {
    const produto = produtos.find((p) => p.id === form.produto_id)
    const linha = {
      produto_id: form.produto_id || null,
      data: form.data || hoje(),
      plataforma: form.plataforma.trim() || null,
      comprador: form.comprador.trim() || null,
      quantidade: Number(form.quantidade) || 1,
      valor_unitario: Number(form.valor_unitario) || 0,
      custo_unitario: Number(form.custo_unitario) || (Number(produto?.custo) || 0),
      taxa_plataforma: Number(form.taxa_plataforma) || 0,
      frete: Number(form.frete) || 0,
      status_envio: form.status_envio || 'pendente',
      codigo_rastreio: form.codigo_rastreio.trim() || null,
      observacao: form.observacao.trim() || null,
    }

    if (form.id) {
      const nova = await atualizar('vendas', form.id, linha)
      const venda = { ...nova, id: form.id }
      const saida = movimentosDaVenda(form.id).find((m) => m.tipo === 'saida')
      if (saida && (saida.quantidade !== linha.quantidade || saida.produto_id !== linha.produto_id)) {
        await atualizar('estoque_movimentos', saida.id, {
          quantidade: linha.quantidade,
          produto_id: linha.produto_id,
        })
      }
      await sincronizarDevolucao(venda)
      avisar('Venda atualizada')
    } else {
      const nova = await criar('vendas', linha)
      if (darBaixa && linha.produto_id) await baixarEstoque(nova)
      if (nova.status_envio === 'devolvido' && darBaixa) await sincronizarDevolucao(nova)
      avisar('Venda registrada')
    }
    setEditando(null)
  }

  async function mudarStatus(venda, novo) {
    await atualizar('vendas', venda.id, { status_envio: novo })
    await sincronizarDevolucao({ ...venda, status_envio: novo })
  }

  async function excluirVenda(venda) {
    for (const m of movimentosDaVenda(venda.id)) {
      await remover('estoque_movimentos', m.id)
    }
    await remover('vendas', venda.id)
    avisar('Venda excluída')
  }

  return (
    <>
      <div className="grid grid--4">
        <Stat label="Vendas no período" valor={num(r.qtdVendas)} icone={ShoppingCart} rodape={`${num(r.itensVendidos)} itens vendidos`} />
        <Stat label="Faturamento" valor={brl(r.receita)} icone={CircleDollarSign} tom="info" rodape={`Ticket médio de ${brl(r.ticketMedio)}`} />
        <Stat
          label="Lucro bruto"
          valor={brl(r.lucroBruto)}
          icone={TrendingUp}
          tom={r.lucroBruto >= 0 ? 'ok' : 'bad'}
          rodape={`Margem de ${pct(r.margem)} · taxas ${brl(r.taxas)}`}
        />
        <Stat
          label="Devoluções"
          valor={num(devolvidas)}
          icone={Undo2}
          tom={devolvidas ? 'warn' : 'ok'}
          rodape={devolvidas ? 'no total de todas as vendas' : 'nenhuma devolução registrada'}
        />
      </div>

      <Card
        titulo="Vendas"
        sub={mes === 'todos' ? `${lista.length} venda(s)` : `${mesLongo(mes)} · ${lista.length} venda(s)`}
        icone={ShoppingCart}
        semCorpo
        acoes={
          <>
            <select className="select" style={{ width: 'auto' }} value={mes} onChange={(e) => setMes(e.target.value)}>
              <option value="todos">Todo o período</option>
              {meses.map((m) => <option key={m} value={m}>{mesLongo(m)}</option>)}
            </select>
            <button className="btn btn--primary" onClick={() => setEditando({})}>
              <Plus /> Nova venda
            </button>
          </>
        }
      >
        {lista.length === 0 ? (
          <Vazio
            icone={ShoppingCart}
            titulo={vendas.length ? 'Nenhuma venda nesse mês' : 'Nenhuma venda registrada'}
            texto={vendas.length
              ? 'Troque o mês no filtro acima para ver as outras vendas.'
              : 'Registre suas vendas para acompanhar lucro, envio e devoluções.'}
            acao={
              produtos.length
                ? <button className="btn btn--primary btn--sm" onClick={() => setEditando({})}><Plus /> Registrar venda</button>
                : <Link className="btn btn--primary btn--sm" to="/produtos">Cadastrar um produto primeiro</Link>
            }
          />
        ) : (
          <div className="table-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Data</th>
                  <th>Produto</th>
                  <th>Comprador</th>
                  <th className="num">Qtd.</th>
                  <th className="num">Valor</th>
                  <th className="num">Custos</th>
                  <th className="num">Lucro</th>
                  <th>Envio</th>
                  <th className="acts" />
                </tr>
              </thead>
              <tbody>
                {lista.map((v) => {
                  const p = produtos.find((x) => x.id === v.produto_id)
                  const lucro = lucroVenda(v)
                  return (
                    <tr key={v.id}>
                      <td className="mono">{dataBR(v.data)}</td>
                      <td>
                        <div className="cell-main">
                          {p?.foto_url ? <img className="thumb" src={p.foto_url} alt="" /> : <div className="thumb"><Package /></div>}
                          <div style={{ minWidth: 0 }}>
                            <strong>{p?.nome || 'Produto removido'}</strong>
                            <div className="cell-sub">{v.plataforma || 'Sem plataforma'}</div>
                          </div>
                        </div>
                      </td>
                      <td>
                        {v.comprador || <span className="muted">—</span>}
                        {v.observacao && <div className="cell-sub">{v.observacao.slice(0, 34)}{v.observacao.length > 34 ? '…' : ''}</div>}
                      </td>
                      <td className="num">{num(v.quantidade)}</td>
                      <td className="num">{brl(receitaVenda(v))}</td>
                      <td className="num">
                        {brl(custoVenda(v) + taxasVenda(v))}
                        <div className="cell-sub">taxas {brl(taxasVenda(v))}</div>
                      </td>
                      <td className="num"><span className={lucro >= 0 ? 'pos' : 'neg'}>{brl(lucro)}</span></td>
                      <td>
                        <select
                          className="select"
                          style={{ width: 'auto', padding: '4px 26px 4px 8px', fontSize: 12 }}
                          value={v.status_envio}
                          onChange={(e) => mudarStatus(v, e.target.value)}
                        >
                          {STATUS.map((s) => <option key={s} value={s}>{s}</option>)}
                        </select>
                        {v.codigo_rastreio && (
                          <div className="cell-sub row" style={{ gap: 4, marginTop: 4 }}>
                            <Truck size={11} />
                            <span className="mono">{v.codigo_rastreio}</span>
                            <button
                              className="btn btn--icon btn--ghost btn--sm"
                              title="Copiar rastreio"
                              style={{ padding: 2 }}
                              onClick={() => {
                                navigator.clipboard?.writeText(v.codigo_rastreio)
                                avisar('Código copiado')
                              }}
                            >
                              <Copy size={11} />
                            </button>
                          </div>
                        )}
                      </td>
                      <td className="acts">
                        <button className="btn btn--icon btn--ghost" title="Editar" onClick={() => setEditando(v)}>
                          <Pencil />
                        </button>
                        <button className="btn btn--icon btn--ghost btn--danger" title="Excluir" onClick={() => setExcluindo(v)}>
                          <Trash2 />
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={4} style={{ fontWeight: 600 }}>Total do filtro</td>
                  <td className="num" style={{ fontWeight: 700 }}>{brl(lista.reduce((s, v) => s + receitaVenda(v), 0))}</td>
                  <td className="num">{brl(lista.reduce((s, v) => s + custoVenda(v) + taxasVenda(v), 0))}</td>
                  <td className="num" style={{ fontWeight: 700 }}>
                    <span className={lista.reduce((s, v) => s + lucroVenda(v), 0) >= 0 ? 'pos' : 'neg'}>
                      {brl(lista.reduce((s, v) => s + lucroVenda(v), 0))}
                    </span>
                  </td>
                  <td colSpan={2} />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </Card>

      {editando && (
        <ModalVenda
          inicial={editando}
          produtos={produtos}
          aoFechar={() => setEditando(null)}
          aoSalvar={salvar}
          avisar={avisar}
        />
      )}

      <Confirmar
        aberto={!!excluindo}
        titulo="Excluir venda"
        texto="A venda será removida e o estoque dado baixa por ela volta ao saldo. Continuar?"
        aoFechar={() => setExcluindo(null)}
        aoConfirmar={async () => {
          const alvo = excluindo
          setExcluindo(null)
          await excluirVenda(alvo)
        }}
      />
    </>
  )
}

/* ------------------------------------------------------------------ */

function ModalVenda({ inicial, produtos, aoFechar, aoSalvar, avisar }) {
  const editando = !!inicial.id
  const [form, setForm] = useState({
    id: inicial.id,
    produto_id: inicial.produto_id || produtos[0]?.id || '',
    data: inicial.data || hoje(),
    plataforma: inicial.plataforma || '',
    comprador: inicial.comprador || '',
    quantidade: inicial.quantidade ?? 1,
    valor_unitario: inicial.valor_unitario ?? (produtos[0]?.preco_venda ?? ''),
    custo_unitario: inicial.custo_unitario ?? (produtos[0]?.custo ?? ''),
    taxa_plataforma: inicial.taxa_plataforma ?? '',
    frete: inicial.frete ?? '',
    status_envio: inicial.status_envio || 'pendente',
    codigo_rastreio: inicial.codigo_rastreio || '',
    observacao: inicial.observacao || '',
  })
  const [darBaixa, setDarBaixa] = useState(!editando)
  const [salvando, setSalvando] = useState(false)

  const set = (campo) => (e) => setForm((f) => ({ ...f, [campo]: e.target.value }))

  const produto = produtos.find((p) => p.id === form.produto_id)
  const qtd = Number(form.quantidade) || 0
  const bruto = qtd * (Number(form.valor_unitario) || 0)
  const custo = qtd * (Number(form.custo_unitario) || 0)
  const taxas = (Number(form.taxa_plataforma) || 0) + (Number(form.frete) || 0)
  const lucro = bruto - custo - taxas
  const margem = bruto > 0 ? (lucro / bruto) * 100 : 0

  function trocarProduto(e) {
    const id = e.target.value
    const p = produtos.find((x) => x.id === id)
    setForm((f) => ({
      ...f,
      produto_id: id,
      valor_unitario: p ? p.preco_venda : f.valor_unitario,
      custo_unitario: p ? p.custo : f.custo_unitario,
    }))
  }

  function trocarPlataforma(e) {
    const nome = e.target.value
    const preset = PLATAFORMAS.find((p) => p.nome.toLowerCase() === nome.trim().toLowerCase())
    setForm((f) => {
      const total = (Number(f.quantidade) || 0) * (Number(f.valor_unitario) || 0)
      return {
        ...f,
        plataforma: nome,
        taxa_plataforma: preset && preset.taxa > 0 && total > 0
          ? +(total * (preset.taxa / 100)).toFixed(2)
          : f.taxa_plataforma,
      }
    })
  }

  async function enviar() {
    if (!form.produto_id) return avisar('Escolha o produto vendido', 'bad')
    if (qtd <= 0) return avisar('A quantidade precisa ser maior que zero', 'bad')
    setSalvando(true)
    try {
      await aoSalvar(form, darBaixa)
    } catch (e) {
      avisar(e.message, 'bad')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <Modal
      aberto
      largo
      titulo={editando ? 'Editar venda' : 'Nova venda'}
      aoFechar={aoFechar}
      rodape={
        <>
          <button className="btn" onClick={aoFechar}>Cancelar</button>
          <button className="btn btn--primary" onClick={enviar} disabled={salvando}>Salvar venda</button>
        </>
      }
    >
      <div className="form-grid">
        <Selecao label="Produto vendido" value={form.produto_id} onChange={trocarProduto}>
          <option value="">Selecione...</option>
          {produtos.map((p) => (
            <option key={p.id} value={p.id}>{p.nome} — {num(p.estoque)} un. em estoque</option>
          ))}
        </Selecao>

        <Entrada label="Data da venda" type="date" value={form.data} onChange={set('data')} />

        <div className="field">
          <label>Plataforma</label>
          <input className="input" list="lista-plataformas" value={form.plataforma} onChange={trocarPlataforma} placeholder="Ex.: Mercado Livre" />
          <datalist id="lista-plataformas">
            {PLATAFORMAS.map((p) => <option key={p.nome} value={p.nome} />)}
          </datalist>
          <span className="field__hint">Escolhendo da lista, a taxa da plataforma já entra no cálculo do lucro</span>
        </div>

        <Entrada label="Comprador" value={form.comprador} onChange={set('comprador')} placeholder="Nome do cliente" />
        <Entrada
          label="Quantidade"
          type="number"
          min="1"
          value={form.quantidade}
          onChange={set('quantidade')}
          hint={produto ? `${num(produto.estoque)} un. em estoque` : null}
        />

        <Moeda label="Valor unitário (R$)" value={form.valor_unitario} onChange={set('valor_unitario')} placeholder="0,00" />
        <Moeda
          label="Custo unitário (R$)"
          value={form.custo_unitario}
          onChange={set('custo_unitario')}
          placeholder="0,00"
          hint="Fica gravado como o custo da época da venda"
        />

        <Moeda label="Frete pago por você (R$)" value={form.frete} onChange={set('frete')} placeholder="0,00" />
      </div>

      {!editando && (
        <label className="row small" style={{ gap: 8, cursor: 'pointer' }}>
          <input type="checkbox" checked={darBaixa} onChange={(e) => setDarBaixa(e.target.checked)} />
          <span>Dar baixa no estoque automaticamente ({qtd} un. de {produto?.nome || 'produto'})</span>
        </label>
      )}

      <div className="card" style={{ padding: '14px 16px' }}>
        <div className="kpi-line"><span>Faturamento</span><strong>{brl(bruto)}</strong></div>
        <div className="kpi-line"><span>Custo do produto</span><strong className="neg">− {brl(custo)}</strong></div>
        <div className="kpi-line"><span>Taxas + frete</span><strong className="neg">− {brl(taxas)}</strong></div>
        <div className="kpi-line">
          <span>Lucro da venda</span>
          <strong className={lucro >= 0 ? 'pos' : 'neg'}>{brl(lucro)} <span className="muted small">({pct(margem)})</span></strong>
        </div>
        {form.status_envio === 'devolvido' && (
          <div className="small muted" style={{ marginTop: 8 }}>
            Venda devolvida: o faturamento e o custo são zerados no financeiro, mas o frete pago continua como prejuízo.
          </div>
        )}
      </div>
    </Modal>
  )
}
