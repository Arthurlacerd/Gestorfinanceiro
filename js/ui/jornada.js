// 🏆 Jornada Financeira: visão geral (patente, PF, nível, meses a fechar, sequências, próximas conquistas), conquistas,
// diário (auditoria de cada concessão), perfil (títulos e maestrias) e Hall da Jornada (temporadas e ranking pessoal).
// Também o cartão do Início. A tela só LÊ: quem concede pontos é o motor (js/progressao) via js/data/jornada.js.
import { h } from "./dom.js";
import { icone } from "./icones.js";
import { cabecalho, cartao, botao, link, aviso, vazio, toast, confirmar, modal, mensagemDeErro, moeda, par, seletor, campo } from "./componentes.js";
import { anel } from "./graficos.js";
import * as Jornada from "../data/jornada.js";
import { ESCOPOS } from "../progressao/conquistas.js";
import { EVENTOS, ORIGENS, TIPOS_REGISTRO } from "../progressao/eventos.js";
import { PATENTES, patentePorSigla } from "../progressao/patentes.js";
import { RECOMPENSAS } from "../progressao/conquistas.js";
import { dataBR, dataHoraBR, rotuloMes, lerChaveMes } from "../nucleo/datas.js";

export const ABAS = [
  { id: "visao", rotulo: "Visão geral", curto: "Visão" },
  { id: "conquistas", rotulo: "Conquistas" },
  { id: "diario", rotulo: "Diário" },
  { id: "perfil", rotulo: "Perfil" },
  { id: "hall", rotulo: "Hall" },
];
const numero = new Intl.NumberFormat("pt-BR");
export const pf = (n) => `${numero.format(n)} PF`;
const plural = (n, um, varios) => `${numero.format(n)} ${n === 1 ? um : varios}`;

/** Emblema da patente (hexágono com a sigla). Decorativo: o nome da patente sempre aparece em texto ao lado. */
export function emblema(patente, { tamanho = "medio", classe = "" } = {}) {
  return h("span", { class: ["emblema", `emblema-${patente.ordem}`, `emblema-${tamanho}`, classe], "aria-hidden": "true", dataset: { sigla: patente.sigla } },
    h("span", { class: "emblema-sigla" }, patente.sigla));
}
/** Selo de raridade (texto + cor). */
export const raridade = (r, raridades) => h("span", { class: ["raridade", `raridade-${r}`] }, raridades[r] ? raridades[r].nome : r);

/** Barra de progresso da Jornada (mesma acessibilidade da barra do orçamento). */
export function barraJornada(percentual, rotulo, classe = "") {
  const p = Math.max(0, Math.min(100, percentual || 0));
  const fill = h("div", { class: "barra-preenchimento" });
  fill.style.setProperty("width", p + "%");
  return h("div", { class: ["barra", "barra-jornada", classe], role: "progressbar", "aria-valuemin": 0, "aria-valuemax": 100, "aria-valuenow": Math.round(p), "aria-label": rotulo }, fill);
}

function medida(formato, v) {
  if (v == null) return "—";
  if (formato === "moeda") return moeda(v);
  if (formato === "meses") return plural(v, "mês", "meses");
  if (formato === "semanas") return plural(v, "semana", "semanas");
  if (formato === "metas") return plural(v, "meta", "metas");
  return numero.format(v);
}
const progressoTexto = (formato, atual, alvo) => (formato === "moeda" ? `${moeda(Math.min(atual, alvo))} de ${moeda(alvo)}` : `${numero.format(Math.min(atual, alvo))} de ${medida(formato, alvo)}`);

/** Emblema da patente dentro de um anel com o progresso até a próxima patente (o "avatar" da Jornada). */
export function avatarPatente(patente, { tamanho = "avatar", emblemaTamanho = "pequeno", classe = "" } = {}) {
  const rotulo = patente.proxima ? `Patente ${patente.atual.sigla} · ${patente.atual.nome}: ${numero.format(patente.progresso)}% do caminho até ${patente.proxima.nome}` : `Patente ${patente.atual.sigla} · ${patente.atual.nome}: patente máxima`;
  return anel({ percentual: patente.proxima ? patente.progresso : 100, nivel: "jornada", tamanho, rotulo, valor: "", conteudo: emblema(patente.atual, { tamanho: emblemaTamanho, classe }) });
}

