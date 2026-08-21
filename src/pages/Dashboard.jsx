import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
} from 'recharts'
import {
  Boxes, Tag, TrendingUp, CircleDollarSign, ShoppingCart,
  AlertTriangle, Target, Trophy, Sparkles, ChevronRight, Pencil,
} from 'lucide-react'
import { Card, Stat, Modal, Moeda, Progresso, Vazio, Badge } from '../components/ui'
import { useDados } from '../context/DataContext'
import {
  resumoMes, serieMensal, valorEstoqueCusto, valorEstoqueVenda,
  estoqueBaixo, maisVendido,
} from '../lib/calc'
import { brl, brlCompact, mesAtual, mesCurto, mesLongo, num, pct } from '../lib/format'

export default function Dashboard() {
  const { produtos, vendas, despesas, metas, salvarMeta, carregarExemplos, avisar } = useDados()
  const [editandoMeta, setEditandoMeta] = useState(false)

  const mes = mesAtual()

  const r = useMemo(() => resumoMes(vendas, despesas, mes), [vendas, despesas, mes])
  const serie = useMemo(() => serieMensal(vendas, despesas, 6), [vendas, despesas])
  const top = useMemo(() => maisVendido(vendas, produtos), [vendas, produtos])

  const custoEstoque = valorEstoqueCusto(produtos)
  const vendaEstoque = valorEstoqueVenda(produtos)
  const baixos = estoqueBaixo(produtos)
  const meta = metas.find((m) => m.mes === mes) || { mes, meta_lucro: 0, meta_vendas: 0 }

  const vazioTotal = !produtos.length && !vendas.length

  if (vazioTotal) {
    return (
      <Card>
        <Vazio
          icone={Sparkles}
          titulo="Seu EstoquePro está pronto"
          texto="Cadastre seu primeiro produto para começar a acompanhar estoque, vendas e lucro. Se preferir explorar antes, carregue dados de exemplo."
          acao={
            <div className="row" style={{ marginTop: 8 }}>
              <Link className="btn btn--primary" to="/produtos">Cadastrar produto</Link>
              <button
                className="btn"
                onClick={() => carregarExemplos().catch((e) => avisar(e.message, 'bad'))}
              >
                Carregar dados de exemplo
              </button>
            </div>
          }
        />
      </Card>
    )
  }

  return (
    <>
      <div className="grid grid--4">
        <Stat
          label="Valor em estoque (custo)"
          valor={brl(custoEstoque)}
          icone={Boxes}
          rodape={`${num(produtos.reduce((s, p) => s + Number(p.estoque || 0), 0))} itens em ${produtos.length} produtos`}
        />
        <Stat
          label="Valor em estoque (venda)"
          valor={brl(vendaEstoque)}
          icone={Tag}
          tom="info"
          rodape={<>Lucro potencial: <strong style={{ color: 'var(--ok)', marginLeft: 4 }}>{brl(vendaEstoque - custoEstoque)}</strong></>}
        />
        <Stat label="Faturamento do mês" valor={brl(r.receita)} icone={CircleDollarSign} rodape={`Margem de ${pct(r.margem)}`} />
        <Stat label="Vendas no mês" valor={num(r.qtdVendas)} icone={ShoppingCart} rodape={`${num(r.itensVendidos)} itens vendidos`} />
      </div>

      <div className="grid grid--3">
        <Card
          className="span-2"
          titulo="Vendas e lucro por mês"
          sub="Últimos 6 meses"
          icone={TrendingUp}
        >
          <div style={{ height: 268 }}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={serie} margin={{ top: 6, right: 6, left: -14, bottom: 0 }}>
                <defs>
                  <linearGradient id="gRec" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#7c3aed" stopOpacity={0.5} />
                    <stop offset="100%" stopColor="#7c3aed" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="gLuc" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#22c55e" stopOpacity={0.42} />
                    <stop offset="100%" stopColor="#22c55e" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#241f3a" strokeDasharray="4 4" vertical={false} />
                <XAxis
                  dataKey="mes"
                  tickFormatter={mesCurto}
                  tick={{ fill: '#6f6791', fontSize: 11 }}
                  axisLine={{ stroke: '#241f3a' }}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={brlCompact}
                  tick={{ fill: '#6f6791', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={72}
                />
                <Tooltip content={<DicaGrafico />} cursor={{ stroke: '#3b3163' }} />
                <Legend
                  iconType="circle"
                  iconSize={8}
                  wrapperStyle={{ fontSize: 12, color: '#a79fc4', paddingTop: 6 }}
                  formatter={(v) => <span style={{ color: '#a79fc4' }}>{v === 'receita' ? 'Faturamento' : 'Lucro líquido'}</span>}
                />
                <Area type="monotone" dataKey="receita" stroke="#9d5cff" strokeWidth={2} fill="url(#gRec)" />
                <Area type="monotone" dataKey="lucro" stroke="#22c55e" strokeWidth={2} fill="url(#gLuc)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card
          titulo="Meta do mês"
          sub={mesLongo(mes)}
          icone={Target}
          acoes={
            <button className="btn btn--sm btn--ghost" onClick={() => setEditandoMeta(true)}>
              <Pencil /> Definir
            </button>
          }
        >
          {meta.meta_lucro > 0 || meta.meta_vendas > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              <BarraMeta titulo="Lucro" atual={r.lucroLiquido} alvo={Number(meta.meta_lucro)} />
              <BarraMeta titulo="Faturamento" atual={r.receita} alvo={Number(meta.meta_vendas)} />
            </div>
          ) : (
            <Vazio
              icone={Target}
              titulo="Sem meta definida"
              texto="Defina uma meta de lucro e faturamento para acompanhar o progresso do mês."
              acao={<button className="btn btn--primary btn--sm" onClick={() => setEditandoMeta(true)}>Definir meta</button>}
            />
          )}
        </Card>
      </div>

      <div className="grid grid--2">
        <Card titulo="Produto mais vendido" icone={Trophy}>
          {top?.produto ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="cell-main">
                {top.produto.foto_url
                  ? <img className="thumb" src={top.produto.foto_url} alt="" style={{ width: 46, height: 46 }} />
                  : <div className="thumb" style={{ width: 46, height: 46 }}><Trophy /></div>}
                <div style={{ minWidth: 0 }}>
                  <strong style={{ display: 'block' }}>{top.produto.nome}</strong>
                  <span className="cell-sub">{brl(top.produto.preco_venda)} por unidade</span>
                </div>
              </div>
              <div className="divider" />
              <div className="kpi-line"><span>Unidades vendidas</span><strong>{num(top.qtd)}</strong></div>
              <div className="kpi-line"><span>Faturamento gerado</span><strong>{brl(top.receita)}</strong></div>
              <div className="kpi-line"><span>Lucro gerado</span><strong className="pos">{brl(top.lucro)}</strong></div>
              <div className="kpi-line"><span>Em estoque agora</span><strong>{num(top.produto.estoque)} un.</strong></div>
            </div>
          ) : (
            <Vazio icone={Trophy} titulo="Nenhuma venda ainda" texto="Registre suas vendas para descobrir seu campeão de vendas." />
          )}
        </Card>

        <Card
          titulo="Alerta de estoque baixo"
          icone={AlertTriangle}
          acoes={<Link className="btn btn--sm btn--ghost" to="/estoque">Ver estoque <ChevronRight /></Link>}
          sub={baixos.length ? `${baixos.length} produto(s) precisam de reposição` : null}
        >
          {baixos.length ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {baixos.slice(0, 5).map((p) => (
                <div key={p.id} className="row" style={{ gap: 10 }}>
                  {p.foto_url ? <img className="thumb" src={p.foto_url} alt="" /> : <div className="thumb"><Boxes /></div>}
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.nome}</div>
                    <div className="cell-sub">mínimo: {p.estoque_minimo} un.</div>
                  </div>
                  <Badge tom={Number(p.estoque) <= 0 ? 'bad' : 'warn'}>
                    {Number(p.estoque) <= 0 ? 'sem estoque' : `${p.estoque} un.`}
                  </Badge>
                </div>
              ))}
              {baixos.length > 5 && <div className="small muted">+ {baixos.length - 5} outros produtos</div>}
            </div>
          ) : (
            <Vazio icone={Boxes} titulo="Estoque saudável" texto="Nenhum produto abaixo do mínimo definido." />
          )}
        </Card>
      </div>

      {editandoMeta && <ModalMeta
        aberto
        meta={meta}
        mes={mes}
        aoFechar={() => setEditandoMeta(false)}
        aoSalvar={async (m) => {
          await salvarMeta(m)
          setEditandoMeta(false)
          avisar('Meta atualizada')
        }}
      />}
    </>
  )
}

