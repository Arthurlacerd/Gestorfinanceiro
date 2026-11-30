// Início (dashboard), do mais importante para o resto:
//   saudação → resumo principal (Disponível) → indicadores do mês → progresso (orçamento, Jornada, metas)
//   → movimentações recentes → análises (para onde foi o dinheiro, categorias).
// Tudo vem dos dados reais (data/consultas.js › painel e a Jornada); nada é calculado de novo aqui além de agrupar
// para exibir. Os campos marcados com data-campo são os mesmos de antes (testes e leitores de tela dependem deles).
import { h } from "./dom.js";
import { icone } from "./icones.js";
import { cartao, seletorMes, valor, moeda, moedaSinal, selo, barra, fraseSituacao, iconeCategoria, nomeCategoria, botao, link, vazio, aviso, formatarPercentual } from "./componentes.js";
import { anel, segmentos } from "./graficos.js";
import { painel } from "../data/consultas.js";
import { situacao as situacaoBackup } from "../data/backup.js";
import { rotuloMes, mesmoMes, nomeMes, dataBR, diaMesBR } from "../nucleo/datas.js";
import { abrirFormulario } from "./lancamentos.js";
import { cartaoInicio as cartaoJornada, emblema, pf } from "./jornada.js";
import { avaliar as avaliarJornada } from "../data/jornada.js";

function saudacao(agora = new Date()) {
  const hora = agora.getHours();
  return hora >= 5 && hora < 12 ? "Bom dia" : hora >= 12 && hora < 18 ? "Boa tarde" : "Boa noite";
}

function lembreteBackup(sb, cfg) {
  if (!sb.temDados || !cfg.lembreteBackupDias) return null;
  if (sb.ultimoBackupEm && sb.dias <= cfg.lembreteBackupDias) return null;
  return aviso({ tipo: "atencao", titulo: sb.ultimoBackupEm ? `Seu último backup tem ${sb.dias} dias` : "Você ainda não exportou nenhum backup",
    texto: "Os dados ficam só neste aparelho. Guarde um arquivo de backup fora dele.", acoes: link({ rotulo: "Fazer backup", href: "#/configuracoes/backup", pequeno: true, estilo: "primario", acao: "ir-backup" }) });
}

/** Saudação, mês em foco e a patente da Jornada (atalho). */
function cabecalhoInicio(ctx, estado) {
  const titulo = mesmoMes(ctx.mes, ctx.mesAtual) ? `Seu resumo de ${nomeMes(ctx.mes.mes).toLowerCase()}` : `Resumo de ${rotuloMes(ctx.mes)}`;
  return h("header", { class: "inicio-cabecalho" },
    h("div", { class: "inicio-topo" },
      seletorMes({ mes: ctx.mes, mesAtual: ctx.mesAtual, diaInicio: ctx.cfg.diaInicioMes, aoMudar: ctx.irParaMes }),
      estado ? h("a", { href: "#/jornada", class: "inicio-avatar", dataset: { acao: "avatar-jornada" }, "aria-label": `Jornada Financeira: patente ${estado.patente.atual.sigla}, ${estado.patente.atual.nome}, ${pf(estado.pontos)}` },
        emblema(estado.patente.atual, { tamanho: "pequeno" })) : null),
    h("p", { class: "inicio-saudacao" }, `${saudacao()} 👋`),
    h("h1", { class: "inicio-titulo" }, titulo));
}

