/** T3.6: importação e exportação CSV por HTTP (handlers reais, sessão simulada, db_test). */
import { readFileSync } from 'node:fs';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const sessao = vi.hoisted(() => ({ userId: null as string | null }));

vi.mock('@/server/auth/nextauth', () => ({
  auth: async () => (sessao.userId ? { user: { id: sessao.userId } } : null),
  handlers: {},
  signIn: vi.fn(),
  signOut: vi.fn(),
}));

import { GET as obterDashboard } from '@/app/api/dashboard/route';
import { GET as exportar } from '@/app/api/export/pipeline.csv/route';
import { POST as importar } from '@/app/api/import/pipeline/route';
import {
  CSV_LINHAS_MAXIMO,
  CSV_TAMANHO_MAXIMO_BYTES,
  dashboardRespostaSchema,
  erroSchema,
  importarRespostaSchema,
} from '@/contracts/api';
import { db } from '@/server/db';
import { fixarRelogio } from '@/server/services/relogio';
import { zerarBanco } from './setup';

const AGORA = new Date('2027-03-10T15:00:00-03:00');
const CABECALHO = 'Empresa;Valor (R$);Fase;Expectativa Mês Fechamento;% Chance;Pipeline Balanceado';
const FIXTURE = readFileSync(new URL('../../fixtures/import-exemplo.csv', import.meta.url));
const DOURADO = { brutoCentavos: 64000000, ponderadoCentavos: 35300000 };

const URL_IMPORTAR = 'http://localhost/api/import/pipeline';

function formulario(conteudo: string | Uint8Array<ArrayBuffer>, campo = 'arquivo'): FormData {
  const dados = new FormData();
  dados.set(campo, new File([conteudo], 'pipeline.csv', { type: 'text/csv' }));
  return dados;
}

const enviar = (corpo: BodyInit, headers?: Record<string, string>) =>
  importar(new Request(URL_IMPORTAR, { method: 'POST', body: corpo, headers }));

async function importarOk(userId: string, conteudo: string | Uint8Array<ArrayBuffer>) {
  sessao.userId = userId;
  const resposta = await enviar(formulario(conteudo));
  expect(resposta.status).toBe(200);
  return importarRespostaSchema.parse(await resposta.json());
}

async function lerErro(resposta: Response) {
  return { status: resposta.status, ...erroSchema.parse(await resposta.json()).error };
}

async function resumo(userId: string) {
  sessao.userId = userId;
  const resposta = await obterDashboard(new Request('http://localhost/api/dashboard'));
  return dashboardRespostaSchema.parse(await resposta.json()).resumo;
}

async function exportarBytes(userId: string, query = '') {
  sessao.userId = userId;
  const resposta = await exportar(new Request(`http://localhost/api/export/pipeline.csv${query}`));
  expect(resposta.status).toBe(200);
  return { resposta, bytes: new Uint8Array(await resposta.arrayBuffer()) };
}

const texto = (bytes: Uint8Array) => new TextDecoder('utf-8', { fatal: true }).decode(bytes);

async function novoUsuario(id: string, role: 'VENDEDOR' | 'GESTOR' = 'VENDEDOR'): Promise<string> {
  await db.user.create({ data: { id, nome: id, email: `${id}@teste.local`, senhaHash: 'x', role } });
  return id;
}

const contar = () => db.oportunidade.count();

beforeAll(async () => {
  await zerarBanco();
});
beforeEach(async () => {
  await zerarBanco();
  fixarRelogio(AGORA);
});
afterEach(() => {
  fixarRelogio(null);
  sessao.userId = null;
});
afterAll(async () => {
  await db.$disconnect();
});

