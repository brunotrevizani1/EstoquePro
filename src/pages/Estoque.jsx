import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Boxes, ArrowDownToLine, ArrowUpFromLine, AlertTriangle,
  Package, Trash2, History, PackageX, Plus, Minus,
} from 'lucide-react'
import { Card, Stat, Modal, Confirmar, Entrada, Selecao, Badge, Vazio, Progresso } from '../components/ui'
import { useDados } from '../context/DataContext'
import { estoqueBaixo, semEstoque } from '../lib/calc'
import { brl, dataBR, hoje, mesAtual, mesDe, num } from '../lib/format'

const MOTIVOS_ENTRADA = ['Compra de fornecedor', 'Devolução de cliente', 'Ajuste de inventário', 'Outro']
const MOTIVOS_SAIDA = ['Venda', 'Perda / avaria', 'Uso próprio', 'Ajuste de inventário', 'Outro']

export default function Estoque() {
  const { produtos, estoque_movimentos: movimentos, criar, remover, avisar } = useDados()
  const [filtro, setFiltro] = useState('todos')
  const [form, setForm] = useState(null)
  const [excluindo, setExcluindo] = useState(null)

  const baixos = estoqueBaixo(produtos)
  const zerados = semEstoque(produtos)
  const mes = mesAtual()

  const doMes = useMemo(
    () => movimentos.filter((m) => mesDe(m.data) === mes),
    [movimentos, mes]
  )
  const entradasMes = doMes.filter((m) => m.tipo === 'entrada').reduce((s, m) => s + Number(m.quantidade || 0), 0)
  const saidasMes = doMes.filter((m) => m.tipo === 'saida').reduce((s, m) => s + Number(m.quantidade || 0), 0)

  const lista = useMemo(() => {
    return produtos
      .filter((p) => {
        if (filtro === 'baixo') return Number(p.estoque) <= Number(p.estoque_minimo)
        if (filtro === 'zerado') return Number(p.estoque) <= 0
        return true
      })
      .sort((a, b) => {
        const fa = Number(a.estoque) - Number(a.estoque_minimo)
        const fb = Number(b.estoque) - Number(b.estoque_minimo)
        return fa - fb
      })
  }, [produtos, filtro])

  const historico = useMemo(
    () => [...movimentos].sort((a, b) => String(b.data).localeCompare(String(a.data)) || String(b.created_at).localeCompare(String(a.created_at))),
    [movimentos]
  )

  const produtoPor = (id) => produtos.find((p) => p.id === id)

  async function salvarMovimento(dados) {
    await criar('estoque_movimentos', {
      produto_id: dados.produto_id,
      tipo: dados.tipo,
      quantidade: Number(dados.quantidade) || 0,
      motivo: dados.motivo || null,
      observacao: dados.observacao?.trim() || null,
      data: dados.data || hoje(),
    })
    avisar(dados.tipo === 'entrada' ? 'Entrada registrada' : 'Saída registrada')
    setForm(null)
  }

  if (!produtos.length) {
    return (
      <Card>
        <Vazio
          icone={Boxes}
          titulo="Nenhum produto para movimentar"
          texto="Cadastre produtos primeiro — depois é aqui que você registra entradas e saídas do estoque."
          acao={<Link className="btn btn--primary btn--sm" to="/produtos">Ir para Produtos</Link>}
        />
      </Card>
    )
  }

  return (
    <>
      <div className="grid grid--4">
        <Stat
          label="Unidades em estoque"
          valor={num(produtos.reduce((s, p) => s + Number(p.estoque || 0), 0))}
          icone={Boxes}
          rodape={`${produtos.length} produtos diferentes`}
        />
        <Stat label="Entradas do mês" valor={num(entradasMes)} icone={ArrowDownToLine} tom="ok" rodape="unidades que entraram" />
        <Stat label="Saídas do mês" valor={num(saidasMes)} icone={ArrowUpFromLine} tom="info" rodape="unidades que saíram" />
        <Stat
          label="Produtos em alerta"
          valor={num(baixos.length)}
          icone={AlertTriangle}
          tom={baixos.length ? 'warn' : 'ok'}
          rodape={zerados.length ? `${zerados.length} sem nenhuma unidade` : 'nenhum produto zerado'}
        />
      </div>

      <Card
        titulo="Níveis de estoque"
        sub={`${lista.length} produto(s) listados`}
        icone={Boxes}
        semCorpo
        acoes={
          <>
            <div className="toggle-group">
              <button data-on={filtro === 'todos'} onClick={() => setFiltro('todos')}>Todos</button>
              <button data-on={filtro === 'baixo'} onClick={() => setFiltro('baixo')}>Em alerta</button>
              <button data-on={filtro === 'zerado'} onClick={() => setFiltro('zerado')}>Zerados</button>
            </div>
            <button className="btn btn--primary" onClick={() => setForm({ tipo: 'entrada', produto_id: produtos[0]?.id || '' })}>
              <ArrowDownToLine /> Movimentar
            </button>
          </>
        }
      >
        {lista.length === 0 ? (
          <Vazio icone={Package} titulo="Nenhum produto nesse filtro" texto="Volte para 'Todos' para ver o catálogo completo." />
        ) : (
          <div className="table-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Produto</th>
                  <th style={{ width: 190 }}>Nível</th>
                  <th className="num">Mínimo</th>
                  <th className="num">Em estoque</th>
                  <th className="num">Valor em custo</th>
                  <th className="acts" />
                </tr>
              </thead>
              <tbody>
                {lista.map((p) => {
                  const estoque = Number(p.estoque) || 0
                  const minimo = Number(p.estoque_minimo) || 0
                  const alvo = Math.max(minimo * 2, minimo + 1, estoque)
                  const perc = alvo > 0 ? (estoque / alvo) * 100 : 0
                  const critico = estoque <= 0
                  const alerta = estoque <= minimo
                  return (
                    <tr key={p.id}>
                      <td>
                        <div className="cell-main">
                          {p.foto_url ? <img className="thumb" src={p.foto_url} alt="" /> : <div className="thumb"><Package /></div>}
                          <strong>{p.nome}</strong>
                        </div>
                      </td>
                      <td>
                        <Progresso valor={perc} ok={!alerta} />
                        <div className="cell-sub" style={{ marginTop: 5 }}>
                          {critico ? 'sem estoque' : alerta ? 'repor em breve' : 'nível saudável'}
                        </div>
                      </td>
                      <td className="num">{num(minimo)}</td>
                      <td className="num">
                        <Badge tom={critico ? 'bad' : alerta ? 'warn' : 'ok'}>{num(estoque)} un.</Badge>
                      </td>
                      <td className="num">{brl(estoque * (Number(p.custo) || 0))}</td>
                      <td className="acts">
                        <button
                          className="btn btn--icon btn--ghost"
                          title="Registrar entrada"
                          onClick={() => setForm({ tipo: 'entrada', produto_id: p.id })}
                        >
                          <Plus />
                        </button>
                        <button
                          className="btn btn--icon btn--ghost"
                          title="Registrar saída"
                          onClick={() => setForm({ tipo: 'saida', produto_id: p.id })}
                        >
                          <Minus />
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card titulo="Histórico de movimentações" sub={`${movimentos.length} registro(s)`} icone={History} semCorpo>
        {historico.length === 0 ? (
          <Vazio
            icone={PackageX}
            titulo="Nenhuma movimentação registrada"
            texto="Toda entrada e saída aparece aqui, com data e motivo, para você reconstruir o histórico do estoque."
          />
        ) : (
          <div className="table-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Data</th>
                  <th>Produto</th>
                  <th>Tipo</th>
                  <th className="num">Qtd.</th>
                  <th>Motivo</th>
                  <th>Observação</th>
                  <th className="acts" />
                </tr>
              </thead>
              <tbody>
                {historico.slice(0, 60).map((m) => {
                  const p = produtoPor(m.produto_id)
                  return (
                    <tr key={m.id}>
                      <td className="mono">{dataBR(m.data)}</td>
                      <td>{p ? p.nome : <span className="muted">produto removido</span>}</td>
                      <td><Badge>{m.tipo === 'entrada' ? 'entrada' : 'saida'}</Badge></td>
                      <td className="num">
                        <span className={m.tipo === 'entrada' ? 'pos' : 'neg'}>
                          {m.tipo === 'entrada' ? '+' : '−'}{num(m.quantidade)}
                        </span>
                      </td>
                      <td>{m.motivo || <span className="muted">—</span>}</td>
                      <td className="muted small">{m.observacao || '—'}</td>
                      <td className="acts">
                        <button className="btn btn--icon btn--ghost btn--danger" title="Excluir movimento" onClick={() => setExcluindo(m)}>
                          <Trash2 />
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            {historico.length > 60 && (
              <div className="small muted" style={{ padding: '12px 14px' }}>
                Mostrando os 60 movimentos mais recentes de {historico.length}.
              </div>
            )}
          </div>
        )}
      </Card>

      {form && (
        <ModalMovimento
          inicial={form}
          produtos={produtos}
          aoFechar={() => setForm(null)}
          aoSalvar={salvarMovimento}
          avisar={avisar}
        />
      )}

      <Confirmar
        aberto={!!excluindo}
        titulo="Excluir movimentação"
        texto="O saldo do produto será recalculado como se essa movimentação nunca tivesse existido. Continuar?"
        aoFechar={() => setExcluindo(null)}
        aoConfirmar={async () => {
          await remover('estoque_movimentos', excluindo.id)
          setExcluindo(null)
          avisar('Movimentação excluída')
        }}
      />
    </>
  )
}

/* ------------------------------------------------------------------ */

function ModalMovimento({ inicial, produtos, aoFechar, aoSalvar, avisar }) {
  const [form, setForm] = useState({
    tipo: inicial.tipo || 'entrada',
    produto_id: inicial.produto_id || '',
    quantidade: '1',
    motivo: inicial.tipo === 'saida' ? MOTIVOS_SAIDA[0] : MOTIVOS_ENTRADA[0],
    data: hoje(),
  })
  const [salvando, setSalvando] = useState(false)

  const set = (campo) => (e) => setForm((f) => ({ ...f, [campo]: e.target.value }))
  const produto = produtos.find((p) => p.id === form.produto_id)
  const qtd = Number(form.quantidade) || 0
  const saldoDepois = produto ? Number(produto.estoque || 0) + (form.tipo === 'entrada' ? qtd : -qtd) : 0
  const motivos = form.tipo === 'entrada' ? MOTIVOS_ENTRADA : MOTIVOS_SAIDA

  function trocarTipo(tipo) {
    setForm((f) => ({ ...f, tipo, motivo: tipo === 'entrada' ? MOTIVOS_ENTRADA[0] : MOTIVOS_SAIDA[0] }))
  }

  async function enviar() {
    if (!form.produto_id) return avisar('Escolha o produto', 'bad')
    if (qtd <= 0) return avisar('A quantidade precisa ser maior que zero', 'bad')
    setSalvando(true)
    try {
      await aoSalvar(form)
    } catch (e) {
      avisar(e.message, 'bad')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <Modal
      aberto
      titulo="Movimentar estoque"
      aoFechar={aoFechar}
      rodape={
        <>
          <button className="btn" onClick={aoFechar}>Cancelar</button>
          <button className="btn btn--primary" onClick={enviar} disabled={salvando}>Registrar</button>
        </>
      }
    >
      <div className="toggle-group" style={{ alignSelf: 'flex-start' }}>
        <button data-on={form.tipo === 'entrada'} onClick={() => trocarTipo('entrada')}>Entrada</button>
        <button data-on={form.tipo === 'saida'} onClick={() => trocarTipo('saida')}>Saída</button>
      </div>

      <div className="form-grid">
        <Selecao full label="Produto" value={form.produto_id} onChange={set('produto_id')}>
          <option value="">Selecione...</option>
          {produtos.map((p) => (
            <option key={p.id} value={p.id}>{p.nome} — {num(p.estoque)} un.</option>
          ))}
        </Selecao>

        <Entrada
          label="Quantidade"
          type="number"
          min="1"
          value={form.quantidade}
          onChange={set('quantidade')}
          hint={produto ? `Saldo depois: ${num(saldoDepois)} un.` : null}
        />
        <Entrada label="Data" type="date" value={form.data} onChange={set('data')} />

        <Selecao full label="Motivo" value={form.motivo} onChange={set('motivo')}>
          {motivos.map((m) => <option key={m} value={m}>{m}</option>)}
        </Selecao>
      </div>

      {form.tipo === 'saida' && saldoDepois < 0 && (
        <div className="login__err">
          Essa saída deixa o estoque negativo ({num(saldoDepois)} un.). Confira a quantidade antes de registrar.
        </div>
      )}
    </Modal>
  )
}
