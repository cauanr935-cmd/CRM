/** T2.5: tradutor de erros, leitura da entrada e relógio. Não usa o banco. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { erroSchema, oportunidadeCriarSchema, oportunidadesQuerySchema } from '@/contracts/api';
import { calcularMetaReversa } from '@/domain/metaReversa';
import { ErroAuth } from '@/server/auth/erros';
import { ErroRepositorio as ErroDeCadastro } from '@/server/repositories/empresas';
import { ErroRepositorio as ErroDeOportunidade } from '@/server/repositories/oportunidades';
import { comErros, ErroServico, respostaDeErro } from '@/server/services/erros';
import { lerCorpo, lerQuery } from '@/server/services/http';
import { agoraDoSistema, fimDoDia, fixarRelogio, prazoDaAcao } from '@/server/services/relogio';

afterEach(() => {
  fixarRelogio(null);
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

async function traduzir(erro: unknown) {
  const resposta = respostaDeErro(erro);
  return { status: resposta.status, ...erroSchema.parse(await resposta.json()).error };
}

const capturar = (f: () => unknown) => {
  try {
    f();
  } catch (erro) {
    return erro;
  }
  throw new Error('não lançou');
};

describe('tradutor de erros', () => {
  it.each([
    [new ErroAuth('NAO_AUTENTICADO'), 401, 'NAO_AUTENTICADO'],
    [new ErroDeCadastro('EMPRESA_COM_OPORTUNIDADES'), 409, 'EMPRESA_COM_OPORTUNIDADES'],
    [new ErroDeOportunidade('OPORTUNIDADE_NAO_ABERTA', 'x'), 409, 'OPORTUNIDADE_NAO_ABERTA'],
    [new ErroServico('PULO_NAO_CONFIRMADO'), 409, 'PULO_NAO_CONFIRMADO'],
  ])('%s', async (erro, status, code) => {
    expect(await traduzir(erro)).toMatchObject({ status, code });
  });

  it('ZodError e meta reversa viram 400 com o campo', async () => {
    expect(await traduzir(capturar(() => z.object({ a: z.number() }).parse({ a: 'x' })))).toMatchObject({
      status: 400,
      code: 'VALIDACAO',
      details: [{ campo: 'a' }],
    });
    const meta = capturar(() =>
      calcularMetaReversa({
        metaCentavos: 1,
        ticketMedioCentavos: 0,
        taxaPropostaVenda: 25,
        taxaReuniaoProposta: 50,
        taxaProspectReuniao: 30,
      }),
    );
    expect(await traduzir(meta)).toMatchObject({ status: 400, details: [{ campo: 'ticketMedioCentavos' }] });
  });

  it('erro desconhecido vira 500 sem vazar a mensagem', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const resposta = await comErros(async () => {
      throw new Error('senha do banco');
    })();
    expect(resposta.status).toBe(500);
    expect(await resposta.text()).not.toContain('senha');
    expect(log).toHaveBeenCalled();
  });
});

describe('leitura da entrada', () => {
  const post = (body: string) => new Request('http://t/api', { method: 'POST', body });

  it('JSON quebrado e corpo inválido são 400', async () => {
    const erro = await lerCorpo(post('{'), oportunidadeCriarSchema).catch((e: unknown) => e);
    expect(await traduzir(erro)).toMatchObject({ status: 400, code: 'VALIDACAO' });
    const invalido = await lerCorpo(post('{"valorCentavos":10.5}'), oportunidadeCriarSchema).catch(
      (e: unknown) => e,
    );
    expect(await traduzir(invalido)).toMatchObject({ status: 400 });
  });

  it('parâmetro vazio conta como ausente', () => {
    const request = new Request('http://t/api?status=ABERTA&ownerId=&q=abc');
    expect(lerQuery(request, oportunidadesQuerySchema)).toEqual({ status: 'ABERTA', q: 'abc' });
  });
});

describe('relógio e dias', () => {
  it('pode ser fixado por função ou ambiente, e o ambiente não vale em produção', () => {
    fixarRelogio('2027-03-10T12:00:00Z');
    expect(agoraDoSistema().toISOString()).toBe('2027-03-10T12:00:00.000Z');
    fixarRelogio(null);
    vi.stubEnv('RELOGIO_FIXO', '2001-01-01T00:00:00Z');
    expect(agoraDoSistema().getUTCFullYear()).toBe(2001);
    vi.stubEnv('NODE_ENV', 'production');
    expect(agoraDoSistema().getUTCFullYear()).toBeGreaterThan(2001);
  });

  it('usa o dia de São Paulo, inclusive no antigo horário de verão', () => {
    expect(fimDoDia(new Date('2027-03-11T02:00:00Z')).toISOString()).toBe('2027-03-11T02:59:59.999Z');
    expect(fimDoDia(new Date('2018-12-13T12:00:00Z')).toISOString()).toBe('2018-12-14T01:59:59.999Z');
    expect(prazoDaAcao(new Date('2027-03-10T00:00:00-03:00')).toISOString()).toBe('2027-03-11T02:59:59.999Z');
    expect(prazoDaAcao(new Date('2027-03-10T00:01:00-03:00')).toISOString()).toBe('2027-03-10T03:01:00.000Z');
  });
});
