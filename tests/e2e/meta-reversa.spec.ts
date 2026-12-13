/** T4.6: calculadora de meta reversa. */
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { login, ressemear, USUARIOS } from './helpers';

test.beforeAll(() => ressemear());

async function abrir(page: Page) {
  await login(page, 'ana');
  await page.goto('/meta-reversa');
  await expect(page.getByLabel('Proposta → venda (%)')).toBeVisible();
}

/** A entrada do livro: meta R$ 100.000 e ticket R$ 25.000, com as taxas já sugeridas. */
async function calcularLivro(page: Page) {
  await page.getByLabel('Meta do mês').fill('100.000,00');
  await page.getByLabel('Ticket médio').fill('25.000,00');
  await page.getByRole('button', { name: 'Calcular' }).click();
  await expect(page.getByTestId('funil')).toBeVisible();
}

test('AC-4.6-a: a entrada do livro mostra 4, 16, 32 e 107, com as taxas pré-preenchidas', async ({ page }) => {
  await abrir(page);
  await expect(page.getByTestId('vazio')).toBeVisible();
  await expect(page.getByLabel('Proposta → venda (%)')).toHaveValue('25');
  await expect(page.getByLabel('Reunião → proposta (%)')).toHaveValue('50');
  await expect(page.getByLabel('Prospect → reunião (%)')).toHaveValue('30');
  await expect(page.getByText('Sugestão: padrão do livro')).toHaveCount(3);

  await calcularLivro(page);
  await expect(page.getByTestId('vendas-necessario')).toHaveText('4');
  await expect(page.getByTestId('propostas-necessario')).toHaveText('16');
  await expect(page.getByTestId('reunioes-necessario')).toHaveText('32');
  await expect(page.getByTestId('prospects-necessario')).toHaveText('107');
});

test('AC-4.6-b: para a Ana, Propostas mostra 4 de 16, lacuna 12 e destaque', async ({ page }) => {
  await abrir(page);
  await calcularLivro(page);
  await expect(page.getByTestId('propostas-atual')).toHaveText('4');
  await expect(page.getByTestId('propostas-necessario')).toHaveText('16');
  await expect(page.getByTestId('propostas-lacuna')).toHaveText('12');
  await expect(page.getByTestId('nivel-propostas')).toHaveAttribute('data-destaque', 'true');
  await expect(page.getByTestId('nivel-propostas')).toContainText('Abaixo do necessário');
  await expect(page.getByTestId('aviso-topo')).toContainText('Volte ao topo do funil');

  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([]);
  await page.screenshot({ path: 'docs/gates/evidencias/meta-reversa.png', fullPage: true });

  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test('AC-4.6-c: taxa 0 ou 101 mostra erro no campo sem chamar a API', async ({ page }) => {
  await abrir(page);
  await page.getByLabel('Meta do mês').fill('100.000,00');
  await page.getByLabel('Ticket médio').fill('25.000,00');
  let chamadas = 0;
  page.on('request', (r) => {
    if (r.url().includes('/api/meta-reversa')) chamadas++;
  });

  const campo = page.getByLabel('Proposta → venda (%)');
  for (const valor of ['0', '101']) {
    await campo.fill(valor);
    await page.getByRole('button', { name: 'Calcular' }).click();
    await expect(campo).toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('#taxaPropostaVenda-erro')).toHaveText('Use um número inteiro de 1 a 100.');
    await expect(page.getByTestId('funil')).toHaveCount(0);
  }
  expect(chamadas).toBe(0);

  // Corrigido o valor, a chamada acontece (garante que o contador acima enxerga a API).
  await campo.fill('25');
  await page.getByRole('button', { name: 'Calcular' }).click();
  await expect(page.getByTestId('funil')).toBeVisible();
  expect(chamadas).toBe(1);
});

test('o gestor troca de vendedor: o resultado anterior sai e o volume é o do escolhido', async ({ page }) => {
  await login(page, 'gestor');
  await page.goto(`/meta-reversa?ownerId=${USUARIOS.ana.id}`);
  await calcularLivro(page);
  await expect(page.getByTestId('propostas-atual')).toHaveText('4');

  await page.getByTestId('seletor-vendedor').selectOption({ label: USUARIOS.bruno.nome });
  await expect(page.getByTestId('funil')).toHaveCount(0);
  await expect(page.getByLabel('Meta do mês')).toHaveValue(/100\.000,00/);
  const resposta = page.waitForResponse((r) => r.url().includes(`ownerId=${USUARIOS.bruno.id}`) && r.request().method() === 'POST');
  await page.getByRole('button', { name: 'Calcular' }).click();
  const corpo = await (await resposta).json();
  await expect(page.getByTestId('propostas-atual')).toHaveText(String(corpo.atual.propostas));
});
