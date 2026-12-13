import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import livro from '../../fixtures/livro-cap2.json';
import { ponderadoDe, resumoPipeline } from './calculos';
import { FASES, type Fase } from './fases';
import type { OportunidadeCalc, Status } from './tipos';

const HOJE = new Date('2027-03-15T12:00:00-03:00');

function op(valorCentavos: number, fase: Fase, status: Status = 'ABERTA'): OportunidadeCalc {
  return {
    id: `${fase}-${status}-${valorCentavos}`,
    valorCentavos,
    fase,
    status,
    mesExpectativa: '2027-03',
    ultimaInteracaoEm: HOJE,
    ownerId: 'u1',
  };
}

const dataset = livro.oportunidades.map((o) => op(o.valorCentavos, o.fase as Fase, o.status as Status));
const dourado = { brutoCentavos: 64000000, ponderadoCentavos: 35300000, diferencaPct: 44.84, qtdAbertas: 6 };

describe('@etapa1 resumoPipeline', () => {
  it('AC-1.1-a teste dourado do livro', () => {
    expect(resumoPipeline(dataset)).toEqual(dourado);
  });

  it('AC-1.1-b lista vazia não divide por zero', () => {
    expect(resumoPipeline([])).toEqual({ brutoCentavos: 0, ponderadoCentavos: 0, diferencaPct: 0, qtdAbertas: 0 });
  });

  it('AC-1.1-c ignora GANHA e PERDIDA', () => {
    const fechadas = [op(99999900, 'FECHAMENTO', 'GANHA'), op(99999900, 'NEGOCIACAO', 'PERDIDA')];
    expect(resumoPipeline([...dataset, ...fechadas])).toEqual(dourado);
  });

  it('AC-1.1-d arredonda meio para cima', () => {
    expect([333, 335].map((v) => ponderadoDe(op(v, 'REUNIAO')))).toEqual([33, 34]);
  });

  it('RN-08 soma os ponderados individuais, já arredondados', () => {
    expect(resumoPipeline([op(335, 'REUNIAO'), op(335, 'REUNIAO')]).ponderadoCentavos).toBe(68);
  });

  it('AC-1.1-e 0 <= ponderado <= 0,9 x bruto + n', () => {
    const arbitrario = fc
      .record({
        valor: fc.integer({ min: 0, max: 1_000_000_000 }),
        fase: fc.constantFrom(...FASES.map((f) => f.fase)),
        status: fc.constantFrom<Status>('ABERTA', 'GANHA', 'PERDIDA'),
      })
      .map((r) => op(r.valor, r.fase, r.status));
    fc.assert(
      fc.property(fc.array(arbitrario, { maxLength: 50 }), (os) => {
        const r = resumoPipeline(os);
        expect(r.ponderadoCentavos).toBeGreaterThanOrEqual(0);
        expect(r.ponderadoCentavos * 10).toBeLessThanOrEqual(r.brutoCentavos * 9 + r.qtdAbertas * 10);
      }),
      { numRuns: 1000 },
    );
  });
});
