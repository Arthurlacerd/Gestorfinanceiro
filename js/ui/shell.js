// Moldura do aplicativo: marca, navegação principal (barra lateral no PC, barra inferior no celular), faixa de
// atualização, indicador offline e área de avisos. Toda a interface é montada aqui por JavaScript — o app não
// depende da marcação do index.html (veja app.js › shell de outro aplicativo).
import { h, s, $, limpar } from "./dom.js";
import { icone } from "./icones.js";
import { toast, mensagemDeErro } from "./componentes.js";
import * as Atu from "../data/atualizacao.js";

/**
 * Navegação principal: 5 destinos (barra inferior no celular, barra lateral no PC). Cada destino agrupa rotas que já
 * existiam — nenhuma rota foi removida: Movimentos = despesas, receitas e histórico; Planejamento = orçamento, metas e
 * relatórios; Perfil = configurações e suas páginas. Dentro de um grupo, a barra de seção (abas) troca de tela.
 */
export const NAVEGACAO = [
  { rota: "inicio", rotulo: "Início", curto: "Início", icone: "inicio", grupo: ["inicio"] },
  { rota: "despesas", rotulo: "Movimentos", curto: "Movimentos", icone: "movimentos", grupo: ["despesas", "receitas", "historico"], secao: "movimentos" },
  { rota: "orcamento", rotulo: "Planejamento", curto: "Planejar", icone: "orcamento", grupo: ["orcamento", "metas", "relatorios"], secao: "planejamento" },
  { rota: "jornada", rotulo: "Jornada", curto: "Jornada", icone: "trofeu", grupo: ["jornada"] },
  { rota: "configuracoes", rotulo: "Perfil e ajustes", curto: "Perfil", icone: "perfil", grupo: ["configuracoes"] },
];
export const SECOES = {
  movimentos: { rotulo: "Movimentos", abas: [["despesas", "Despesas"], ["receitas", "Receitas"], ["historico", "Histórico"]] },
  planejamento: { rotulo: "Planejamento", abas: [["orcamento", "Orçamento"], ["metas", "Metas"], ["relatorios", "Relatórios"]] },
};
/** Destino da navegação a que uma rota pertence (ex.: "historico" → Movimentos). */
export const destinoDe = (rota) => { const base = rota.split("/")[0]; return NAVEGACAO.find((n) => n.grupo.includes(base)) || null; };

export function simbolo(tamanho = 28) {
  return s("svg", { viewBox: "0 0 32 32", width: tamanho, height: tamanho, "aria-hidden": "true", class: "marca-svg" },
    s("rect", { width: 32, height: 32, rx: 9, class: "marca-fundo" }),
    s("rect", { x: 7.5, y: 17, width: 4, height: 7.5, rx: 1.4, class: "marca-barra marca-barra-1" }),
    s("rect", { x: 14, y: 12.5, width: 4, height: 12, rx: 1.4, class: "marca-barra marca-barra-2" }),
    s("rect", { x: 20.5, y: 8, width: 4, height: 16.5, rx: 1.4, class: "marca-barra" }));
}
const marca = () => h("a", { href: "#/inicio", class: "marca", "aria-label": "FINANCEIRO.GESTÃO — início" }, simbolo(), h("span", { class: "marca-nome" }, "FINANCEIRO", h("span", { class: "marca-sufixo" }, ".GESTÃO")));

/** Monta (ou remonta) a moldura e devolve o elemento onde as telas são desenhadas. */
export function montarShell() {
  let raiz = document.getElementById("app");
  if (!raiz) { raiz = h("div", { id: "app" }); document.body.prepend(raiz); }
  limpar(raiz);
  raiz.className = "app";
  raiz.removeAttribute("aria-busy");
  const nav = h("nav", { class: "navegacao", "aria-label": "Navegação principal" },
    h("div", { class: "navegacao-marca" }, marca()),
    h("ul", { class: "navegacao-lista" }, NAVEGACAO.map((item) => h("li", null,
      h("a", { href: "#/" + item.rota, class: "nav-item", dataset: { rota: item.rota } },
        h("span", { class: "nav-icone", "aria-hidden": "true" }, icone(item.icone, { tamanho: 22 })),
        h("span", { class: "nav-rotulo nav-rotulo-longo" }, item.rotulo),
        h("span", { class: "nav-rotulo nav-rotulo-curto" }, item.curto),
        item.rota === "jornada" ? h("span", { class: "nav-selo", id: "nav-selo-jornada", hidden: true }) : null)))),
    h("p", { class: "navegacao-rodape" }, "Dados somente neste dispositivo"));
  const topo = h("header", { class: "topo" }, marca(),
    h("div", { class: "topo-chips" },
      h("span", { class: "chip-offline", id: "chip-offline", hidden: navigator.onLine, title: "Sem internet: o app e os seus dados continuam funcionando" }, icone("semRede", { tamanho: 16 }), h("span", { class: "chip-offline-texto" }, "Offline")),
      h("a", { href: "#/jornada", class: "chip-jornada", id: "chip-jornada", hidden: true, dataset: { acao: "chip-jornada" } }, icone("trofeu", { tamanho: 16 }), h("span", { class: "chip-jornada-texto" }))));
  const faixa = h("div", { class: "faixa-atualizacao", id: "faixa-atualizacao", hidden: true, role: "status" });
  const secao = h("div", { class: "secao", id: "secao" });
  const conteudo = h("main", { id: "conteudo", class: "conteudo", tabindex: "-1" });
  raiz.append(nav, h("div", { class: "area" }, topo, faixa, secao, conteudo));
  if (!document.getElementById("avisos")) document.body.append(h("div", { id: "avisos", class: "avisos", "aria-live": "polite" }));
  addEventListener("online", atualizarRede);
  addEventListener("offline", atualizarRede);
  Atu.aoMudar(desenharFaixa);
  desenharFaixa(Atu.situacaoAtualizacao());
  return conteudo;
}

