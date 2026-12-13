/** AC-5.2-b: a 390 px a página não rola na horizontal, e o menu continua usável. */
import { expect, test, type Page } from '@playwright/test';
import { login, ressemear, type Quem } from './helpers';

const LARGURA = 390;
test.use({ viewport: { width: LARGURA, height: 844 }, hasTouch: true });

test.beforeAll(() => ressemear());

async function cabe(page: Page, onde: string) {
  await expect(page.getByTestId('carregando')).toHaveCount(0);
  // Se a página estourar, lista quem passa da borda (fora dos contêineres que rolam por conta própria).
  const medida = await page.evaluate(() => {
    const largura = document.documentElement.clientWidth;
    const rola = (e: Element | null): boolean =>
      !!e && e !== document.body && (getComputedStyle(e).overflowX !== 'visible' || rola(e.parentElement));
    const estouram = [...document.querySelectorAll('body *')]
      .filter((e) => e.getBoundingClientRect().right > largura + 1 && !rola(e.parentElement))
      .slice(0, 8)
      .map((e) => `${e.tagName.toLowerCase()}.${e.getAttribute('class') ?? ''}`);
    return { largura, rolagem: document.documentElement.scrollWidth, estouram };
  });
  expect.soft(medida.rolagem, `${onde}: ${medida.estouram.join(' | ')}`).toBeLessThanOrEqual(LARGURA);
}

for (const quem of ['ana', 'gestor'] satisfies Quem[]) {
  test(`pipeline, dashboard e detalhe cabem em 390 px (${quem})`, async ({ page }) => {
    await login(page, quem);
    await expect(page.getByTestId('linha-oportunidade').first()).toBeVisible();
    await cabe(page, 'pipeline');

    await page.goto('/dashboard');
    await expect(page.getByTestId('card-bruto')).toBeVisible();
    await cabe(page, 'dashboard');
    for (const resumo of await page.getByText('Ver em tabela').all()) await resumo.click();
    await cabe(page, 'dashboard com tabelas abertas');

    const { itens } = await (await page.request.get('/api/oportunidades?status=ABERTA')).json();
    await page.goto(`/oportunidades/${itens[0].id}`);
    await expect(page.getByTestId('detalhe-valor')).toBeVisible();
    await cabe(page, 'detalhe');
  });
}

test('demais telas também não rolam na horizontal', async ({ page }) => {
  await page.goto('/login');
  await cabe(page, 'login');
  await login(page, 'gestor');
  const { itens } = await (await page.request.get('/api/empresas')).json();
  const telas = ['/kanban', '/meta-reversa', '/empresas', `/empresas/${itens[0].id}`, '/oportunidades/nova', '/time', '/nao-existe'];
  for (const tela of telas) {
    await page.goto(tela);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await cabe(page, tela);
  }
});

test('o menu é usável a 390 px: todos os itens visíveis, com alvo de toque e navegáveis', async ({ page }) => {
  await login(page, 'gestor');
  const menu = page.getByRole('navigation', { name: 'Principal' });
  for (const rotulo of ['Kanban', 'Dashboard', 'Meta Reversa', 'Empresas', 'Time', 'Pipeline']) {
    const link = menu.getByRole('link', { name: rotulo, exact: true });
    await expect(link).toBeInViewport({ ratio: 1 });
    expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(24);
    await link.tap();
    await expect(page.getByRole('heading', { level: 1, name: rotulo, exact: true })).toBeVisible();
    await expect(link).toHaveAttribute('aria-current', 'page');
  }
  await expect(page.getByRole('button', { name: 'Sair' })).toBeInViewport({ ratio: 1 });
});