// ---------- cartão do Início ----------
/** Cartão compacto do Início: patente, PF, progresso e sequência. Clicar abre a Jornada. */
export function cartaoInicio(estado) {
  if (!estado) return null;
  const { patente, nivel, streaks, pendentes, titulos } = estado;
  const titulo = titulos.ativo ? titulos.lista.find((t) => t.id === titulos.ativo) : null;
  const linhaFim = [
    patente.proxima ? `Faltam ${pf(patente.faltam)} para ${patente.proxima.nome}` : "Patente máxima da temporada",
    `Nível ${nivel.nivel}`,
    streaks.semanas.atual ? `🔥 ${plural(streaks.semanas.atual, "semana", "semanas")}` : null,
  ].filter(Boolean).join(" · ");
  return h("a", { href: "#/jornada", class: "cartao cartao-jornada", dataset: { acao: "abrir-jornada" }, "aria-label": `Jornada Financeira: patente ${patente.atual.sigla}, ${patente.atual.nome}, ${pf(estado.pontos)}. Abrir a Jornada.` },
    avatarPatente(patente),
    h("span", { class: "cartao-jornada-textos" },
      h("span", { class: "cartao-jornada-rotulo" }, `🏆 Jornada · Temporada ${estado.temporada.ano}`, titulo ? h("span", { class: "titulo-exibido" }, titulo.nome) : null),
      h("span", { class: "cartao-jornada-principal" }, h("strong", null, patente.atual.nome), h("span", { class: "cartao-jornada-pf", dataset: { campo: "jornada-pf" } }, pf(estado.pontos))),
      h("small", { class: "cartao-jornada-rodape" }, linhaFim),
      pendentes.length ? h("small", { class: "cartao-jornada-pendente" }, `${plural(pendentes.length, "mês aguarda", "meses aguardam")} fechamento`) : null),
    icone("direita", { tamanho: 18, classe: "cartao-jornada-seta" }));
}

// ---------- visão geral ----------
function hero(e) {
  const { patente, nivel, titulos, temporada } = e;
  const titulo = titulos.ativo ? titulos.lista.find((t) => t.id === titulos.ativo) : null;
  return h("section", { class: "jornada-hero", "aria-label": "Seu progresso nesta temporada" },
    h("div", { class: "jornada-hero-topo" },
      h("span", null, `Temporada ${temporada.ano}`),
      h("span", null, temporada.diasRestantes > 0 ? `${plural(temporada.diasRestantes, "dia restante", "dias restantes")}` : "Último dia")),
    h("div", { class: "jornada-hero-perfil" },
      avatarPatente(patente, { tamanho: "grande", emblemaTamanho: "grande", classe: "jornada-anima" }),
      h("span", { class: "jornada-hero-rotulo" }, `Patente ${patente.atual.sigla} · fase ${patente.atual.fase.toLowerCase()}`),
      h("strong", { class: "jornada-hero-nome", dataset: { campo: "patente" } }, patente.atual.nome),
      titulo ? h("span", { class: "titulo-exibido" }, titulo.nome) : null),
    h("div", { class: "jornada-hero-numeros" },
      h("div", { class: "jornada-hero-num" }, h("strong", { dataset: { campo: "pf" } }, numero.format(e.pontos)), h("span", null, "PF na temporada")),
      h("div", { class: "jornada-hero-num" }, h("strong", { dataset: { campo: "nivel" } }, `Nível ${nivel.nivel}`), h("span", null, `${numero.format(nivel.noNivel)} de ${numero.format(nivel.proximo - nivel.inicio)} PF para o ${nivel.nivel + 1}`))),
    barraJornada(nivel.progresso, `Progresso até o nível ${nivel.nivel + 1}`, "barra-nivel"),
    h("p", { class: "jornada-hero-proxima" }, patente.proxima ? [h("span", null, "Próxima patente"), h("strong", null, `${patente.proxima.sigla} · ${patente.proxima.nome}`), h("span", null, `faltam ${pf(patente.faltam)}`)] : [h("strong", null, "Patente máxima desta temporada")]),
    h("p", { class: "jornada-hero-frase" }, patente.atual.descricao));
}

function cartaoPendentes(e, ctx) {
  if (!e.pendentes.length) return null;
  return cartao({ titulo: "Meses para fechar", subtitulo: "Um mês fecha sozinho alguns dias depois de terminar (prazo para lançamentos atrasados). Fechar agora congela o resultado dele na Jornada.", classe: "cartao-pendentes" },
    h("ul", { class: "lista-pendentes" }, e.pendentes.map((p) => h("li", { dataset: { mes: p.ref } },
      h("span", { class: "pendente-textos" }, h("strong", null, p.rotulo), h("small", { class: "texto-suave" }, `Fecha sozinho em ${dataBR(p.fechaEm)}`)),
      botao({ rotulo: "Fechar mês", estilo: "secundario", pequeno: true, acao: "fechar-mes", aoClicar: async (ev) => {
        const bt = ev.currentTarget; // guardar antes do await: depois do evento, currentTarget vira null
        const ok = await confirmar({ titulo: `Fechar ${p.rotulo}?`, ok: "Fechar mês", mensagem: h("div", null,
          h("p", null, `A Jornada avalia ${p.rotulo} agora e o resultado fica congelado.`),
          h("p", { class: "texto-suave" }, "Você continua podendo lançar e editar despesas e receitas desse mês normalmente — só os pontos dele não mudam mais. Nenhum dado financeiro é alterado.")) });
        if (!ok) return;
        bt.disabled = true;
        try { await Jornada.fecharMes(p.ref); toast(`${p.rotulo} fechado na Jornada.`, "sucesso"); ctx.recarregar(); }
        catch (err) { toast(mensagemDeErro(err), "erro"); bt.disabled = false; }
      } })))));
}

