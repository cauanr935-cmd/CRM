/** T4.1: login, menu, logout e seletor de vendedor. */
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { login, logout, ressemear, USUARIOS } from './helpers';

const item = (page: Page, nome: string) =>
  page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: nome, exact: true });

async function violacoesGraves(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  return violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.help}`);
}

test('AC-4.1-a: login da Ana leva a /pipeline e logout volta para /login', async ({ page }) => {
  await login(page, 'ana');
  await expect(page).toHaveURL(/\/pipeline$/);
  await expect(page.getByTestId('usuario-logado')).toContainText('Ana');

  await logout(page);
  await expect(page).toHaveURL(/\/login$/);
  await page.goto('/pipeline');
  await expect(page).toHaveURL(/\/login\?callbackUrl=%2Fpipeline/);
});

test('AC-4.1-b: "Time" aparece para o gestor e não para a vendedora', async ({ page }) => {
  await login(page, 'ana');
  for (const nome of ['Pipeline', 'Kanban', 'Dashboard', 'Meta Reversa', 'Empresas']) {
    await expect(item(page, nome)).toBeVisible();
  }
  await expect(item(page, 'Time')).toHaveCount(0);
  await expect(page.getByTestId('seletor-vendedor')).toHaveCount(0);

  await logout(page);
  await login(page, 'gestor');
  await expect(item(page, 'Time')).toBeVisible();
});

test('AC-4.1-c: axe sem violações sérias ou críticas no login, inclusive com erro', async ({ page }) => {
  await page.goto('/login');
  expect(await violacoesGraves(page)).toEqual([]);

  await page.getByLabel('E-mail').fill(USUARIOS.ana.email);
  await page.getByLabel('Senha').fill('senha-errada');
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page.getByTestId('erro-login')).toHaveText('E-mail ou senha inválidos.');
  await expect(page.getByLabel('E-mail')).toHaveValue(USUARIOS.ana.email);
  expect(await violacoesGraves(page)).toEqual([]);
});

test('o gestor escolhe o vendedor, que fica na URL e nos links do menu', async ({ page }) => {
  ressemear();
  await login(page, 'gestor');
  const seletor = page.getByTestId('seletor-vendedor');
  await expect(seletor).toHaveValue('');

  await seletor.selectOption({ label: USUARIOS.bruno.nome });
  await expect(page).toHaveURL(`/pipeline?ownerId=${USUARIOS.bruno.id}`);
  await expect(item(page, 'Kanban')).toHaveAttribute('href', `/kanban?ownerId=${USUARIOS.bruno.id}`);
  await item(page, 'Pipeline').click();
  await page.reload();
  await expect(seletor).toHaveValue(USUARIOS.bruno.id);

  await seletor.selectOption({ label: 'Time inteiro' });
  await expect(page).toHaveURL('/pipeline');
});

test('a 390 px o menu cabe na tela, sem violações graves, e / leva ao pipeline', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page, 'gestor');
  await page.goto('/');
  await expect(page).toHaveURL(/\/pipeline$/);
  await expect(item(page, 'Time')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  expect(await violacoesGraves(page)).toEqual([]);
});
