/** T4.5: dashboard. */
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import type { DashboardResposta } from '../../src/contracts/api';
import { FASES } from '../../src/domain/fases';
import { formatBRL } from '../../src/domain/money';
import { login, ressemear, USUARIOS } from './helpers';

test.beforeAll(() => ressemear());

const valor = (page: Page, card: string) => page.getByTestId(`card-${card}`).getByTestId('valor');
/** O Intl usa espaço não separável; o `toHaveText` normaliza só o texto da página. */
const brl = (centavos: number) => formatBRL(centavos).replace(/\s/g, ' ');

async function abrir(page: Page, quem: 'ana' | 'gestor') {
  await login(page, quem);
  await page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Dashboard' }).click();
  await expect(page).toHaveURL(/\/dashboard/);
  await expect(page.getByTestId('card-bruto')).toBeVisible();
}

async function violacoesGraves(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  return violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.help}`);
}

test('AC-4.5-a: cartões da Ana', async ({ page }) => {
  await abrir(page, 'ana');
  await expect(valor(page, 'bruto')).toHaveText('R$ 640.000,00');
  await expect(valor(page, 'balanceado')).toHaveText('R$ 353.000,00');
  await expect(valor(page, 'diferenca')).toHaveText('44,84%');
  await expect(valor(page, 'meta')).toHaveText('R$ 400.000,00');
  for (const card of ['realizado', 'forecast', 'cobertura']) await expect(valor(page, card)).toBeVisible();
});

test('AC-4.5-b: seis barras por fase, inclusive Proposta zerada', async ({ page }) => {
  await abrir(page, 'ana');
  const grafico = page.getByTestId('grafico-fase');
  await expect(grafico.locator('[data-barra="fase"]')).toHaveCount(6);
  for (const { fase } of FASES) await expect(grafico.getByTestId(`fase-${fase}`)).toHaveCount(1);
  await expect(grafico).toContainText('Proposta');
  await expect(grafico).toContainText('0 · R$');
  await expect(grafico).toHaveAttribute('aria-label', /Proposta: 0 oportunidades/);

  await page.getByText('Ver em tabela').nth(1).click();
  const linha = page.getByRole('region', { name: 'Tabela por fase' }).getByRole('row', { name: /^Proposta/ });
  await expect(linha.getByRole('cell').nth(1)).toHaveText('0');
});

test('alertas levam à oportunidade', async ({ page }) => {
  await abrir(page, 'ana');
  const dados = (await (await page.request.get('/api/dashboard')).json()) as DashboardResposta;
  const ids = dados.alertas.flatMap((a) => (a.oportunidadeId ? [a.oportunidadeId] : []));
  expect(ids.length).toBeGreaterThan(0);
  const links = page.getByTestId('alertas').getByRole('link');
  await expect(links).toHaveCount(ids.length);
  const hrefs = await links.evaluateAll((as) => as.map((a) => a.getAttribute('href')));
  expect(hrefs.sort()).toEqual(ids.map((id) => `/oportunidades/${id}`).sort());
});

test('AC-4.5-c: o gestor alterna entre Time, Ana e Bruno', async ({ page }) => {
  await abrir(page, 'gestor');
  const seletor = page.getByTestId('seletor-vendedor');
  const brutos = new Set<number>();

  for (const ownerId of ['', USUARIOS.ana.id, USUARIOS.bruno.id, '']) {
    await seletor.selectOption(ownerId);
    const api = (await (
      await page.request.get(`/api/dashboard${ownerId ? `?ownerId=${ownerId}` : ''}`)
    ).json()) as DashboardResposta;
    brutos.add(api.resumo.brutoCentavos);
    await expect(valor(page, 'bruto')).toHaveText(brl(api.resumo.brutoCentavos));
    await expect(valor(page, 'balanceado')).toHaveText(brl(api.resumo.ponderadoCentavos));
    await expect(valor(page, 'forecast')).toHaveText(brl(api.forecast.forecastCentavos));
    await expect(page.locator('[data-barra="mes"]')).toHaveCount(api.porMes.length);
    await expect(page.locator('[data-barra="mes"][data-atrasado="true"]')).toHaveCount(
      api.porMes.filter((m) => m.atrasado).length,
    );
  }
  expect(brutos.size).toBe(3);
  await expect(page.getByTestId('grafico-mes')).toContainText('(atrasado)');
});

test('AC-4.5-d: screenshot e axe sem violações graves', async ({ page }) => {
  await abrir(page, 'ana');
  await expect(page.locator('[data-barra="fase"]')).toHaveCount(6);
  await page.screenshot({ path: 'docs/gates/evidencias/dashboard.png', fullPage: true });
  expect(await violacoesGraves(page)).toEqual([]);

  for (const resumo of await page.getByText('Ver em tabela').all()) await resumo.click();
  expect(await violacoesGraves(page)).toEqual([]);

  await page.setViewportSize({ width: 390, height: 844 });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBeLessThanOrEqual(390);
  expect(await violacoesGraves(page)).toEqual([]);
});
