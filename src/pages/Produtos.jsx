import { useMemo, useRef, useState } from "react";
import {
  Plus,
  Package,
  Pencil,
  Trash2,
  ImagePlus,
  Truck,
  Tag,
  Coins,
  Percent,
  Loader,
} from "lucide-react";
import {
  Card,
  Stat,
  Modal,
  Confirmar,
  Entrada,
  Moeda,
  Selecao,
  Badge,
  Vazio,
} from "../components/ui";
import { useDados } from "../context/DataContext";
import { useAuth } from "../context/AuthContext";
import { enviarFoto } from "../lib/db";
import { valorEstoqueCusto, valorEstoqueVenda } from "../lib/calc";
import { brl, num, pct } from "../lib/format";

const vazioForm = {
  nome: "",
  foto_url: "",
  custo: "",
  preco_venda: "",
  estoque: "",
  estoque_minimo: "3",
  fornecedor_id: "",
};

export default function Produtos() {
  const { produtos, fornecedores, criar, atualizar, remover, avisar } =
    useDados();
  const [editando, setEditando] = useState(null);
  const [excluindo, setExcluindo] = useState(null);
  const [gerindoForn, setGerindoForn] = useState(false);

  const lista = useMemo(
    () => [...produtos].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")),
    [produtos],
  );

  const custoTotal = valorEstoqueCusto(produtos);
  const vendaTotal = valorEstoqueVenda(produtos);
  const margemMedia =
    vendaTotal > 0 ? ((vendaTotal - custoTotal) / vendaTotal) * 100 : 0;

  const paraForm = (p) => ({
    ...vazioForm,
    ...p,
    foto_url: p.foto_url || "",
    fornecedor_id: p.fornecedor_id || "",
    custo: p.custo ?? "",
    preco_venda: p.preco_venda ?? "",
    estoque: p.estoque ?? "",
    estoque_minimo: p.estoque_minimo ?? "",
  });

  async function salvar(form) {
    const linha = {
      nome: form.nome.trim(),
      foto_url: form.foto_url || null,
      custo: Number(form.custo) || 0,
      preco_venda: Number(form.preco_venda) || 0,
      estoque: Number(form.estoque) || 0,
      estoque_minimo: Number(form.estoque_minimo) || 0,
      fornecedor_id: form.fornecedor_id || null,
    };
    if (form.id) {
      await atualizar("produtos", form.id, linha);
      avisar("Produto atualizado");
    } else {
      await criar("produtos", linha);
      avisar("Produto cadastrado");
    }
    setEditando(null);
  }

  return (
    <>
      <div className="grid grid--4">
        <Stat
          label="Produtos cadastrados"
          valor={num(produtos.length)}
          icone={Package}
          rodape={`${num(produtos.reduce((s, p) => s + Number(p.estoque || 0), 0))} unidades em estoque`}
        />
        <Stat
          label="Investido em estoque"
          valor={brl(custoTotal)}
          icone={Coins}
          rodape="soma de custo × quantidade"
        />
        <Stat
          label="Se vender tudo"
          valor={brl(vendaTotal)}
          icone={Tag}
          tom="info"
          rodape={
            <>
              Lucro bruto:{" "}
              <strong style={{ color: "var(--ok)", marginLeft: 4 }}>
                {brl(vendaTotal - custoTotal)}
              </strong>
            </>
          }
        />
        <Stat
          label="Margem média"
          valor={pct(margemMedia)}
          icone={Percent}
          tom="ok"
          rodape="sobre o preço de venda"
        />
      </div>

      <Card
        titulo="Catálogo"
        sub={`${produtos.length} produto(s)`}
        icone={Package}
        semCorpo
        acoes={
          <>
            <button className="btn" onClick={() => setGerindoForn(true)}>
              <Truck /> Fornecedores
            </button>
            <button
              className="btn btn--primary"
              onClick={() => setEditando({ ...vazioForm })}
            >
              <Plus /> Novo produto
            </button>
          </>
        }
      >
        {lista.length === 0 ? (
          <Vazio
            icone={Package}
            titulo="Nenhum produto cadastrado"
            texto="Cadastre seus produtos para acompanhar custo, preço de venda e estoque."
            acao={
              <button
                className="btn btn--primary btn--sm"
                onClick={() => setEditando({ ...vazioForm })}
              >
                <Plus /> Cadastrar produto
              </button>
            }
          />
        ) : (
          <div className="table-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Produto</th>
                  <th>Fornecedor</th>
                  <th className="num">Custo</th>
                  <th className="num">Venda</th>
                  <th className="num">Lucro un.</th>
                  <th className="num">Margem</th>
                  <th className="num">Estoque</th>
                  <th className="acts" />
                </tr>
              </thead>
              <tbody>
                {lista.map((p) => {
                  const custo = Number(p.custo) || 0;
                  const venda = Number(p.preco_venda) || 0;
                  const lucro = venda - custo;
                  const margem = venda > 0 ? (lucro / venda) * 100 : 0;
                  const baixo = Number(p.estoque) <= Number(p.estoque_minimo);
                  const forn = fornecedores.find(
                    (f) => f.id === p.fornecedor_id,
                  );
                  return (
                    <tr key={p.id}>
                      <td>
                        <div className="cell-main">
                          {p.foto_url ? (
                            <img className="thumb" src={p.foto_url} alt="" />
                          ) : (
                            <div className="thumb">
                              <Package />
                            </div>
                          )}
                          <strong>{p.nome}</strong>
                        </div>
                      </td>
                      <td>
                        {forn ? forn.nome : <span className="muted">—</span>}
                      </td>
                      <td className="num">{brl(custo)}</td>
                      <td className="num">{brl(venda)}</td>
                      <td className="num">
                        <span className={lucro >= 0 ? "pos" : "neg"}>
                          {brl(lucro)}
                        </span>
                      </td>
                      <td className="num">{pct(margem)}</td>
                      <td className="num">
                        <Badge
                          tom={
                            Number(p.estoque) <= 0
                              ? "bad"
                              : baixo
                                ? "warn"
                                : "ok"
                          }
                        >
                          {num(p.estoque)} un.
                        </Badge>
                      </td>
                      <td className="acts">
                        <button
                          className="btn btn--icon btn--ghost"
                          title="Editar"
                          onClick={() => setEditando(paraForm(p))}
                        >
                          <Pencil />
                        </button>
                        <button
                          className="btn btn--icon btn--ghost btn--danger"
                          title="Excluir"
                          onClick={() => setExcluindo(p)}
                        >
                          <Trash2 />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {editando && (
        <ModalProduto
          form={editando}
          fornecedores={fornecedores}
          aoFechar={() => setEditando(null)}
          aoSalvar={salvar}
          avisar={avisar}
        />
      )}

      <Confirmar
        aberto={!!excluindo}
        texto={`Excluir "${excluindo?.nome}"? Os anúncios e movimentos de estoque ligados a ele também serão removidos.`}
        aoFechar={() => setExcluindo(null)}
        aoConfirmar={async () => {
          await remover("produtos", excluindo.id);
          setExcluindo(null);
          avisar("Produto excluído");
        }}
      />

      {gerindoForn && (
        <ModalFornecedores aoFechar={() => setGerindoForn(false)} />
      )}
    </>
  );
}

/* ------------------------------------------------------------------ */

function ModalProduto({
  form: inicial,
  fornecedores,
  aoFechar,
  aoSalvar,
  avisar,
}) {
  const { user } = useAuth();
  const [form, setForm] = useState(inicial);
  const [salvando, setSalvando] = useState(false);
  const [enviandoFoto, setEnviandoFoto] = useState(false);
  const arquivo = useRef(null);

  const set = (campo) => (e) =>
    setForm((f) => ({ ...f, [campo]: e.target.value }));

  const custo = Number(form.custo) || 0;
  const venda = Number(form.preco_venda) || 0;
  const margem = venda > 0 ? ((venda - custo) / venda) * 100 : 0;

  async function escolherFoto(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setEnviandoFoto(true);
    try {
      const url = await enviarFoto(file, user.id);
      setForm((f) => ({ ...f, foto_url: url }));
    } catch (err) {
      avisar(err.message, "bad");
    } finally {
      setEnviandoFoto(false);
      e.target.value = "";
    }
  }

  async function enviar() {
    if (!form.nome.trim()) return avisar("Informe o nome do produto", "bad");
    setSalvando(true);
    try {
      await aoSalvar(form);
    } catch (err) {
      avisar(err.message, "bad");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Modal
      aberto
      largo
      titulo={form.id ? "Editar produto" : "Novo produto"}
      aoFechar={aoFechar}
      rodape={
        <>
          <button className="btn" onClick={aoFechar}>
            Cancelar
          </button>
          <button
            className="btn btn--primary"
            onClick={enviar}
            disabled={salvando}
          >
            {salvando && <Loader />} Salvar produto
          </button>
        </>
      }
    >
      <div className="row" style={{ alignItems: "flex-start", gap: 16 }}>
        <button
          className="thumb"
          style={{
            width: 92,
            height: 92,
            borderRadius: 14,
            cursor: "pointer",
            overflow: "hidden",
            padding: 0,
          }}
          onClick={() => arquivo.current?.click()}
          title="Escolher foto"
        >
          {enviandoFoto ? (
            <Loader />
          ) : form.foto_url ? (
            <img
              src={form.foto_url}
              alt=""
              style={{ width: "100%", height: "100%", objectFit: "cover" }}
            />
          ) : (
            <ImagePlus />
          )}
        </button>
        <input
          ref={arquivo}
          type="file"
          accept="image/*"
          hidden
          onChange={escolherFoto}
        />
        <div style={{ flex: 1, minWidth: 0 }}>
          <Entrada
            label="Nome do produto"
            value={form.nome}
            onChange={set("nome")}
            placeholder="Ex.: Fone Bluetooth TWS Pro"
          />
          <div className="small muted" style={{ marginTop: 8 }}>
            {form.foto_url ? (
              <button
                className="btn btn--sm btn--ghost btn--danger"
                onClick={() => setForm((f) => ({ ...f, foto_url: "" }))}
              >
                Remover foto
              </button>
            ) : (
              "Clique no quadrado para adicionar uma foto."
            )}
          </div>
        </div>
      </div>

      <div className="form-grid">
        <Selecao
          full
          label="Fornecedor de origem"
          value={form.fornecedor_id}
          onChange={set("fornecedor_id")}
        >
          <option value="">Sem fornecedor</option>
          {fornecedores.map((f) => (
            <option key={f.id} value={f.id}>
              {f.nome}
            </option>
          ))}
        </Selecao>

        <Moeda
          label="Custo (R$)"
          value={form.custo}
          onChange={set("custo")}
          placeholder="0,00"
        />
        <Moeda
          label="Preço de venda (R$)"
          value={form.preco_venda}
          onChange={set("preco_venda")}
          placeholder="0,00"
          hint={
            venda > 0
              ? `Lucro de ${brl(venda - custo)} · margem de ${pct(margem)}`
              : "Na dúvida, use a calculadora de margem"
          }
        />

        <Entrada
          label="Quantidade em estoque"
          type="number"
          min="0"
          value={form.estoque}
          onChange={set("estoque")}
          placeholder="0"
        />
        <Entrada
          label="Estoque mínimo (alerta)"
          type="number"
          min="0"
          value={form.estoque_minimo}
          onChange={set("estoque_minimo")}
          placeholder="3"
        />
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */

function ModalFornecedores({ aoFechar }) {
  const { fornecedores, produtos, criar, atualizar, remover, avisar } =
    useDados();
  const [form, setForm] = useState({ nome: "", site: "" });
  const [editId, setEditId] = useState(null);

  const set = (campo) => (e) =>
    setForm((f) => ({ ...f, [campo]: e.target.value }));
  const limpar = () => {
    setEditId(null);
    setForm({ nome: "", site: "" });
  };

  async function salvar() {
    if (!form.nome.trim()) return avisar("Informe o nome do fornecedor", "bad");
    const linha = { nome: form.nome.trim(), site: form.site.trim() || null };
    try {
      if (editId) {
        await atualizar("fornecedores", editId, linha);
        avisar("Fornecedor atualizado");
      } else {
        await criar("fornecedores", linha);
        avisar("Fornecedor cadastrado");
      }
      limpar();
    } catch (e) {
      avisar(e.message, "bad");
    }
  }

  return (
    <Modal
      aberto
      largo
      titulo="Fornecedores"
      aoFechar={aoFechar}
      rodape={
        <button className="btn" onClick={aoFechar}>
          Fechar
        </button>
      }
    >
      <div className="form-grid">
        <Entrada
          label="Nome"
          value={form.nome}
          onChange={set("nome")}
          placeholder="Ex.: Distribuidora ImportTech"
        />
        <Entrada
          label="Site"
          value={form.site}
          onChange={set("site")}
          placeholder="site.com.br"
        />
      </div>
      <div className="row" style={{ justifyContent: "flex-end" }}>
        {editId && (
          <button className="btn btn--sm" onClick={limpar}>
            Cancelar edição
          </button>
        )}
        <button className="btn btn--primary btn--sm" onClick={salvar}>
          <Plus /> {editId ? "Salvar alterações" : "Adicionar fornecedor"}
        </button>
      </div>

      <div className="divider" />

      {fornecedores.length === 0 ? (
        <Vazio
          icone={Truck}
          titulo="Nenhum fornecedor"
          texto="Cadastre seus fornecedores para ligar cada produto à sua origem."
        />
      ) : (
        <div className="table-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>Fornecedor</th>
                <th>Site</th>
                <th className="num">Produtos</th>
                <th className="acts" />
              </tr>
            </thead>
            <tbody>
              {fornecedores.map((f) => (
                <tr key={f.id}>
                  <td>
                    <strong>{f.nome}</strong>
                  </td>
                  <td>{f.site || <span className="muted">—</span>}</td>
                  <td className="num">
                    {produtos.filter((p) => p.fornecedor_id === f.id).length}
                  </td>
                  <td className="acts">
                    <button
                      className="btn btn--icon btn--ghost"
                      title="Editar"
                      onClick={() => {
                        setEditId(f.id);
                        setForm({ nome: f.nome || "", site: f.site || "" });
                      }}
                    >
                      <Pencil />
                    </button>
                    <button
                      className="btn btn--icon btn--ghost btn--danger"
                      title="Excluir"
                      onClick={async () => {
                        await remover("fornecedores", f.id);
                        avisar("Fornecedor excluído");
                      }}
                    >
                      <Trash2 />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Modal>
  );
}
