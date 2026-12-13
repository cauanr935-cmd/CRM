/**
 * Dados de demonstração (SPEC §9 T2.1). Idempotente: ids fixos + upsert; rodar de novo restaura
 * os registros do seed (com as datas relativas a hoje) sem apagar o que foi criado por fora.
 * `pnpm db:seed` usa DATABASE_URL; os testes de integração chamam `semear(db)` direto.
 */
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PrismaPg } from '@prisma/adapter-pg';
import { hash } from 'bcryptjs';
import 'dotenv/config';
import livro from '../fixtures/livro-cap2.json';
import { mesAtual } from '../src/domain/datas';
import { PrismaClient } from '../src/generated/prisma/client';
import type { Fase, Origem, Role } from '../src/generated/prisma/enums';

const CUSTO_BCRYPT = 10;
const DIA_MS = 24 * 60 * 60 * 1000;

const GESTOR = 'seed-user-gestor';
const ANA = 'seed-user-ana';
const BRUNO = 'seed-user-bruno';

const USUARIOS: Array<{ id: string; nome: string; email: string; role: Role }> = [
  { id: GESTOR, nome: 'Gestor Demo', email: 'gestor@demo.local', role: 'GESTOR' },
  { id: ANA, nome: 'Ana', email: 'ana@demo.local', role: 'VENDEDOR' },
  { id: BRUNO, nome: 'Bruno', email: 'bruno@demo.local', role: 'VENDEDOR' },
];

interface Negocio {
  chave: string;
  ownerId: string;
  empresa: string;
  segmento: string;
  titulo: string;
  valorCentavos: number;
  fase: Fase;
  origem: Origem;
  /** Meses a partir do atual (negativo = fechamento atrasado). */
  mesEm: number;
  criadaHaDias: number;
  paradaHaDias: number;
  /** null = sem próximo passo. */
  acaoEmDias: number | null;
  acao?: string;
}

type DadosDaAna = Omit<Negocio, 'ownerId' | 'empresa' | 'valorCentavos' | 'fase'>;

// Na ordem do fixture: empresa, valor e fase vêm de fixtures/livro-cap2.json (teste dourado).
const DADOS_ANA: DadosDaAna[] = [
  {
    chave: 'alpha',
    segmento: 'Varejo',
    titulo: 'Implantação inicial',
    origem: 'OUTBOUND',
    mesEm: 3,
    criadaHaDias: 5,
    paradaHaDias: 2,
    acaoEmDias: 3,
    acao: 'Ligar para agendar a primeira reunião',
  },
  {
    chave: 'beta',
    segmento: 'Logística',
    titulo: 'Projeto de automação',
    origem: 'INBOUND',
    mesEm: 2,
    criadaHaDias: 30,
    paradaHaDias: 16,
    acaoEmDias: 2,
    acao: 'Retomar contato após a reunião',
  },
  {
    chave: 'gama',
    segmento: 'Indústria',
    titulo: 'Licenças anuais',
    origem: 'INDICACAO',
    mesEm: 1,
    criadaHaDias: 45,
    paradaHaDias: 3,
    acaoEmDias: 5,
    acao: 'Revisar condições comerciais',
  },
  {
    chave: 'delta',
    segmento: 'Saúde',
    titulo: 'Consultoria de processos',
    origem: 'OUTBOUND',
    mesEm: 1,
    criadaHaDias: 40,
    paradaHaDias: 4,
    acaoEmDias: null,
  },
  {
    chave: 'omega',
    segmento: 'Financeiro',
    titulo: 'Plataforma corporativa',
    origem: 'INDICACAO',
    mesEm: 0,
    criadaHaDias: 60,
    paradaHaDias: 1,
    acaoEmDias: 1,
    acao: 'Enviar minuta do contrato',
  },
  {
    chave: 'prime',
    segmento: 'Educação',
    titulo: 'Renovação ampliada',
    origem: 'INBOUND',
    mesEm: 0,
    criadaHaDias: 75,
    paradaHaDias: 1,
    acaoEmDias: 1,
    acao: 'Colher assinatura',
  },
];

const NEGOCIOS_BRUNO: Negocio[] = [
  {
    chave: 'aurora',
    ownerId: BRUNO,
    empresa: 'Aurora Alimentos',
    segmento: 'Alimentos',
    titulo: 'Piloto em uma unidade',
    valorCentavos: 3500000,
    fase: 'PROSPECCAO',
    origem: 'OUTBOUND',
    mesEm: 2,
    criadaHaDias: 3,
    paradaHaDias: 1,
    acaoEmDias: 4,
    acao: 'Enviar apresentação',
  },
  {
    chave: 'boreal',
    ownerId: BRUNO,
    empresa: 'Boreal Energia',
    segmento: 'Energia',
    titulo: 'Diagnóstico comercial',
    valorCentavos: 4750050,
    fase: 'REUNIAO',
    origem: 'INBOUND',
    mesEm: 1,
    criadaHaDias: 20,
    paradaHaDias: 6,
    acaoEmDias: 6,
    acao: 'Reunião com o decisor',
  },
  {
    chave: 'cerrado',
    ownerId: BRUNO,
    empresa: 'Cerrado Agro',
    segmento: 'Agronegócio',
    titulo: 'Contrato de suporte',
    valorCentavos: 6800000,
    fase: 'PROPOSTA',
    origem: 'INDICACAO',
    mesEm: 0,
    criadaHaDias: 50,
    paradaHaDias: 20,
    acaoEmDias: null,
  },
  {
    chave: 'duna',
    ownerId: BRUNO,
    empresa: 'Duna Tecnologia',
    segmento: 'Tecnologia',
    titulo: 'Expansão de usuários',
    valorCentavos: 15000000,
    fase: 'NEGOCIACAO',
    origem: 'OUTRO',
    mesEm: -1,
    criadaHaDias: 90,
    paradaHaDias: 8,
    acaoEmDias: 2,
    acao: 'Negociar prazo de pagamento',
  },
];