function cartaoSequencias(e) {
  const s = e.streaks;
  return cartao({ titulo: "Sequências", subtitulo: "Uma vez por semana já mantém o ritmo — sem obrigação de abrir o app todo dia." },
    h("div", { class: "sequencias" },
      h("div", { class: "sequencia", dataset: { campo: "sequencia-semanas" } }, h("span", { class: "sequencia-icone", "aria-hidden": "true" }, "🔥"),
        h("span", null, h("strong", null, plural(s.semanas.atual, "semana", "semanas")), h("small", null, `seguidas com lançamentos · recorde ${plural(s.semanas.maior, "semana", "semanas")}`))),
      h("div", { class: "sequencia", dataset: { campo: "sequencia-meses" } }, h("span", { class: "sequencia-icone", "aria-hidden": "true" }, "🛡️"),
        h("span", null, h("strong", null, plural(s.meses.atual, "mês", "meses")), h("small", null, `seguidos dentro do orçamento · recorde ${plural(s.meses.maior, "mês", "meses")}`)))));
}

function cartaoProximos(e) {
  if (!e.proximos.length) return null;
  return cartao({ titulo: "Próximas conquistas", acao: link({ rotulo: "Ver todas", href: "#/jornada?aba=conquistas", estilo: "fantasma", pequeno: true }) },
    h("ul", { class: "lista-proximos" }, e.proximos.map((x) => {
      const alvo = x.tipo === "simples" ? x.alvo : x.proximo.alvo, pts = x.tipo === "simples" ? x.c.pontos : x.proximo.pontos;
      const nome = x.tipo === "simples" ? x.c.nome : `${x.c.nome} ${["I", "II", "III", "IV"][x.proximo.nivel - 1]}`;
      return h("li", { dataset: { conquista: x.c.id } },
        h("span", { class: "conquista-icone", "aria-hidden": "true" }, x.c.icone),
        h("span", { class: "proximo-corpo" },
          h("span", { class: "linha-topo" }, h("strong", null, nome), h("span", { class: "texto-suave" }, `+${pf(pts)}`)),
          barraJornada(x.fracao * 100, `Progresso de ${nome}`),
          h("small", { class: "texto-suave" }, `${progressoTexto(x.c.formato, x.atual || 0, alvo)} · ${x.c.descricao}`)));
    })));
}

