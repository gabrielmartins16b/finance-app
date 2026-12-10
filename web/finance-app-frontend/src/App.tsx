
import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "./lib/supabase";
import { apiRequest } from "./services/api";
import Cartoes from "./components/Cartoes";
import Transacoes from "./components/Transacoes";
import Contas from "./components/Contas";
import Categorias from "./components/Categorias";
import "./App.css";

type CategoriaResumo = {
  id: string;
  name: string;
  total_cents: number;
};

type ResumoFinanceiro = {
  month: string;
  income_cents: number;
  expense_cents: number;
  balance_cents: number;
  by_category: CategoriaResumo[];
};

type Transacao = {
  id: string;
  type: string;
  amount_cents: number;
  date: string;
  description: string;
  category_name?: string | null;
};

const formatarDinheiro = (centavos: number) =>
  new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(centavos / 100);

const obterMesAtual = () => {
  const hoje = new Date();
  return `${hoje.getFullYear()}-${String(
    hoje.getMonth() + 1,
  ).padStart(2, "0")}`;
};

const formatarMes = (mes: string) => {
  const [ano, numeroMes] = mes.split("-").map(Number);

  return new Intl.DateTimeFormat("pt-BR", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(ano, numeroMes - 1, 1)));
};

const formatarData = (data: string) => {
  const [ano, mes, dia] = data.slice(0, 10).split("-").map(Number);

  if (!ano || !mes || !dia) return data;

  return new Intl.DateTimeFormat("pt-BR").format(
    new Date(ano, mes - 1, dia),
  );
};

