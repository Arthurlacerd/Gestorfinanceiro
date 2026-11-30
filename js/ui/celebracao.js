// Avisos e celebrações da Jornada — discretos por padrão.
//  * pontos do dia a dia (semana acompanhada, mês fechado, meta alcançada) e conquistas comuns: um aviso curto no
//    canto da tela, que não interrompe nada;
//  * conquistas raras, épicas e lendárias, patentes e temporadas: uma janela de celebração (com "efeitos" ligado),
//    uma por vez e nunca por cima de outra janela aberta; muitas de uma vez viram um único resumo;
//  * animações, efeitos, notificações e sons seguem Configurações › Jornada (sons desligados por padrão) e o
//    "reduzir movimento" do sistema.
import { h } from "./dom.js";
import { modal, toast } from "./componentes.js";
import { atualizarIndicadores } from "./shell.js";
import { emblema, pf } from "./jornada.js";
import { tocar } from "./som.js";
import * as Jornada from "../data/jornada.js";
import { ler as lerConfig } from "../data/configuracoes.js";
import { conquistaPorId, RARIDADES } from "../progressao/conquistas.js";
import { patentePorSigla, PATENTES } from "../progressao/patentes.js";
import { EVENTOS } from "../progressao/eventos.js";

const MAX_INDIVIDUAIS = 3; // mais do que isso numa avaliação vira um resumo só
const fila = [];
let processando = false;

/** Liga/desliga as animações da Jornada na página (o CSS também respeita prefers-reduced-motion). */
export function aplicarPreferencias(cfg) {
  document.documentElement.dataset.jornadaAnimacoes = cfg.jornadaAnimacoes ? "sim" : "nao";
}

const esperar = (ms) => new Promise((ok) => setTimeout(ok, ms));
async function esperarSemJanela() { while (document.querySelector("dialog[open]")) await esperar(400); }

function faiscas(cfg) {
  if (!cfg.jornadaEfeitos || !cfg.jornadaAnimacoes) return null;
  return h("span", { class: "faiscas", "aria-hidden": "true" }, Array.from({ length: 12 }, (_, i) => {
    const f = h("i");
    f.style.setProperty("--angulo", `${i * 30}deg`);
    f.style.setProperty("--atraso", `${(i % 3) * 40}ms`);
    return f;
  }));
}

function conteudoConquista(r, cfg) {
  const c = conquistaPorId(r.itemId);
  const rar = (c && c.tipo === "progressiva" ? c.niveis[(r.nivel || 1) - 1].raridade : c && c.raridade) || "comum";
  return h("div", { class: ["celebracao", `celebracao-${rar}`, "jornada-anima"], dataset: { conquista: r.itemId } },
    h("span", { class: "celebracao-icone" }, faiscas(cfg), h("span", { "aria-hidden": "true" }, c ? c.icone : "🏆")),
    h("span", { class: ["raridade", `raridade-${rar}`] }, RARIDADES[rar].nome),
    h("strong", { class: "celebracao-nome" }, r.titulo),
    c && c.frase ? h("p", { class: "celebracao-frase" }, c.frase) : null,
    h("p", { class: "celebracao-pf" }, `+${pf(r.pontos)}`),
    c ? h("small", { class: "texto-suave" }, c.descricao) : null);
}
function conteudoPatente(r, cfg) {
  const p = patentePorSigla(r.itemId) || PATENTES[0];
  return h("div", { class: ["celebracao", "celebracao-patente", "jornada-anima"], dataset: { patente: p.sigla } },
    h("span", { class: "celebracao-icone" }, faiscas(cfg), emblema(p, { tamanho: "grande" })),
    h("span", { class: "celebracao-fase" }, `Fase: ${p.fase}`),
    h("strong", { class: "celebracao-nome" }, `${p.sigla} · ${p.nome}`),
    h("p", { class: "celebracao-frase" }, p.descricao));
}
function listaResumo(regs) {
  return h("ul", { class: "celebracao-lista" }, regs.map((r) => h("li", null,
    h("span", { "aria-hidden": "true" }, r.tipo === "conquista" ? (conquistaPorId(r.itemId) || {}).icone || "🏆" : (EVENTOS[r.evento] || {}).icone || "•"),
    h("span", null, r.titulo), r.pontos ? h("strong", null, `+${pf(r.pontos)}`) : null)));
}

/** Janela de celebração, na fila (uma por vez; espera outras janelas fecharem). */
function enfileirar(item) { fila.push(item); if (!processando) processar(); }
async function processar() {
  processando = true;
  try {
    while (fila.length) {
      await esperarSemJanela();
      const item = fila.shift();
      if (item.cfg.jornadaSons) tocar(item.som || "conquista");
      const v = await modal({ titulo: item.titulo, classe: ["modal-celebracao", item.cfg.jornadaAnimacoes ? "" : "sem-animacao"].join(" ").trim(), conteudo: item.conteudo,
        acoes: [{ rotulo: item.verRotulo || "Ver na Jornada", valor: "ver", estilo: "secundario", acao: "ver-jornada" }, { rotulo: "Continuar", valor: true, acao: "continuar", autofoco: true }] });
      if (v === "ver") { location.hash = item.ver || "#/jornada"; fila.length = 0; }
    }
  } finally { processando = false; }
}

function avisoCurto(regs, cfg) {
  if (!cfg.jornadaNotificacoes || !regs.length) return;
  const total = regs.reduce((s, r) => s + r.pontos, 0);
  const nomes = [...new Set(regs.map((r) => (r.itemId === "semana_acompanhada" ? "Semana acompanhada" : r.tipo === "conquista" ? `Conquista: ${r.titulo}` : r.titulo)))];
  const texto = `${total ? `+${pf(total)} · ` : ""}${nomes.slice(0, 3).join(" · ")}${nomes.length > 3 ? ` e mais ${nomes.length - 3}` : ""}`;
  toast(`🏆 ${texto}`, "jornada", { duracao: 5000 });
}