function itemDiario(r) {
  const ev = EVENTOS[r.evento] || { icone: "•", rotulo: r.evento };
  return h("li", { class: ["diario-item", `diario-${r.tipo}`], dataset: { chave: r.chave, tipo: r.tipo } },
    h("span", { class: "diario-icone", "aria-hidden": "true" }, ev.icone),
    h("span", { class: "diario-textos" },
      h("strong", null, r.titulo),
      r.descricao ? h("small", { class: "diario-descricao" }, r.descricao) : null,
      h("small", { class: "diario-auditoria" }, `${ev.rotulo} · origem: ${ORIGENS[r.origem] || r.origem} · temporada ${r.temporada} · ${dataHoraBR(r.quando)}`)),
    h("span", { class: ["diario-pontos", r.pontos ? "diario-pontos-ganhos" : "diario-pontos-zero"], dataset: { campo: "pontos" } }, r.pontos ? `+${pf(r.pontos)}` : "—"));
}
/** Semanas acompanhadas agrupadas por mês (o diário completo continua lá, dentro do grupo). */
function grupoSemanas(grupo) {
  const total = grupo.itens.reduce((s, r) => s + r.pontos, 0);
  return h("li", { class: ["diario-item", "diario-grupo"], dataset: { tipo: "recompensa", grupo: grupo.ref } },
    h("span", { class: "diario-icone", "aria-hidden": "true" }, RECOMPENSAS.semana_acompanhada.icone),
    h("details", { class: "diario-textos" },
      h("summary", null, h("strong", null, `Semanas acompanhadas · ${rotuloMes(lerChaveMes(grupo.ref))}`), h("small", { class: "diario-descricao" }, `${plural(grupo.itens.length, "semana", "semanas")} com lançamentos registrados`)),
      h("ul", { class: "diario-semanas" }, grupo.itens.map((r) => h("li", { dataset: { chave: r.chave } }, `Semana de ${dataBR(r.ref)} · +${pf(r.pontos)} · origem: ${ORIGENS[r.origem]} · temporada ${r.temporada} · ${dataHoraBR(r.quando)}`)))),
    h("span", { class: "diario-pontos diario-pontos-ganhos" }, `+${pf(total)}`));
}
/** Meses fechados sem nenhum lançamento nem orçamento (ex.: antes de começar a usar o app), agrupados por temporada. */
function grupoVazios(grupo) {
  const rot = (r) => rotuloMes(lerChaveMes(r.ref));
  const ordem = grupo.itens.slice().sort((a, b) => a.ref.localeCompare(b.ref));
  return h("li", { class: ["diario-item", "diario-grupo", "diario-vazios"], dataset: { tipo: "fechamento", grupo: `vazios-${grupo.temporada}` } },
    h("span", { class: "diario-icone", "aria-hidden": "true" }, EVENTOS.MES_FECHADO.icone),
    h("details", { class: "diario-textos" },
      h("summary", null, h("strong", null, `${plural(ordem.length, "mês fechado", "meses fechados")} sem registros`), h("small", { class: "diario-descricao" }, ordem.length > 1 ? `${rot(ordem[0])} a ${rot(ordem[ordem.length - 1])} · sem lançamentos nem orçamento, nada a pontuar` : `${rot(ordem[0])} · sem lançamentos nem orçamento, nada a pontuar`)),
      h("ul", { class: "diario-semanas" }, ordem.map((r) => h("li", { dataset: { chave: r.chave } }, `${rot(r)} · origem: ${ORIGENS[r.origem]} · temporada ${r.temporada} · ${dataHoraBR(r.quando)}`)))),
    h("span", { class: "diario-pontos diario-pontos-zero" }, "—"));
}
const mesVazio = (r) => r.evento === "MES_FECHADO" && r.dados && !r.dados.receitas && !r.dados.despesas && !r.dados.limites;
/** Registros do fechamento de um mês (fechamento + recompensas do mês): uma linha por mês, com o detalhe dentro. */
const doFechamento = (r) => /^\d{4}-\d{2}$/.test(r.ref || "") && (r.tipo === "fechamento" || r.itemId === "mes_acompanhado" || r.itemId === "mes_no_orcamento");
function grupoMes(grupo) {
  const fech = grupo.itens.find((r) => r.evento === "MES_FECHADO" && r.tipo === "fechamento");
  const total = grupo.itens.reduce((s, r) => s + r.pontos, 0);
  const rot = rotuloMes(lerChaveMes(grupo.ref));
  const ordem = grupo.itens.slice().sort((a, b) => (a.tipo === "fechamento") - (b.tipo === "fechamento") || a.chave.localeCompare(b.chave));
  return h("li", { class: ["diario-item", "diario-grupo", "diario-mes"], dataset: { tipo: "fechamento", grupo: `mes-${grupo.ref}` } },
    h("span", { class: "diario-icone", "aria-hidden": "true" }, EVENTOS.MES_FECHADO.icone),
    h("details", { class: "diario-textos" },
      h("summary", null, h("strong", null, `${rot} fechado`), fech ? h("small", { class: "diario-descricao" }, fech.descricao) : null),
      h("ul", { class: "diario-semanas" }, ordem.map((r) => h("li", { dataset: { chave: r.chave } },
        `${r.titulo} · ${r.pontos ? "+" + pf(r.pontos) : "sem pontos"} · ${(EVENTOS[r.evento] || {}).rotulo || r.evento} · origem: ${ORIGENS[r.origem]} · temporada ${r.temporada} · ${dataHoraBR(r.quando)}`)))),
    h("span", { class: ["diario-pontos", total ? "diario-pontos-ganhos" : "diario-pontos-zero"] }, total ? `+${pf(total)}` : "—"));
}
const ordemDiario = (a, b) => (a.quando < b.quando ? 1 : a.quando > b.quando ? -1 : (b.id || 0) - (a.id || 0));
/** Lista do diário, mais recente primeiro: semanas agrupadas por mês e meses vazios agrupados por temporada. */
export function listaDiario(livro, limite = Infinity) {
  const linhas = [], grupos = new Map();
  const agrupar = (k, novo, r) => { if (!grupos.has(k)) { const g = novo(); grupos.set(k, g); linhas.push(g); } grupos.get(k).itens.push(r); };
  for (const r of livro.slice().sort(ordemDiario)) {
    if (r.itemId === "semana_acompanhada" && r.ref) agrupar(`s:${r.temporada}:${r.ref.slice(0, 7)}`, () => ({ tipo: "semanas", ref: r.ref.slice(0, 7), itens: [] }), r);
    else if (mesVazio(r)) agrupar(`v:${r.temporada}`, () => ({ tipo: "vazios", temporada: r.temporada, itens: [] }), r);
    else if (doFechamento(r)) agrupar(`m:${r.ref}`, () => ({ tipo: "mes", ref: r.ref, itens: [] }), r);
    else linhas.push(r);
  }
  const desenhar = { semanas: grupoSemanas, vazios: grupoVazios, mes: grupoMes };
  return linhas.slice(0, limite).map((x) => (x.tipo && desenhar[x.tipo] ? desenhar[x.tipo](x) : itemDiario(x)));
}

function visao(e, ctx, r) {
  const recentes = r.livro.filter((x) => x.temporada === e.temporada.ano);
  return [
    hero(e),
    cartaoPendentes(e, ctx),
    h("div", { class: "jornada-colunas" },
      cartaoSequencias(e),
      cartao({ titulo: "Conquistas da temporada", acao: link({ rotulo: "Ver", href: "#/jornada?aba=conquistas", estilo: "fantasma", pequeno: true }) },
        h("p", { class: "contagem-conquistas" }, h("strong", { dataset: { campo: "conquistas" } }, `${e.contagem.feitas}/${e.contagem.total}`), h("span", { class: "texto-suave" }, " desbloqueadas")),
        barraJornada((e.contagem.feitas * 100) / Math.max(1, e.contagem.total), "Conquistas desbloqueadas na temporada"))),
    cartaoProximos(e),
    cartao({ titulo: "Últimos registros", subtitulo: "Cada ponto tem origem, data e temporada.", acao: link({ rotulo: "Diário completo", href: "#/jornada?aba=diario", estilo: "fantasma", pequeno: true }) },
      recentes.length ? h("ul", { class: "lista-diario" }, listaDiario(recentes, 5)) : vazio({ icone: "info", titulo: "Nada por aqui ainda", texto: "Registre uma receita ou uma despesa: a Jornada começa no primeiro lançamento." })),
  ];
}

