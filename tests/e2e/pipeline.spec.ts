/** @etapa4 T4.3: pipeline em lista. */
import AxeBuilder from '@axe-core/playwright';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { login, ressemear, USUARIOS } from './helpers';

test.beforeEach(() => ressemear());

const linha = (page: Page, empresa: string) => page.getByTestId('linha-oportunidade').filter({ hasText: empresa });
const bruto = (page: Page) => page.getByTestId('total-bruto');
const balanceado = (page: Page) => page.getByTestId('total-balanceado');

test('AC-4.3-a: o rodapé mostra os totais da Ana', async ({ page }) => {
  await login(page, 'ana');
  await expect(page.getByTestId('linha-oportunidade')).toHaveCount(6);
  await expect(bruto(page)).toHaveText('R$ 640.000,00');
  await expect(balanceado(page)).toHaveText('R$ 353.000,00');
  await page.screenshot({ path: 'docs/gates/evidencias/pipeline.png', fullPage: true });
});

test('AC-4.3-b: editar o valor de Prime inline atualiza a linha e o total', async ({ page }) => {
  await login(page, 'ana');
  const prime = linha(page, 'Empresa Prime');
  const campo = prime.getByRole('textbox', { name: /^Valor de/ });
  await campo.fill('200000');
  await campo.press('Enter');

  await expect(prime.getByTestId('ponderado')).toHaveText('R$ 180.000,00');
  await expect(balanceado(page)).toHaveText('R$ 443.000,00');
  await expect(bruto(page)).toHaveText('R$ 740.000,00');
  await expect(campo).toHaveValue(/200\.000,00/);
  await page.reload();
  await expect(balanceado(page)).toHaveText('R$ 443.000,00');
});

test('AC-4.3-c: % Chance e Balanceado não são editáveis', async ({ page }) => {
  await login(page, 'ana');
  const prime = linha(page, 'Empresa Prime');
  for (const [id, texto] of [
    ['probabilidade', '90%'],
    ['ponderado', 'R$ 90.000,00'],
  ]) {
    const celula = prime.getByTestId(id);
    await expect(celula).toHaveText(texto);
    await expect(celula.locator('input, select, textarea, [contenteditable]')).toHaveCount(0);
    await expect(celula.fill('1', { timeout: 1000 })).rejects.toThrow();
    await celula.dblclick();
    await page.keyboard.type('123');
    await page.keyboard.press('Enter');
    await expect(celula).toHaveText(texto);
  }
  await expect(balanceado(page)).toHaveText('R$ 353.000,00');
});

test('AC-4.3-d: importar o CSV de exemplo mostra o resumo', async ({ page }) => {
  await login(page, 'ana');
  await page.getByRole('button', { name: 'Importar CSV' }).click();
  await page.getByLabel('Arquivo CSV').setInputFiles(join(process.cwd(), 'fixtures/import-exemplo.csv'));
  await page.getByRole('button', { name: 'Importar', exact: true }).click();

  await expect(page.getByTestId('resumo-importacao')).toContainText(/6 criadas, 1 erro \(linha 5: .+\)/);
  await expect(page.getByTestId('linha-oportunidade')).toHaveCount(12);
  await expect(bruto(page)).toHaveText('R$ 1.280.000,00');
  await expect(balanceado(page)).toHaveText('R$ 706.000,00');
});

test('RN-28: pular fases pela lista pede confirmação; avançar uma não pede', async ({ page }) => {
  await login(page, 'ana');
  const alpha = linha(page, 'Empresa Alpha');
  const fase = alpha.getByRole('combobox', { name: /^Fase de/ });
  const dialogo = page.getByRole('dialog', { name: 'Pular fases' });

  await fase.selectOption('NEGOCIACAO');
  await expect(dialogo).toContainText('Pular fases é colher a fruta verde. Confirmar?');
  await dialogo.getByRole('button', { name: 'Cancelar' }).click();
  await expect(fase).toHaveValue('PROSPECCAO');
  await page.reload();
  await expect(fase).toHaveValue('PROSPECCAO');

  await fase.selectOption('NEGOCIACAO');
  await dialogo.getByRole('button', { name: 'Confirmar' }).click();
  await expect(alpha.getByTestId('probabilidade')).toHaveText('50%');
  await expect(balanceado(page)).toHaveText('R$ 378.000,00');

  await fase.selectOption('NEG_AVANCADA');
  await expect(alpha.getByTestId('probabilidade')).toHaveText('75%');
  await expect(dialogo).toHaveCount(0);
});

test('mês inline, filtros, ordenação e links', async ({ page }) => {
  await login(page, 'ana');
  const mes = linha(page, 'Empresa Alpha').getByLabel(/^Mês de fechamento de/);
  await mes.fill('2031-02');
  const salvo = page.waitForResponse((r) => r.request().method() === 'PATCH' && r.ok());
  await mes.press('Enter');
  await salvo;
  await page.reload();
  await expect(mes).toHaveValue('2031-02');

  await page.getByLabel('Mês', { exact: true }).fill('2031-02');
  await expect(page.getByTestId('linha-oportunidade')).toHaveCount(1);
  await expect(bruto(page)).toHaveText('R$ 50.000,00');
  await page.getByLabel('Mês', { exact: true }).fill('');

  await page.getByLabel('Fase', { exact: true }).selectOption('NEGOCIACAO');
  await expect(page.getByTestId('linha-oportunidade')).toHaveCount(2);
  await expect(balanceado(page)).toHaveText('R$ 105.000,00');
  await page.getByLabel('Fase', { exact: true }).selectOption('');

  await page.getByLabel('Status').selectOption('GANHA');
  await expect(page.getByTestId('vazio')).toBeVisible();
  await page.getByLabel('Status').selectOption('ABERTA');

  const nomes = page.getByTestId('linha-oportunidade').getByRole('link');
  await page.getByRole('button', { name: 'Valor', exact: true }).click();
  await expect(nomes.first()).toHaveText('Empresa Alpha');
  await page.getByRole('button', { name: 'Valor', exact: true }).click();
  await expect(nomes.first()).toHaveText('Empresa Omega');

  await expect(page.getByRole('link', { name: 'Exportar CSV' })).toHaveAttribute(
    'href',
    '/api/export/pipeline.csv?status=ABERTA',
  );
  await expect(page.getByRole('link', { name: 'Nova oportunidade' })).toHaveAttribute('href', '/oportunidades/nova');
  await expect(linha(page, 'Empresa Prime').getByRole('link')).toHaveAttribute(
    'href',
    '/oportunidades/seed-oportunidade-prime',
  );
});

test('gestor filtra por vendedor; tela sem violações graves do axe a 390 px', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page, 'gestor');
  await expect(page.getByTestId('linha-oportunidade')).toHaveCount(10);
  await page.getByTestId('seletor-vendedor').selectOption(USUARIOS.ana.id);
  await expect(bruto(page)).toHaveText('R$ 640.000,00');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([]);
});
