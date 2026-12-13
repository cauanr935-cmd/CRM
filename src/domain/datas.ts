import { FUSO } from './config';

const criarFormatador = (tz: string) =>
  new Intl.DateTimeFormat('en-US', { timeZone: tz, year: 'numeric', month: '2-digit' });
// Criar o formatador é caro e `mesDe` roda por oportunidade (AC-3.4-d).
const formatadorPadrao = criarFormatador(FUSO);

export function mesDe(d: Date, tz: string = FUSO): string {
  const partes = (tz === FUSO ? formatadorPadrao : criarFormatador(tz)).formatToParts(d);
  const valor = (tipo: string) => partes.find((p) => p.type === tipo)?.value;
  return `${valor('year')}-${valor('month')}`;
}

export function mesAtual(hoje: Date): string {
  return mesDe(hoje);
}

const MESES = [
  'janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
];

/** Aceita "MM/AAAA", "AAAA-MM", "março/2027" e "Mar/27"; devolve "YYYY-MM". */
export function parseMesPlanilha(texto: string): string {
  const t = texto.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  let ano: number | undefined;
  let mes: number | undefined;
  let m: RegExpExecArray | null;
  if ((m = /^(\d{1,2})\/(\d{4})$/.exec(t))) {
    mes = Number(m[1]);
    ano = Number(m[2]);
  } else if ((m = /^(\d{4})-(\d{2})$/.exec(t))) {
    ano = Number(m[1]);
    mes = Number(m[2]);
  } else if ((m = /^([a-z]+)\.?\s*(?:\/|\s+de\s+|\s+)\s*(\d{4}|\d{2})$/.exec(t))) {
    const nome = m[1];
    mes = MESES.findIndex((x) => x === nome || (nome.length === 3 && x.startsWith(nome))) + 1;
    ano = m[2].length === 2 ? 2000 + Number(m[2]) : Number(m[2]);
  }
  if (!ano || ano < 2000 || !mes || mes < 1 || mes > 12) throw new Error(`Mês inválido: "${texto}"`);
  return `${ano}-${String(mes).padStart(2, '0')}`;
}
