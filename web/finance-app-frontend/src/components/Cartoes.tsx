
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { apiRequest } from "../services/api";
import "./Cartoes.css";

type Cartao = {
  id: string;
  name: string;
  limit_cents: number;
  closing_day: number;
  due_day: number;
};

type CartoesProps = {
  token: string;
};

function formatarDinheiro(centavos: number): string {
  return (centavos / 100).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function converterParaCentavos(valor: string): number {
  const numero = Number(valor);
  return Math.round(numero * 100);
}

export default function Cartoes({ token }: CartoesProps) {
  const [cartoes, setCartoes] = useState<Cartao[]>([]);
  const [nome, setNome] = useState("");
  const [limite, setLimite] = useState("");
  const [fechamento, setFechamento] = useState("10");
  const [vencimento, setVencimento] = useState("17");

  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");
  const [mensagem, setMensagem] = useState("");
  const [fatura, setFatura] = useState<unknown>(null);
  const [cartaoFatura, setCartaoFatura] = useState("");

  const carregarCartoes = useCallback(async () => {
    setCarregando(true);
    setErro("");

    try {
      const dados = await apiRequest<Cartao[]>("/v1/cards", { token });
      setCartoes(dados);
    } catch (error) {
      setErro(
        error instanceof Error
          ? error.message
          : "Não foi possível carregar os cartões.",
      );
    } finally {
      setCarregando(false);
    }
  }, [token]);

  useEffect(() => {
    void carregarCartoes();
  }, [carregarCartoes]);

  async function cadastrarCartao(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErro("");
    setMensagem("");
    setFatura(null);

    const limiteCentavos = converterParaCentavos(limite);
    const diaFechamento = Number(fechamento);
    const diaVencimento = Number(vencimento);

    if (!nome.trim()) {
      setErro("Informe o nome do cartão.");
      return;
    }

    if (!Number.isFinite(limiteCentavos) || limiteCentavos < 0) {
      setErro("Informe um limite válido.");
      return;
    }

    if (
      !Number.isInteger(diaFechamento) ||
      diaFechamento < 1 ||
      diaFechamento > 31 ||
      !Number.isInteger(diaVencimento) ||
      diaVencimento < 1 ||
      diaVencimento > 31
    ) {
      setErro("Os dias de fechamento e vencimento devem estar entre 1 e 31.");
      return;
    }

    setSalvando(true);

    try {
      await apiRequest<Cartao>("/v1/cards", {
        method: "POST",
        token,
        body: JSON.stringify({
          name: nome.trim(),
          limit_cents: limiteCentavos,
          closing_day: diaFechamento,
          due_day: diaVencimento,
        }),
      });

      setNome("");
      setLimite("");
      setFechamento("10");
      setVencimento("17");
      setMensagem("Cartão cadastrado com sucesso.");

      await carregarCartoes();
    } catch (error) {
      setErro(
        error instanceof Error
          ? error.message
          : "Não foi possível cadastrar o cartão.",
      );
    } finally {
      setSalvando(false);
    }
  }

  async function consultarFatura(cartao: Cartao) {
    setErro("");
    setMensagem("");
    setFatura(null);
    setCartaoFatura(cartao.id);

    try {
      const dados = await apiRequest<unknown>(
        `/v1/cards/${encodeURIComponent(cartao.id)}/invoice`,
        { token },
      );

      setFatura(dados);
    } catch (error) {
      setErro(
        error instanceof Error
          ? error.message
          : "Não foi possível consultar a fatura.",
      );
    }
  }

  return (
    <section className="cartoes-pagina">
      <header className="cartoes-cabecalho">
        <div>
          <span className="cartoes-etiqueta">FINAPP / CARTEIRA</span>
          <h1>Meus cartões</h1>
          <p>Organize seus cartões e acompanhe suas faturas.</p>
        </div>

        <button
          className="cartoes-botao-secundario"
          type="button"
          onClick={() => void carregarCartoes()}
          disabled={carregando}
        >
          Atualizar cartões
        </button>
      </header>

      <div className="cartoes-resumo">
        <div className="cartoes-resumo-item">
          <span>Cartões cadastrados</span>
          <strong>{cartoes.length}</strong>
        </div>

        <div className="cartoes-resumo-item">
          <span>Limite total cadastrado</span>
          <strong>
            {formatarDinheiro(
              cartoes.reduce(
                (total, cartao) => total + cartao.limit_cents,
                0,
              ),
            )}
          </strong>
        </div>
      </div>

      <div className="cartoes-grade">
        <section className="cartoes-painel">
          <div className="cartoes-titulo-painel">
            <div>
              <h2>Seus cartões</h2>
              <p>Dados salvos na sua conta.</p>
            </div>
          </div>

          {carregando ? (
            <p className="cartoes-aviso">Carregando cartões...</p>
          ) : cartoes.length === 0 ? (
            <div className="cartoes-vazio">
              <span className="cartoes-icone">＋</span>
              <strong>Nenhum cartão por aqui</strong>
              <p>Cadastre seu primeiro cartão usando o formulário.</p>
            </div>
          ) : (
            <div className="cartoes-lista">
              {cartoes.map((cartao) => (
                <article className="cartao-item" key={cartao.id}>
                  <div className="cartao-visual">
                    <div className="cartao-visual-topo">
                      <span>FINAPP</span>
                      <span className="cartao-chip" aria-hidden="true" />
                    </div>

                    <strong>{cartao.name}</strong>

                    <div className="cartao-visual-rodape">
                      <span>Limite cadastrado</span>
                      <strong>{formatarDinheiro(cartao.limit_cents)}</strong>
                    </div>
                  </div>

                  <div className="cartao-detalhes">
                    <div>
                      <span>Fechamento</span>
                      <strong>Dia {cartao.closing_day}</strong>
                    </div>

                    <div>
                      <span>Vencimento</span>
                      <strong>Dia {cartao.due_day}</strong>
                    </div>
                  </div>

                  <button
                    className="cartoes-botao-principal"
                    type="button"
                    onClick={() => void consultarFatura(cartao)}
                    disabled={cartaoFatura === cartao.id}
                  >
                    {cartaoFatura === cartao.id
                      ? "Consultando..."
                      : "Consultar fatura"}
                  </button>
                </article>
              ))}
            </div>
          )}
        </section>

        <section className="cartoes-painel">
          <div className="cartoes-titulo-painel">
            <div>
              <h2>Adicionar cartão</h2>
              <p>Preencha os dados do cartão.</p>
            </div>
          </div>

          <form className="cartoes-formulario" onSubmit={cadastrarCartao}>
            <label>
              Nome do cartão
              <input
                value={nome}
                onChange={(event) => setNome(event.target.value)}
                placeholder="Ex.: Nubank, Itaú..."
                maxLength={100}
                required
              />
            </label>

            <label>
              Limite (R$)
              <input
                type="number"
                value={limite}
                onChange={(event) => setLimite(event.target.value)}
                placeholder="1500,00"
                min="0"
                step="0.01"
                required
              />
            </label>

            <div className="cartoes-campos-duplos">
              <label>
                Fechamento
                <select
                  value={fechamento}
                  onChange={(event) => setFechamento(event.target.value)}
                >
                  {Array.from({ length: 31 }, (_, i) => i + 1).map((dia) => (
                    <option key={dia} value={dia}>
                      Dia {dia}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Vencimento
                <select
                  value={vencimento}
                  onChange={(event) => setVencimento(event.target.value)}
                >
                  {Array.from({ length: 31 }, (_, i) => i + 1).map((dia) => (
                    <option key={dia} value={dia}>
                      Dia {dia}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <button
              className="cartoes-botao-principal"
              type="submit"
              disabled={salvando}
            >
              {salvando ? "Salvando..." : "Cadastrar cartão"}
            </button>

            <p className="cartoes-nota">
              O cadastro será enviado à API do Finapp. Os dados só aparecerão
              como salvos se a API confirmar a operação.
            </p>
          </form>
        </section>
      </div>

      {erro && (
        <div className="cartoes-mensagem cartoes-mensagem-erro" role="alert">
          {erro}
        </div>
      )}

      {mensagem && (
        <div className="cartoes-mensagem cartoes-mensagem-sucesso" role="status">
          {mensagem}
        </div>
      )}

      {fatura !== null && (
        <section className="cartoes-painel cartoes-painel-fatura">
          <div className="cartoes-titulo-painel">
            <div>
              <h2>Fatura do cartão</h2>
              <p>
                {cartoes.find((cartao) => cartao.id === cartaoFatura)?.name}
              </p>
            </div>

            <button
              className="cartoes-botao-secundario"
              type="button"
              onClick={() => {
                setFatura(null);
                setCartaoFatura("");
              }}
            >
              Fechar
            </button>
          </div>

          <pre className="cartoes-fatura-dados">
            {JSON.stringify(fatura, null, 2)}
          </pre>
        </section>
      )}
    </section>
  );
}
