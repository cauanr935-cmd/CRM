/** T4.8: visão do gestor (Time). */
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import type { DashboardResposta, OportunidadesResposta } from '../../src/contracts/api';
import { formatBRL } from '../../src/domain/money';
import { login, logout, ressemear, USUARIOS } from './helpers';

test.beforeEach(() => ressemear());

/** O Intl usa espaço não separável; o `toHaveText` normaliza só o texto da página. */
const brl = (centavos: number) => formatBRL(centavos).replace(/\s/g, ' ');

const celula = (page: Page, userId: string, id: string) => page.getByTestId(`linha-${userId}`).getByTestId(id);

async function dashboard(page: Page, query = ''): Promise<DashboardResposta> {
  return (await (await page.request.get(`/api/dashboard${query}`)).json()) as DashboardResposta;
}

async function abrirTime(page: Page) {
  await login(page, 'gestor');
  await page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Time' }).click();
  await expect(page).toHaveURL(/\/time/);
  await expect(page.getByTestId(`linha-${USUARIOS.ana.id}`)).toBeVisible();
}

test('AC-4.8-a: linha da Ana e demais vendedores conforme a API', async ({ page }) => {
  await abrirTime(page);
  await expect(celula(page, USUARIOS.ana.id, 'bruto')).toHaveText('R$ 640.000,00');
  await expect(celula(page, USUARIOS.ana.id, 'balanceado')).toHaveText('R$ 353.000,00');
  await expect(celula(page, USUARIOS.ana.id, 'diferenca')).toHaveText('44,84%');

  const { porVendedor, resumo } = await dashboard(page);
  for (const linha of porVendedor!) {
    await expect(celula(page, linha.userId, 'bruto')).toHaveText(brl(linha.resumo.brutoCentavos));
    await expect(celula(page, linha.userId, 'realizado')).toHaveText(brl(linha.forecast.realizadoCentavos));
    await expect(celula(page, linha.userId, 'alertas-criticos')).toHaveText(String(linha.qtdAlertasCriticos));
  }
  await expect(page.getByTestId('linha-time').getByTestId('bruto')).toHaveText(brl(resumo.brutoCentavos));
});

test('AC-4.8-b: meta da Ana muda a cobertura no dashboard', async ({ page }) => {
  await abrirTime(page);
  const cobertura = page.getByTestId('card-cobertura').getByTestId('valor');
  const urlAna = `/dashboard?ownerId=${USUARIOS.ana.id}`;

  await page.goto(urlAna);
  await expect(cobertura).toBeVisible();
  const antes = await cobertura.innerText();

  await page.goto('/time');
  await page.getByRole('button', { name: 'Editar meta de Ana' }).click();
  const dialogo = page.getByTestId('dialogo-meta');
  await dialogo.getByLabel('Meta do mês').fill('abc');
  await dialogo.getByRole('button', { name: 'Salvar meta' }).click();
  await expect(dialogo.getByRole('alert')).toContainText('valor válido');
  await dialogo.getByLabel('Meta do mês').fill('100.000,00');
  await dialogo.getByRole('button', { name: 'Salvar meta' }).click();
  await expect(dialogo).toBeHidden();
  await expect(celula(page, USUARIOS.ana.id, 'meta')).toHaveText('R$ 100.000,00');

  await page.goto(urlAna);
  await expect(page.getByTestId('card-meta').getByTestId('valor')).toHaveText('R$ 100.000,00');
  await expect(cobertura).toBeVisible();
  await expect(cobertura).not.toHaveText(antes);
});

test('o gestor reatribui o dono de uma oportunidade', async ({ page }) => {
  await abrirTime(page);
  const lista = (await (
    await page.request.get(`/api/oportunidades?status=ABERTA&ownerId=${USUARIOS.ana.id}`)
  ).json()) as OportunidadesResposta;
  const alvo = lista.itens[0]!;

  await page.getByLabel('Oportunidade').selectOption(alvo.id);
  await page.getByLabel('Novo dono').selectOption(USUARIOS.bruno.id);
  await page.getByRole('button', { name: 'Reatribuir', exact: true }).click();
  await expect(page.getByTestId('toast')).toContainText('agora é de Bruno');

  const { porVendedor } = await dashboard(page);
  for (const id of [USUARIOS.ana.id, USUARIOS.bruno.id]) {
    const linha = porVendedor!.find((l) => l.userId === id)!;
    await expect(celula(page, id, 'bruto')).toHaveText(brl(linha.resumo.brutoCentavos));
  }
  await expect(celula(page, USUARIOS.ana.id, 'bruto')).not.toHaveText('R$ 640.000,00');
});

test('AC-4.8-c: vendedora em /time vê a página 404', async ({ page }) => {
  await login(page, 'ana');
  // O status HTTP fica 200: a casca faz streaming (Suspense) antes de o servidor decidir pelo 404.
  await page.goto('/time');
  await expect(page.getByRole('heading', { name: 'Página não encontrada' })).toBeVisible();
  await expect(page.getByTestId('tabela-time')).toHaveCount(0);
  await expect(page.getByTestId('reatribuir')).toHaveCount(0);

  // O gestor, na mesma URL, tem a tela.
  await page.goto('/pipeline');
  await logout(page);
  await login(page, 'gestor');
  await page.goto('/time');
  await expect(page.getByRole('heading', { name: 'Time', level: 1 })).toBeVisible();
});

test('axe sem violações graves e sem rolagem da página em 390 px', async ({ page }) => {
  await abrirTime(page);
  const violacoesGraves = async () =>
    (await new AxeBuilder({ page }).analyze()).violations
      .filter((v) => v.impact === 'serious' || v.impact === 'critical')
      .map((v) => `${v.id}: ${v.help}`);
  await expect(page.getByLabel('Oportunidade')).toBeVisible();
  expect(await violacoesGraves()).toEqual([]);

  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  expect(await violacoesGraves()).toEqual([]);
});
