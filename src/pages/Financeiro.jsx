import { useMemo, useState } from 'react'
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, Cell,
} from 'recharts'
import {
  Wallet, CircleDollarSign, TrendingUp, Receipt, Plus, Pencil, Trash2,
  CalendarRange, Package, Scale,
} from 'lucide-react'
import { Card, Stat, Modal, Confirmar, Entrada, Moeda, Selecao, Badge, Vazio } from '../components/ui'
import { useDados } from '../context/DataContext'
import {
  resumoMes, serieMensal, vendasDoMes, despesasDoMes,
  lucroVenda, receitaVenda, margemVenda, custoVenda, taxasVenda,
} from '../lib/calc'
import { brl, brlCompact, dataBR, hoje, mesAtual, mesCurto, mesDe, mesLongo, num, pct, ultimosMeses } from '../lib/format'

const CATEGORIAS_DESPESA = [
  'Infraestrutura', 'Materiais', 'Transporte', 'Plataformas',
  'Marketing', 'Impostos', 'Pró-labore', 'Outros',
]

export default function Financeiro() {
  const { vendas, despesas, produtos, criar, atualizar, remover, avisar } = useDados()
  const [mes, setMes] = useState(mesAtual())
  const [editando, setEditando] = useState(null)
  const [excluindo, setExcluindo] = useState(null)

  const meses = useMemo(() => {
    const dosDados = [
      ...vendas.map((v) => mesDe(v.data)),
      ...despesas.map((d) => mesDe(d.data)),
    ].filter(Boolean)
    return [...new Set([...dosDados, ...ultimosMeses(6)])].sort().reverse()
  }, [vendas, despesas])

  const r = useMemo(() => resumoMes(vendas, despesas, mes), [vendas, despesas, mes])
  const serie = useMemo(() => serieMensal(vendas, despesas, 6), [vendas, despesas])
  const doMes = useMemo(() => vendasDoMes(vendas, mes), [vendas, mes])
  const despesasMes = useMemo(() => despesasDoMes(despesas, mes), [despesas, mes])

  const freteTotal = doMes.reduce((s, v) => s + (Number(v.frete) || 0), 0)
  const taxaPlataformas = r.taxas - freteTotal

  const rankLucro = useMemo(() => {
    const mapa = new Map()
    for (const v of doMes) {
      if (!v.produto_id) continue
      const at = mapa.get(v.produto_id) || { lucro: 0, receita: 0, qtd: 0 }
      at.lucro += lucroVenda(v)
      at.receita += receitaVenda(v)
      at.qtd += v.status_envio === 'devolvido' ? 0 : Number(v.quantidade || 0)
      mapa.set(v.produto_id, at)
    }
    return [...mapa.entries()]
      .map(([id, d]) => ({ ...d, produto: produtos.find((p) => p.id === id) }))
      .sort((a, b) => b.lucro - a.lucro)
  }, [doMes, produtos])

  async function salvarDespesa(form) {
    const linha = {
      descricao: form.descricao.trim(),
      categoria: form.categoria || null,
      tipo: form.tipo || 'fixa',
      valor: Number(form.valor) || 0,
      data: form.data || hoje(),
    }
    if (form.id) {
      await atualizar('despesas', form.id, linha)
      avisar('Despesa atualizada')
    } else {
      await criar('despesas', linha)
      avisar('Despesa registrada')
    }
    setEditando(null)
  }

  return (
    <>
      <div className="row row--wrap">
        <div className="row" style={{ gap: 8 }}>
          <CalendarRange size={16} style={{ color: 'var(--roxo-3)' }} />
          <select className="select" style={{ width: 'auto' }} value={mes} onChange={(e) => setMes(e.target.value)}>
            {meses.map((m) => <option key={m} value={m}>{mesLongo(m)}</option>)}
          </select>
        </div>
        <span className="spacer" />
        <button className="btn btn--primary" onClick={() => setEditando({})}><Plus /> Nova despesa</button>
      </div>

      <div className="grid grid--4">
        <Stat label="Faturamento" valor={brl(r.receita)} icone={CircleDollarSign} rodape={`${num(r.qtdVendas)} vendas no mês`} />
        <Stat
          label="Lucro bruto"
          valor={brl(r.lucroBruto)}
          icone={TrendingUp}
          tom={r.lucroBruto >= 0 ? 'ok' : 'bad'}
          rodape={`Depois de custo e taxas · ${pct(r.margem)}`}
        />
        <Stat label="Despesas do mês" valor={brl(r.despesas)} icone={Receipt} tom="warn" rodape={`${brl(r.despesasFixas)} são fixas`} />
        <Stat
          label="Lucro líquido"
          valor={brl(r.lucroLiquido)}
          icone={Wallet}
          tom={r.lucroLiquido >= 0 ? 'ok' : 'bad'}
          rodape="o que realmente sobrou no bolso"
        />
      </div>

      <div className="grid grid--3">
        <Card className="span-2" titulo="Faturamento e lucro" sub="Últimos 6 meses" icone={TrendingUp}>
          <div style={{ height: 262 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={serie} margin={{ top: 6, right: 6, left: -14, bottom: 0 }}>
                <CartesianGrid stroke="#241f3a" strokeDasharray="4 4" vertical={false} />
                <XAxis dataKey="mes" tickFormatter={mesCurto} tick={{ fill: '#6f6791', fontSize: 11 }} axisLine={{ stroke: '#241f3a' }} tickLine={false} />
                <YAxis tickFormatter={brlCompact} tick={{ fill: '#6f6791', fontSize: 11 }} axisLine={false} tickLine={false} width={72} />
                <Tooltip content={<DicaGrafico />} cursor={{ fill: 'rgba(124,58,237,.07)' }} />
                <Legend
                  iconType="circle"
                  iconSize={8}
                  wrapperStyle={{ fontSize: 12, paddingTop: 6 }}
                  formatter={(v) => <span style={{ color: '#a79fc4' }}>{v === 'receita' ? 'Faturamento' : 'Lucro líquido'}</span>}
                />
                <Bar dataKey="receita" fill="#7c3aed" radius={[6, 6, 0, 0]} maxBarSize={34} />
                <Bar dataKey="lucro" radius={[6, 6, 0, 0]} maxBarSize={34}>
                  {serie.map((s) => <Cell key={s.mes} fill={s.lucro >= 0 ? '#22c55e' : '#f43f5e'} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card titulo="Composição do resultado" sub={mesLongo(mes)} icone={Scale}>
          <div className="kpi-line"><span>Faturamento</span><strong>{brl(r.receita)}</strong></div>
          <div className="kpi-line"><span>Custo dos produtos</span><strong className="neg">− {brl(r.custo)}</strong></div>
          <div className="kpi-line"><span>Taxas de plataforma</span><strong className="neg">− {brl(taxaPlataformas)}</strong></div>
          <div className="kpi-line"><span>Fretes pagos</span><strong className="neg">− {brl(freteTotal)}</strong></div>
          <div className="kpi-line"><span>Despesas do negócio</span><strong className="neg">− {brl(r.despesas)}</strong></div>
          <div className="divider" style={{ margin: '8px 0' }} />
          <div className="kpi-line">
            <span style={{ fontWeight: 600 }}>Lucro líquido</span>
            <strong className={r.lucroLiquido >= 0 ? 'pos' : 'neg'} style={{ fontSize: 16 }}>{brl(r.lucroLiquido)}</strong>
          </div>
          <div className="small muted" style={{ marginTop: 6 }}>
            Margem líquida de {pct(r.receita > 0 ? (r.lucroLiquido / r.receita) * 100 : 0)} sobre o faturamento.
          </div>
        </Card>
      </div>

      <Card
        titulo="Despesas"
        sub={`${despesasMes.length} lançamento(s) em ${mesLongo(mes)}`}
        icone={Receipt}
        semCorpo
        acoes={<button className="btn btn--sm" onClick={() => setEditando({})}><Plus /> Adicionar</button>}
      >
        {despesasMes.length === 0 ? (
          <Vazio
            icone={Receipt}
            titulo="Nenhuma despesa no mês"
            texto="Lance aqui internet, embalagens, gasolina, assinaturas — tudo que sai do caixa e não é custo de produto."
            acao={<button className="btn btn--primary btn--sm" onClick={() => setEditando({})}><Plus /> Nova despesa</button>}
          />
        ) : (
          <div className="table-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Data</th>
                  <th>Descrição</th>
                  <th>Categoria</th>
                  <th>Tipo</th>
                  <th className="num">Valor</th>
                  <th className="acts" />
                </tr>
              </thead>
              <tbody>
                {[...despesasMes].sort((a, b) => String(b.data).localeCompare(String(a.data))).map((d) => (
                  <tr key={d.id}>
                    <td className="mono">{dataBR(d.data)}</td>
                    <td><strong>{d.descricao}</strong></td>
                    <td>{d.categoria || <span className="muted">—</span>}</td>
                    <td><Badge>{d.tipo}</Badge></td>
                    <td className="num neg">{brl(d.valor)}</td>
                    <td className="acts">
                      <button className="btn btn--icon btn--ghost" title="Editar" onClick={() => setEditando(d)}><Pencil /></button>
                      <button className="btn btn--icon btn--ghost btn--danger" title="Excluir" onClick={() => setExcluindo(d)}><Trash2 /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={4} style={{ fontWeight: 600 }}>Total</td>
                  <td className="num neg" style={{ fontWeight: 700 }}>{brl(r.despesas)}</td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </Card>

      <div className="grid grid--2">
        <Card titulo="Lucro por venda" sub={mesLongo(mes)} icone={CircleDollarSign} semCorpo>
          {doMes.length === 0 ? (
            <Vazio icone={CircleDollarSign} titulo="Sem vendas no mês" texto="Escolha outro mês ou registre suas vendas." />
          ) : (
            <div className="table-wrap">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>Venda</th>
                    <th className="num">Receita</th>
                    <th className="num">Custos</th>
                    <th className="num">Lucro</th>
                    <th className="num">Margem</th>
                  </tr>
                </thead>
                <tbody>
                  {[...doMes].sort((a, b) => lucroVenda(b) - lucroVenda(a)).map((v) => {
                    const p = produtos.find((x) => x.id === v.produto_id)
                    const l = lucroVenda(v)
                    return (
                      <tr key={v.id}>
                        <td>
                          <strong>{p?.nome || 'Produto removido'}</strong>
                          <div className="cell-sub">{dataBR(v.data)} · {v.plataforma || 'sem plataforma'}</div>
                        </td>
                        <td className="num">{brl(receitaVenda(v))}</td>
                        <td className="num">{brl(custoVenda(v) + taxasVenda(v))}</td>
                        <td className="num"><span className={l >= 0 ? 'pos' : 'neg'}>{brl(l)}</span></td>
                        <td className="num">{pct(margemVenda(v))}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card titulo="Relatório mensal" sub="Comparativo dos últimos 6 meses" icone={CalendarRange} semCorpo>
          <div className="table-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Mês</th>
                  <th className="num">Vendas</th>
                  <th className="num">Faturamento</th>
                  <th className="num">Despesas</th>
                  <th className="num">Lucro líquido</th>
                </tr>
              </thead>
              <tbody>
                {[...ultimosMeses(6)].reverse().map((m) => {
                  const x = resumoMes(vendas, despesas, m)
                  return (
                    <tr key={m} style={m === mes ? { background: 'rgba(124,58,237,.08)' } : undefined}>
                      <td>
                        <button className="btn btn--sm btn--ghost" onClick={() => setMes(m)} style={{ padding: '2px 6px' }}>
                          {mesLongo(m)}
                        </button>
                      </td>
                      <td className="num">{num(x.qtdVendas)}</td>
                      <td className="num">{brl(x.receita)}</td>
                      <td className="num neg">{brl(x.despesas)}</td>
                      <td className="num"><span className={x.lucroLiquido >= 0 ? 'pos' : 'neg'}>{brl(x.lucroLiquido)}</span></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      <Card titulo="Produtos que mais deram lucro" sub={mesLongo(mes)} icone={Package} semCorpo>
          {rankLucro.length === 0 ? (
            <Vazio icone={Package} titulo="Sem dados no mês" texto="O ranking usa as vendas do mês selecionado." />
          ) : (
            <div className="table-wrap">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>Produto</th>
                    <th className="num">Un.</th>
                    <th className="num">Faturamento</th>
                    <th className="num">Lucro</th>
                  </tr>
                </thead>
                <tbody>
                  {rankLucro.map((x, i) => (
                    <tr key={x.produto?.id || i}>
                      <td>
                        <div className="cell-main">
                          <span className="rank-pos" style={{ width: 26, height: 26, fontSize: 12, borderRadius: 8 }}>{i + 1}</span>
                          <strong>{x.produto?.nome || 'Produto removido'}</strong>
                        </div>
                      </td>
                      <td className="num">{num(x.qtd)}</td>
                      <td className="num">{brl(x.receita)}</td>
                      <td className="num"><span className={x.lucro >= 0 ? 'pos' : 'neg'}>{brl(x.lucro)}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
        )}
      </Card>

      {editando && (
        <ModalDespesa
          inicial={editando}
          aoFechar={() => setEditando(null)}
          aoSalvar={salvarDespesa}
          avisar={avisar}
        />
      )}

      <Confirmar
        aberto={!!excluindo}
        titulo="Excluir despesa"
        texto={`Remover "${excluindo?.descricao}" do financeiro?`}
        aoFechar={() => setExcluindo(null)}
        aoConfirmar={async () => {
          await remover('despesas', excluindo.id)
          setExcluindo(null)
          avisar('Despesa excluída')
        }}
      />
    </>
  )
}

/* ------------------------------------------------------------------ */

function ModalDespesa({ inicial, aoFechar, aoSalvar, avisar }) {
  const [form, setForm] = useState({
    id: inicial.id,
    descricao: inicial.descricao || '',
    categoria: inicial.categoria || 'Outros',
    tipo: inicial.tipo || 'fixa',
    valor: inicial.valor ?? '',
    data: inicial.data || hoje(),
  })
  const set = (campo) => (e) => setForm((f) => ({ ...f, [campo]: e.target.value }))

  async function enviar() {
    if (!form.descricao.trim()) return avisar('Descreva a despesa', 'bad')
    try {
      await aoSalvar(form)
    } catch (e) {
      avisar(e.message, 'bad')
    }
  }

  return (
    <Modal
      aberto
      titulo={form.id ? 'Editar despesa' : 'Nova despesa'}
      aoFechar={aoFechar}
      rodape={
        <>
          <button className="btn" onClick={aoFechar}>Cancelar</button>
          <button className="btn btn--primary" onClick={enviar}>Salvar despesa</button>
        </>
      }
    >
      <div className="form-grid">
        <Entrada full label="Descrição" value={form.descricao} onChange={set('descricao')} placeholder="Ex.: Embalagens e plástico bolha" />
        <Selecao label="Categoria" value={form.categoria} onChange={set('categoria')}>
          {CATEGORIAS_DESPESA.map((c) => <option key={c} value={c}>{c}</option>)}
        </Selecao>
        <Selecao label="Tipo" value={form.tipo} onChange={set('tipo')} hint="Fixa se repete todo mês">
          <option value="fixa">Fixa</option>
          <option value="variavel">Variável</option>
        </Selecao>
        <Moeda label="Valor (R$)" value={form.valor} onChange={set('valor')} placeholder="0,00" />
        <Entrada label="Data" type="date" value={form.data} onChange={set('data')} />
      </div>
    </Modal>
  )
}

function DicaGrafico({ active, payload, label }) {
  if (!active || !payload?.length) return null
  return (
    <div className="chart-tip">
      <div className="chart-tip__label">{mesLongo(label)}</div>
      {payload.map((p) => (
        <div className="chart-tip__row" key={p.dataKey}>
          <span className="chart-tip__dot" style={{ background: p.dataKey === 'receita' ? '#7c3aed' : (p.value >= 0 ? '#22c55e' : '#f43f5e') }} />
          <span style={{ color: 'var(--text-2)' }}>{p.dataKey === 'receita' ? 'Faturamento' : 'Lucro'}:</span>
          <strong style={{ marginLeft: 'auto' }}>{brl(p.value)}</strong>
        </div>
      ))}
    </div>
  )
}
