/**
 * T5.1: jornada "do livro ao forecast". Um vendedor sem nenhum dado cadastra as 6 empresas do livro pela
 * tela, avança Beta até Fechamento, ganha Prime, perde Alpha e confere os números finais, que o próprio
 * teste calcula com src/domain.
 */
import { expect, test, type Page } from '@playwright/test';
import { Client } from 'pg';
import livro from '../../fixtures/livro-cap2.json';
import { forecastDoMes, porFase, resumoPipeline } from '../../src/domain/calculos';
import { mesAtual } from '../../src/domain/datas';
import { FASES, type Fase } from '../../src/domain/fases';
import { formatBRL } from '../../src/domain/money';
import type { OportunidadeCalc } from '../../src/domain/tipos';
import { formatPercentual, rotuloFase } from '../../src/lib/formatos';
import { urlBancoE2E } from './banco';
import { login, ressemear, USUARIOS } from './helpers';

/** Apaga tudo o que é do usuário no banco de teste, inclusive as empresas que o seed criou em nome dele. */
async function esvaziarUsuario(userId: string): Promise<void> {
  const banco = new Client({ connectionString: urlBancoE2E() });
  await banco.connect();
  try {
    const dele = 'SELECT id FROM "Oportunidade" WHERE "ownerId" = $1';
    const empresas = 'SELECT id FROM "Empresa" WHERE "criadoPorId" = $1';
    for (const comando of [
      `DELETE FROM "Atividade" WHERE "oportunidadeId" IN (${dele})`,
      `DELETE FROM "HistoricoFase" WHERE "oportunidadeId" IN (${dele})`,
      'DELETE FROM "Oportunidade" WHERE "ownerId" = $1',
      `DELETE FROM "Contato" WHERE "empresaId" IN (${empresas})`,
      'DELETE FROM "Empresa" WHERE "criadoPorId" = $1',
      'DELETE FROM "Meta" WHERE "userId" = $1',
    ]) {
      await banco.query(comando, [userId]);
    }
  } finally {
    await banco.end();
  }
}

