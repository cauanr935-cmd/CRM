/** T4.2: kanban do funil. */
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { login, ressemear } from './helpers';

test.beforeEach(() => ressemear());

const ALPHA = 'seed-oportunidade-alpha';
const BETA = 'seed-oportunidade-beta';

const coluna = (page: Page, fase: string) => page.getByTestId(`coluna-${fase}`);
const cardNa = (page: Page, fase: string, id: string) => coluna(page, fase).getByTestId(`card-${id}`);
const alca = (page: Page, id: string) => page.getByTestId(`card-${id}`).getByRole('button', { name: /^Mover / });

async function totais(page: Page, fase: string, qtd: string, bruto: string, ponderado: string) {
  await expect(page.getByTestId(`coluna-${fase}-qtd`)).toHaveText(qtd);
  await expect(page.getByTestId(`coluna-${fase}-bruto`)).toHaveText(bruto);
  await expect(page.getByTestId(`coluna-${fase}-ponderado`)).toHaveText(ponderado);
}

async function abrir(page: Page) {
  await login(page, 'ana');
  await page.goto('/kanban');
  await expect(coluna(page, 'PROSPECCAO')).toBeVisible();
}

/** Arrasta com o mouse, pegando o card pelo nome da empresa. */
async function arrastar(page: Page, id: string, fase: string) {
  const nome = page.getByTestId(`card-${id}`).locator('p').first();
  // `hover` espera o card ficar visível e parado (layout ainda assentando ou diálogo fechando).
  await nome.hover({ position: { x: 10, y: 5 } });
  const para = (await coluna(page, fase).boundingBox())!;
  await page.mouse.down();
  await page.mouse.move(para.x + para.width / 2, para.y + 200, { steps: 15 });
  await page.mouse.up();
  // O dnd-kit engole cliques por 50 ms depois de soltar (para o arraste não abrir o link do card).
  // Sem esperar, o robô clica em "Confirmar" dentro dessa janela e o clique se perde.
  await page.waitForTimeout(100);
}

const faseNaApi = async (page: Page, id: string) => (await (await page.request.get(`/api/oportunidades/${id}`)).json()).fase;

test('AC-4.2-a: seis colunas na ordem, com os totais de Negociação da Ana', async ({ page }) => {
  await abrir(page);
  await expect(page.getByRole('heading', { level: 2 })).toHaveText([
    /^Prospecção\s*0%/,
    /^Reunião\s*10%/,
    /^Proposta\s*25%/,
    /^Negociação\s*50%/,
    /^Neg\. Avançada\s*75%/,
    /^Fechamento\s*90%/,
  ]);
  await totais(page, 'NEGOCIACAO', '2', 'R$ 210.000,00', 'R$ 105.000,00');
  await page.screenshot({ path: 'docs/gates/evidencias/kanban.png', fullPage: true });

  const beta = page.getByTestId(`card-${BETA}`);
  await expect(beta).toContainText('Empresa Beta');
  await expect(beta).toContainText('R$ 80.000,00');
  await expect(beta.getByRole('img', { name: 'Oportunidade parada' })).toBeVisible();
  await expect(beta.getByRole('link')).toHaveAttribute('href', `/oportunidades/${BETA}`);
});

test('AC-4.2-b: arrastar Beta para Proposta atualiza as duas colunas sem recarregar', async ({ page }) => {
  await abrir(page);
  await page.evaluate(() => Object.assign(window, { semRecarga: true }));
  await totais(page, 'REUNIAO', '1', 'R$ 80.000,00', 'R$ 8.000,00');

  await arrastar(page, BETA, 'PROPOSTA');

  await expect(cardNa(page, 'PROPOSTA', BETA)).toBeVisible();
  await totais(page, 'REUNIAO', '0', 'R$ 0,00', 'R$ 0,00');
  await totais(page, 'PROPOSTA', '1', 'R$ 80.000,00', 'R$ 20.000,00');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page).toHaveURL(/\/kanban$/);
  expect(await page.evaluate(() => 'semRecarga' in window)).toBe(true);
  expect(await faseNaApi(page, BETA)).toBe('PROPOSTA');
});

test('AC-4.2-c: pular fases pede confirmação; cancelar mantém e confirmar move', async ({ page }) => {
  await abrir(page);
  const dialogo = page.getByRole('dialog', { name: 'Pular fases?' });

  await arrastar(page, ALPHA, 'NEGOCIACAO');
  await expect(dialogo).toContainText('Pular fases é colher a fruta verde. Confirmar?');
  await dialogo.getByRole('button', { name: 'Cancelar' }).click();
  await expect(dialogo).toHaveCount(0);
  await expect(cardNa(page, 'PROSPECCAO', ALPHA)).toBeVisible();
  expect(await faseNaApi(page, ALPHA)).toBe('PROSPECCAO');

  await arrastar(page, ALPHA, 'NEGOCIACAO');
  await dialogo.getByRole('button', { name: 'Confirmar' }).click();
  await expect(cardNa(page, 'NEGOCIACAO', ALPHA)).toBeVisible();
  await totais(page, 'NEGOCIACAO', '3', 'R$ 260.000,00', 'R$ 130.000,00');
  expect(await faseNaApi(page, ALPHA)).toBe('NEGOCIACAO');
});

test('AC-4.2-d: Shift + seta move uma fase e mantém o foco no card', async ({ page }) => {
  await abrir(page);
  await alca(page, BETA).focus();
  await page.keyboard.press('Shift+ArrowRight');
  await expect(cardNa(page, 'PROPOSTA', BETA)).toBeVisible();
  await totais(page, 'PROPOSTA', '1', 'R$ 80.000,00', 'R$ 20.000,00');
  await expect(alca(page, BETA)).toBeFocused();

  await page.keyboard.press('Shift+ArrowLeft');
  await expect(cardNa(page, 'REUNIAO', BETA)).toBeVisible();
  await totais(page, 'PROPOSTA', '0', 'R$ 0,00', 'R$ 0,00');
});

test('AC-4.2-d: pegar, mover com as setas e soltar pelo teclado, com confirmação do pulo', async ({ page }) => {
  await abrir(page);
  await alca(page, ALPHA).focus();
  await page.keyboard.press('Space');
  await expect(coluna(page, 'PROSPECCAO')).toHaveClass(/ring-2/);
  await page.keyboard.press('ArrowRight');
  await expect(coluna(page, 'REUNIAO')).toHaveClass(/ring-2/);
  await page.keyboard.press('ArrowRight');
  await expect(coluna(page, 'PROPOSTA')).toHaveClass(/ring-2/);
  await page.keyboard.press('Space');

  const dialogo = page.getByRole('dialog', { name: 'Pular fases?' });
  await dialogo.getByRole('button', { name: 'Confirmar' }).press('Enter');
  await expect(cardNa(page, 'PROPOSTA', ALPHA)).toBeVisible();
  expect(await faseNaApi(page, ALPHA)).toBe('PROPOSTA');
});

test('falha ao mover avisa e devolve o card', async ({ page }) => {
  await abrir(page);
  await page.route('**/api/oportunidades/*/fase', (rota) => rota.abort());
  await arrastar(page, BETA, 'PROPOSTA');
  await expect(page.getByTestId('toast')).toContainText('Não foi possível mover');
  await expect(cardNa(page, 'REUNIAO', BETA)).toBeVisible();
});

test('a 390 px a página não estoura e não há violações graves de acessibilidade', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await abrir(page);
  await expect(page.getByTestId(`card-${BETA}`)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([]);
});
