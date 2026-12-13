/** AC-2.1-b, c e d: roda o `pnpm db:seed` de verdade contra o db_test. */
import { spawnSync } from 'node:child_process';
import { compare } from 'bcryptjs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import livro from '../../fixtures/livro-cap2.json';
import { mesAtual } from '@/domain/datas';
import { db } from '@/server/db';
import { zerarBanco } from './setup';

function rodarSeed(env: Record<string, string> = {}) {
  // DATABASE_URL já é a do db_test (vitest.integration.config.ts).
  return spawnSync('pnpm', ['db:seed'], { encoding: 'utf8', env: { ...process.env, ...env } });
}

async function contar() {
  return {
    usuarios: await db.user.count(),
    empresas: await db.empresa.count(),
    oportunidades: await db.oportunidade.count(),
    historicos: await db.historicoFase.count(),
    metas: await db.meta.count(),
  };
}

const ESPERADO = { usuarios: 3, empresas: 10, oportunidades: 10, historicos: 10, metas: 2 };

describe('seed (T2.1)', () => {
  beforeAll(async () => {
    await zerarBanco();
  });

  afterAll(async () => {
    await db.$disconnect();
  });

  it('AC-2.1-d: recusa rodar com NODE_ENV=production e não grava nada', async () => {
    const r = rodarSeed({ NODE_ENV: 'production' });
    expect(r.status).not.toBe(0);
    expect(r.stdout + r.stderr).toContain('Seed recusado');
    expect(await db.user.count()).toBe(0);
  });

  it('AC-2.1-b: duas execuções seguidas saem com 0 e não duplicam', async () => {
    const primeira = rodarSeed();
    expect(primeira.status, primeira.stderr).toBe(0);
    expect(await contar()).toEqual(ESPERADO);

    const segunda = rodarSeed();
    expect(segunda.status, segunda.stderr).toBe(0);
    expect(await contar()).toEqual(ESPERADO);
  });

  it('AC-2.1-c: as abertas da Ana somam 64000000 centavos', async () => {
    const soma = await db.oportunidade.aggregate({
      _sum: { valorCentavos: true },
      where: { owner: { email: 'ana@demo.local' }, status: 'ABERTA', deletedAt: null },
    });
    expect(soma._sum.valorCentavos).toBe(BigInt(livro.esperado.brutoCentavos));
  });

  it('usuários com papel certo e senha em bcrypt custo 10', async () => {
    const usuarios = await db.user.findMany({ orderBy: { email: 'asc' } });
    expect(usuarios.map((u) => [u.email, u.role])).toEqual([
      ['ana@demo.local', 'VENDEDOR'],
      ['bruno@demo.local', 'VENDEDOR'],
      ['gestor@demo.local', 'GESTOR'],
    ]);
    for (const u of usuarios) {
      expect(u.senhaHash).toMatch(/^\$2[aby]\$10\$/);
      expect(await compare(process.env.SEED_PASSWORD || 'demo1234', u.senhaHash)).toBe(true);
    }
  });

  it('cada oportunidade tem o histórico de criação; as da Ana não estão atrasadas', async () => {
    const oportunidades = await db.oportunidade.findMany({ include: { historico: true, owner: true } });
    for (const o of oportunidades) {
      expect(o.historico).toEqual([
        expect.objectContaining({ deFase: null, paraFase: o.fase, paraStatus: 'ABERTA', userId: o.ownerId }),
      ]);
    }
    const mes = mesAtual(new Date());
    const daAna = oportunidades.filter((o) => o.owner.email === 'ana@demo.local');
    expect(daAna).toHaveLength(6);
    expect(daAna.every((o) => o.mesExpectativa >= mes)).toBe(true);
    const comAcaoFutura = oportunidades.filter((o) => o.proximaAcaoEm && o.proximaAcaoEm > new Date());
    expect(comAcaoFutura.length).toBeGreaterThan(oportunidades.length / 2);
  });
});
