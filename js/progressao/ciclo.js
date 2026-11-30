// Ciclo da Jornada (lógica pura): abre a primeira temporada, avalia a temporada ativa, encerra temporadas que
// terminaram (congelando o resultado) e abre a seguinte com 0 PF. Não grava nada: devolve o que deve ser gravado.
// A camada de dados (js/data/jornada.js) lê o banco, chama esta função e grava tudo numa transação única.
import { avaliarTemporada, resumoTemporada, congeladosDe } from "./motor.js";
import { anoDe, janela, podeEncerrar, situacaoMes } from "./temporadas.js";
import { patentePorSigla } from "./patentes.js";
import { ErroValidacao } from "../nucleo/validacao.js";
import { lerChaveMes, rotuloMes } from "../nucleo/datas.js";

export const novaTemporada = (ano, agora) => ({ ano, dataInicio: janela(ano).inicio, dataFim: janela(ano).fim, status: "ativa", criadoEm: agora, encerradaEm: null, final: null });

export const registroInicio = (ano, agora) => ({
  chave: `temporada_iniciada@${ano}`, temporada: ano, tipo: "temporada", evento: "TEMPORADA_INICIADA", origem: "temporada", itemId: null, nivel: null, ref: null,
  pontos: 0, titulo: `Temporada ${ano} iniciada`, descricao: "Nova temporada: os pontos recomeçam do zero. Seus dados financeiros continuam todos aqui.", dados: null, quando: agora,
});

export function registroFim(ano, final, agora) {
  const p = patentePorSigla(final.patente);
  return {
    chave: `temporada_concluida@${ano}`, temporada: ano, tipo: "temporada", evento: "TEMPORADA_CONCLUIDA", origem: "temporada", itemId: null, nivel: null, ref: null,
    pontos: 0, titulo: `Temporada ${ano} concluída`,
    descricao: `${final.pontos} PF · patente ${final.patente}${p ? ` (${p.nome})` : ""} · nível ${final.nivel} · ${final.conquistas}/${final.totalConquistas} conquistas`,
    dados: final, quando: agora,
  };
}

/** Confere o pedido de "Fechar mês": mês já terminado, da temporada ativa, ainda não fechado. */
export function conferirMesParaFechar(ref, ano, hoje, cfg, livro) {
  if (typeof ref !== "string" || !/^\d{4}-(0[1-9]|1[0-2])$/.test(ref)) throw new ErroValidacao("Mês inválido.");
  const rot = rotuloMes(lerChaveMes(ref));
  if (anoDe(ref) !== ano) throw new ErroValidacao("Só é possível fechar meses da temporada ativa.");
  if (congeladosDe(livro).has(ref)) throw new ErroValidacao(`${rot} já foi fechado.`);
  if (!situacaoMes(lerChaveMes(ref), hoje, cfg.diaInicioMes || 1).encerrado) throw new ErroValidacao(`${rot} ainda não terminou.`);
}

/**
 * @param {{dados:object, cfg:object, hoje:string, agora:string, livro:Array, temporadas:Array, confirmar?:string|null}} p
 * @returns {{novos:Array, temporadas:Array, ativa:object, fatos:object, livro:Array}}
 *   novos: registros do diário a gravar (sem id) · temporadas: registros de temporada a gravar (novos ou encerrados)
 *   ativa: a temporada ativa depois do ciclo · fatos: fatos dela · livro: o diário com os novos registros
 */
export function avaliarJornada({ dados, cfg, hoje, agora, livro: livroAtual, temporadas: lista, confirmar = null }) {
  const livro = livroAtual.slice();
  const temporadas = new Map(lista.map((t) => [t.ano, t]));
  const novos = [], paraGravar = new Map();
  const acrescentar = (...regs) => { for (const r of regs) { novos.push(r); livro.push(r); } };
  const guardar = (t) => { temporadas.set(t.ano, t); paraGravar.set(t.ano, t); };
  const anoHoje = anoDe(hoje), diaInicio = cfg.diaInicioMes || 1;

  let ativa = [...temporadas.values()].find((t) => t.status === "ativa");
  if (!ativa) { // primeira abertura com a Jornada (ou dados restaurados sem temporada): começa no ano atual
    ativa = novaTemporada(Math.max(anoHoje, Math.max(0, ...temporadas.keys()) + 1), agora);
    guardar(ativa);
    acrescentar(registroInicio(ativa.ano, agora));
  }
  if (confirmar !== null) conferirMesParaFechar(confirmar, ativa.ano, hoje, cfg, livro);

  let fatos;
  for (;;) {
    const r = avaliarTemporada({ ano: ativa.ano, dados, cfg, hoje, agora, livro, confirmar });
    acrescentar(...r.novos);
    fatos = r.fatos;
    // a temporada termina em 31/12 e é encerrada quando dezembro fecha; se o app ficou fechado por mais de um ano,
    // as temporadas que faltam são encerradas em sequência, cada uma com o seu próprio resultado
    if (!(ativa.ano < anoHoje && podeEncerrar(ativa.ano, hoje, diaInicio, confirmar === `${ativa.ano}-12`))) break;
    const final = resumoTemporada({ ano: ativa.ano, livro, fatos });
    guardar({ ...ativa, status: "concluida", encerradaEm: agora, final });
    acrescentar(registroFim(ativa.ano, final, agora));
    ativa = novaTemporada(ativa.ano + 1, agora);
    guardar(ativa);
    acrescentar(registroInicio(ativa.ano, agora));
  }
  return { novos, temporadas: [...paraGravar.values()], ativa, fatos, livro };
}
