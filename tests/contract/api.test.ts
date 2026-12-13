import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { z } from 'zod';
import { gerarApiDoc } from '../../scripts/gen-api-doc';
import * as contrato from '../../src/contracts/api';
import type { porFase, porMes, resumoPipeline } from '../../src/domain/calculos';
import { FASES } from '../../src/domain/fases';

const { ROTAS } = contrato;

/** Linhas da tabela SPEC §6.4, um item por método+rota. */
const ESPERADAS = [
  'GET /api/fases',
  'GET /api/empresas',
  'POST /api/empresas',
  'GET /api/empresas/:id',
  'PATCH /api/empresas/:id',
  'DELETE /api/empresas/:id',
  'GET /api/empresas/:id/contatos',
  'POST /api/empresas/:id/contatos',
  'PATCH /api/contatos/:id',
  'DELETE /api/contatos/:id',
  'GET /api/oportunidades',
  'POST /api/oportunidades',
  'GET /api/oportunidades/:id',
  'PATCH /api/oportunidades/:id',
  'DELETE /api/oportunidades/:id',
  'POST /api/oportunidades/:id/fase',
  'POST /api/oportunidades/:id/ganhar',
  'POST /api/oportunidades/:id/perder',
  'POST /api/oportunidades/:id/reabrir',
  'GET /api/oportunidades/:id/historico',
  'GET /api/oportunidades/:id/atividades',
  'POST /api/oportunidades/:id/atividades',
  'GET /api/dashboard',
  'GET /api/acoes-hoje',
  'GET /api/metas/:mes',
  'PUT /api/metas/:mes',
  'POST /api/meta-reversa',
  'GET /api/export/pipeline.csv',
  'POST /api/import/pipeline',
  'GET /api/usuarios',
];

/** Percorre um schema zod e devolve cada campo de objeto com o schema sem optional/nullable/default. */
function campos(schema: z.ZodType, vistos = new Set<z.ZodType>()): Array<[string, z.ZodType]> {
  if (vistos.has(schema)) return [];
  vistos.add(schema);
  const def = schema._zod.def as unknown as {
    shape?: Record<string, z.ZodType>;
    element?: z.ZodType;
    innerType?: z.ZodType;
    options?: z.ZodType[];
  };
  const filhos = [def.element, def.innerType, ...(Array.isArray(def.options) ? def.options : [])];
  return [
    ...Object.entries(def.shape ?? {}).flatMap(([nome, valor]): Array<[string, z.ZodType]> => [
      [nome, semEnvoltorio(valor)],
      ...campos(valor, vistos),
    ]),
    ...filhos.flatMap((f) => (f ? campos(f, vistos) : [])),
  ];
}

function semEnvoltorio(schema: z.ZodType): z.ZodType {
  const interno = (schema._zod.def as unknown as { innerType?: z.ZodType }).innerType;
  return interno ? semEnvoltorio(interno) : schema;
}

const todosOsCampos = Object.values(ROTAS as Record<string, contrato.DefRota>).flatMap((r) =>
  [r.params, r.query, r.body, r.response].flatMap((s) => (s ? campos(s) : [])),
);

