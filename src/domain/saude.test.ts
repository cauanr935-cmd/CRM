import { describe, expect, it } from 'vitest';
import livro from '../../fixtures/livro-cap2.json';
import type { Fase } from './fases';
import { alertas, type Alerta } from './saude';
import type { OportunidadeCalc, Status } from './tipos';

const HOJE = new Date('2027-03-15T12:00:00-03:00');
const DIA = 24 * 60 * 60 * 1000;
const dias = (n: number) => new Date(HOJE.getTime() + n * DIA);

let seq = 0;
/** Oportunidade saudável por padrão: não gera nenhum alerta individual. */
function op(extra: Partial<OportunidadeCalc> = {}): OportunidadeCalc {
  seq += 1;
  return {
    id: `op-${seq}`,
    valorCentavos: 100000,
    fase: 'REUNIAO',
    status: 'ABERTA',
    mesExpectativa: '2027-05',
    proximaAcaoEm: dias(3),
    ultimaInteracaoEm: dias(-1),
    ownerId: 'u1',
    ...extra,
  };
}
const varias = (n: number, fase: Fase) => Array.from({ length: n }, () => op({ fase }));
const FUNIL = ['CONCENTRADO', 'TOPO_VAZIO', 'NADA_MADURO'];
const codigos = (l: Alerta[]) => l.map((a) => a.codigo);
const doFunil = (os: OportunidadeCalc[]) => codigos(alertas(os, HOJE, null)).filter((c) => FUNIL.includes(c));

describe('@etapa1 alertas de funil (RN-20 a RN-22)', () => {
  it('AC-1.4-a: dataset do livro saudável não gera alertas', () => {
    const os = livro.oportunidades.map((o) =>
      op({ valorCentavos: o.valorCentavos, fase: o.fase as Fase, status: o.status as Status }),
    );
    expect(alertas(os, HOJE, null)).toEqual([]);
  });

  it('AC-1.4-b: 4 em Prospecção concentram; 3 ficam abaixo do mínimo', () => {
    expect(doFunil(varias(4, 'PROSPECCAO'))).toEqual(['CONCENTRADO', 'NADA_MADURO']);
    expect(doFunil(varias(3, 'PROSPECCAO'))).toEqual(['NADA_MADURO']);
  });

  it('AC-1.4-c: 5 em Neg. Avançada concentram e deixam o topo vazio', () => {
    const l = alertas(varias(5, 'NEG_AVANCADA'), HOJE, null);
    expect(codigos(l)).toEqual(['CONCENTRADO', 'TOPO_VAZIO']);
    expect(l.map((a) => a.severidade)).toEqual(['aviso', 'critico']);
    expect(l[0].mensagem).toContain('Neg. Avançada');
  });

  it('RN-20: empate em 50% gera um único alerta', () => {
    const os = [...varias(2, 'REUNIAO'), ...varias(2, 'NEGOCIACAO')];
    expect(doFunil(os)).toEqual(['CONCENTRADO']);
  });

  it('RN-03: ganhas e perdidas não geram alerta nem contam no funil', () => {
    const ruim = { fase: 'REUNIAO' as Fase, proximaAcaoEm: null, ultimaInteracaoEm: dias(-30), mesExpectativa: '2027-01' };
    const fechadas = [op({ ...ruim, status: 'GANHA' }), op({ ...ruim, status: 'PERDIDA' })];
    const l = alertas(fechadas, HOJE, null);
    expect(codigos(l)).toEqual(['TOPO_VAZIO', 'NADA_MADURO']);
  });
});

describe('@etapa1 alertas por oportunidade (RN-23 a RN-25)', () => {
  const de = (o: OportunidadeCalc, codigo: Alerta['codigo']) =>
    alertas([o], HOJE, null).filter((a) => a.codigo === codigo);

  it('AC-1.4-d: parada só a partir de 14 dias completos', () => {
    expect(de(op({ ultimaInteracaoEm: dias(-13) }), 'PARADA')).toEqual([]);
    expect(de(op({ ultimaInteracaoEm: new Date(dias(-14).getTime() + 1) }), 'PARADA')).toEqual([]);
    const o = op({ ultimaInteracaoEm: dias(-14) });
    expect(de(o, 'PARADA')).toMatchObject([{ severidade: 'aviso', oportunidadeId: o.id }]);
  });

  it('AC-1.4-e: sem próximo passo a partir de Reunião', () => {
    const o = op({ proximaAcaoEm: null });
    expect(de(o, 'SEM_PROXIMO_PASSO')).toMatchObject([{ severidade: 'critico', oportunidadeId: o.id }]);
    expect(de(op({ proximaAcaoEm: undefined }), 'SEM_PROXIMO_PASSO')).toHaveLength(1);
    expect(de(op({ fase: 'PROSPECCAO', proximaAcaoEm: null }), 'SEM_PROXIMO_PASSO')).toEqual([]);
    expect(de(op({ proximaAcaoEm: dias(-1) }), 'SEM_PROXIMO_PASSO')).toHaveLength(1);
    expect(de(op({ proximaAcaoEm: HOJE }), 'SEM_PROXIMO_PASSO')).toEqual([]);
  });

  it('AC-1.4-f: mês anterior ao atual é atrasado', () => {
    const o = op({ mesExpectativa: '2027-02' });
    expect(de(o, 'ATRASADA')).toMatchObject([{ severidade: 'aviso', oportunidadeId: o.id }]);
  });

  it('AC-1.4-f: o mês atual não é atrasado', () => {
    expect(de(op({ mesExpectativa: '2027-03' }), 'ATRASADA')).toEqual([]);
  });
});

describe('@etapa1 meta descoberta (RN-26)', () => {
  const os = [op({ fase: 'REUNIAO' }), op({ fase: 'NEGOCIACAO' }), op({ fase: 'PROPOSTA' })];

  it('AC-1.4-f: cobertura abaixo de 100% alerta', () => {
    expect(alertas(os, HOJE, 99.99)).toMatchObject([{ codigo: 'META_DESCOBERTA', severidade: 'aviso' }]);
    expect(codigos(alertas(os, HOJE, 0))).toEqual(['META_DESCOBERTA']);
  });

  it('AC-1.4-f: meta coberta ou inexistente não alerta', () => {
    expect(alertas(os, HOJE, 100)).toEqual([]);
    expect(alertas(os, HOJE, null)).toEqual([]);
  });
});