const NEGOCIOS_ANA: Negocio[] = livro.oportunidades.map((o, i) => ({
  ...DADOS_ANA[i],
  ownerId: ANA,
  empresa: o.empresa,
  valorCentavos: o.valorCentavos,
  fase: o.fase as Fase,
}));

const METAS = [
  { id: 'seed-meta-ana', userId: ANA, valorCentavos: 40000000 },
  { id: 'seed-meta-bruno', userId: BRUNO, valorCentavos: 15000000 },
];

function somarMeses(mes: string, n: number): string {
  const [ano, m] = mes.split('-').map(Number);
  return new Date(Date.UTC(ano, m - 1 + n, 1)).toISOString().slice(0, 7);
}

function recusarProducao(): void {
  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      'Seed recusado: NODE_ENV=production. Os dados de demonstração são só para desenvolvimento e teste.',
    );
  }
}

export async function semear(prisma: PrismaClient, hoje: Date = new Date()): Promise<void> {
  recusarProducao();

  const senhaHash = await hash(process.env.SEED_PASSWORD || 'demo1234', CUSTO_BCRYPT);
  const daqui = (dias: number) => new Date(hoje.getTime() + dias * DIA_MS);
  const mes = mesAtual(hoje);

  await prisma.$transaction(async (tx) => {
    for (const { id, ...dados } of USUARIOS) {
      const usuario = { ...dados, senhaHash, ativo: true };
      await tx.user.upsert({ where: { id }, create: { id, ...usuario }, update: usuario });
    }

    for (const n of [...NEGOCIOS_ANA, ...NEGOCIOS_BRUNO]) {
      const empresaId = `seed-empresa-${n.chave}`;
      const empresa = { nome: n.empresa, segmento: n.segmento, criadoPorId: n.ownerId };
      await tx.empresa.upsert({
        where: { id: empresaId },
        create: { id: empresaId, ...empresa },
        update: empresa,
      });

      const id = `seed-oportunidade-${n.chave}`;
      const criadaEm = daqui(-n.criadaHaDias);
      const oportunidade = {
        titulo: n.titulo,
        empresaId,
        ownerId: n.ownerId,
        valorCentavos: BigInt(n.valorCentavos),
        fase: n.fase,
        status: 'ABERTA' as const,
        mesExpectativa: somarMeses(mes, n.mesEm),
        origem: n.origem,
        proximaAcao: n.acao ?? null,
        proximaAcaoEm: n.acaoEmDias === null ? null : daqui(n.acaoEmDias),
        motivoPerda: null,
        detalhePerda: null,
        valorFechadoCentavos: null,
        fechadaEm: null,
        ultimaInteracaoEm: daqui(-n.paradaHaDias),
        createdAt: criadaEm,
        deletedAt: null,
      };
      await tx.oportunidade.upsert({ where: { id }, create: { id, ...oportunidade }, update: oportunidade });

      const historicoId = `seed-historico-${n.chave}`;
      const historico = {
        oportunidadeId: id,
        paraFase: n.fase,
        paraStatus: 'ABERTA' as const,
        userId: n.ownerId,
        em: criadaEm,
      };
      await tx.historicoFase.upsert({
        where: { id: historicoId },
        create: { id: historicoId, ...historico },
        update: historico,
      });
    }

    // A chave natural é (userId, mes): não colide com uma meta criada pela aplicação.
    for (const { id, userId, valorCentavos } of METAS) {
      const valor = BigInt(valorCentavos);
      await tx.meta.upsert({
        where: { userId_mes: { userId, mes } },
        create: { id: `${id}-${mes}`, userId, mes, valorCentavos: valor },
        update: { valorCentavos: valor },
      });
    }
  });
}

async function principal(): Promise<void> {
  recusarProducao();
  const connectionString = process.env.DATABASE_URL;
  // Sem URL o `pg` cairia em localhost:5432, que pode ser o banco de outro projeto.
  if (!connectionString) throw new Error('DATABASE_URL não definida. Veja .env.example.');
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  try {
    await semear(prisma);
    console.log('Seed concluído.');
  } finally {
    await prisma.$disconnect();
  }
}

// Só executa quando chamado como script; importar o módulo (testes) não toca o banco.
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  principal().catch((erro) => {
    console.error(erro instanceof Error ? erro.message : erro);
    process.exit(1);
  });
}
