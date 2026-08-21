import { useMemo, useState } from 'react'
import {
  GitCompareArrows, Plus, Trash2, Trophy, Truck, Clock, Percent,
  ShoppingBasket, Zap, BadgeDollarSign, RotateCcw,
} from 'lucide-react'
import { Card, Entrada, Badge, Vazio, Stat } from '../components/ui'
import { useDados } from '../context/DataContext'
import { rankearComparacao, totalItemComparacao } from '../lib/calc'
import { brl, num } from '../lib/format'

const itemVazio = () => ({
  tempId: Math.random().toString(16).slice(2),
  fornecedor_id: '',
  fornecedor_nome: '',
  preco_base: '',
  frete: '',
  prazo_dias: '',
})

export default function Comparador() {
  const { fornecedores } = useDados()

  const [nome, setNome] = useState('')
  const [quantidade, setQuantidade] = useState('1')
  const [itens, setItens] = useState([itemVazio(), itemVazio()])

  const qtd = Math.max(1, Number(quantidade) || 1)

  const preenchidos = useMemo(
    () => itens.filter((i) => i.fornecedor_nome.trim() && Number(i.preco_base) > 0),
    [itens]
  )
  const ranking = useMemo(() => rankearComparacao(preenchidos, qtd), [preenchidos, qtd])
  const melhor = ranking[0]
  const pior = ranking[ranking.length - 1]

  const set = (tempId, campo, valor) =>
    setItens((arr) => arr.map((i) => (i.tempId === tempId ? { ...i, [campo]: valor } : i)))

  function limpar() {
    setNome('')
    setQuantidade('1')
    setItens([itemVazio(), itemVazio()])
  }

  return (
    <>
      {ranking.length > 1 && (
        <div className="grid grid--4">
          <Stat label="Melhor custo-benefício" valor={melhor.fornecedor_nome} icone={Trophy} tom="ok" rodape={`${brl(melhor.total)} no total`} />
          <Stat label="Mais barato" valor={brl(Math.min(...ranking.map((r) => r.total)))} icone={BadgeDollarSign} rodape="somando preço e frete" />
          <Stat
            label="Entrega mais rápida"
            valor={`${num(Math.min(...ranking.map((r) => Number(r.prazo_dias) || 0)))} dias`}
            icone={Zap}
            tom="info"
            rodape={ranking.find((r) => r.maisRapido)?.fornecedor_nome}
          />
          <Stat
            label="Economia possível"
            valor={brl(pior.total - melhor.total)}
            icone={Percent}
            tom="warn"
            rodape="do pior para o melhor negócio"
          />
        </div>
      )}

      <Card
        titulo="Comparar fornecedores"
        sub="Preencha cada fornecedor: o total já soma o preço e o frete"
        icone={GitCompareArrows}
        acoes={
          nome ? (
            <button className="btn btn--sm btn--ghost" onClick={limpar}><RotateCcw /> Nova comparação</button>
          ) : null
        }
      >
        <div className="form-grid">
          <Entrada
            label="Produto pesquisado"
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            placeholder="Ex.: Fone Bluetooth TWS Pro"
          />
          <Entrada
            label="Quantidade a comprar"
            type="number"
            min="1"
            value={quantidade}
            onChange={(e) => setQuantidade(e.target.value)}
            hint="O total e o custo unitário consideram essa quantidade"
          />
        </div>

        <div className="divider" style={{ margin: '4px 0 2px' }} />

        <div className="table-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th style={{ minWidth: 170 }}>Fornecedor</th>
                <th className="num" style={{ minWidth: 110 }}>Preço base un.</th>
                <th className="num" style={{ minWidth: 100 }}>Frete</th>
                <th className="num" style={{ minWidth: 90 }}>Prazo (dias)</th>
                <th className="num">Total</th>
                <th className="acts" />
              </tr>
            </thead>
            <tbody>
              {itens.map((i) => {
                const calc = totalItemComparacao(i, qtd)
                return (
                  <tr key={i.tempId}>
                    <td>
                      <input
                        className="input"
                        list="lista-fornecedores-comp"
                        value={i.fornecedor_nome}
                        onChange={(e) => {
                          const v = e.target.value
                          const f = fornecedores.find((x) => x.nome === v)
                          setItens((arr) => arr.map((x) => (
                            x.tempId === i.tempId ? { ...x, fornecedor_nome: v, fornecedor_id: f ? f.id : '' } : x
                          )))
                        }}
                        placeholder="Nome do fornecedor"
                      />
                      {i.fornecedor_id && <div className="cell-sub" style={{ marginTop: 4 }}>fornecedor já cadastrado</div>}
                    </td>
                    <td>
                      <input className="input" type="number" step="0.01" min="0" value={i.preco_base}
                        onChange={(e) => set(i.tempId, 'preco_base', e.target.value)} placeholder="0,00" />
                    </td>
                    <td>
                      <input className="input" type="number" step="0.01" min="0" value={i.frete}
                        onChange={(e) => set(i.tempId, 'frete', e.target.value)} placeholder="0,00" />
                    </td>
                    <td>
                      <input className="input" type="number" min="0" value={i.prazo_dias}
                        onChange={(e) => set(i.tempId, 'prazo_dias', e.target.value)} placeholder="0" />
                    </td>
                    <td className="num">
                      <strong>{brl(calc.total)}</strong>
                      <div className="cell-sub">{brl(calc.unitario)} / un.</div>
                    </td>
                    <td className="acts">
                      <button
                        className="btn btn--icon btn--ghost btn--danger"
                        title="Remover linha"
                        disabled={itens.length <= 1}
                        onClick={() => setItens((arr) => arr.filter((x) => x.tempId !== i.tempId))}
                      >
                        <Trash2 />
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        <datalist id="lista-fornecedores-comp">
          {fornecedores.map((f) => <option key={f.id} value={f.nome} />)}
        </datalist>

        <button className="btn btn--sm" style={{ alignSelf: 'flex-start' }} onClick={() => setItens((arr) => [...arr, itemVazio()])}>
          <Plus /> Adicionar fornecedor
        </button>
      </Card>

      <Card
        titulo="Ranking custo-benefício"
        sub="75% do peso no preço total, 25% no prazo de entrega"
        icone={Trophy}
      >
        {ranking.length === 0 ? (
          <Vazio
            icone={GitCompareArrows}
            titulo="Preencha os fornecedores"
            texto="Informe pelo menos o nome e o preço base de um fornecedor para ver o ranking automático."
          />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {ranking.map((r, i) => (
              <div key={r.tempId} className={`rank-card ${i === 0 ? 'rank-card--best' : ''}`}>
                <div className="rank-pos">{i + 1}º</div>
                <div style={{ minWidth: 0 }}>
                  <div className="row" style={{ gap: 8 }}>
                    <strong style={{ fontSize: 15 }}>{r.fornecedor_nome}</strong>
                    {i === 0 && <Badge tom="roxo">melhor escolha</Badge>}
                    {r.maisBarato && i !== 0 && <Badge tom="ok">mais barato</Badge>}
                    {r.maisRapido && <Badge tom="info">entrega mais rápida</Badge>}
                  </div>
                  <div className="rank-breakdown">
                    <span><ShoppingBasket size={12} style={{ verticalAlign: -2 }} /> Produto: {brl(r.base)}</span>
                    <span><Truck size={12} style={{ verticalAlign: -2 }} /> Frete: {brl(r.frete)}</span>
                    <span><Clock size={12} style={{ verticalAlign: -2 }} /> {num(r.prazo_dias)} dias</span>
                    {r.economia > 0 && <span style={{ color: 'var(--bad)' }}>+{brl(r.economia)} vs. o mais barato</span>}
                  </div>
                </div>
                <div>
                  <div className="rank-total">{brl(r.total)}</div>
                  <div className="cell-sub right">{brl(r.unitario)} por unidade</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </>
  )
}