/** Decide como mostrar o que uma avaliação concedeu. */
export async function mostrar({ novos, estado }) {
  const cfg = await lerConfig();
  aplicarPreferencias(cfg);
  const iniciou = novos.find((r) => r.evento === "TEMPORADA_INICIADA");
  const concluiu = novos.filter((r) => r.evento === "TEMPORADA_CONCLUIDA");
  const raridadeDe = (r) => { const c = conquistaPorId(r.itemId); return c ? (c.tipo === "progressiva" ? c.niveis[(r.nivel || 1) - 1].raridade : c.raridade) : "comum"; };
  const notaveis = novos.filter((r) => r.tipo === "patente" || (r.tipo === "conquista" && raridadeDe(r) !== "comum"));
  const comuns = novos.filter((r) => r.tipo === "conquista" && raridadeDe(r) === "comum");
  const pequenos = novos.filter((r) => r.tipo === "recompensa" && r.pontos > 0); // meses fechados sem pontos ficam só no diário
  const totalNovo = novos.reduce((s, r) => s + r.pontos, 0);

  if (concluiu.length) { // virada de temporada: um resumo do que foi congelado
    const ult = concluiu[concluiu.length - 1], f = ult.dados, p = patentePorSigla(f.patente) || PATENTES[0];
    if (cfg.jornadaEfeitos) {
      enfileirar({ cfg, som: "patente", titulo: `Temporada ${ult.temporada} concluída`, ver: "#/jornada?aba=hall", verRotulo: "Ver o Hall",
        conteudo: h("div", { class: ["celebracao", "celebracao-temporada", "jornada-anima"] },
          h("span", { class: "celebracao-icone" }, faiscas(cfg), emblema(p, { tamanho: "grande" })),
          h("strong", { class: "celebracao-nome" }, `${pf(f.pontos)} · ${p.sigla} · ${p.nome}`),
          h("p", { class: "celebracao-frase" }, `${f.conquistas}/${f.totalConquistas} conquistas · nível ${f.nivel}. O resultado foi guardado no Hall da Jornada.`),
          h("p", { class: "texto-suave" }, `A temporada ${estado.temporada.ano} começou com 0 PF. Seus dados financeiros continuam todos aqui.`)) });
    } else if (cfg.jornadaNotificacoes) toast(`🏆 Temporada ${ult.temporada} concluída com ${pf(f.pontos)} (${p.nome}). A temporada ${estado.temporada.ano} começou.`, "jornada", { duracao: 7000 });
    return;
  }
  if (iniciou && !estado.hall.length && totalNovo > 0) { // primeira temporada com dados que já existiam (atualização)
    const p = estado.patente.atual;
    if (cfg.jornadaEfeitos) {
      enfileirar({ cfg, som: "patente", titulo: "Bem-vindo à Jornada Financeira",
        conteudo: h("div", { class: ["celebracao", "celebracao-boas-vindas", "jornada-anima"] },
          h("span", { class: "celebracao-icone" }, faiscas(cfg), emblema(p, { tamanho: "grande" })),
          h("strong", { class: "celebracao-nome" }, `${pf(estado.pontos)} · ${p.sigla} · ${p.nome}`),
          h("p", { class: "celebracao-frase" }, `Com os dados que você já registrou em ${estado.temporada.ano}: ${estado.contagem.feitas} conquistas e nível ${estado.nivel.nivel}.`),
          h("p", { class: "texto-suave" }, "Você ganha pontos organizando, planejando, respeitando o orçamento, guardando e mantendo constância — nunca por gastar. Nenhum dado financeiro foi alterado.")) });
    } else avisoCurto([{ titulo: `Temporada ${estado.temporada.ano} iniciada`, pontos: totalNovo }], cfg);
    return;
  }
  if (notaveis.length && cfg.jornadaEfeitos) {
    if (notaveis.length <= MAX_INDIVIDUAIS) {
      for (const r of notaveis) enfileirar(r.tipo === "patente"
        ? { cfg, som: "patente", titulo: "Nova patente", conteudo: conteudoPatente(r, cfg) }
        : { cfg, titulo: (conquistaPorId(r.itemId) || {}).oculta ? "Conquista oculta descoberta" : "Conquista desbloqueada", ver: "#/jornada?aba=conquistas", verRotulo: "Ver conquistas", conteudo: conteudoConquista(r, cfg) });
    } else {
      enfileirar({ cfg, titulo: "Sua Jornada avançou", ver: "#/jornada?aba=diario", verRotulo: "Ver o diário",
        conteudo: h("div", { class: ["celebracao", "celebracao-resumo", "jornada-anima"] },
          h("strong", { class: "celebracao-nome" }, `+${pf(totalNovo)}`), listaResumo(notaveis)) });
    }
    avisoCurto([...comuns, ...pequenos], cfg);
  } else {
    if ((notaveis.length || comuns.length) && cfg.jornadaSons) tocar("conquista");
    avisoCurto([...notaveis, ...comuns, ...pequenos], cfg);
  }
}

let iniciado = false;
/** Liga os avisos da Jornada (uma vez, na inicialização). */
export function iniciarCelebracoes() {
  if (iniciado) return;
  iniciado = true;
  Jornada.aoAvaliar(({ estado }) => { if (estado) atualizarIndicadores(estado); });
  Jornada.aoConceder((r) => { mostrar(r).catch((e) => console.warn("Jornada: aviso não exibido", e)); });
  lerConfig().then(aplicarPreferencias).catch(() => {});
}
