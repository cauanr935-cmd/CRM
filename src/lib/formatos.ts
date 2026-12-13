/** Formatação para a UI (pt-BR). Nenhum cálculo de dinheiro aqui: os valores vêm prontos da API. */
import type { OportunidadeDTO, ContatoDTO, AtividadeDTO, UsuarioDTO } from '@/contracts/api';
import { mesDe } from '@/domain/datas';
import { FASES, type Fase } from '@/domain/fases';
import { formatBRL, parseBRL } from '@/domain/money';

export { formatBRL, parseBRL };

export const PRODUTO = 'Pipeline 3C';
const FUSO = 'America/Sao_Paulo';
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const percentual = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });
const data = new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, day: '2-digit', month: '2-digit', year: 'numeric' });
const dataHora = new Intl.DateTimeFormat('pt-BR', {
  timeZone: FUSO,
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

/** 44.84 -> "44,84%"; null -> "—". */
export const formatPercentual = (v: number | null): string => (v === null ? '—' : `${percentual.format(v)}%`);
/** "2027-03" -> "mar/2027". */
export const formatMes = (mes: string): string => `${MESES[Number(mes.slice(5, 7)) - 1]}/${mes.slice(0, 4)}`;
/** ISO -> "31/12/2026" (fuso de São Paulo); null -> "—". */
export const formatData = (iso: string | null): string => (iso ? data.format(new Date(iso)) : '—');
export const formatDataHora = (iso: string | null): string => (iso ? dataHora.format(new Date(iso)) : '—');

/** Mês atual "AAAA-MM" (serve de padrão para <input type="month">). */
export const mesCorrente = (): string => mesDe(new Date());

/** Valor de <input type="date"> ("2027-01-10") -> ISO da API, ao meio-dia de São Paulo (sem horário de verão). */
export const isoDeData = (dia: string): string => `${dia}T12:00:00-03:00`;
/** ISO da API -> valor de <input type="date"> no fuso de São Paulo. */
export function dataDeIso(iso: string | null): string {
  if (!iso) return '';
  const [d, m, a] = data.format(new Date(iso)).split('/');
  return `${a}-${m}-${d}`;
}

export const rotuloFase = (fase: Fase): string => FASES.find((f) => f.fase === fase)!.rotulo;

export const ROTULO_STATUS: Record<OportunidadeDTO['status'], string> = {
  ABERTA: 'Aberta',
  GANHA: 'Ganha',
  PERDIDA: 'Perdida',
};
export const ROTULO_ORIGEM: Record<OportunidadeDTO['origem'], string> = {
  INBOUND: 'Inbound',
  OUTBOUND: 'Outbound',
  INDICACAO: 'Indicação',
  OUTRO: 'Outro',
};
export const ROTULO_MOTIVO_PERDA: Record<NonNullable<OportunidadeDTO['motivoPerda']>, string> = {
  PRECO: 'Preço',
  TIMING: 'Momento (timing)',
  CONCORRENTE: 'Concorrente',
  SEM_RESPOSTA: 'Sem resposta',
  SEM_ORCAMENTO: 'Sem orçamento',
  SEM_FIT: 'Sem aderência',
  OUTRO: 'Outro',
};
export const ROTULO_ATIVIDADE: Record<AtividadeDTO['tipo'], string> = {
  LIGACAO: 'Ligação',
  REUNIAO: 'Reunião',
  EMAIL: 'E-mail',
  WHATSAPP: 'WhatsApp',
  FOLLOW_UP: 'Follow-up',
  NOTA: 'Nota',
};
export const ROTULO_PAPEL: Record<ContatoDTO['papel'], string> = {
  DECISOR: 'Decisor',
  USUARIO: 'Usuário',
  INFLUENCIADOR: 'Influenciador',
  COMPRADOR: 'Comprador',
  OUTRO: 'Outro',
};
export const ROTULO_ROLE: Record<UsuarioDTO['role'], string> = { VENDEDOR: 'Vendedor', GESTOR: 'Gestor' };