function atualizarRede() { const c = $("#chip-offline"); if (c) c.hidden = navigator.onLine; }

export function marcarAtivo(rota) {
  const destino = destinoDe(rota);
  for (const a of document.querySelectorAll(".nav-item, .chip-jornada")) {
    const r = a.dataset.rota || (a.classList.contains("chip-jornada") ? "jornada" : "");
    if (destino && r === destino.rota) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  }
  desenharSecao(rota, destino);
}

/** Barra de seção: abas do grupo (Movimentos, Planejamento) ou a volta para o Perfil nas páginas de configuração. */
function desenharSecao(rota, destino) {
  const el = $("#secao");
  if (!el) return;
  const base = rota.split("/")[0];
  if (destino && destino.secao) {
    const s = SECOES[destino.secao];
    el.replaceChildren(h("nav", { class: "secao-abas", "aria-label": s.rotulo }, s.abas.map(([r, rotulo]) =>
      h("a", { href: "#/" + r, class: "secao-aba", "aria-current": r === base ? "page" : null, dataset: { secao: r } }, rotulo))));
  } else if (base === "configuracoes" && rota !== "configuracoes") {
    el.replaceChildren(h("a", { href: "#/configuracoes", class: "secao-voltar", dataset: { acao: "voltar-perfil" } }, icone("esquerda", { tamanho: 18 }), "Perfil e ajustes"));
  } else el.replaceChildren();
}

/** Atualiza os indicadores da Jornada na moldura (chip do topo no celular, selo da barra lateral). */
export function atualizarIndicadores(estado) {
  const chip = $("#chip-jornada"), selo = $("#nav-selo-jornada");
  const resumo = `${estado.pontos.toLocaleString("pt-BR")} PF`;
  if (chip) {
    chip.querySelector(".chip-jornada-texto").textContent = resumo;
    chip.setAttribute("aria-label", `Jornada Financeira: patente ${estado.patente.atual.sigla}, ${estado.patente.atual.nome}, ${resumo}`);
    chip.hidden = false;
  }
  if (selo) { selo.textContent = estado.patente.atual.sigla; selo.title = `Patente ${estado.patente.atual.sigla} · ${estado.patente.atual.nome} · ${resumo}`; selo.hidden = false; }
}

function desenharFaixa(estado) {
  const f = $("#faixa-atualizacao");
  if (!f) return;
  if (!estado.aguardando) { f.hidden = true; limpar(f); return; }
  limpar(f);
  const rotulo = h("span", null, "Atualizar agora");
  const bt = h("button", { type: "button", class: "botao botao-primario botao-pequeno", dataset: { acao: "atualizar-app" } }, rotulo);
  bt.addEventListener("click", async () => {
    bt.disabled = true;
    try {
      await Atu.aplicarAtualizacao((etapa) => { rotulo.textContent = { copia: "Guardando cópia dos dados…", ativando: "Atualizando…", recarregando: "Recarregando…" }[etapa] || "Atualizando…"; });
    } catch (e) {
      toast(`Atualização cancelada: ${mensagemDeErro(e)} Seus dados e a versão atual continuam intactos.`, "erro");
      bt.disabled = false; rotulo.textContent = "Atualizar agora";
    }
  });
  f.append(icone("atualizar", { tamanho: 18 }), h("span", { class: "faixa-texto" }, `Nova versão ${estado.versaoAguardando || ""} disponível. Uma cópia de segurança dos dados é feita antes de atualizar.`), bt);
  f.hidden = false;
}

/** Tela de mensagem (erros de inicialização), sem navegação. */
export function telaMensagem({ titulo, texto, detalhe = null, acoes = [] }) {
  let raiz = document.getElementById("app");
  if (!raiz) { raiz = h("div", { id: "app" }); document.body.prepend(raiz); }
  limpar(raiz);
  raiz.className = "app app-mensagem";
  raiz.append(h("main", { class: "mensagem-cartao", role: "alert" }, h("div", { class: "mensagem-marca" }, simbolo(40)), h("h1", null, titulo), h("p", null, texto), detalhe ? h("p", { class: "texto-suave" }, detalhe) : null, acoes.length ? h("div", { class: "mensagem-acoes" }, acoes) : null));
}
