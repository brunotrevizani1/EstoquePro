import { useMemo, useState } from 'react'
import { Calculator, Tag, CheckCheck, Info } from 'lucide-react'
import { Card, Moeda, Selecao, Vazio } from '../components/ui'
import { useDados } from '../context/DataContext'
import { precificar, margemSugerida } from '../lib/calc'
import { brl, pct } from '../lib/format'

export default function Calculadora() {
  const { produtos, atualizar, avisar } = useDados()

  const [produtoId, setProdutoId] = useState('')
  const [custo, setCusto] = useState('')
  const [frete, setFrete] = useState('')
  const [margemPct, setMargemPct] = useState('')

  const custoNum = Number(custo) || 0
  const sugerida = margemSugerida(custoNum)
  const margemUsada = margemPct === '' ? sugerida : Number(margemPct) || 0

  const r = useMemo(
    () => precificar({
      custo: custoNum,
      frete: Number(frete) || 0,
      margemPct: margemUsada,
    }),
    [custoNum, frete, margemUsada]
  )

  function escolherProduto(e) {
    const id = e.target.value
    setProdutoId(id)
    const p = produtos.find((x) => x.id === id)
    if (p) setCusto(String(p.custo ?? ''))
  }

  async function aplicarNoProduto() {
    if (!produtoId) return avisar('Escolha um produto para aplicar o preço', 'bad')
    await atualizar('produtos', produtoId, { preco_venda: +r.preco.toFixed(2) })
    avisar('Preço de venda atualizado no catálogo')
  }

  const semCusto = custoNum <= 0

  return (
    <div className="grid grid--3">
      <Card className="span-2" titulo="Dados do produto" sub="Informe o custo — o preço de venda sai automático" icone={Calculator}>
        <div className="form-grid">
          <Selecao full label="Puxar de um produto cadastrado" value={produtoId} onChange={escolherProduto}>
            <option value="">Digitar valores manualmente</option>
            {produtos.map((p) => <option key={p.id} value={p.id}>{p.nome} — custo {brl(p.custo)}</option>)}
          </Selecao>

          <Moeda label="Custo do produto (R$)" value={custo} onChange={(e) => setCusto(e.target.value)} placeholder="0,00" />
          <Moeda label="Frete até você (R$)" value={frete} onChange={(e) => setFrete(e.target.value)} placeholder="0,00" hint="Por unidade" />

          <div className="field full">
            <label>Margem de lucro desejada — {pct(margemUsada, 0)}</label>
            <input
              type="range"
              min="5"
              max="80"
              step="1"
              value={margemUsada}
              onChange={(e) => setMargemPct(e.target.value)}
              style={{ width: '100%', accentColor: 'var(--roxo-2)' }}
            />
            <span className="field__hint">
              A barra começa na margem sugerida para esse custo: quanto mais barato o produto, maior a margem indicada.
            </span>
          </div>
        </div>
      </Card>

      <Card titulo="Preço de venda sugerido" icone={Tag}>
        {semCusto ? (
          <Vazio icone={Calculator} titulo="Informe o custo" texto="Assim que você digitar o custo do produto, o preço ideal aparece aqui." />
        ) : r.invalido ? (
          <Vazio
            icone={Info}
            titulo="Margem impossível"
            texto="A margem escolhida não deixa espaço para o preço. Reduza a margem desejada."
          />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div>
              <div className="stat__label">Venda por</div>
              <div style={{ fontFamily: 'var(--font-display)', fontSize: 38, fontWeight: 800, letterSpacing: '-.03em', lineHeight: 1.1 }}>
                {brl(r.preco)}
              </div>
              <div className="small muted" style={{ marginTop: 4 }}>
                Lucro de <strong className="pos">{brl(r.lucro)}</strong> por unidade
              </div>
            </div>
            <div className="divider" />
            <div className="kpi-line"><span>Custo total por unidade</span><strong>{brl(r.base)}</strong></div>
            <div className="kpi-line"><span>Margem real</span><strong>{pct(r.margemReal)}</strong></div>
            <div className="kpi-line"><span>Markup sobre o custo</span><strong>{pct(r.markup, 0)}</strong></div>

            {produtoId && (
              <button className="btn btn--primary btn--block" onClick={aplicarNoProduto}>
                <CheckCheck /> Aplicar {brl(r.preco)} no produto
              </button>
            )}
          </div>
        )}
      </Card>
    </div>
  )
}
