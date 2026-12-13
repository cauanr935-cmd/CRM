import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FASES } from '../../src/domain/fases';

const manual = readFileSync(new URL('../../docs/MANUAL.md', import.meta.url), 'utf8');

/** Linhas de tabela "| Fase | NN% | ..." do manual, na ordem em que aparecem. */
const linhasDeFase = [...manual.matchAll(/^\|\s*([^|]+?)\s*\|\s*(\d+)%\s*\|/gm)].map((m) => [m[1], Number(m[2])]);

describe('@etapa5 contrato: docs/MANUAL.md x RN-01', () => {
  it('AC-5.4-b: cita as 6 fases, na ordem, com as probabilidades de src/domain/fases.ts', () => {
    expect(FASES).toHaveLength(6);
    expect(linhasDeFase).toEqual(FASES.map((f) => [f.rotulo, f.probabilidade]));
  });
});
