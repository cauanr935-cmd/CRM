/** Transições de fase e status (RN-04, RN-05, RN-06, RN-28, RN-29). */
import { ordemDe, type Fase } from './fases';
import type { Result } from './tipos';

type Erro = { campo: string; mensagem: string };

const MOTIVOS_PERDA = ['PRECO', 'TIMING', 'CONCORRENTE', 'SEM_RESPOSTA', 'SEM_ORCAMENTO', 'SEM_FIT', 'OUTRO'];
const MAX_DETALHE = 1000;
const ISO_COM_FUSO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;

function resultado(erros: Erro[]): Result {
  return erros.length ? { ok: false, erros } : { ok: true };
}

function ehObjeto(input: unknown): input is Record<string, unknown> {
  return typeof input === 'object' && input !== null && !Array.isArray(input);
}

const ENTRADA_INVALIDA: Result = { ok: false, erros: [{ campo: '', mensagem: 'Dados inválidos' }] };

function dataValida(v: unknown): boolean {
  if (v instanceof Date) return !Number.isNaN(v.getTime());
  if (typeof v !== 'string' || !ISO_COM_FUSO.test(v) || Number.isNaN(Date.parse(v))) return false;
  // Rejeita datas que o JavaScript "rola" para o dia seguinte (31/04, 24:00).
  const [ano, mes, dia, hora] = v.split(/[-T:]/).map(Number);
  const d = new Date(Date.UTC(ano, mes - 1, dia));
  return d.getUTCMonth() === mes - 1 && d.getUTCDate() === dia && hora < 24;
}

/**
 * RN-28: qualquer mudança é permitida, para frente ou para trás. `pulouFases` indica avanço de
 * mais de uma fase, que a UI precisa confirmar e o histórico registra.
 */
export function validarMudancaFase(de: Fase, para: Fase): { ok: true; pulouFases: boolean } {
  return { ok: true, pulouFases: ordemDe(para) - ordemDe(de) >= 2 };
}

/**
 * RN-04 e RN-29: ganhar é permitido de qualquer fase (a confirmação fora de Fechamento é da UI).
 * Os dois campos são opcionais; o chamador preenche os padrões:
 * `valorFechadoCentavos` = valor atual da oportunidade; `fechadaEm` = agora.
 * `fechadaEm` aceita `Date` ou texto ISO 8601 com fuso.
 */
export function validarGanho(input: unknown): Result {
  if (!ehObjeto(input)) return ENTRADA_INVALIDA;
  const { valorFechadoCentavos: valor, fechadaEm } = input;
  const erros: Erro[] = [];
  if (valor !== undefined && !(Number.isSafeInteger(valor) && (valor as number) >= 0)) {
    erros.push({ campo: 'valorFechadoCentavos', mensagem: 'Informe o valor em centavos, inteiro e não negativo' });
  }
  if (fechadaEm !== undefined && !dataValida(fechadaEm)) {
    erros.push({ campo: 'fechadaEm', mensagem: 'Data de fechamento inválida' });
  }
  return resultado(erros);
}

/** RN-05: `motivoPerda` é obrigatório; com `OUTRO`, `detalhePerda` também (até 1000 caracteres). */
export function validarPerda(input: unknown): Result {
  if (!ehObjeto(input)) return ENTRADA_INVALIDA;
  const { motivoPerda, detalhePerda } = input;
  const erros: Erro[] = [];
  if (typeof motivoPerda !== 'string' || !MOTIVOS_PERDA.includes(motivoPerda)) {
    erros.push({ campo: 'motivoPerda', mensagem: 'Escolha o motivo da perda' });
  }
  if (detalhePerda !== undefined && typeof detalhePerda !== 'string') {
    erros.push({ campo: 'detalhePerda', mensagem: 'O detalhe deve ser um texto' });
  } else if (detalhePerda !== undefined && detalhePerda.trim().length > MAX_DETALHE) {
    erros.push({ campo: 'detalhePerda', mensagem: `Use no máximo ${MAX_DETALHE} caracteres` });
  } else if (motivoPerda === 'OUTRO' && !detalhePerda?.trim()) {
    erros.push({ campo: 'detalhePerda', mensagem: 'Descreva o motivo da perda' });
  }
  return resultado(erros);
}

/**
 * RN-06: campos a gravar ao reabrir uma oportunidade GANHA ou PERDIDA. A fase não aparece porque
 * é mantida. O histórico (RN-30) e `ultimaInteracaoEm` (RN-27) ficam com o chamador.
 */
export function camposDeReabertura() {
  return {
    status: 'ABERTA' as const,
    motivoPerda: null,
    detalhePerda: null,
    valorFechadoCentavos: null,
    fechadaEm: null,
  };
}