// ---------- conquistas ----------
function cartaoConquista(x, e) {
  const c = x.c;
  if (x.tipo === "progressiva") {
    const prox = x.proximo;
    return h("li", { class: ["conquista", "conquista-progressiva", `conquista-${x.raridade}`, x.feitos === x.niveis.length && "conquista-feita"], dataset: { conquista: c.id, feitos: x.feitos } },
      h("span", { class: "conquista-icone", "aria-hidden": "true" }, c.icone),
      h("div", { class: "conquista-corpo" },
        h("div", { class: "conquista-topo" }, h("strong", null, c.nome), h("span", { class: "raridade raridade-progressiva" }, `${x.feitos}/${x.niveis.length}`)),
        h("p", { class: "conquista-descricao" }, c.descricao),
        h("small", { class: "conquista-escopo" }, ESCOPOS.progressiva),
        h("ol", { class: "conquista-niveis" }, x.niveis.map((n) => h("li", { class: ["conquista-nivel", n.registro && "conquista-nivel-feito", `raridade-borda-${n.raridade}`], dataset: { nivel: n.nivel } },
          h("span", { class: "conquista-nivel-nome" }, ["I", "II", "III", "IV"][n.nivel - 1]),
          h("span", null, medida(c.formato, n.alvo)),
          h("small", null, n.registro ? `✓ ${dataBR(n.registro.quando.slice(0, 10))}` : `+${pf(n.pontos)}`)))),
        prox ? [barraJornada(((x.atual || 0) * 100) / prox.alvo, `Progresso de ${c.nome}`), h("small", { class: "texto-suave" }, `${progressoTexto(c.formato, x.atual || 0, prox.alvo)} para o nível ${["I", "II", "III", "IV"][prox.nivel - 1]}`)]
          : h("small", { class: "conquista-data" }, "Todos os níveis desta temporada conquistados")));
  }
  if (x.oculta) {
    return h("li", { class: ["conquista", "conquista-oculta"], dataset: { conquista: "oculta" } },
      h("span", { class: "conquista-icone", "aria-hidden": "true" }, "🔒"),
      h("div", { class: "conquista-corpo" },
        h("div", { class: "conquista-topo" }, h("strong", null, "Conquista oculta"), h("span", { class: "raridade raridade-oculta" }, "?")),
        h("p", { class: "conquista-descricao" }, "Ela aparece quando acontecer. Continue sua jornada."),
        h("small", { class: "conquista-escopo" }, ESCOPOS[c.escopo])));
  }
  const feita = !!x.registro;
  return h("li", { class: ["conquista", `conquista-${c.raridade}`, feita ? "conquista-feita" : "conquista-pendente"], dataset: { conquista: c.id, feita: feita ? "1" : "0" } },
    h("span", { class: "conquista-icone", "aria-hidden": "true" }, c.icone),
    h("div", { class: "conquista-corpo" },
      h("div", { class: "conquista-topo" }, h("strong", null, c.nome), raridade(c.raridade, e.raridades)),
      h("p", { class: "conquista-descricao" }, c.descricao),
      feita ? h("small", { class: "conquista-data" }, `✓ Desbloqueada em ${dataBR(x.registro.quando.slice(0, 10))} · +${pf(c.pontos)}${c.oculta ? " · era oculta" : ""}`)
        : x.alvo > 1 || c.formato === "moeda" ? [barraJornada(((x.atual || 0) * 100) / x.alvo, `Progresso de ${c.nome}`), h("small", { class: "texto-suave" }, progressoTexto(c.formato, x.atual || 0, x.alvo))] : null,
      h("small", { class: "conquista-escopo" }, `${ESCOPOS[c.escopo]} · +${pf(c.pontos)}`)));
}

