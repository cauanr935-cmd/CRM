/**
 * Importação e exportação do pipeline (SPEC §6.5).
 *
 * Fronteira com `src/server/csv` (T3.6):
 *  - importação: o parser cuida do arquivo (tamanho, UTF-8, BOM, separador `;`, aspas) e entrega
 *    TODOS os registros, cabeçalho incluído, como `LinhaCsv`. Cabeçalho, limite de linhas, valores,
 *    fases, meses e gravação são daqui;
 *  - exportação: `exportarPipeline` já devolve o texto CSV final (com BOM); a rota só responde.
 */
import 'server-only';
import { CSV_LINHAS_MAXIMO, type ExportarQuery, type ImportarResposta } from '../../contracts/api';
import { ponderadoDe } from '../../domain/calculos';
import { parseMesPlanilha } from '../../domain/datas';
import { FASES, probabilidadeDe, type Fase } from '../../domain/fases';
import { formatBRL, parseBRL } from '../../domain/money';
import { criarEmpresa, normalizarBusca } from '../repositories/empresas';
import * as repo from '../repositories/oportunidades';
import { db } from '../db';
import { ErroServico, naoEncontrado } from './erros';
import { ctxDe, type Ator } from './escopo';
import { agoraDoSistema } from './relogio';

export interface LinhaCsv {
  /** Linha do arquivo em que o registro começa; o cabeçalho é a linha 1 (PEND-002). */
  linha: number;
  celulas: string[];
}

const CABECALHO = [
  'Empresa',
  'Valor (R$)',
  'Fase',
  'Expectativa Mês Fechamento',
  '% Chance',
  'Pipeline Balanceado',
];
/** As duas últimas colunas são recalculadas e podem faltar. */
const COLUNAS_OBRIGATORIAS = 4;
const NOME_MAXIMO = 200;

const comparavel = (texto: string) => normalizarBusca(texto).replace(/\./g, '').replace(/\s+/g, ' ').trim();

const FASE_POR_ROTULO = new Map<string, Fase>([
  ...FASES.map((f) => [comparavel(f.rotulo), f.fase] as const),
  [comparavel('Negociação Avançada'), 'NEG_AVANCADA'],
]);

/** Início que o Excel interpretaria como fórmula. */
const FORMULA = /^[=+\-@\t\r]/;