describe('POST /api/import/pipeline', () => {
  it('AC-3.6-a: a fixture cria 6 oportunidades e aponta a linha inválida', async () => {
    const ana = await novoUsuario('ana');
    const resultado = await importarOk(ana, FIXTURE);
    expect(resultado.criadas).toBe(6);
    expect(resultado.erros).toEqual([{ linha: 5, motivo: expect.stringContaining('Pós-venda') }]);
    expect(await contar()).toBe(6);
  });

  it('AC-3.6-b: o dashboard do usuário vazio fecha o teste dourado', async () => {
    const ana = await novoUsuario('ana');
    await importarOk(ana, FIXTURE);
    expect(await resumo(ana)).toMatchObject({ ...DOURADO, diferencaPct: 44.84, qtdAbertas: 6 });
  });

  it('trata aspas, `;` e quebra de linha no campo, e conta a linha do arquivo', async () => {
    const ana = await novoUsuario('ana');
    const csv = [
      CABECALHO,
      '"Silva; ""Filhos""";"1.000,00";Proposta;03/2027',
      '"Duas\nLinhas";10;Reunião;04/2027',
      '',
      'Ruim;abc;Reunião;04/2027',
    ].join('\n');
    const resultado = await importarOk(ana, csv);
    expect(resultado.criadas).toBe(2);
    expect(resultado.erros).toEqual([{ linha: 6, motivo: expect.stringContaining('abc') }]);
    const nomes = (await db.empresa.findMany({ orderBy: { nome: 'asc' } })).map((e) => e.nome);
    expect(nomes).toEqual(['Duas\nLinhas', 'Silva; "Filhos"']);
  });

  it.each([
    ['aspas não fechadas', `${CABECALHO}\r\n"Alpha;10;Reunião;04/2027\r\n`, 'linha 2'],
    ['Latin-1', new Uint8Array(Buffer.from(`${CABECALHO}\r\n`, 'latin1')), 'UTF-8'],
    ['caractere nulo', `${CABECALHO}\r\nA\0;10;Reunião;04/2027`, 'CSV de texto'],
    ['cabeçalho errado', 'Nome;Valor\r\nAlpha;10', 'Cabeçalho'],
    ['vazio', '', 'Cabeçalho'],
  ])('arquivo com %s é 400 e nada é criado', async (_caso, conteudo, trecho) => {
    sessao.userId = await novoUsuario('ana');
    const e = await lerErro(await enviar(formulario(conteudo)));
    expect(e).toMatchObject({ status: 400, code: 'ARQUIVO_INVALIDO' });
    expect(e.message).toContain(trecho);
    expect(await contar()).toBe(0);
  });

  it('sem o campo `arquivo` ou sem multipart é 400', async () => {
    sessao.userId = await novoUsuario('ana');
    const corpos = [
      formulario(FIXTURE, 'outro'),
      new URLSearchParams({ arquivo: 'texto' }),
      JSON.stringify({ arquivo: 'texto' }),
    ];
    for (const corpo of corpos) {
      expect(await lerErro(await enviar(corpo))).toMatchObject({ status: 400, code: 'VALIDACAO' });
    }
  });

  it('AC-3.6-e: arquivo com mais de 5 MB é 400 com mensagem clara', async () => {
    sessao.userId = await novoUsuario('ana');
    const grande = new Uint8Array(CSV_TAMANHO_MAXIMO_BYTES + 1).fill(97);
    // Arquivo 1 byte acima; corpo muito acima (cortado durante a leitura); tamanho só no cabeçalho.
    const respostas = [
      await enviar(formulario(grande)),
      await enviar(formulario(new Uint8Array(CSV_TAMANHO_MAXIMO_BYTES * 2))),
      await enviar(formulario(FIXTURE), { 'content-length': String(CSV_TAMANHO_MAXIMO_BYTES * 3) }),
    ];
    for (const resposta of respostas) {
      const e = await lerErro(resposta);
      expect(e).toMatchObject({ status: 400, code: 'ARQUIVO_INVALIDO' });
      expect(e.message).toContain('5 MB');
    }
    expect(await contar()).toBe(0);
  });

  it('AC-3.6-e: mais de 5.000 linhas é 400 e nada é criado', async () => {
    sessao.userId = await novoUsuario('ana');
    const linhas = Array.from({ length: CSV_LINHAS_MAXIMO + 1 }, () => 'Alpha;10;Reunião;04/2027');
    const e = await lerErro(await enviar(formulario([CABECALHO, ...linhas].join('\r\n'))));
    expect(e).toMatchObject({ status: 400, code: 'ARQUIVO_INVALIDO' });
    expect(e.message).toContain('5000 linhas');
    expect(await contar()).toBe(0);
  });

  it('sem sessão é 401', async () => {
    const e = await lerErro(await enviar(formulario(FIXTURE)));
    expect(e).toMatchObject({ status: 401, code: 'NAO_AUTENTICADO' });
    expect(await contar()).toBe(0);
  });
});

describe('GET /api/export/pipeline.csv', () => {
  it('AC-3.6-c: exportar e reimportar num usuário vazio mantém bruto e ponderado', async () => {
    const [ana, bia] = [await novoUsuario('ana'), await novoUsuario('bia')];
    await importarOk(ana, FIXTURE);
    const { bytes } = await exportarBytes(ana);
    expect(await importarOk(bia, new Uint8Array(bytes))).toEqual({ criadas: 6, erros: [] });
    expect(await resumo(bia)).toMatchObject(DOURADO);
    expect(await resumo(ana)).toMatchObject(DOURADO);
  });

  it('AC-3.6-d: BOM, `;`, CRLF e acentos em UTF-8', async () => {
    const ana = await novoUsuario('ana');
    await importarOk(ana, `${CABECALHO}\r\nAção & Conexão;1.234,56;Negociação;03/2027\r\n`);
    const { resposta, bytes } = await exportarBytes(ana);
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    expect(resposta.headers.get('content-type')).toBe('text/csv; charset=utf-8');
    expect(resposta.headers.get('content-disposition')).toBe('attachment; filename="pipeline.csv"');
    // O decodificador consome o BOM.
    expect(texto(bytes)).toBe(
      `${CABECALHO}\r\nAção & Conexão;1.234,56;Negociação;03/2027;50%;617,28\r\n`,
    );
  });

  it('vendedor exporta só o que é dele; gestor filtra por dono (RN-31/32)', async () => {
    const [ana, bia] = [await novoUsuario('ana'), await novoUsuario('bia')];
    const gestor = await novoUsuario('gil', 'GESTOR');
    await importarOk(ana, `${CABECALHO}\r\nDa Ana;10;Reunião;03/2027`);
    await importarOk(bia, `${CABECALHO}\r\nDa Bia;20;Reunião;03/2027`);
    const empresas = async (userId: string, query = '') =>
      texto((await exportarBytes(userId, query)).bytes)
        .trimEnd()
        .split('\r\n')
        .slice(1)
        .map((l) => l.split(';')[0]);

    expect(await empresas(ana, '?ownerId=bia')).toEqual(['Da Ana']);
    expect((await empresas(gestor)).sort()).toEqual(['Da Ana', 'Da Bia']);
    expect(await empresas(gestor, '?ownerId=bia')).toEqual(['Da Bia']);
    expect(await empresas(ana, '?status=GANHA')).toEqual([]);
  });

  it('status inválido é 400 e sem sessão é 401', async () => {
    const pedir = () => exportar(new Request('http://localhost/api/export/pipeline.csv?status=X'));
    expect(await lerErro(await pedir())).toMatchObject({ status: 401, code: 'NAO_AUTENTICADO' });
    sessao.userId = await novoUsuario('ana');
    expect(await lerErro(await pedir())).toMatchObject({ status: 400, code: 'VALIDACAO' });
  });
});
