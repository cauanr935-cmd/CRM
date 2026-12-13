/** T3.4: GET /api/dashboard por HTTP (handler real, sessão simulada, db_test com o seed). */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const sessao = vi.hoisted(() => ({ userId: null as string | null }));

vi.mock('@/server/auth/nextauth', () => ({
  auth: async () => (sessao.userId ? { user: { id: sessao.userId } } : null),
  handlers: {},
  signIn: vi.fn(),
  signOut: vi.fn(),
}));

import { GET } from '@/app/api/dashboard/route';
import { dashboardRespostaSchema, erroSchema, type DashboardResposta } from '@/contracts/api';
import { db } from '@/server/db';
import { fixarRelogio } from '@/server/services/relogio';
import { semear } from '../../prisma/seed';
import { zerarBanco } from './setup';

const ANA = 'seed-user-ana';
const BRUNO = 'seed-user-bruno';
const GESTOR = 'seed-user-gestor';
const AGORA = new Date('2027-03-10T15:00:00-03:00');
const RESUMO_DO_LIVRO = {
  brutoCentavos: 64000000,
  ponderadoCentavos: 35300000,
  diferencaPct: 44.84,
  qtdAbertas: 6,
};

const pedir = (query = '') => GET(new Request(`http://localhost/api/dashboard${query}`));

async function dashboard(userId: string, query = ''): Promise<DashboardResposta> {
  sessao.userId = userId;
  const resposta = await pedir(query);
  expect(resposta.status).toBe(200);
  const corpo = await resposta.json();
  // AC-3.4-c: o `toEqual` também acusa campo que o contrato não prevê (o zod o descartaria).
  const lido = dashboardRespostaSchema.parse(corpo);
  expect(lido).toEqual(corpo);
  return lido;
}

async function erro(userId: string | null, query = '') {
  sessao.userId = userId;
  const resposta = await pedir(query);
  return { status: resposta.status, ...erroSchema.parse(await resposta.json()).error };
}

/** Soma direto do banco, sem passar pelos serviços. */
async function brutoNoBanco(ownerId: string): Promise<number> {
  const { _sum } = await db.oportunidade.aggregate({
    where: { ownerId, status: 'ABERTA', deletedAt: null },
    _sum: { valorCentavos: true },
  });
  return Number(_sum.valorCentavos);
}

beforeAll(async () => {
  await zerarBanco();
  await semear(db, AGORA);
});
beforeEach(() => {
  fixarRelogio(AGORA);
});
afterEach(() => {
  fixarRelogio(null);
  sessao.userId = null;
});
afterAll(async () => {
  await db.$disconnect();
});

describe('GET /api/dashboard', () => {
  it('AC-3.4-a: a Ana recebe o resumo do teste dourado', async () => {
    const d = await dashboard(ANA);
    expect(d.resumo).toEqual(RESUMO_DO_LIVRO);
    expect(d.mes).toBe('2027-03');
    expect(d.porFase).toHaveLength(6);
    expect(d.forecast.metaCentavos).toBe(40000000);
    expect(d.porVendedor).toBeNull();
  });

  it('AC-3.4-b: o gestor com ownerId=time soma Ana e Bruno', async () => {
    const [daAna, doBruno] = [await brutoNoBanco(ANA), await brutoNoBanco(BRUNO)];
    const time = await dashboard(GESTOR, '?ownerId=time');
    expect(time.resumo.brutoCentavos).toBe(daAna + doBruno);
    expect(time.porVendedor?.map((v) => [v.userId, v.resumo.brutoCentavos])).toEqual([
      [ANA, daAna],
      [BRUNO, doBruno],
    ]);
    // Sem `ownerId`, ou vazio, o gestor também vê o time.
    expect(await dashboard(GESTOR)).toEqual(time);
    expect(await dashboard(GESTOR, '?ownerId=&mes=')).toEqual(time);
  });

  it('o gestor filtra por vendedor', async () => {
    const d = await dashboard(GESTOR, `?ownerId=${BRUNO}`);
    expect(d.resumo.brutoCentavos).toBe(await brutoNoBanco(BRUNO));
    expect(d.porVendedor).toBeNull();
  });

  it('o ownerId de um vendedor é ignorado (RN-31)', async () => {
    for (const query of [`?ownerId=${BRUNO}`, '?ownerId=time', '?ownerId=ninguem']) {
      const d = await dashboard(ANA, query);
      expect(d.resumo).toEqual(RESUMO_DO_LIVRO);
      expect(d.porVendedor).toBeNull();
    }
  });

  it('`mes` muda o forecast e a meta, não o funil', async () => {
    const d = await dashboard(ANA, '?mes=2027-04');
    expect(d.mes).toBe('2027-04');
    expect(d.forecast.metaCentavos).toBeNull();
    expect(d.forecast.coberturaPct).toBeNull();
    expect(d.resumo).toEqual(RESUMO_DO_LIVRO);
  });

  it('sem sessão é 401', async () => {
    expect(await erro(null)).toMatchObject({ status: 401, code: 'NAO_AUTENTICADO' });
  });

  it('usuário inativo é 401', async () => {
    await db.user.update({ where: { id: BRUNO }, data: { ativo: false } });
    try {
      expect(await erro(BRUNO)).toMatchObject({ status: 401, code: 'NAO_AUTENTICADO' });
    } finally {
      await db.user.update({ where: { id: BRUNO }, data: { ativo: true } });
    }
  });

  it('gestor pedindo um vendedor que não existe é 404', async () => {
    expect(await erro(GESTOR, '?ownerId=ninguem')).toMatchObject({ status: 404, code: 'NAO_ENCONTRADO' });
  });

  it.each(['2027-13', '2027-3', 'marco'])('mes inválido (%s) é 400 com o campo', async (mes) => {
    const e = await erro(ANA, `?mes=${mes}`);
    expect(e).toMatchObject({ status: 400, code: 'VALIDACAO' });
    expect(e.details).toEqual([expect.objectContaining({ campo: 'mes' })]);
  });
});