/** Cadastra a empresa e a oportunidade pela tela "Nova oportunidade". */
async function cadastrar(page: Page, o: OportunidadeCalc, empresa: string): Promise<void> {
  await page.goto('/oportunidades/nova');
  await page.getByLabel('Título').fill(`Negócio ${empresa}`);
  const campoEmpresa = page.getByRole('combobox', { name: 'Empresa', exact: true });
  await campoEmpresa.fill(empresa);
  await page.getByRole('option', { name: `Criar empresa “${empresa}”` }).click();
  // A lista só fecha depois que a empresa nova foi gravada e escolhida.
  await expect(campoEmpresa).toHaveAttribute('aria-expanded', 'false');
  await page.getByLabel('Valor').fill(formatBRL(o.valorCentavos).replace('R$ ', ''));
  await page.getByLabel('Mês previsto de fechamento').fill(o.mesExpectativa);
  await page.getByLabel('Fase').selectOption(o.fase);
  await page.getByRole('button', { name: 'Criar oportunidade' }).click();

  await expect(page).toHaveURL(/\/oportunidades\/(?!nova)[^/]+$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(`Negócio ${empresa}`);
  await expect(page.getByTestId('detalhe-valor')).toHaveText(formatBRL(o.valorCentavos));
}

async function abrirPeloPipeline(page: Page, empresa: string): Promise<void> {
  await page.goto('/pipeline');
  await page.getByTestId('linha-oportunidade').getByRole('link', { name: empresa }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(`Negócio ${empresa}`);
}

async function conferirPipeline(page: Page, carteira: OportunidadeCalc[]): Promise<void> {
  const resumo = resumoPipeline(carteira);
  await page.goto('/pipeline');
  await expect(page.getByTestId('linha-oportunidade')).toHaveCount(resumo.qtdAbertas);
  await expect(page.getByTestId('total-bruto')).toHaveText(formatBRL(resumo.brutoCentavos));
  await expect(page.getByTestId('total-balanceado')).toHaveText(formatBRL(resumo.ponderadoCentavos));
}

async function conferirColunas(page: Page, carteira: OportunidadeCalc[]): Promise<void> {
  for (const total of porFase(carteira)) {
    await expect(page.getByTestId(`coluna-${total.fase}-qtd`)).toHaveText(String(total.qtd));
    await expect(page.getByTestId(`coluna-${total.fase}-bruto`)).toHaveText(formatBRL(total.brutoCentavos));
    await expect(page.getByTestId(`coluna-${total.fase}-ponderado`)).toHaveText(formatBRL(total.ponderadoCentavos));
  }
}

async function conferirDashboard(page: Page, carteira: OportunidadeCalc[]): Promise<void> {
  const resumo = resumoPipeline(carteira);
  // O usuário vazio não tem meta, então a cobertura fica sem valor.
  const forecast = forecastDoMes(carteira, mesAtual(new Date()), null);
  await page.goto('/dashboard');
  for (const [id, texto] of [
    ['bruto', formatBRL(resumo.brutoCentavos)],
    ['balanceado', formatBRL(resumo.ponderadoCentavos)],
    ['diferenca', formatPercentual(resumo.diferencaPct)],
    ['realizado', formatBRL(forecast.realizadoCentavos)],
    ['meta', '—'],
    ['forecast', formatBRL(forecast.forecastCentavos)],
    ['cobertura', formatPercentual(forecast.coberturaPct)],
  ]) {
    await expect(page.getByTestId(`card-${id}`).getByTestId('valor')).toHaveText(texto);
  }
}

test('AC-5.1-a: do cadastro das empresas do livro ao forecast', async ({ page }) => {
  test.setTimeout(120_000);
  ressemear();
  await esvaziarUsuario(USUARIOS.ana.id);

  const agora = new Date();
  const mes = mesAtual(agora);
  const [ano, numero] = mes.split('-').map(Number);
  const mesSeguinte = new Date(Date.UTC(ano, numero, 1)).toISOString().slice(0, 7);

  /** O que o teste espera que exista no banco; todo número conferido na tela sai daqui. */
  const carteira: OportunidadeCalc[] = livro.oportunidades.map((o) => ({
    id: o.empresa,
    ownerId: USUARIOS.ana.id,
    valorCentavos: o.valorCentavos,
    fase: o.fase as Fase,
    status: 'ABERTA',
    // Omega fica para o mês seguinte: não pode entrar no forecast do mês atual.
    mesExpectativa: o.empresa === 'Empresa Omega' ? mesSeguinte : mes,
    ultimaInteracaoEm: agora,
  }));
  const daCarteira = (empresa: string) => carteira.find((o) => o.id === empresa)!;

  await login(page, 'ana');
  await conferirDashboard(page, []);

  for (const o of carteira) await cadastrar(page, o, o.id);

  // Os números do livro: o domínio e a tela têm de chegar neles.
  expect(resumoPipeline(carteira)).toMatchObject({
    brutoCentavos: livro.esperado.brutoCentavos,
    ponderadoCentavos: livro.esperado.ponderadoCentavos,
    diferencaPct: livro.esperado.diferencaPct,
  });
  await conferirPipeline(page, carteira);
  await conferirDashboard(page, carteira);

  // Beta: uma fase por vez até Fechamento, pelo teclado do kanban.
  const beta = daCarteira('Empresa Beta');
  await page.goto('/kanban');
  await conferirColunas(page, carteira);
  const percurso = [beta.fase];
  const alca = page.getByRole('button', { name: 'Mover Empresa Beta: Negócio Empresa Beta' });
  for (const { fase } of FASES.slice(FASES.findIndex((f) => f.fase === beta.fase) + 1)) {
    await alca.focus();
    await page.keyboard.press('Shift+ArrowRight');
    beta.fase = fase;
    percurso.push(fase);
    await expect(page.getByTestId(`coluna-${fase}`)).toContainText('Empresa Beta');
    await conferirColunas(page, carteira);
    await expect(page.getByRole('dialog')).toHaveCount(0);
  }
  expect(beta.fase).toBe('FECHAMENTO');

  await abrirPeloPipeline(page, 'Empresa Beta');
  for (let i = 1; i < percurso.length; i++) {
    await expect(page.getByTestId('linha-do-tempo')).toContainText(
      `Fase: ${rotuloFase(percurso[i - 1])} → ${rotuloFase(percurso[i])}`,
    );
  }

  // Ganha Prime, que já está em Fechamento.
  const prime = daCarteira('Empresa Prime');
  await abrirPeloPipeline(page, 'Empresa Prime');
  await page.getByRole('button', { name: 'Ganhar' }).click();
  await page.getByTestId('dialogo-ganhar').getByRole('button', { name: 'Confirmar ganho' }).click();
  await expect(page.getByTestId('detalhe-status')).toHaveText('Ganha');
  await expect(page.getByTestId('lembrete-indicacoes')).toContainText('Peça indicações');
  Object.assign(prime, { status: 'GANHA', valorFechadoCentavos: prime.valorCentavos, fechadaEm: new Date() });

  // Perde Alpha com motivo.
  await abrirPeloPipeline(page, 'Empresa Alpha');
  await page.getByRole('button', { name: 'Perder' }).click();
  const perda = page.getByTestId('dialogo-perder');
  await perda.getByLabel('Motivo da perda').selectOption('PRECO');
  await perda.getByLabel('Detalhe (opcional)').fill('Orçamento abaixo da proposta');
  await perda.getByRole('button', { name: 'Confirmar perda' }).click();
  await expect(page.getByTestId('detalhe-status')).toHaveText('Perdida');
  await expect(page.getByText('Preço', { exact: true })).toBeVisible();
  daCarteira('Empresa Alpha').status = 'PERDIDA';

  // Números finais.
  await conferirPipeline(page, carteira);
  await page.goto('/kanban');
  await conferirColunas(page, carteira);
  await conferirDashboard(page, carteira);
});
