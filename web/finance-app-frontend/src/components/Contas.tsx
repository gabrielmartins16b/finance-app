import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { apiRequest } from "../services/api";
import "./Contas.css";

type Conta = {
  id: string;
  name: string;
  kind?: string;
  balance_cents?: number;
  initial_balance_cents?: number;
};

type Props = {
  token: string;
  onCreated?: () => void;
};

function extrairLista<T>(resposta: unknown): T[] {
  if (Array.isArray(resposta)) return resposta as T[];

  if (resposta && typeof resposta === "object") {
    const dados = resposta as Record<string, unknown>;

    for (const chave of ["items", "results", "data", "accounts"]) {
      if (Array.isArray(dados[chave])) return dados[chave] as T[];
    }
  }

  return [];
}

function dinheiro(centavos: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format((Number(centavos) || 0) / 100);
}

function nomeTipo(tipo?: string) {
  const tipos: Record<string, string> = {
    checking: "Conta corrente",
    savings: "Poupança",
    cash: "Dinheiro em espécie",
    investment: "Investimentos",
  };

  return tipos[tipo || ""] || tipo || "Conta";
}

export default function Contas({ token, onCreated }: Props) {
  const [contas, setContas] = useState<Conta[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [modalAberto, setModalAberto] = useState(false);
  const [erro, setErro] = useState("");
  const [sucesso, setSucesso] = useState("");

  const [nome, setNome] = useState("");
  const [tipo, setTipo] = useState("checking");
  const [saldoInicial, setSaldoInicial] = useState("0");

  const carregarContas = useCallback(async () => {
    setCarregando(true);
    setErro("");

    try {
      const resposta = await apiRequest<unknown>("/v1/accounts", {
        token,
      });

      setContas(extrairLista<Conta>(resposta));
    } catch (e) {
      setErro(
        e instanceof Error
          ? e.message
          : "Não foi possível carregar suas contas.",
      );
    } finally {
      setCarregando(false);
    }
  }, [token]);

  useEffect(() => {
    void carregarContas();
  }, [carregarContas]);

  const saldoTotal = useMemo(
    () =>
      contas.reduce(
        (total, conta) =>
          total +
          Number(conta.balance_cents ?? conta.initial_balance_cents ?? 0),
        0,
      ),
    [contas],
  );

  async function criarConta(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setErro("");
    setSucesso("");

    const valor = Number(saldoInicial.replace(",", "."));

    if (!nome.trim()) {
      setErro("Informe um nome para a conta.");
      return;
    }

    if (!Number.isFinite(valor)) {
      setErro("Informe um saldo inicial válido.");
      return;
    }

    setSalvando(true);

    try {
      await apiRequest<unknown>("/v1/accounts", {
        method: "POST",
        token,
        body: JSON.stringify({
          name: nome.trim(),
          kind: tipo,
          initial_balance_cents: Math.round(valor * 100),
        }),
      });

      setModalAberto(false);
      setNome("");
      setTipo("checking");
      setSaldoInicial("0");
      setSucesso("Conta cadastrada com sucesso.");

      await carregarContas();
      onCreated?.();
    } catch (e) {
      setErro(
        e instanceof Error
          ? e.message
          : "Não foi possível cadastrar a conta.",
      );
    } finally {
      setSalvando(false);
    }
  }

  return (
    <section className="contas-pagina">
      <header className="contas-cabecalho">
        <div>
          <span className="contas-sobretitulo">
            FINAPP / ORGANIZAÇÃO FINANCEIRA
          </span>
          <h1>Minhas contas</h1>
          <p>Organize os lugares onde seu dinheiro está guardado.</p>
        </div>

        <button
          className="contas-botao-principal"
          type="button"
          onClick={() => {
            setErro("");
            setSucesso("");
            setModalAberto(true);
          }}
        >
          <span aria-hidden="true">＋</span> Nova conta
        </button>
      </header>

      {erro && !modalAberto && (
        <div className="contas-alerta contas-alerta-erro" role="alert">
          {erro}
          <button type="button" onClick={() => void carregarContas()}>
            Tentar novamente
          </button>
        </div>
      )}

      {sucesso && (
        <div className="contas-alerta contas-alerta-sucesso" role="status">
          {sucesso}
        </div>
      )}

      <section className="contas-resumo">
        <div className="contas-resumo-texto">
          <span>Saldo das contas</span>
          <strong>{carregando ? "Carregando..." : dinheiro(saldoTotal)}</strong>
          <small>
            {contas.length} {contas.length === 1 ? "conta cadastrada" : "contas cadastradas"}
          </small>
        </div>
        <div className="contas-resumo-simbolo" aria-hidden="true">
          R$
        </div>
      </section>

      <div className="contas-lista-cabecalho">
        <div>
          <h2>Contas cadastradas</h2>
          <p>Consulte suas contas e seus saldos.</p>
        </div>

        <button
          type="button"
          className="contas-botao-secundario"
          onClick={() => void carregarContas()}
          disabled={carregando}
        >
          Atualizar
        </button>
      </div>

      {carregando ? (
        <div className="contas-estado">Carregando suas contas...</div>
      ) : contas.length === 0 ? (
        <div className="contas-vazio">
          <div className="contas-vazio-simbolo" aria-hidden="true">
            +
          </div>
          <h2>Comece cadastrando uma conta</h2>
          <p>
            Adicione sua conta corrente, poupança ou dinheiro em espécie para
            vincular suas próximas transações.
          </p>
          <button
            type="button"
            className="contas-botao-principal"
            onClick={() => setModalAberto(true)}
          >
            Cadastrar primeira conta
          </button>
        </div>
      ) : (
        <div className="contas-grade">
          {contas.map((conta) => {
            const saldo = Number(
              conta.balance_cents ?? conta.initial_balance_cents ?? 0,
            );

            return (
              <article className="contas-cartao" key={conta.id}>
                <div className="contas-cartao-topo">
                  <div className="contas-icone" aria-hidden="true">
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.7"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <rect x="3" y="5" width="18" height="14" rx="2" />
                      <path d="M3 10h18M7 15h3" />
                    </svg>
                  </div>
                  <span className="contas-tipo">{nomeTipo(conta.kind)}</span>
                </div>

                <h3>{conta.name}</h3>
                <span className="contas-rotulo-saldo">Saldo informado pela API</span>
                <strong className="contas-saldo">{dinheiro(saldo)}</strong>
                <div className="contas-cartao-rodape">
                  <span>Finapp</span>
                  <span>•••• {conta.id.slice(-4)}</span>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {modalAberto && (
        <div
          className="contas-modal-fundo"
          onMouseDown={(evento) => {
            if (evento.target === evento.currentTarget && !salvando) {
              setModalAberto(false);
            }
          }}
        >
          <section
            className="contas-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="contas-modal-titulo"
          >
            <header className="contas-modal-cabecalho">
              <div>
                <span className="contas-sobretitulo">NOVA CONTA</span>
                <h2 id="contas-modal-titulo">Adicionar conta</h2>
                <p>Informe os dados iniciais da sua conta.</p>
              </div>

              <button
                type="button"
                className="contas-fechar"
                aria-label="Fechar"
                disabled={salvando}
                onClick={() => setModalAberto(false)}
              >
                ×
              </button>
            </header>

            {erro && (
              <div className="contas-alerta contas-alerta-erro" role="alert">
                {erro}
              </div>
            )}

            <form className="contas-formulario" onSubmit={criarConta}>
              <label>
                Nome da conta
                <input
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  placeholder="Ex.: Minha conta principal"
                  maxLength={100}
                  required
                />
              </label>

              <label>
                Tipo de conta
                <select
                  value={tipo}
                  onChange={(e) => setTipo(e.target.value)}
                >
                  <option value="checking">Conta corrente</option>
                  <option value="savings">Poupança</option>
                  <option value="cash">Dinheiro em espécie</option>
                  <option value="investment">Investimentos</option>
                </select>
              </label>

              <label>
                Saldo inicial (R$)
                <input
                  value={saldoInicial}
                  onChange={(e) => setSaldoInicial(e.target.value)}
                  inputMode="decimal"
                  placeholder="0,00"
                  required
                />
                <small>
                  Informe o saldo que você já possui nessa conta.
                </small>
              </label>

              <div className="contas-acoes-form">
                <button
                  type="button"
                  className="contas-botao-secundario"
                  disabled={salvando}
                  onClick={() => setModalAberto(false)}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="contas-botao-principal"
                  disabled={salvando}
                >
                  {salvando ? "Salvando..." : "Salvar conta"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </section>
  );
}