const ROMANOS = ["I", "II", "III", "IV"];
const ESTADOS = { feita: "desbloqueada", progresso: "em progresso", bloqueada: "bloqueada", oculta: "oculta" };
/** Ladrilho compacto de uma conquista (estado, raridade e progresso); tocar abre os detalhes. */
function ladrilho(x, e) {
  const c = x.c;
  let estado, rar, nome = c.nome, ic = c.icone, linha, prog = null;
  if (x.tipo === "progressiva") {
    const total = x.niveis.length;
    rar = x.raridade;
    estado = x.feitos === total ? "feita" : x.feitos > 0 || (x.atual || 0) > 0 ? "progresso" : "bloqueada";
    linha = x.feitos ? `Nível ${ROMANOS[x.feitos - 1]} de ${ROMANOS[total - 1]}` : `0 de ${total} níveis`;
    if (x.proximo) prog = ((x.atual || 0) * 100) / x.proximo.alvo;
  } else if (x.oculta) {
    estado = "oculta"; rar = "oculta"; nome = "Oculta"; ic = "🔒"; linha = "Aparece quando acontecer";
  } else if (x.registro) {
    estado = "feita"; rar = c.raridade; linha = `✓ ${dataBR(x.registro.quando.slice(0, 10))}`;
  } else {
    rar = c.raridade;
    const parcial = (x.alvo > 1 || c.formato === "moeda") && (x.atual || 0) > 0;
    estado = parcial ? "progresso" : "bloqueada";
    linha = parcial ? `${Math.floor(Math.min(99, ((x.atual || 0) * 100) / x.alvo))}% · +${pf(c.pontos)}` : `+${pf(c.pontos)}`;
    if (parcial) prog = ((x.atual || 0) * 100) / x.alvo;
  }
  const rotuloRaridade = e.raridades[rar] ? e.raridades[rar].nome.toLowerCase() : "oculta";
  const abrir = () => modal({ titulo: x.oculta ? "Conquista oculta" : c.nome, classe: "modal-conquista", conteudo: h("ul", { class: "lista-conquistas lista-detalhe" }, cartaoConquista(x, e)),
    acoes: [{ rotulo: "Fechar", valor: true, estilo: "secundario", acao: "fechar-conquista", autofoco: true }] });
  return h("li", null, h("button", { type: "button", class: ["conquista-ladrilho", `conquista-${estado}`, `raridade-borda-${rar}`, rar === "lendaria" && "conquista-especial"], dataset: { conquista: x.oculta ? "oculta" : c.id, estado, acao: "ver-conquista" },
    "aria-label": `${x.oculta ? "Conquista oculta" : nome}, ${rotuloRaridade}, ${ESTADOS[estado]}. ${linha}. Ver detalhes.`, onClick: abrir },
    h("span", { class: "conquista-ladrilho-icone", "aria-hidden": "true" }, ic),
    h("span", { class: "conquista-ladrilho-nome" }, nome),
    h("small", { class: "conquista-ladrilho-linha" }, linha),
    prog != null ? barraJornada(prog, `Progresso de ${nome}`, "barra-mini") : null));
}

function conquistas(e) {
  const secoes = [
    { id: "comum", titulo: "Comuns", filtro: (x) => x.tipo === "simples" && !x.c.oculta && x.c.raridade === "comum" },
    { id: "rara", titulo: "Raras", filtro: (x) => x.tipo === "simples" && !x.c.oculta && x.c.raridade === "rara" },
    { id: "epica", titulo: "Épicas", filtro: (x) => x.tipo === "simples" && !x.c.oculta && x.c.raridade === "epica" },
    { id: "lendaria", titulo: "Lendárias", filtro: (x) => x.tipo === "simples" && !x.c.oculta && x.c.raridade === "lendaria" },
    { id: "progressiva", titulo: "Progressivas", filtro: (x) => x.tipo === "progressiva" },
    { id: "oculta", titulo: "Ocultas", filtro: (x) => x.c.oculta },
  ];
  return [
    cartao({ classe: "cartao-contagem" },
      h("p", { class: "contagem-conquistas" }, h("strong", { dataset: { campo: "conquistas" } }, `${e.contagem.feitas}/${e.contagem.total}`), h("span", { class: "texto-suave" }, ` conquistas na temporada ${e.temporada.ano} (cada nível das progressivas conta)`)),
      h("p", { class: "nota" }, "Nenhuma conquista premia gastar. Conquistas “1× por temporada” podem ser ganhas de novo na próxima; as “1× na vida”, uma única vez.")),
    secoes.map((s) => {
      const itens = e.conquistas.filter(s.filtro);
      const feitas = itens.filter((x) => (x.tipo === "progressiva" ? x.feitos === x.niveis.length : !!x.registro)).length;
      return itens.length ? cartao({ titulo: s.titulo, subtitulo: `${feitas} de ${itens.length}`, classe: ["secao-conquistas", `secao-${s.id}`].join(" "), rotulo: `Conquistas ${s.titulo.toLowerCase()}` }, h("ul", { class: "grade-conquistas" }, itens.map((x) => ladrilho(x, e)))) : null;
    }),
  ];
}

