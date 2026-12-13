/**
 * AC-3.4-d [não-bloqueante]: p95 de GET /api/dashboard < 300 ms com 2.000 oportunidades.
 * Mede o handler inteiro (sessão simulada, consulta, cálculo e JSON), sem a rede.
 * O pior caso é o gestor olhando o time: todas as linhas mais a quebra por vendedor.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

const sessao = vi.hoisted(() => ({ userId: '' }));

vi.mock('@/server/auth/nextauth', () => ({
  auth: async () => ({ user: { id: sessao.userId } }),
  handlers: {},
  signIn: vi.fn(),
  signOut: vi.fn(),
}));

import { GET } from '@/app/api/dashboard/route';
import { FASES } from '@/domain/fases';
import { db } from '@/server/db';
import { zerarBanco } from '../integration/setup';

const TOTAL = 2000;
const VENDEDORES = 10;
const EMPRESAS = 200;
const AMOSTRAS = 40;
const AQUECIMENTO = 5;
const LIMITE_MS = 300;
const DIA_MS = 24 * 60 * 60 * 1000;

const serie = <T>(n: number, criar: (i: number) => T) => Array.from({ length: n }, (_, i) => criar(i));

beforeAll(async () => {
  await zerarBanco();
  const agora = Date.now();
  const mes = new Date(agora).toISOString().slice(0, 7);
  await db.user.createMany({
    data: [
      { id: 'perf-gestor', nome: 'Gestor', email: 'gestor@perf.local', senhaHash: 'x', role: 'GESTOR' },
      ...serie(VENDEDORES, (i) => ({
        id: `perf-v${i}`,
        nome: `Vendedor ${i}`,
        email: `v${i}@perf.local`,
        senhaHash: 'x',
      })),
    ],
  });
  await db.empresa.createMany({
    data: serie(EMPRESAS, (i) => ({ id: `perf-e${i}`, nome: `Empresa ${i}`, criadoPorId: 'perf-gestor' })),
  });
  await db.meta.createMany({
    data: serie(VENDEDORES, (i) => ({ userId: `perf-v${i}`, mes, valorCentavos: 500_000_000 })),
  });
  // 90% abertas e 10% ganhas (as duas situações que o dashboard carrega), com datas variadas
  // para que os alertas por oportunidade apareçam em volume realista.
  await db.oportunidade.createMany({
    data: serie(TOTAL, (i) => {
      const ganha = i % 10 === 9;
      return {
        titulo: `Negócio ${i}`,
        empresaId: `perf-e${i % EMPRESAS}`,
        ownerId: `perf-v${i % VENDEDORES}`,
        valorCentavos: BigInt(100000 + i * 137),
        fase: FASES[i % FASES.length].fase,
        status: ganha ? ('GANHA' as const) : ('ABERTA' as const),
        valorFechadoCentavos: ganha ? BigInt(100000 + i) : null,
        fechadaEm: ganha ? new Date(agora) : null,
        mesExpectativa: mes,
        indicadaPorEmpresaId: i % 4 === 0 ? `perf-e${(i + 1) % EMPRESAS}` : null,
        proximaAcaoEm: i % 3 === 0 ? null : new Date(agora + 5 * DIA_MS),
        ultimaInteracaoEm: new Date(agora - (i % 28) * DIA_MS),
      };
    }),
  });
});
afterAll(async () => {
  await db.$disconnect();
});

async function p95De(userId: string): Promise<number> {
  sessao.userId = userId;
  const tempos: number[] = [];
  for (let i = 0; i < AQUECIMENTO + AMOSTRAS; i++) {
    const inicio = performance.now();
    const resposta = await GET(new Request('http://localhost/api/dashboard'));
    await resposta.text();
    const duracao = performance.now() - inicio;
    expect(resposta.status).toBe(200);
    if (i >= AQUECIMENTO) tempos.push(duracao);
  }
  tempos.sort((a, b) => a - b);
  return tempos[Math.ceil(tempos.length * 0.95) - 1];
}

describe(`desempenho do dashboard com ${TOTAL} oportunidades`, () => {
  it.each([
    ['gestor (time inteiro)', 'perf-gestor'],
    ['vendedor', 'perf-v0'],
  ])(`AC-3.4-d: p95 < ${LIMITE_MS} ms, %s`, async (perfil, userId) => {
    const p95 = await p95De(userId);
    process.stdout.write(`p95 do dashboard, ${perfil}: ${p95.toFixed(1)} ms\n`);
    expect(p95).toBeLessThan(LIMITE_MS);
  });
});