/** O número que a tela lidera: quanto está livre para gastar, e de onde ele vem. */
function hero(pos, ctx) {
  const linha = (rotulo, c, campo, dica = null) => h("div", { class: "hero-linha" },
    h("dt", null, rotulo, dica ? h("small", null, dica) : null),
    h("dd", { dataset: { campo } }, c ? "−" + moeda(c) : moeda(0)));
  return h("section", { class: "hero", "aria-label": "Posição de hoje" },
    h("div", { class: "hero-topo" }, h("span", { class: "hero-rotulo" }, "Disponível para gastar"), h("span", { class: "hero-data" }, `hoje, ${dataBR(ctx.hoje).slice(0, 5)}`)),
    h("div", { class: ["hero-valor", pos.disponivel < 0 && "hero-valor-negativo"], dataset: { campo: "disponivel" } }, moeda(pos.disponivel)),
    h("dl", { class: "hero-detalhes" },
      h("div", { class: "hero-linha hero-saldo" }, h("dt", null, "Saldo atual"), h("dd", { dataset: { campo: "saldo-atual" }, class: pos.saldoAtual < 0 ? "hero-negativo" : null }, moeda(pos.saldoAtual))),
      linha("Reservado em metas", pos.reservado, "reservado"),
      linha(`A gastar no orçamento de ${nomeMes(ctx.mesAtual.mes)}`, pos.restanteOrcamento, "comprometido-orcamento"),
      pos.despesasAgendadas ? linha("Despesas agendadas", pos.despesasAgendadas, "agendadas", "lançadas com data futura") : null),
    pos.disponivel < 0 ? h("p", { class: "hero-alerta", role: "status" }, icone("alerta", { tamanho: 16 }), `O planejamento e as reservas passam o saldo em ${moeda(-pos.disponivel)}.`) : null);
}

/** Indicadores rápidos do mês em foco. */
function indicadores(p) {
  const t = p.totais;
  const tile = (classe, ic, rotulo, conteudo, extra = null) => h("div", { class: ["kpi", classe] },
    h("span", { class: "kpi-icone", "aria-hidden": "true" }, icone(ic, { tamanho: 18 })),
    h("span", { class: "kpi-rotulo" }, rotulo), conteudo, extra);
  return h("section", { class: "kpis", "aria-label": `Resumo de ${rotuloMes(p.mes)}` },
    tile("kpi-receitas", "receitas", "Receitas do mês", valor(t.receitasRecebidas, { classe: "kpi-valor", tom: "positivo", campo: "receitas-mes" }),
      t.receitasPrevistas ? h("small", { class: "kpi-extra" }, `+ ${moeda(t.receitasPrevistas)} a receber`) : null),
    tile("kpi-despesas", "despesas", "Despesas do mês", valor(t.despesas, { classe: "kpi-valor", campo: "despesas-mes" })),
    tile("kpi-saldo", "relatorios", "Saldo do mês", h("span", { class: ["kpi-valor", "valor", t.saldo < 0 ? "valor-negativo" : t.saldo > 0 ? "valor-positivo" : ""], dataset: { campo: "saldo-mes" } }, moeda(t.saldo))));
}

function cartaoOrcamento(p) {
  const tt = p.resumo.totais;
  if (!tt.planejado) {
    return cartao({ titulo: "Orçamento do mês", classe: "cartao-orcamento-inicio" }, vazio({ icone: "orcamento", titulo: `Nenhum orçamento em ${rotuloMes(p.mes)}`, texto: "Defina quanto pretende gastar em cada categoria para comparar planejado × realizado.", acao: link({ rotulo: "Definir orçamento", href: "#/orcamento", estilo: "primario", pequeno: true, acao: "definir-orcamento" }) }));
  }
  const numero = (rotulo, conteudo, campo, classe = "") => h("div", { class: ["numero", classe] }, h("span", { class: "numero-rotulo" }, rotulo), h("span", { class: "numero-valor valor", dataset: { campo } }, conteudo));
  return cartao({ titulo: "Orçamento do mês", subtitulo: rotuloMes(p.mes), classe: "cartao-orcamento-inicio", acao: link({ rotulo: "Ajustar", href: "#/orcamento", estilo: "fantasma", pequeno: true }) },
    h("div", { class: "orcamento-resumo", dataset: { bloco: "orcamento" } },
      anel({ percentual: tt.percentualUtilizado, nivel: tt.nivel, valor: formatarPercentual(tt.percentualUtilizado), legenda: "utilizado", rotulo: "Orçamento utilizado", campo: "utilizado" }),
      h("div", { class: "orcamento-numeros" },
        numero("Planejado", moeda(tt.planejado), "planejado"),
        numero("Realizado", moeda(tt.realizado), "realizado"),
        numero("Diferença", moedaSinal(tt.diferenca), "diferenca", tt.diferenca < 0 ? "numero-negativo" : ""),
        h("div", { class: "orcamento-selo" }, selo(tt.nivel)))),
    tt.foraDoOrcamento ? h("p", { class: "nota" }, icone("info", { tamanho: 16 }), `Inclui ${moeda(tt.foraDoOrcamento)} gastos em categorias sem orçamento.`) : null);
}