describe('@etapa0 contrato de API', () => {
  it('AC-0.6-a: ROTAS tem 1 entrada por método+rota da tabela 6.4', () => {
    expect(Object.keys(ROTAS).sort()).toEqual([...ESPERADAS].sort());
    expect(Object.keys(ROTAS).length).toBeGreaterThanOrEqual(25);
    for (const [chave, r] of Object.entries(ROTAS)) expect(`${r.metodo} ${r.rota}`).toBe(chave);
  });

  it.each(['fase', 'status', 'probabilidade'])('AC-0.6-b: PATCH de oportunidade rejeita %s', (campo) => {
    const schema = ROTAS['PATCH /api/oportunidades/:id'].body;
    const valor = { fase: 'FECHAMENTO', status: 'GANHA', probabilidade: 90 }[campo];
    expect(schema.safeParse({ titulo: 'x' }).success).toBe(true);
    expect(schema.safeParse({ titulo: 'x', [campo]: valor }).success).toBe(false);
  });

  it('PATCH de oportunidade aceita ownerId e POST não', () => {
    expect(contrato.oportunidadeEditarSchema.safeParse({ ownerId: 'u2' }).success).toBe(true);
    expect(contrato.oportunidadeCriarSchema.shape).not.toHaveProperty('ownerId');
  });

  it('AC-0.6-c: todo campo *Centavos é inteiro não negativo', () => {
    const monetarios = todosOsCampos.filter(([nome]) => nome.endsWith('Centavos'));
    expect(monetarios.length).toBeGreaterThan(20);
    for (const [nome, schema] of monetarios) {
      expect(schema._zod.def.type, nome).toBe('number');
      expect(schema.safeParse(1).success, nome).toBe(true);
      for (const invalido of [-1, 10.5, '10', Number.MAX_SAFE_INTEGER + 1]) {
        expect(schema.safeParse(invalido).success, `${nome}=${invalido}`).toBe(false);
      }
    }
  });

  it('AC-0.6-c: nenhum número com nome monetário fica sem o sufixo Centavos', () => {
    const suspeitos = todosOsCampos
      .filter(([, schema]) => schema._zod.def.type === 'number')
      .map(([nome]) => nome)
      .filter((nome) => /valor|bruto|ponderado|realizado|forecast|ticket|meta|preco/i.test(nome))
      .filter((nome) => !nome.endsWith('Centavos') && nome !== 'pctDoBruto');
    expect(suspeitos).toEqual([]);
  });

  it('AC-0.6-d: docs/API.md está em dia', async () => {
    expect(readFileSync(resolve(__dirname, '../../docs/API.md'), 'utf8')).toBe(await gerarApiDoc());
  });

  it('erro segue o formato da SPEC §6.4', () => {
    const erro = { error: { code: 'PULO_NAO_CONFIRMADO', message: 'Confirme o pulo de fases' } };
    expect(contrato.erroSchema.safeParse(erro).success).toBe(true);
    expect(contrato.erroSchema.safeParse({ error: { code: 'OUTRO', message: 'x' } }).success).toBe(false);
    expect(contrato.ERROS.EMPRESA_COM_OPORTUNIDADES).toBe(409);
  });

  it('paginação de empresas: padrões, coerção e pageSize <= 100', () => {
    const q = contrato.empresasQuerySchema;
    expect(q.parse({})).toEqual({ page: 1, pageSize: 20 });
    expect(q.parse({ page: '2', pageSize: '100' })).toEqual({ page: 2, pageSize: 100 });
    expect(q.safeParse({ pageSize: '101' }).success).toBe(false);
    expect(q.safeParse({ page: '0' }).success).toBe(false);
  });

  it('perder com motivo OUTRO exige detalhe (RN-05)', () => {
    const p = contrato.perderSchema;
    expect(p.safeParse({ motivoPerda: 'PRECO' }).success).toBe(true);
    expect(p.safeParse({ motivoPerda: 'OUTRO', detalhePerda: '   ' }).success).toBe(false);
    expect(p.safeParse({ motivoPerda: 'OUTRO', detalhePerda: 'mudou o plano' }).success).toBe(true);
  });

  it('datas trafegam como string ISO', () => {
    const base = { tipo: 'LIGACAO', descricao: 'x' };
    const s = contrato.atividadeCriarSchema;
    expect(s.safeParse({ ...base, em: '2027-03-15T12:00:00-03:00' }).success).toBe(true);
    expect(s.safeParse({ ...base, em: '15/03/2027' }).success).toBe(false);
    expect(s.safeParse({ ...base, em: new Date() }).success).toBe(false);
  });

  it('respostas de totais são compatíveis com os retornos do domínio', () => {
    // Verificado por `pnpm typecheck`.
    const resumo = {} as ReturnType<typeof resumoPipeline> satisfies contrato.ResumoDTO;
    const fases = [] as ReturnType<typeof porFase> satisfies contrato.TotalFaseDTO[];
    const meses = [] as ReturnType<typeof porMes> satisfies contrato.TotalMesDTO[];
    expect([resumo, fases, meses]).toHaveLength(3);
    expect(ROTAS['GET /api/fases'].response.parse(FASES)).toEqual(FASES);
  });

  it('o contrato não importa Prisma nem código de servidor', () => {
    const fonte = readFileSync(resolve(__dirname, '../../src/contracts/api.ts'), 'utf8');
    const imports = [...fonte.matchAll(/from '([^']+)'/g)].map((m) => m[1]);
    expect(imports.filter((i) => i !== 'zod' && !i.startsWith('../domain/'))).toEqual([]);
  });
});