function campoCsv(texto: string): string {
  const seguro = FORMULA.test(texto) ? `'${texto}` : texto;
  return /[;"\r\n]/.test(seguro) ? `"${seguro.replace(/"/g, '""')}"` : seguro;
}

/** Desfaz o apóstrofo que a exportação acrescenta. */
function textoCsv(celula: string): string {
  const texto = celula.trim();
  return texto.startsWith("'") && FORMULA.test(texto.slice(1)) ? texto.slice(1) : texto;
}

/** Sem `status`, só as ABERTA: o formato não tem coluna de status, e reimportar reabriria as demais. */
export async function exportarPipeline(ator: Ator, query: ExportarQuery = {}): Promise<string> {
  const registros = await repo.listarOportunidades(ctxDe(ator), {
    ownerId: query.ownerId,
    status: query.status ?? 'ABERTA',
  });
  const valor = (centavos: number) => formatBRL(centavos).replace(/^R\$\s/, '');
  const linhas = registros.reverse().map((o) => {
    const [ano, mes] = o.mesExpectativa.split('-');
    return [
      o.empresaNome,
      valor(o.valorCentavos),
      FASES.find((f) => f.fase === o.fase)!.rotulo,
      `${mes}/${ano}`,
      `${probabilidadeDe(o.fase)}%`,
      valor(ponderadoDe(repo.paraCalc(o))),
    ];
  });
  const texto = [CABECALHO, ...linhas].map((l) => l.map(campoCsv).join(';')).join('\r\n');
  return `﻿${texto}\r\n`;
}

interface LinhaValida {
  empresa: string;
  valorCentavos: number;
  fase: Fase;
  mesExpectativa: string;
}

function tentar<T>(ler: () => T, motivo: string): T {
  try {
    return ler();
  } catch {
    throw new ErroServico('VALIDACAO', motivo);
  }
}

function interpretar(celulas: string[]): LinhaValida {
  const [empresa = '', valor = '', fase = '', mes = ''] = celulas.map(textoCsv);
  if (!empresa) throw new ErroServico('VALIDACAO', 'Informe o nome da empresa.');
  if (empresa.length > NOME_MAXIMO) {
    throw new ErroServico('VALIDACAO', `Nome da empresa com mais de ${NOME_MAXIMO} caracteres.`);
  }
  const valorCentavos = tentar(() => parseBRL(valor), `Valor inválido: "${valor}".`);
  const faseLida = FASE_POR_ROTULO.get(comparavel(fase));
  if (!faseLida) throw new ErroServico('VALIDACAO', `Fase desconhecida: "${fase}".`);
  const mesExpectativa = tentar(() => parseMesPlanilha(mes), `Mês inválido: "${mes}".`);
  return { empresa, valorCentavos, fase: faseLida, mesExpectativa };
}

function conferirCabecalho(celulas: string[] | undefined): void {
  const confere = CABECALHO.slice(0, COLUNAS_OBRIGATORIAS).every(
    (nome, i) => comparavel((celulas?.[i] ?? '').replace('﻿', '')) === comparavel(nome),
  );
  if (!confere) {
    throw new ErroServico(
      'ARQUIVO_INVALIDO',
      `Cabeçalho inválido. A primeira linha deve ser: ${CABECALHO.join(';')}`,
    );
  }
}

/**
 * Cada linha válida vira uma oportunidade ABERTA de quem importa (título = nome da empresa).
 * Empresa que não existe é criada; o nome é comparado sem diferenciar maiúsculas e acentos.
 * Linha inválida vai para `erros` e não interrompe as demais.
 */
export async function importarPipeline(
  ator: Ator,
  registros: LinhaCsv[],
  agora: Date = agoraDoSistema(),
): Promise<ImportarResposta> {
  const [cabecalho, ...resto] = registros;
  conferirCabecalho(cabecalho?.celulas);
  const dados = resto.filter((r) => r.celulas.some((c) => c.trim() !== ''));
  if (dados.length > CSV_LINHAS_MAXIMO) {
    throw new ErroServico(
      'ARQUIVO_INVALIDO',
      `O arquivo tem mais de ${CSV_LINHAS_MAXIMO} linhas. Divida-o e importe em partes.`,
    );
  }

  const existentes = await db.empresa.findMany({
    select: { id: true, nome: true },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
  });
  const empresas = new Map<string, string>();
  for (const e of existentes) {
    const chave = normalizarBusca(e.nome.trim());
    if (!empresas.has(chave)) empresas.set(chave, e.id);
  }

  const resultado: ImportarResposta = { criadas: 0, erros: [] };
  for (const { linha, celulas } of dados) {
    let lida: LinhaValida;
    try {
      lida = interpretar(celulas);
    } catch (erro) {
      if (!(erro instanceof ErroServico)) throw erro;
      resultado.erros.push({ linha, motivo: erro.message });
      continue;
    }
    const chave = normalizarBusca(lida.empresa);
    const empresaId = empresas.get(chave) ?? (await criarEmpresa(ator, { nome: lida.empresa })).id;
    empresas.set(chave, empresaId);
    const criada = await repo.criarOportunidade(
      ctxDe(ator),
      {
        titulo: lida.empresa,
        empresaId,
        valorCentavos: lida.valorCentavos,
        fase: lida.fase,
        mesExpectativa: lida.mesExpectativa,
      },
      agora,
    );
    if (!criada) throw naoEncontrado();
    resultado.criadas += 1;
  }
  return resultado;
}
