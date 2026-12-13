import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FASES } from '../../src/domain/fases';

const schema = readFileSync(new URL('../../prisma/schema.prisma', import.meta.url), 'utf8');

function valoresDoEnum(nome: string): string[] {
  const bloco = schema.match(new RegExp(`^enum ${nome} \\{([^}]*)\\}`, 'm'));
  if (!bloco) throw new Error(`enum ${nome} não encontrado no schema`);
  return bloco[1]
    .replace(/\/\/.*$/gm, '')
    .split(/\s+/)
    .filter(Boolean);
}

describe('@etapa0 contrato: enum Fase do Prisma x src/domain/fases.ts', () => {
  it('tem os mesmos 6 valores, na mesma ordem', () => {
    const valores = valoresDoEnum('Fase');
    expect(valores).toHaveLength(6);
    expect(valores).toEqual(FASES.map((f) => f.fase));
  });
});
