import { describe, expect, it } from 'vitest';
import { FASES } from './fases';
import type { Result } from './tipos';
import { camposDeReabertura, validarGanho, validarMudancaFase, validarPerda } from './transicoes';

const campos = (r: Result) => (r.ok ? [] : r.erros.map((e) => e.campo));

describe('@etapa1 transicoes', () => {
  // Linhas = de, colunas = para, na ordem de RN-01. 1 = pulou fases.
  const MATRIZ = ['001111', '000111', '000011', '000001', '000000', '000000'];
  const casos = FASES.flatMap((de, i) => FASES.map((para, j) => [de.fase, para.fase, MATRIZ[i][j] === '1'] as const));

  it.each(casos)('AC-1.5-a %s -> %s: pulouFases = %s', (de, para, pulouFases) => {
    expect(validarMudancaFase(de, para)).toEqual({ ok: true, pulouFases });
  });

  it('AC-1.5-b OUTRO exige detalhe', () => {
    for (const detalhePerda of [undefined, '', '   ']) {
      expect(campos(validarPerda({ motivoPerda: 'OUTRO', detalhePerda }))).toEqual(['detalhePerda']);
    }
    expect(validarPerda({ motivoPerda: 'OUTRO', detalhePerda: 'Mudou a diretoria' })).toEqual({ ok: true });
  });

  it.each(['PRECO', 'TIMING', 'CONCORRENTE', 'SEM_RESPOSTA', 'SEM_ORCAMENTO', 'SEM_FIT'])(
    'RN-05 aceita %s sem detalhe',
    (motivoPerda) => {
      expect(validarPerda({ motivoPerda })).toEqual({ ok: true });
    },
  );

  it('RN-05 rejeita motivo ausente ou desconhecido e detalhe inválido', () => {
    expect(campos(validarPerda({}))).toEqual(['motivoPerda']);
    expect(campos(validarPerda({ motivoPerda: 'PREGUICA' }))).toEqual(['motivoPerda']);
    expect(campos(validarPerda({ motivoPerda: 'PRECO', detalhePerda: 5 }))).toEqual(['detalhePerda']);
    expect(campos(validarPerda({ motivoPerda: 'PRECO', detalhePerda: 'a'.repeat(1001) }))).toEqual(['detalhePerda']);
  });

  it('AC-1.5-c ganho sem campos é válido (padrões ficam com o chamador)', () => {
    expect(validarGanho({})).toEqual({ ok: true });
  });

  it.each([
    { valorFechadoCentavos: 0 },
    { valorFechadoCentavos: 5000000, fechadaEm: '2027-03-31T23:00:00-03:00' },
    { fechadaEm: '2027-04-01T02:00:00.000Z' },
    { fechadaEm: new Date('2027-04-01T02:00:00Z') },
  ])('RN-04 aceita %o', (input) => {
    expect(validarGanho(input)).toEqual({ ok: true });
  });

  it.each([-1, 1.5, Number.MAX_SAFE_INTEGER + 1, NaN, '100', null])('RN-04 rejeita valor %s', (v) => {
    expect(campos(validarGanho({ valorFechadoCentavos: v }))).toEqual(['valorFechadoCentavos']);
  });

  it.each(['ontem', '2027-04-01', '2027-13-01T00:00:00Z', new Date('x'), 0, null])('RN-04 rejeita data %s', (d) => {
    expect(campos(validarGanho({ fechadaEm: d }))).toEqual(['fechadaEm']);
  });

  it.each([null, undefined, 'x', []])('rejeita entrada que não é objeto: %s', (input) => {
    expect(validarGanho(input).ok).toBe(false);
    expect(validarPerda(input).ok).toBe(false);
  });

  it('RN-06 reabertura limpa fechamento e perda e não mexe na fase', () => {
    expect(camposDeReabertura()).toEqual({
      status: 'ABERTA',
      motivoPerda: null,
      detalhePerda: null,
      valorFechadoCentavos: null,
      fechadaEm: null,
    });
  });
});