// ---------- diário ----------
function diario(e, ctx, r) {
  const anos = [...new Set(r.livro.map((x) => x.temporada))].sort((a, b) => b - a);
  const pTemp = Number(ctx.params.get("temporada")), temporada = anos.includes(pTemp) ? pTemp : null;
  const pTipo = ctx.params.get("tipo"), tipo = Object.hasOwn(TIPOS_REGISTRO, pTipo || "") ? pTipo : null;
  const filtrados = r.livro.filter((x) => (temporada === null || x.temporada === temporada) && (tipo === null || x.tipo === tipo));
  const ir = (mudar) => ctx.navegar(`#/jornada?${new URLSearchParams(Object.entries({ aba: "diario", temporada, tipo, ...mudar }).filter(([, v]) => v != null && v !== "")).toString()}`);
  const fTemp = seletor({ nome: "temporada", valor: temporada == null ? "" : String(temporada), opcoes: [{ valor: "", rotulo: "Todas" }, ...anos.map((a) => ({ valor: String(a), rotulo: String(a) }))] });
  const fTipo = seletor({ nome: "tipo", valor: tipo || "", opcoes: [{ valor: "", rotulo: "Todos" }, ...Object.entries(TIPOS_REGISTRO).map(([valor, rotulo]) => ({ valor, rotulo }))] });
  fTemp.addEventListener("change", () => ir({ temporada: fTemp.value || null }));
  fTipo.addEventListener("change", () => ir({ tipo: fTipo.value || null }));
  const total = filtrados.reduce((s, x) => s + x.pontos, 0);
  const limite = Number(ctx.params.get("ver")) || 150;
  const linhas = listaDiario(filtrados);
  return [
    cartao({ titulo: "Diário da Jornada", subtitulo: "Auditoria de cada concessão: evento, data, pontos, origem e temporada. Concessões são definitivas e nunca se repetem." },
      h("div", { class: "filtros-linha" }, campo({ rotulo: "Temporada", controle: fTemp }), campo({ rotulo: "Tipo de registro", controle: fTipo })),
      h("p", { class: "nota", dataset: { campo: "diario-total" } }, `${plural(filtrados.length, "registro", "registros")} · ${pf(total)}`),
      linhas.length ? h("ul", { class: "lista-diario" }, linhas.slice(0, limite)) : vazio({ icone: "historico", titulo: "Nenhum registro", texto: "Nada encontrado com estes filtros." }),
      linhas.length > limite ? h("div", { class: "form-acoes" }, botao({ rotulo: "Mostrar mais", estilo: "secundario", pequeno: true, acao: "diario-mais", aoClicar: () => ir({ ver: limite + 150 }) })) : null),
  ];
}

// ---------- perfil ----------
function perfil(e, ctx, r) {
  const p = e.perfil;
  const desde = r.temporadas.map((t) => t.criadoEm).sort()[0];
  const maior = patentePorSigla(p.maiorPatente) || PATENTES[0];
  const desbloqueados = e.titulos.lista.filter((t) => t.desbloqueado);
  const sel = seletor({ nome: "titulo", valor: e.titulos.ativo || "", opcoes: [{ valor: "", rotulo: "Nenhum título" }, ...desbloqueados.map((t) => ({ valor: t.id, rotulo: t.nome }))] });
  sel.id = "jornada-titulo";
  sel.addEventListener("change", async () => {
    sel.disabled = true;
    try { await Jornada.escolherTitulo(sel.value || null); toast(sel.value ? "Título escolhido." : "Título removido.", "sucesso"); ctx.recarregar(); }
    catch (err) { toast(mensagemDeErro(err), "erro"); sel.disabled = false; }
  });
  return [
    cartao({ titulo: "Perfil da Jornada", subtitulo: desde ? `Jornada iniciada em ${dataBR(desde.slice(0, 10))}` : null },
      h("div", { class: "perfil-topo" }, emblema(maior, { tamanho: "medio" }), h("span", null, h("small", { class: "texto-suave" }, "Maior patente"), h("strong", null, `${maior.sigla} · ${maior.nome}`))),
      h("div", { class: "pares" },
        par("Temporadas concluídas", numero.format(p.temporadasConcluidas)),
        par("Melhor temporada", String(p.melhorTemporada)),
        par("Conquistas na vida", `${p.conquistasVida.feitas}/${p.conquistasVida.total}`),
        par("Meses no orçamento", numero.format(p.mesesControlados)),
        par("Meses acompanhados", numero.format(p.mesesAcompanhados)),
        par("Metas concluídas", numero.format(p.metasConcluidas)),
        par("Total economizado", moeda(p.totalEconomizado)),
        par("Maior sequência no orçamento", plural(p.maiorSequencia, "mês", "meses")),
        par("Maior ritmo", plural(p.maiorRitmo, "semana", "semanas"))),
      h("p", { class: "nota" }, "Economia = o que sobrou (receitas − despesas) nos meses fechados como acompanhados, em todas as temporadas.")),
    cartao({ titulo: "Títulos", subtitulo: "Reconhecimentos permanentes. Escolha qual exibir na Jornada e no Início." },
      h("div", { class: "campo" }, h("label", { for: "jornada-titulo" }, "Título exibido"), sel),
      h("ul", { class: "lista-titulos" }, e.titulos.lista.map((t) => h("li", { class: ["titulo-item", t.desbloqueado ? "titulo-desbloqueado" : "titulo-bloqueado"], dataset: { titulo: t.id } },
        h("span", { class: "titulo-icone", "aria-hidden": "true" }, t.desbloqueado ? "🎖️" : "🔒"),
        h("span", null, h("strong", null, t.nome), h("small", { class: "texto-suave" }, t.desbloqueado ? t.descricao : `Como desbloquear: ${t.descricao}`)))))),
    cartao({ titulo: "Maestrias", subtitulo: `Onde seus PF de ${e.temporada.ano} vieram, comparado ao máximo possível em cada área.` },
      h("ul", { class: "lista-maestrias" }, e.maestrias.map((m) => h("li", { dataset: { maestria: m.id } },
        h("span", { class: "maestria-icone", "aria-hidden": "true" }, m.icone),
        h("span", { class: "maestria-corpo" },
          h("span", { class: "linha-topo" }, h("strong", null, m.nome), h("span", { class: "texto-suave" }, `${pf(m.pontos)} · ${m.percentual}%`)),
          barraJornada(m.percentual, `Maestria em ${m.nome}`),
          h("small", { class: "texto-suave" }, m.descricao)))))),
  ];
}

