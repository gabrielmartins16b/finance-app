
import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { apiRequest } from "../services/api";
import "./Transacoes.css";

type Tipo = "income" | "expense";

type Transacao = {
  id: string;
  type: string;
  amount_cents: number;
  date: string;
  description: string;
  category_id?: string | null;
  category_name?: string | null;
};

type Conta = {
  id: string;
  name: string;
};

type Categoria = {
  id: string;
  name: string;
  type?: string;
};

type Props = {
  token: string;
  onCreated?: () => void;
};

const dinheiro = (centavos: number) =>
  new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format((centavos || 0) / 100);

const hoje = () => {
  const agora = new Date();
  agora.setMinutes(agora.getMinutes() - agora.getTimezoneOffset());
  return agora.toISOString().slice(0, 10);
};

const formatarData = (valor: string) => {
  const [ano, mes, dia] = valor.slice(0, 10).split("-").map(Number);
  if (!ano || !mes || !dia) return valor;
  return new Intl.DateTimeFormat("pt-BR").format(
    new Date(ano, mes - 1, dia),
  );
};

function Transacoes({ token, onCreated }: Props) {
  const [transacoes, setTransacoes] = useState<Transacao[]>([]);
  const [contas, setContas] = useState<Conta[]>([]);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");
  const [sucesso, setSucesso] = useState("");

  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState("todos");
  const [modalAberto, setModalAberto] = useState(false);

  const [tipo, setTipo] = useState<Tipo>("expense");
  const [descricao, setDescricao] = useState("");
  const [valor, setValor] = useState("");
  const [data, setData] = useState(hoje());
  const [contaId, setContaId] = useState("");
  const [categoriaId, setCategoriaId] = useState("");

  const carregar = useCallback(async () => {
    setCarregando(true);
    setErro("");

    try {
      const [movimentacoes, listaContas, listaCategorias] =
        await Promise.all([
          apiRequest<Transacao[]>(
            "/v1/transactions?limit=100&offset=0",
            { token },
          ),
          apiRequest<Conta[]>("/v1/accounts", { token }),
          apiRequest<Categoria[]>("/v1/categories", { token }),
        ]);

      setTransacoes(Array.isArray(movimentacoes) ? movimentacoes : []);
      setContas(Array.isArray(listaContas) ? listaContas : []);
      setCategorias(Array.isArray(listaCategorias) ? listaCategorias : []);

      if (Array.isArray(listaContas) && listaContas.length > 0) {
        setContaId((atual) => atual || listaContas[0].id);
      }
    } catch (e) {
      setErro(
        e instanceof Error
          ? e.message
          : "Não foi possível carregar as transações.",
      );
    } finally {
      setCarregando(false);
    }
  }, [token]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const filtradas = useMemo(() => {
    const termo = busca.trim().toLowerCase();

    return [...transacoes]
      .filter((item) => {
        const descricaoItem = (item.description || "").toLowerCase();
        const categoriaItem = (item.category_name || "").toLowerCase();

        const correspondeBusca =
          !termo ||
          descricaoItem.includes(termo) ||
          categoriaItem.includes(termo);

        const correspondeTipo =
          filtro === "todos" || item.type.toLowerCase() === filtro;

        return correspondeBusca && correspondeTipo;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [transacoes, busca, filtro]);

  const totais = useMemo(
    () =>
      transacoes.reduce(
        (acc, item) => {
          if (item.type.toLowerCase() === "income") {
            acc.receitas += item.amount_cents;
          } else {
            acc.despesas += item.amount_cents;
          }
          return acc;
        },
        { receitas: 0, despesas: 0 },
      ),
    [transacoes],
  );

  async function criarTransacao(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setErro("");
    setSucesso("");

    const valorNumerico = Number(valor.trim().replace(",", "."));

    if (!Number.isFinite(valorNumerico) || valorNumerico <= 0) {
      setErro("Informe um valor válido maior que zero.");
      return;
    }

    if (!contaId) {
      setErro("Cadastre uma conta antes de registrar uma transação.");
      return;
    }

    setSalvando(true);

    try {
      await apiRequest<Transacao>("/v1/transactions", {
        method: "POST",
        token,
        body: JSON.stringify({
          account_id: contaId,
          category_id: categoriaId || null,
          type: tipo,
          amount_cents: Math.round(valorNumerico * 100),
          data,
          description: descricao.trim(),
        }),
      });

      setDescricao("");
      setValor("");
      setData(hoje());
      setCategoriaId("");
      setTipo("expense");
      setModalAberto(false);
      setSucesso("Transação registrada com sucesso.");

      await carregar();
      onCreated?.();
    } catch (e) {
      setErro(
        e instanceof Error
          ? e.message
          : "Não foi possível registrar a transação.",
      );
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div className="tx-pagina">
      <header className="tx-cabecalho">
        <div>
          <span className="tx-sobretitulo">FINAPP / MOVIMENTAÇÕES</span>
          <h1>Transações</h1>
          <p>Acompanhe suas entradas e saídas em um só lugar.</p>
        </div>

        <button
          className="tx-botao-principal"
          onClick={() => {
            setErro("");
            setSucesso("");
            setModalAberto(true);
          }}
        >
          <span aria-hidden="true">＋</span>
          Nova transação
        </button>
      </header>

      {erro && (
        <div className="tx-alerta tx-erro" role="alert">
          {erro}
        </div>
      )}

      {sucesso && (
        <div className="tx-alerta tx-sucesso" role="status">
          {sucesso}
        </div>
      )}

      <section className="tx-resumos">
        <article className="tx-card">
          <span>Receitas carregadas</span>
          <strong className="tx-receita">{dinheiro(totais.receitas)}</strong>
          <small>Entradas registradas</small>
        </article>

        <article className="tx-card">
          <span>Despesas carregadas</span>
          <strong className="tx-despesa">{dinheiro(totais.despesas)}</strong>
          <small>Saídas registradas</small>
        </article>

        <article className="tx-card tx-card-destaque">
          <span>Saldo das movimentações</span>
          <strong>{dinheiro(totais.receitas - totais.despesas)}</strong>
          <small>Considerando os registros carregados</small>
        </article>
      </section>

      <section className="tx-painel">
        <div className="tx-painel-topo">
          <div>
            <h2>Histórico</h2>
            <p>
              {filtradas.length}{" "}
              {filtradas.length === 1
                ? "movimentação encontrada"
                : "movimentações encontradas"}
            </p>
          </div>

          <button
            className="tx-botao-secundario"
            onClick={() => void carregar()}
            disabled={carregando}
          >
            {carregando ? "Atualizando..." : "Atualizar"}
          </button>
        </div>

        <div className="tx-filtros">
          <input
            type="search"
            placeholder="Buscar descrição ou categoria..."
            aria-label="Buscar transações"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
          />

          <div className="tx-abas" aria-label="Filtrar transações">
            {[
              { valor: "todos", texto: "Todas" },
              { valor: "income", texto: "Receitas" },
              { valor: "expense", texto: "Despesas" },
            ].map((opcao) => (
              <button
                key={opcao.valor}
                className={filtro === opcao.valor ? "ativo" : ""}
                onClick={() => setFiltro(opcao.valor)}
              >
                {opcao.texto}
              </button>
            ))}
          </div>
        </div>

        {carregando ? (
          <div className="tx-vazio">Carregando suas movimentações...</div>
        ) : filtradas.length === 0 ? (
          <div className="tx-vazio">
            <span className="tx-vazio-icone">↔</span>
            <strong>Nenhuma transação encontrada</strong>
            <p>
              Tente alterar os filtros ou registre uma nova movimentação.
            </p>
            <button
              className="tx-botao-principal"
              onClick={() => setModalAberto(true)}
            >
              Registrar transação
            </button>
          </div>
        ) : (
          <div className="tx-tabela-scroll">
            <table className="tx-tabela">
              <thead>
                <tr>
                  <th>Descrição</th>
                  <th>Categoria</th>
                  <th>Data</th>
                  <th>Tipo</th>
                  <th className="tx-alinhar-direita">Valor</th>
                </tr>
              </thead>

              <tbody>
                {filtradas.map((item) => {
                  const receita = item.type.toLowerCase() === "income";

                  return (
                    <tr key={item.id}>
                      <td>
                        <div className="tx-descricao">
                          <span
                            className={`tx-mov-icone ${
                              receita ? "positivo" : "negativo"
                            }`}
                          >
                            {receita ? "↙" : "↗"}
                          </span>
                          <strong>
                            {item.description || "Movimentação"}
                          </strong>
                        </div>
                      </td>
                      <td>{item.category_name || "Sem categoria"}</td>
                      <td>{formatarData(item.date)}</td>
                      <td>
                        <span
                          className={`tx-etiqueta ${
                            receita ? "positivo" : "negativo"
                          }`}
                        >
                          {receita ? "Receita" : "Despesa"}
                        </span>
                      </td>
                      <td
                        className={`tx-alinhar-direita ${
                          receita ? "tx-receita" : "tx-despesa"
                        }`}
                      >
                        {receita ? "+" : "−"}
                        {dinheiro(item.amount_cents)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {modalAberto && (
        <div
          className="tx-modal-fundo"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setModalAberto(false);
          }}
        >
          <section
            className="tx-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="tx-modal-titulo"
          >
            <div className="tx-modal-topo">
              <div>
                <span className="tx-sobretitulo">NOVA MOVIMENTAÇÃO</span>
                <h2 id="tx-modal-titulo">Registrar transação</h2>
                <p>Preencha os dados para salvar no Finapp.</p>
              </div>

              <button
                type="button"
                className="tx-fechar"
                aria-label="Fechar"
                onClick={() => setModalAberto(false)}
              >
                ×
              </button>
            </div>

            <form className="tx-formulario" onSubmit={criarTransacao}>
              <div className="tx-escolha-tipo">
                <button
                  type="button"
                  className={tipo === "expense" ? "selecionado despesa" : ""}
                  onClick={() => setTipo("expense")}
                >
                  Despesa
                </button>
                <button
                  type="button"
                  className={tipo === "income" ? "selecionado receita" : ""}
                  onClick={() => setTipo("income")}
                >
                  Receita
                </button>
              </div>

              <label>
                Descrição
                <input
                  value={descricao}
                  onChange={(e) => setDescricao(e.target.value)}
                  placeholder="Ex.: Mercado, salário..."
                  maxLength={160}
                  required
                />
              </label>

              <label>
                Valor (R$)
                <input
                  value={valor}
                  onChange={(e) => setValor(e.target.value)}
                  placeholder="0,00"
                  inputMode="decimal"
                  required
                />
              </label>

              <div className="tx-form-linha">
                <label>
                  Data
                  <input
                    type="date"
                    value={data}
                    onChange={(e) => setData(e.target.value)}
                    required
                  />
                </label>

                <label>
                  Conta
                  <select
                    value={contaId}
                    onChange={(e) => setContaId(e.target.value)}
                    required
                  >
                    <option value="">Selecione uma conta</option>
                    {contas.map((conta) => (
                      <option key={conta.id} value={conta.id}>
                        {conta.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label>
                Categoria <span className="tx-opcional">(opcional)</span>
                <select
                  value={categoriaId}
                  onChange={(e) => setCategoriaId(e.target.value)}
                >
                  <option value="">Sem categoria</option>
                  {categorias
                    .filter(
                      (categoria) =>
                        !categoria.type ||
                        categoria.type.toLowerCase() === tipo,
                    )
                    .map((categoria) => (
                      <option key={categoria.id} value={categoria.id}>
                        {categoria.name}
                      </option>
                    ))}
                </select>
              </label>

              {contas.length === 0 && (
                <p className="tx-ajuda">
                  Você ainda não tem contas cadastradas. Cadastre uma conta
                  antes de registrar uma transação.
                </p>
              )}

              {erro && (
                <div className="tx-alerta tx-erro" role="alert">
                  {erro}
                </div>
              )}

              <div className="tx-form-acoes">
                <button
                  type="button"
                  className="tx-botao-secundario"
                  onClick={() => setModalAberto(false)}
                >
                  Cancelar
                </button>

                <button
                  type="submit"
                  className="tx-botao-principal"
                  disabled={salvando || contas.length === 0}
                >
                  {salvando ? "Salvando..." : "Salvar transação"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}

export default Transacoes;
