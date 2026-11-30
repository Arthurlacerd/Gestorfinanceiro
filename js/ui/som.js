// Sons da Jornada (desligados por padrão: Configurações › Jornada). Tons curtos gerados na hora com Web Audio —
// nenhum arquivo de áudio, nenhuma rede. Se o navegador não permitir tocar, fica em silêncio.
let contexto = null;

function ctx() {
  if (contexto) return contexto;
  const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!AC) return null;
  try { contexto = new AC(); } catch (_) { contexto = null; }
  return contexto;
}

/** Notas (Hz) em sequência, curtas e baixas. tipo: "conquista" | "patente" | "aviso". */
export function tocar(tipo = "conquista") {
  const c = ctx();
  if (!c) return;
  try {
    if (c.state === "suspended") c.resume().catch(() => {});
    const notas = { conquista: [660, 880], patente: [523, 659, 784, 1047], aviso: [740] }[tipo] || [660];
    const t0 = c.currentTime + 0.02;
    notas.forEach((f, i) => {
      const o = c.createOscillator(), g = c.createGain();
      o.type = "sine";
      o.frequency.value = f;
      const ini = t0 + i * 0.11;
      g.gain.setValueAtTime(0.0001, ini);
      g.gain.exponentialRampToValueAtTime(0.08, ini + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, ini + 0.22);
      o.connect(g).connect(c.destination);
      o.start(ini);
      o.stop(ini + 0.25);
    });
  } catch (_) { /* som é opcional */ }
}
