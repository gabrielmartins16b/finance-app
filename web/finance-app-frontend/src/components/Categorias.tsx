
import { useEffect, useMemo, useState } from "react";
import { apiRequest } from "../services/api";
import "./Categorias.css";

type Categoria = {
  id: string | number;
  name: string;
  type: string;
};

type Props = {
  token: string;
};

type Filtro = "todas" | "income" | "expense";

function extrairLista(dados: unknown): Categoria[] {
  if (Array.isArray(dados)) {
    return dados as Categoria[];
  }

  if (dados && typeof dados === "object") {
    const objeto = dados as Record<string, unknown>;

    for (const chave of ["items", "results", "data", "categories"]) {
      if (Array.isArray(objeto[chave])) {
        return objeto[chave] as Categoria[];
      }
    }
  }

  return [];
}

function normalizarTipo(tipo: string): "income" | "expense" | "other" {
  const valor = tipo.toLowerCase();

  if (["income", "receita", "receitas"].includes(valor)) {
    return "income";
  }

  if (["expense", "despesa", "despesas"].includes(valor)) {
    return "expense";
  }

  return "other";
}

export default function Categorias({ token }: Props) {
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [filtro, setFiltro] = useState<Filtro>("todas");
  const [busca, setBusca] = useState("");
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");

  useEffect(() => {
    let ativo = true;

    async function carregarCategorias() {
      setCarregando(true);
      setErro("");

      try {
        const resposta = await apiRequest<unknown>("/v1/categories", {
          method: "GET",
          token,
        });

        if (ativo) {
          setCategorias(extrairLista(resposta));
        }
      } catch (error) {
        if (ativo) {
          setErro(
            error instanceof Error
              ? error.message
              : "Não foi possível carregar as categorias."
          );
        }
      } finally {
        if (ativo) setCarregando(false);
      }
    }

    carregarCategorias();

    return () => {
      ativo = false;
    };
  }, [token]);

  const categoriasFiltradas = useMemo(() => {
    return categorias.filter((categoria) => {
      const tipo = normalizarTipo(categoria.type);
      const correspondeTipo =
        filtro === "todas" || tipo === filtro;

      const correspondeBusca = categoria.name
        .toLowerCase()
        .includes(busca.trim().toLowerCase());

      return correspondeTipo && correspondeBusca;
    });
  }, [categorias, filtro, busca]);

  const totalReceitas = categorias.filter(
    (categoria) => normalizarTipo(categoria.type) === "income"
  ).length;

  const totalDespesas = categorias.filter(
    (categoria) => normalizarTipo(categoria.type) === "expense"
  ).length;

  return (
    <section className="categorias-page">
      <header className="categorias-header">
        <div>
          <span className="categorias-eyebrow">ORGANIZAÇÃO FINANCEIRA</span>
          <h1>Categorias</h1>
          <p>
            Organize suas movimentações e entenda para onde seu dinheiro vai.
          </p>
        </div>
      </header>

      <div className="categorias-resumo">
        <article className="categoria-resumo-card">
          <div className="categoria-resumo-topo">
            <span className="categoria-indicador total" />
            <span>Total de categorias</span>
          </div>
          <strong>{categorias.length}</strong>
          <p>Cadastradas na sua conta</p>
        </article>

        <article className="categoria-resumo-card">
          <div className="categoria-resumo-topo">
            <span className="categoria-indicador receita" />
            <span>Receitas</span>
          </div>
          <strong>{totalReceitas}</strong>
          <p>Categorias de entradas</p>
        </article>

        <article className="categoria-resumo-card">
          <div className="categoria-resumo-topo">
            <span className="categoria-indicador despesa" />
            <span>Despesas</span>
          </div>
          <strong>{totalDespesas}</strong>
          <p>Categorias de saídas</p>
        </article>
      </div>

      <div className="categorias-conteudo">
        <div className="categorias-controles">
          <div className="categorias-titulo">
            <h2>Suas categorias</h2>
            <span>{categoriasFiltradas.length} encontradas</span>
          </div>

          <div className="categorias-filtros">
            <div className="categorias-abas">
              <button
                className={filtro === "todas" ? "ativo" : ""}
                onClick={() => setFiltro("todas")}
              >
                Todas
              </button>
              <button
                className={filtro === "income" ? "ativo" : ""}
                onClick={() => setFiltro("income")}
              >
                Receitas
              </button>
              <button
                className={filtro === "expense" ? "ativo" : ""}
                onClick={() => setFiltro("expense")}
              >
                Despesas
              </button>
            </div>

            <label className="categorias-busca">
              <span aria-hidden="true">⌕</span>
              <input
                type="search"
                placeholder="Buscar categoria..."
                value={busca}
                onChange={(event) => setBusca(event.target.value)}
              />
            </label>
          </div>
        </div>

        {carregando ? (
          <div className="categorias-estado">
            <span className="categorias-spinner" />
            <p>Carregando suas categorias...</p>
          </div>
        ) : erro ? (
          <div className="categorias-estado categorias-erro">
            <h3>Não foi possível carregar</h3>
            <p>{erro}</p>
            <button onClick={() => window.location.reload()}>
              Tentar novamente
            </button>
          </div>
        ) : categoriasFiltradas.length === 0 ? (
          <div className="categorias-estado">
            <div className="categorias-vazio-icone">—</div>
            <h3>
              {busca
                ? "Nenhuma categoria encontrada"
                : "Nenhuma categoria por aqui"}
            </h3>
            <p>
              {busca
                ? "Tente pesquisar usando outro nome."
                : "As categorias disponíveis aparecerão aqui quando forem carregadas pela API."}
            </p>
            {busca && (
              <button
                className="categorias-limpar"
                onClick={() => setBusca("")}
              >
                Limpar busca
              </button>
            )}
          </div>
        ) : (
          <div className="categorias-grid">
            {categoriasFiltradas.map((categoria) => {
              const tipo = normalizarTipo(categoria.type);

              return (
                <article
                  className={`categoria-card tipo-${tipo}`}
                  key={categoria.id}
                >
                  <div className="categoria-card-topo">
                    <span className={`categoria-marcador ${tipo}`} />
                    <span className={`categoria-tipo ${tipo}`}>
                      {tipo === "income"
                        ? "Receita"
                        : tipo === "expense"
                          ? "Despesa"
                          : categoria.type || "Outro"}
                    </span>
                  </div>

                  <h3>{categoria.name}</h3>

                  <div className="categoria-card-rodape">
                    <span>
                      {tipo === "income"
                        ? "Entrada de dinheiro"
                        : tipo === "expense"
                          ? "Saída de dinheiro"
                          : "Categoria financeira"}
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}