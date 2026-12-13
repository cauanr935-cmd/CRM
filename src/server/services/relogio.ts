/**
 * Relógio dos serviços e dias no fuso do projeto. Todo serviço que depende da data recebe `agora`
 * por parâmetro, com `agoraDoSistema()` como padrão.
 *
 * Para fixar o relógio em testes HTTP:
 *  - no mesmo processo (handler chamado pelo vitest): `fixarRelogio('2027-03-10T12:00:00-03:00')`,
 *    e `fixarRelogio(null)` no afterEach;
 *  - em servidor separado: variável de ambiente `RELOGIO_FIXO` (ISO 8601), ignorada em produção.
 */
import 'server-only';
import { FUSO } from '../../domain/config';

let fixo: Date | null = null;

function instanteValido(valor: Date | string): Date {
  const data = new Date(valor);
  if (Number.isNaN(data.getTime())) throw new Error('Data inválida para o relógio fixo.');
  return data;
}

export function fixarRelogio(instante: Date | string | null): void {
  fixo = instante === null ? null : instanteValido(instante);
}

export function agoraDoSistema(): Date {
  if (fixo) return new Date(fixo);
  const doAmbiente = process.env.NODE_ENV !== 'production' && process.env.RELOGIO_FIXO;
  return doAmbiente ? instanteValido(doAmbiente) : new Date();
}

const PARTES = new Intl.DateTimeFormat('en-US', {
  timeZone: FUSO,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

/** Data e hora de parede no fuso do projeto, escritas como se fossem UTC. */
function parede(d: Date): Date {
  const p = Object.fromEntries(PARTES.formatToParts(d).map((x) => [x.type, Number(x.value)]));
  return new Date(Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second));
}

/** Instante em que começa, no fuso do projeto, o dia de `d` somado a `dias`. */
function inicioDoDia(d: Date, dias = 0): Date {
  const local = parede(d);
  const alvo = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() + dias);
  const palpite = new Date(alvo);
  return new Date(alvo - (parede(palpite).getTime() - palpite.getTime()));
}

/** Último milissegundo do dia de `d` no fuso do projeto. */
export function fimDoDia(d: Date): Date {
  return new Date(inicioDoDia(d, 1).getTime() - 1);
}

/**
 * Convenção: data de ação sem hora chega como 00:00 no fuso do projeto
 * ("AAAA-MM-DDT00:00:00-03:00") e vale até o fim daquele dia.
 */
export function prazoDaAcao(d: Date): Date {
  return d.getTime() === inicioDoDia(d).getTime() ? fimDoDia(d) : d;
}