function cartaoMetas(p) {
  const ativas = p.metas.filter((m) => m.status === "ativa").slice(0, 3);
  if (!ativas.length) return null;
  return cartao({ titulo: "Metas", classe: "cartao-metas-inicio", acao: link({ rotulo: "Ver todas", href: "#/metas", estilo: "fantasma", pequeno: true }) },
    h("ul", { class: "lista-metas-resumo" }, ativas.map((m) => h("li", { class: "meta-resumo", dataset: { metaId: m.id } },
      anel({ percentual: m.progresso.percentual, nivel: m.progresso.atingida ? "dentro" : "meta", valor: formatarPercentual(m.progresso.percentual), rotulo: `Progresso da meta ${m.nome}`, tamanho: "mini" }),
      h("div", { class: "meta-resumo-textos" },
        h("span", { class: "linha-nome" }, m.nome),
        h("span", { class: "linha-valores" }, h("strong", null, moeda(m.valorAtual)), h("span", { class: "texto-suave" }, " / " + moeda(m.valorObjetivo))),
        h("small", { class: "texto-suave" }, m.progresso.atingida ? "Meta atingida 🎉" : m.progresso.porMes ? `guardar ${moeda(m.progresso.porMes)}/mês` : `faltam ${moeda(m.progresso.restante)}`))))));
}

/** Data curta e humana: Hoje, Ontem ou dd/mm. */
function quando(data, hoje) {
  if (data === hoje) return "Hoje";
  const d = new Date(`${hoje}T12:00:00`); d.setDate(d.getDate() - 1);
  const ontem = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  return data === ontem ? "Ontem" : diaMesBR(data);
}

/** As últimas movimentações do mês em foco (receitas e despesas juntas). */
function cartaoMovimentacoes(p, ctx) {
  const cats = new Map(p.categorias.map((c) => [c.id, c]));
  const itens = [...p.receitas.map((x) => ({ x, natureza: "receita" })), ...p.despesas.map((x) => ({ x, natureza: "despesa" }))]
    .sort((a, b) => (a.x.data < b.x.data ? 1 : a.x.data > b.x.data ? -1 : b.x.id - a.x.id)).slice(0, 5);
  if (!itens.length) return null;
  const abrir = (natureza, reg) => async () => { const r = await abrirFormulario(natureza, ctx, reg); if (r) ctx.recarregar(); };
  return cartao({ titulo: "Movimentações recentes", subtitulo: rotuloMes(p.mes), classe: "cartao-movimentacoes", acao: link({ rotulo: "Ver todas", href: "#/despesas", estilo: "fantasma", pequeno: true, acao: "ver-movimentos" }) },
    h("ul", { class: "lista lista-movimentos" }, itens.map(({ x, natureza }) => {
      const c = cats.get(x.categoriaId), receita = natureza === "receita";
      return h("li", null, h("button", { type: "button", class: "item-lancamento", dataset: { natureza, id: x.id, acao: "editar-recente" }, onClick: abrir(natureza, x) },
        iconeCategoria(c),
        h("span", { class: "item-textos" }, h("strong", null, x.descricao), h("small", null, `${nomeCategoria(c)} · ${quando(x.data, ctx.hoje)}${receita && x.tipo === "prevista" ? " · prevista" : ""}`)),
        h("span", { class: ["item-valor", receita ? (x.tipo === "prevista" ? "valor-previsto" : "valor-positivo") : "valor-saida"] }, (receita ? "+" : "−") + moeda(x.valor))));
    })));
}