function BarraMeta({ titulo, atual, alvo }) {
  const p = alvo > 0 ? Math.min(100, (atual / alvo) * 100) : 0
  const ok = alvo > 0 && atual >= alvo
  return (
    <div>
      <div className="row" style={{ marginBottom: 7 }}>
        <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-2)' }}>{titulo}</span>
        <span className="spacer" />
        <span className="small mono">
          <strong style={{ color: ok ? 'var(--ok)' : 'var(--text)' }}>{brl(atual)}</strong>
          <span className="muted"> / {brl(alvo)}</span>
        </span>
      </div>
      <Progresso valor={p} ok={ok} />
      <div className="small muted" style={{ marginTop: 6 }}>
        {alvo <= 0 ? 'sem meta' : ok ? 'Meta batida! 🎉' : `${pct(p, 0)} da meta · faltam ${brl(alvo - atual)}`}
      </div>
    </div>
  )
}

function ModalMeta({ aberto, meta, mes, aoFechar, aoSalvar }) {
  const [lucro, setLucro] = useState(meta.meta_lucro || '')
  const [vendas, setVendas] = useState(meta.meta_vendas || '')

  return (
    <Modal
      aberto={aberto}
      titulo={`Meta de ${mesLongo(mes)}`}
      aoFechar={aoFechar}
      rodape={
        <>
          <button className="btn" onClick={aoFechar}>Cancelar</button>
          <button
            className="btn btn--primary"
            onClick={() => aoSalvar({ mes, meta_lucro: Number(lucro) || 0, meta_vendas: Number(vendas) || 0 })}
          >
            Salvar meta
          </button>
        </>
      }
    >
      <div className="form-grid">
        <Moeda label="Meta de lucro (R$)" value={lucro} onChange={(e) => setLucro(e.target.value)} placeholder="0,00" />
        <Moeda label="Meta de faturamento (R$)" value={vendas} onChange={(e) => setVendas(e.target.value)} placeholder="0,00" />
      </div>
      <p className="small muted" style={{ margin: 0 }}>
        O progresso considera o lucro líquido (vendas − custos − taxas − despesas) e o faturamento do mês.
      </p>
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
          <span className="chart-tip__dot" style={{ background: p.stroke }} />
          <span style={{ color: 'var(--text-2)' }}>{p.dataKey === 'receita' ? 'Faturamento' : 'Lucro'}:</span>
          <strong style={{ marginLeft: 'auto' }}>{brl(p.value)}</strong>
        </div>
      ))}
    </div>
  )
}