// ---------- Hall ----------
function hall(e) {
  const ranking = e.ranking;
  return [
    cartao({ titulo: "Hall da Jornada", subtitulo: "O resultado de cada temporada encerrada fica congelado aqui." },
      e.hall.length ? h("ul", { class: "lista-hall" }, e.hall.map((t) => {
        const p = patentePorSigla(t.final.patente) || PATENTES[0];
        const caminho = Math.min(100, (t.final.pontos * 100) / PATENTES[PATENTES.length - 1].minimo);
        return h("li", { class: "hall-item", dataset: { temporada: t.ano } },
          anel({ percentual: caminho, nivel: "jornada", tamanho: "avatar", valor: "", rotulo: `Temporada ${t.ano}: patente ${p.sigla} ${p.nome}, ${Math.round(caminho)}% do caminho até ${PATENTES[PATENTES.length - 1].nome}`, conteudo: emblema(p, { tamanho: "pequeno" }) }),
          h("span", { class: "hall-corpo" },
            h("span", { class: "linha-topo" }, h("strong", null, `Temporada ${t.ano}`), h("span", { class: "hall-pf" }, pf(t.final.pontos))),
            h("span", null, `${p.sigla} · ${p.nome} · nível ${t.final.nivel}`),
            h("small", { class: "texto-suave" }, `${t.final.conquistas}/${t.final.totalConquistas} conquistas · ${plural(t.final.metasConcluidas, "meta concluída", "metas concluídas")} · melhor sequência ${plural(t.final.melhorSequencia.meses, "mês", "meses")} no orçamento e ${plural(t.final.melhorSequencia.semanas, "semana", "semanas")} de ritmo · encerrada em ${dataBR(t.encerradaEm.slice(0, 10))}`)));
      }))
        : vazio({ icone: "historico", titulo: "Nenhuma temporada encerrada ainda", texto: `A temporada ${e.temporada.ano} entra no Hall quando dezembro fechar (por volta de ${dataBR(e.temporada.encerramento)}).` })),
    cartao({ titulo: "Ranking pessoal", subtitulo: "Você contra você mesmo: suas temporadas, da maior para a menor pontuação." },
      h("ol", { class: "lista-ranking" }, ranking.map((x, i) => {
        const p = patentePorSigla(x.patente) || PATENTES[0];
        return h("li", { class: ["ranking-item", x.atual && "ranking-atual"], dataset: { temporada: x.ano } },
          h("span", { class: "ranking-posicao" }, `${i + 1}º`),
          h("span", { class: "ranking-corpo" }, h("strong", null, `Temporada ${x.ano}`), h("small", { class: "texto-suave" }, `${p.sigla} · ${p.nome}${x.atual ? " · em andamento" : ""}`)),
          h("span", { class: "ranking-pf" }, pf(x.pontos)));
      }))),
  ];
}

export async function render(ctx) {
  const r = await Jornada.avaliar();
  const tela = (corpo, aba = null) => h("div", { class: "tela tela-jornada", dataset: { aba } },
    cabecalho({ titulo: "Jornada Financeira", subtitulo: r.estado ? `Temporada ${r.estado.temporada.ano} · 1º de janeiro a 31 de dezembro` : null }), corpo);
  if (!r.disponivel || !r.estado) return tela(aviso({ tipo: "atencao", titulo: "Jornada indisponível", texto: "Os dados deste aparelho ainda não foram preparados para a Jornada. Recarregue a página; se continuar, veja Configurações › Diagnóstico." }));
  const e = r.estado;
  const aba = ABAS.some((a) => a.id === ctx.params.get("aba")) ? ctx.params.get("aba") : "visao";
  const nav = h("nav", { class: "abas abas-jornada", "aria-label": "Seções da Jornada" }, ABAS.map((a) => h("a", { href: `#/jornada?aba=${a.id}`, class: ["aba", aba === a.id && "aba-ativa"], "aria-current": aba === a.id ? "page" : null, dataset: { aba: a.id } },
    a.curto ? [h("span", { class: "aba-longa" }, a.rotulo), h("span", { class: "aba-curta", "aria-hidden": "true" }, a.curto)] : a.rotulo)));
  // no celular as abas rolam de lado: a aba atual fica sempre à vista
  document.addEventListener("financeiro:tela", () => {
    const at = nav.querySelector(".aba-ativa");
    if (at && nav.isConnected && nav.scrollWidth > nav.clientWidth) nav.scrollLeft = Math.max(0, at.offsetLeft - nav.offsetLeft - (nav.clientWidth - at.offsetWidth) / 2);
  }, { once: true });
  const corpo = { visao, conquistas, diario, perfil, hall }[aba](e, ctx, r);
  return tela([nav, corpo], aba);
}