/** Para onde foi o dinheiro: despesas do mês por categoria. */
function cartaoDistribuicao(p) {
  if (!p.despesas.length) return null;
  const cats = new Map(p.categorias.map((c) => [c.id, c]));
  const porCategoria = new Map();
  for (const d of p.despesas) porCategoria.set(d.categoriaId, (porCategoria.get(d.categoriaId) || 0) + d.valor);
  const itens = [...porCategoria].map(([id, v]) => { const c = cats.get(id); return { nome: nomeCategoria(c), icone: (c && c.icone) || "🏷️", valor: v }; });
  return cartao({ titulo: "Para onde foi o dinheiro", subtitulo: `Despesas de ${rotuloMes(p.mes)} por categoria`, classe: "cartao-distribuicao", acao: link({ rotulo: "Relatórios", href: "#/relatorios", estilo: "fantasma", pequeno: true }) },
    segmentos(itens));
}

export function linhaCategoria(l) {
  const valores = l.planejado ? [h("strong", null, moeda(l.gasto)), h("span", { class: "texto-suave" }, " / " + moeda(l.limite))] : [h("strong", null, moeda(l.gasto))];
  return h("li", { class: "linha-categoria", dataset: { categoriaId: l.categoriaId, nivel: l.nivel } },
    iconeCategoria(l.categoria),
    h("div", { class: "linha-corpo" },
      h("div", { class: "linha-topo" }, h("span", { class: "linha-nome" }, nomeCategoria(l.categoria)), h("span", { class: "linha-valores" }, valores)),
      l.planejado ? h("div", { class: "linha-barra" }, barra({ percentual: l.percentualUso, nivel: l.nivel, rotulo: `${nomeCategoria(l.categoria)}: orçamento utilizado` }), h("span", { class: "linha-pct" }, formatarPercentual(l.percentualUso))) : null,
      h("div", { class: "linha-rodape" }, selo(l.nivel), h("span", { class: ["linha-frase", l.situacao === "excedido" && "valor-negativo"], dataset: { campo: "frase" } }, fraseSituacao(l)))));
}

function cartaoCategorias(p) {
  if (!p.resumo.linhas.length) return null;
  return cartao({ titulo: "Categorias", subtitulo: "Planejado × realizado no mês", classe: "cartao-categorias" }, h("ul", { class: "lista-categorias" }, p.resumo.linhas.map(linhaCategoria)));
}

export async function render(ctx) {
  const [p, sb, jornada] = await Promise.all([painel(ctx.mes, ctx.cfg, ctx.hoje), situacaoBackup(),
    avaliarJornada().catch((e) => { console.warn("Jornada indisponível no Início", e); return null; })]); // a Jornada nunca impede o Início
  const estado = jornada && jornada.estado ? jornada.estado : null;
  const nova = (natureza) => async () => { const r = await abrirFormulario(natureza, ctx, null); if (r) ctx.recarregar(); };
  const primeiroUso = !p.temLancamentos && !p.resumo.totais.planejado;
  return h("div", { class: "tela tela-inicio" },
    cabecalhoInicio(ctx, estado),
    lembreteBackup(sb, ctx.cfg),
    primeiroUso ? aviso({ tipo: "info", titulo: "Bem-vindo ao FINANCEIRO.GESTÃO", texto: "Comece registrando suas receitas do mês, depois defina o orçamento por categoria. Os dados ficam somente neste aparelho.", icone: "info" }) : null,
    hero(p.posicao, ctx),
    h("div", { class: "acoes-rapidas" },
      botao({ rotulo: "Despesa", icone: "mais", acao: "nova-despesa", aoClicar: nova("despesa"), classe: "botao-despesa" }),
      botao({ rotulo: "Receita", icone: "mais", acao: "nova-receita", estilo: "secundario", aoClicar: nova("receita") })),
    indicadores(p),
    h("div", { class: "inicio-grade" },
      h("div", { class: "inicio-coluna" }, cartaoOrcamento(p), cartaoMovimentacoes(p, ctx)),
      h("div", { class: "inicio-coluna" }, estado ? cartaoJornada(estado) : null, cartaoMetas(p), cartaoDistribuicao(p))),
    cartaoCategorias(p));
}