function App() {
  const [sessao, setSessao] = useState<Session | null>(null);
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [modoCadastro, setModoCadastro] = useState(false);
  const [confirmarSenha, setConfirmarSenha] = useState("");
  const [mes, setMes] = useState(obterMesAtual());
  const [resumo, setResumo] = useState<ResumoFinanceiro | null>(null);
  const [transacoes, setTransacoes] = useState<Transacao[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [carregandoDados, setCarregandoDados] = useState(false);
  const [mensagem, setMensagem] = useState("");
  const [erroDados, setErroDados] = useState("");
  const [menuAtivo, setMenuAtivo] = useState("Início");
  const [menuMobileAberto, setMenuMobileAberto] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data, error }) => {
      if (error) setMensagem("Não foi possível verificar sua sessão.");
      setSessao(data.session);
      setCarregando(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_evento, novaSessao) => {
      setSessao(novaSessao);
      setMensagem("");
    });

    return () => subscription.unsubscribe();
  }, []);

  const carregarDados = useCallback(async () => {
    if (!sessao?.access_token) return;

    setCarregandoDados(true);
    setErroDados("");

    try {
      const [dadosResumo, dadosTransacoes] = await Promise.all([
        apiRequest<ResumoFinanceiro>(
          `/v1/summary?month=${mes}`,
          { token: sessao.access_token },
        ),
        apiRequest<Transacao[]>(
          `/v1/transactions?limit=5&offset=0`,
          { token: sessao.access_token },
        ),
      ]);

      setResumo(dadosResumo);

      const lista = Array.isArray(dadosTransacoes)
        ? dadosTransacoes
        : [];

      setTransacoes(
        [...lista]
          .sort((a, b) => b.date.localeCompare(a.date))
          .slice(0, 5),
      );
    } catch (erro) {
      setErroDados(
        erro instanceof Error
          ? erro.message
          : "Não foi possível carregar seus dados.",
      );
    } finally {
      setCarregandoDados(false);
    }
  }, [sessao, mes]);

  useEffect(() => {
    if (sessao) {
      carregarDados();
    } else {
      setResumo(null);
      setTransacoes([]);
    }
  }, [sessao, carregarDados]);

  async function entrar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setMensagem("");
    setCarregando(true);

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password: senha,
    });

    if (error) {
      setMensagem("Não foi possível entrar. Confira seu e-mail e sua senha.");
    }

    setCarregando(false);
  }

  async function cadastrar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setMensagem("");

    if (senha !== confirmarSenha) {
      setMensagem("As senhas não coincidem.");
      return;
    }

    setCarregando(true);

    try {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password: senha,
      });

      if (error) {
        setMensagem(
          "Não foi possível criar a conta. " +
            "Confira os dados e tente novamente.",
        );
        return;
      }

      if (data.session) {
        setMensagem("Conta criada com sucesso!");
      } else {
        setMensagem(
          "Cadastro iniciado! Verifique seu e-mail para confirmar a conta, se solicitado.",
        );
      }
    } catch {
      setMensagem("Ocorreu um erro ao criar sua conta. Tente novamente.");
    } finally {
      setCarregando(false);
    }
  }


  async function sair() {
    const { error } = await supabase.auth.signOut();

    if (error) {
      setMensagem("Não foi possível encerrar a sessão.");
    }
  }

  if (carregando) {
    return (
      <main className="estado-inicial">
        <span className="marca-ponto" />
        <p>Preparando seu espaço financeiro...</p>
      </main>
    );
  }

  if (!sessao) {
    return (
      <main className="login-pagina">
        <section className="login-painel">
          <a className="marca" href="#" aria-label="Finapp início">
            <span className="marca-simbolo">f.</span>
            <span>finapp</span>
          </a>
          
          <div className="login-texto">
            <span className="sobretitulo">SUAS FINANÇAS, COM CLAREZA</span>

            <h1>
              {modoCadastro
                ? "Crie sua conta."
                : "Bom ter você por aqui."}
            </h1>

            <p>
              {modoCadastro
                ? "Comece a organizar sua vida financeira com o Finapp."
                : "Entre para acompanhar sua vida financeira."}
            </p>
          </div>

          <form
            className="login-formulario"
            onSubmit={modoCadastro ? cadastrar : entrar}
          >
            <label htmlFor="email">E-mail</label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="voce@exemplo.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />

            <label htmlFor="senha">Senha</label>
            <input
              id="senha"
              type="password"
              autoComplete={modoCadastro ? "new-password" : "current-password"}
              placeholder={modoCadastro ? "Crie uma senha" : "Sua senha"}
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              required
            />

            {modoCadastro && (
              <>
                <label htmlFor="confirmarSenha">Confirmar senha</label>
                <input
                  id="confirmarSenha"
                  type="password"
                  autoComplete="new-password"
                  placeholder="Digite a senha novamente"
                  value={confirmarSenha}
                  onChange={(e) => setConfirmarSenha(e.target.value)}
                  required
                />
              </>
            )}

            {mensagem && (
              <p className="login-mensagem" role="status">
                {mensagem}
              </p>
            )}

            <button
              type="submit"
              className="botao-primario login-botao"
              disabled={carregando}
            >
              {carregando
                ? "Aguarde..."
                : modoCadastro
                  ? "Criar minha conta"
                  : "Entrar na minha conta"}
            </button>
           
            <button
              type="button"
              className="login-alternar"
              onClick={() => {
                setModoCadastro((atual) => !atual);
                setSenha("");
                setConfirmarSenha("");
                setMensagem("");
              }}
            >
              {modoCadastro
                ? "Já tem uma conta? Entrar"
                : "Ainda não tem conta? Criar conta"}
            </button>
          </form>

          <p className="login-rodape">
            Organização financeira, sem complicação.
          </p>
        </section>
      </main>
    );
  }

  const categorias = resumo?.by_category ?? [];
  const totalCategorias = categorias.reduce(
    (total, categoria) => total + categoria.total_cents,
    0,
  );

  const maiorCategoria = Math.max(
    1,
    ...categorias.map((categoria) => categoria.total_cents),
  );

  return (
    <div className="app-layout">
      {menuMobileAberto && (
        <button
          type="button"
          className="menu-overlay"
          aria-label="Fechar menu"
          onClick={() => setMenuMobileAberto(false)}
        />
      )}

      <aside
        className={`sidebar ${menuMobileAberto ? "sidebar-mobile-aberta" : ""}`}
      >
        <a className="marca marca-sidebar" href="#" aria-label="Finapp início">
          <span className="marca-simbolo">f.</span>
          <span>finapp</span>
        </a>

        
        <div className="menu-grupo">
          {[
            { nome: "Início", simbolo: "⌂" },
            { nome: "Transações", simbolo: "↔" },
            { nome: "Contas", simbolo: "▤" },
            { nome: "Categorias", simbolo: "◷" },
            { nome: "Planejamento", simbolo: "⌁" },
            { nome: "Cartões", simbolo: "▣" },
          ].map((item) => (
            <button
              key={item.nome}
              className={`menu-item ${
                menuAtivo === item.nome ? "menu-item-ativo" : ""
              }`}
              onClick={() => {
                setMenuAtivo(item.nome);
                setMenuMobileAberto(false);
              }}
            >
              <span className="menu-simbolo" aria-hidden="true">
                {item.simbolo}
              </span>
              {item.nome}
            </button>
          ))}
        </div>

        <div className="sidebar-rodape">
          <div className="conta-sidebar">
            <div className="conta-avatar">
              {(sessao.user.email?.[0] ?? "U").toUpperCase()}
            </div>

            <div className="conta-dados">
              <strong>Minha conta</strong>
              <span title={sessao.user.email ?? ""}>
                {sessao.user.email ?? "Usuário"}
              </span>
            </div>
          </div>

          <div className="sidebar-nota">
            <span className="nota-linha" />
            <p>Mais clareza para cuidar do seu dinheiro.</p>
          </div>

          <button
            className={`menu-item ${
              menuAtivo === "Configurações" ? "menu-item-ativo" : ""
            }`}
            onClick={() => {
              setMenuAtivo("Configurações");
              setMenuMobileAberto(false);
            }}
          >
            <span className="menu-simbolo" aria-hidden="true">⚙</span>
            Configurações
          </button>

          <button className="menu-item menu-sair" onClick={sair}>
            <span className="menu-simbolo" aria-hidden="true">↪</span>
            Sair da conta
          </button>
        </div>
      </aside>

      <main className="conteudo">
        <header className="topo">
          <button
            type="button"
            className="botao-menu-mobile"
            aria-label={menuMobileAberto ? "Fechar menu" : "Abrir menu"}
            aria-expanded={menuMobileAberto}
            onClick={() => setMenuMobileAberto((aberto) => !aberto)}
          >
            <span />
            <span />
            <span />
          </button>

          <div className="caminho">
            <span>Finanças</span>
            <span className="caminho-separador">/</span>
            <strong>{menuAtivo}</strong>
          </div>

          <div className="perfil">
            <span className="perfil-inicial">
              {(sessao.user.email?.[0] ?? "U").toUpperCase()}
            </span>
            <span className="perfil-email">
              {sessao.user.email ?? "Minha conta"}
            </span>
          </div>
        </header>

        {menuAtivo === "Cartões" ? (
          <Cartoes token={sessao.access_token} />
        ) : menuAtivo === "Transações" ? (
          <Transacoes
            token={sessao.access_token}
            onCreated={carregarDados}
          />
        ) : menuAtivo === "Contas" ? (
          <Contas
            token={sessao.access_token}
            onCreated={carregarDados}
          />
        ) : menuAtivo === "Categorias" ? (
          <Categorias token={sessao.access_token} />
        ) : menuAtivo !== "Início" ? (
          <section
            style={{
              padding: "28px",
              marginTop: "24px",
              background: "#fff",
              border: "1px solid #DFE6F1",
              borderRadius: "18px",
            }}
          >
            <span className="sobretitulo">FINAPP / SUA GESTÃO</span>
            <h1 style={{ marginTop: "10px" }}>{menuAtivo}</h1>
            <p style={{ color: "#596A83", lineHeight: 1.7 }}>
              Esta seção está sendo preparada. Suas funcionalidades serão
              conectadas às rotas disponíveis na API do Finapp.
            </p>
            <button
              className="botao-primario"
              onClick={() => setMenuAtivo("Início")}
            >
              Voltar ao início
            </button>
          </section>
        ) : (
          <>
        <section className="pagina-cabecalho">
          <div>
            <span className="sobretitulo">SEU ESPAÇO FINANCEIRO</span>
            <h1>Visão geral</h1>
            <p>Veja como seu dinheiro está se movimentando.</p>
          </div>

          <label className="seletor-periodo">
            <span>Período</span>
            <input
              type="month"
              value={mes}
              onChange={(e) => setMes(e.target.value)}
            />
          </label>
        </section>

        {erroDados && (
          <div className="aviso-erro" role="alert">
            <span>{erroDados}</span>
            <button onClick={carregarDados}>Tentar novamente</button>
          </div>
        )}

        {mensagem && <p className="mensagem-erro">{mensagem}</p>}

        <section className="saldo-secao" aria-label="Saldo do período">
          <div className="saldo-info">
            <span className="rotulo">Saldo do período</span>
            <h2>
              {carregandoDados && !resumo
                ? "Carregando..."
                : formatarDinheiro(resumo?.balance_cents ?? 0)}
            </h2>
            <span className="saldo-periodo">
              {formatarMes(mes)}
            </span>
          </div>
          <div className="saldo-detalhe">
            <span className="saldo-detalhe-ponto" />
            <span>Resumo financeiro</span>
          </div>
        </section>

        <section className="indicadores" aria-label="Indicadores financeiros">
          <article className="indicador">
            <div className="indicador-cabecalho">
              <span>Receitas</span>
              <span className="indicador-marca marca-receita" />
            </div>
            <strong className="valor-receita">
              {formatarDinheiro(resumo?.income_cents ?? 0)}
            </strong>
            <span className="indicador-legenda">Entradas no período</span>
          </article>

          <article className="indicador">
            <div className="indicador-cabecalho">
              <span>Despesas</span>
              <span className="indicador-marca marca-despesa" />
            </div>
            <strong className="valor-despesa">
              {formatarDinheiro(resumo?.expense_cents ?? 0)}
            </strong>
            <span className="indicador-legenda">Saídas no período</span>
          </article>
        </section>

        <section className="painel-grade">
          <article className="painel painel-categorias">
            <div className="painel-titulo">
              <div>
                <h3>Despesas por categoria</h3>
                <p>Onde seu dinheiro está sendo utilizado.</p>
              </div>
            </div>

            {carregandoDados && !resumo ? (
              <p className="texto-vazio">Carregando categorias...</p>
            ) : categorias.length === 0 ? (
              <div className="estado-vazio">
                <span className="vazio-traco" />
                <p>Ainda não há despesas por categoria neste período.</p>
                <span>Quando houver movimentações, elas aparecerão aqui.</span>
              </div>
            ) : (
              <div className="lista-categorias">
                {categorias
                  .filter((categoria) => categoria.total_cents > 0)
                  .slice()
                  .sort((a, b) => b.total_cents - a.total_cents)
                  .map((categoria) => (
                    <div className="categoria-linha" key={categoria.id}>
                      <div className="categoria-textos">
                        <span>{categoria.name}</span>
                        <strong>{formatarDinheiro(categoria.total_cents)}</strong>
                      </div>
                      <div
                        className="barra-fundo"
                        role="progressbar"
                        aria-label={categoria.name}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={Math.round(
                          (categoria.total_cents / maiorCategoria) * 100,
                        )}
                      >
                        <span
                          className="barra-valor"
                          style={{
                            width: `${
                              (categoria.total_cents / maiorCategoria) * 100
                            }%`,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                <div className="categorias-total">
                  <span>Total por categoria</span>
                  <strong>{formatarDinheiro(totalCategorias)}</strong>
                </div>
              </div>
            )}
          </article>

          <article className="painel painel-transacoes">
            <div className="painel-titulo">
              <div>
                <h3>Movimentações recentes</h3>
                <p>Suas últimas entradas e saídas.</p>
              </div>
              <button
                className="botao-texto"
                onClick={() => setMenuAtivo("Transações")}
              >
                Ver todas <span aria-hidden="true">→</span>
              </button>
            </div>

            {carregandoDados && transacoes.length === 0 ? (
              <p className="texto-vazio">Carregando movimentações...</p>
            ) : transacoes.length === 0 ? (
              <div className="estado-vazio">
                <span className="vazio-traco" />
                <p>Nenhuma movimentação encontrada.</p>
                <span>Suas transações aparecerão aqui quando forem registradas.</span>
              </div>
            ) : (
              <div className="tabela-transacoes">
                {transacoes.map((transacao) => {
                  const receita = transacao.type.toLowerCase() === "income";

                  return (
                    <div className="transacao-linha" key={transacao.id}>
                      <div className="transacao-data">
                        <strong>{transacao.description || "Movimentação"}</strong>
                        <span>
                          {transacao.category_name || formatarData(transacao.date)}
                        </span>
                      </div>
                      <strong
                        className={
                          receita ? "transacao-receita" : "transacao-despesa"
                        }
                      >
                        {receita ? "+" : "−"}
                        {formatarDinheiro(transacao.amount_cents)}
                      </strong>
                    </div>
                  );
                })}
              </div>
            )}
          </article>
        </section>

        <footer className="rodape">
          <span>Finapp</span>
          <span>Suas finanças no controle.</span>
        </footer>
          </>
        )}
      </main>
    </div>
  );
}

export default App;
