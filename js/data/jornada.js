// Jornada Financeira — camada de dados.
//
// Lê os dados financeiros (SEM alterá-los), roda o motor de progressão (js/progressao) e grava o resultado nas lojas
// próprias da Jornada: "temporadas" e "eventosProgressao" (o diário: cada concessão com evento, data, pontos, origem e
// temporada). Garantias:
//  * nenhuma loja financeira é aberta para escrita aqui: a Jornada só observa;
//  * avaliações são feitas uma de cada vez (fila) e cada uma grava numa ÚNICA transação, com cada registro validado;
//  * a chave de cada concessão é única no banco (índice "chave"): repetir a avaliação, abrir o app em duas abas ou
//    restaurar a mesma ação nunca duplica pontos;
//  * encerrar uma temporada congela o resultado dela e abre a seguinte com 0 PF. Nenhum dado financeiro muda.
import { abrir, transacao, aoGravar, agoraISO } from "./database.js";
import { montarConfig, definir } from "./configuracoes.js";
import { estadoJornada } from "../progressao/motor.js";
import { avaliarJornada } from "../progressao/ciclo.js";
import { titulosDesbloqueados } from "../progressao/titulos.js";
import { exigirValido, ErroValidacao } from "../nucleo/validacao.js";
import { hojeISO } from "../nucleo/datas.js";

const FINANCEIRAS = ["categorias", "receitas", "despesas", "orcamentos", "metas", "movimentosMeta"];
/** Gravações nestas lojas pedem uma reavaliação (o histórico entra por causa do registro de backup exportado). */
export const GATILHOS = new Set([...FINANCEIRAS, "historico"]);
export const PREFERENCIAS = ["jornadaAnimacoes", "jornadaEfeitos", "jornadaNotificacoes", "jornadaSons"];

const ouvintes = new Set(), observadores = new Set();
/** `fn({novos, estado})` é chamado quando uma avaliação grava concessões novas (para avisos e celebrações). */
export function aoConceder(fn) { ouvintes.add(fn); return () => ouvintes.delete(fn); }
/** `fn({novos, estado})` é chamado depois de TODA avaliação (indicadores da moldura). */
export function aoAvaliar(fn) { observadores.add(fn); return () => observadores.delete(fn); }

/** Retrato de leitura de tudo que a Jornada usa, numa transação só. null se o banco ainda não tem as lojas da Jornada. */
async function lerTudo() {
  const db = await abrir();
  if (!db.objectStoreNames.contains("temporadas") || !db.objectStoreNames.contains("eventosProgressao")) return null;
  return transacao([...FINANCEIRAS, "historico", "configuracoes", "temporadas", "eventosProgressao"], "readonly", async (t) => {
    const r = {};
    for (const l of FINANCEIRAS) r[l] = await t[l].todos();
    r.historico = await t.historico.porIndice("entidade", "backup"); // da auditoria, só as exportações de backup contam
    r.configuracoes = await t.configuracoes.todos();
    r.temporadas = await t.temporadas.todos();
    r.eventosProgressao = await t.eventosProgressao.todos();
    return r;
  });
}

async function avaliarAgora({ confirmar = null } = {}) {
  const b = await lerTudo();
  if (!b) return { disponivel: false, novos: [], estado: null, livro: [], temporadas: [] };
  const hoje = hojeISO(), agora = agoraISO();
  const cfg = montarConfig(b.configuracoes);
  const dados = { categorias: b.categorias, receitas: b.receitas, despesas: b.despesas, orcamentos: b.orcamentos, metas: b.metas, movimentosMeta: b.movimentosMeta, historico: b.historico };
  const ciclo = avaliarJornada({ dados, cfg, hoje, agora, livro: b.eventosProgressao, temporadas: b.temporadas, confirmar });

  let gravados = [], livro = ciclo.livro, temporadas = [...new Map([...b.temporadas, ...ciclo.temporadas].map((t) => [t.ano, t])).values()];
  if (ciclo.novos.length || ciclo.temporadas.length) {
    const r = await transacao(["temporadas", "eventosProgressao"], "readwrite", async (t) => {
      for (const temp of ciclo.temporadas) {
        const atual = await t.temporadas.obter(temp.ano);
        if (atual && (atual.status === "concluida" || temp.status === "ativa")) continue; // outra aba chegou antes
        exigirValido("temporadas", temp, "Temporada");
        await t.temporadas.salvar(temp);
      }
      const ok = [];
      for (const reg of ciclo.novos) {
        if (await t.eventosProgressao.umPorIndice("chave", reg.chave)) continue; // já concedido: nunca duplica
        exigirValido("eventosProgressao", { id: 1, ...reg }, "Registro da Jornada");
        ok.push({ id: await t.eventosProgressao.adicionar(reg), ...reg });
      }
      return { ok, livro: await t.eventosProgressao.todos(), temporadas: await t.temporadas.todos() };
    });
    gravados = r.ok; livro = r.livro; temporadas = r.temporadas;
  }
  const temporada = temporadas.find((t) => t.status === "ativa") || ciclo.ativa;
  const estado = estadoJornada({ temporada, temporadas, livro, fatos: ciclo.fatos, hoje, cfg });
  for (const fn of observadores) { try { fn({ novos: gravados, estado }); } catch (_) { /* indicador não afeta o que foi gravado */ } }
  if (gravados.length) for (const fn of ouvintes) { try { fn({ novos: gravados, estado }); } catch (_) { /* aviso não afeta o que foi gravado */ } }
  return { disponivel: true, novos: gravados, estado, livro, temporadas, cfg, hoje };
}

let fila = Promise.resolve();
/**
 * Avalia a Jornada (uma avaliação por vez) e devolve { disponivel, novos, estado, livro, temporadas }.
 * @param {{confirmar?: string|null}} opcoes  confirmar: "AAAA-MM" de um mês terminado que o usuário pediu para fechar
 */
export function avaliar(opcoes = {}) {
  const vez = fila.then(() => avaliarAgora(opcoes));
  fila = vez.catch(() => {});
  return vez;
}
/** "Fechar mês": congela agora um mês já terminado (sem esperar o prazo para lançamentos atrasados). */
export const fecharMes = (ref) => avaliar({ confirmar: ref });

/** Escolhe o título exibido (só títulos desbloqueados) ou nenhum (null). */
export async function escolherTitulo(id) {
  if (id !== null) {
    const livro = await transacao(["eventosProgressao"], "readonly", (t) => t.eventosProgressao.todos());
    if (!titulosDesbloqueados(livro).includes(id)) throw new ErroValidacao("Este título ainda não foi desbloqueado.");
  }
  return definir("jornadaTitulo", id);
}
/** Liga/desliga animações, efeitos, notificações e sons da Jornada. */
export async function definirPreferencia(chave, valor) {
  if (!PREFERENCIAS.includes(chave)) throw new ErroValidacao(`Preferência desconhecida: ${chave}`);
  return definir(chave, valor === true);
}

let gatilhosAtivos = false, espera = null;
/** Reavalia sozinho depois de gravações financeiras (agrupadas) e quando o app volta a ficar visível (novo dia). */
export function iniciarGatilhos({ atraso = 350 } = {}) {
  if (gatilhosAtivos) return;
  gatilhosAtivos = true;
  const agendar = () => {
    clearTimeout(espera);
    espera = setTimeout(() => { espera = null; avaliar().catch((e) => console.warn("Jornada: avaliação não concluída", e)); }, atraso);
  };
  aoGravar((lojas) => { if (lojas.some((l) => GATILHOS.has(l))) agendar(); });
  if (globalThis.document) document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") agendar(); });
}
