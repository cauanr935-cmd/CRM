/** @etapa4 T4.7: empresas e contatos. */
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { login, ressemear } from './helpers';

test.beforeEach(() => ressemear());

const PRIME = '/empresas/seed-empresa-prime';
const contato = (page: Page, nome: string) => page.getByTestId('linha-contato').filter({ hasText: nome });
const dialogo = (page: Page, nome: string) => page.getByRole('dialog', { name: nome });

async function criarContato(page: Page, nome: string, papel: string) {
  await page.getByRole('button', { name: 'Novo contato' }).click();
  const d = dialogo(page, 'Novo contato');
  await d.getByLabel('Nome').fill(nome);
  await d.getByLabel('Papel').selectOption({ label: papel });
  await d.getByRole('button', { name: 'Salvar' }).click();
  await expect(d).toBeHidden();
}

test('AC-4.7-a: criar empresa e contato Decisor, que aparece no detalhe', async ({ page }) => {
  await login(page, 'ana');
  await page.getByRole('link', { name: 'Empresas', exact: true }).click();
  await page.getByRole('button', { name: 'Nova empresa' }).click();
  const d = dialogo(page, 'Nova empresa');
  await d.getByRole('button', { name: 'Salvar' }).click();
  await expect(d).toContainText('Informe o nome da empresa.');
  await d.getByLabel('Nome').fill('Zênite Sistemas');
  await d.getByLabel('Segmento (opcional)').fill('Software');
  await d.getByRole('button', { name: 'Salvar' }).click();

  await expect(page).toHaveURL(/\/empresas\/.+/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Zênite Sistemas');
  await criarContato(page, 'Marina Lopes', 'Decisor');
  await expect(contato(page, 'Marina Lopes')).toContainText('Decisor');
  await page.reload();
  await expect(contato(page, 'Marina Lopes')).toContainText('Decisor');
});

test('AC-4.7-b: o detalhe lista as oportunidades e os totais da API', async ({ page }) => {
  await login(page, 'ana');
  const resposta = await page.request.post('/api/oportunidades', {
    data: {
      titulo: 'Treinamento',
      empresaId: 'seed-empresa-prime',
      valorCentavos: 1000000,
      fase: 'PROPOSTA',
      mesExpectativa: '2031-02',
    },
  });
  expect(resposta.status()).toBe(201);
  await page.goto(PRIME);
  await expect(page.getByTestId('linha-oportunidade')).toHaveCount(2);
  await expect(page.getByTestId('empresa-bruto')).toHaveText('R$ 110.000,00');
  await expect(page.getByTestId('empresa-balanceado')).toHaveText('R$ 92.500,00');
  await expect(page.getByRole('link', { name: 'Treinamento' })).toHaveAttribute('href', /\/oportunidades\/.+/);
});

test('editar e excluir empresa e contato', async ({ page }) => {
  await login(page, 'ana');
  const criada = await page.request.post('/api/empresas', { data: { nome: 'Empresa Temporária' } });
  const { id } = await criada.json();
  await page.goto(`/empresas/${id}`);

  await page.getByRole('button', { name: 'Editar empresa' }).click();
  const d = dialogo(page, 'Editar empresa');
  await d.getByLabel('Nome').fill('Empresa Renomeada');
  await d.getByLabel('Site (opcional)').fill('exemplo.com.br');
  await d.getByRole('button', { name: 'Salvar' }).click();
  await expect(d).toBeHidden();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Empresa Renomeada');
  await expect(page.getByRole('link', { name: 'exemplo.com.br' })).toHaveAttribute('href', 'https://exemplo.com.br');

  await criarContato(page, 'João', 'Usuário');
  await page.getByRole('button', { name: 'Editar João' }).click();
  const c = dialogo(page, 'Editar contato');
  await c.getByLabel('E-mail (opcional)').fill('invalido');
  await c.getByRole('button', { name: 'Salvar' }).click();
  await expect(c).toContainText('Informe um e-mail válido.');
  await c.getByLabel('E-mail (opcional)').fill('joao@exemplo.com.br');
  await c.getByLabel('Papel').selectOption('COMPRADOR');
  await c.getByRole('button', { name: 'Salvar' }).click();
  await expect(c).toBeHidden();
  await expect(contato(page, 'João')).toContainText('Comprador');
  await expect(contato(page, 'João')).toContainText('joao@exemplo.com.br');

  await page.getByRole('button', { name: 'Excluir João' }).click();
  await dialogo(page, 'Excluir contato').getByRole('button', { name: 'Excluir', exact: true }).click();
  await expect(page.getByTestId('linha-contato')).toHaveCount(0);

  await page.getByRole('button', { name: 'Excluir empresa' }).click();
  await dialogo(page, 'Excluir empresa').getByRole('button', { name: 'Excluir', exact: true }).click();
  await expect(page).toHaveURL(/\/empresas$/);
  await expect(page.getByTestId('linha-empresa').filter({ hasText: 'Empresa Renomeada' })).toHaveCount(0);
});

test('empresa com oportunidades não é excluída e a tela explica o motivo', async ({ page }) => {
  await login(page, 'ana');
  await page.goto(PRIME);
  await page.getByRole('button', { name: 'Excluir empresa' }).click();
  await dialogo(page, 'Excluir empresa').getByRole('button', { name: 'Excluir', exact: true }).click();
  await expect(page.getByTestId('erro-exclusao')).toContainText('tem oportunidades e não pode ser excluída');
  await expect(page).toHaveURL(new RegExp(PRIME));
});

test('RN-31: quem não criou só lê; o gestor edita', async ({ page, browser }) => {
  await login(page, 'bruno');
  await page.goto(PRIME);
  await expect(page.getByTestId('somente-leitura')).toBeVisible();
  for (const nome of ['Editar empresa', 'Excluir empresa', 'Novo contato']) {
    await expect(page.getByRole('button', { name: nome })).toHaveCount(0);
  }
  // As oportunidades da Ana não aparecem para o Bruno (RN-31).
  await expect(page.getByTestId('linha-oportunidade')).toHaveCount(0);
  await expect(page.getByTestId('empresa-bruto')).toHaveText('R$ 0,00');

  const gestor = await (await browser.newContext()).newPage();
  await login(gestor, 'gestor');
  await gestor.goto(PRIME);
  await expect(gestor.getByRole('button', { name: 'Editar empresa' })).toBeVisible();
  await expect(gestor.getByRole('button', { name: 'Novo contato' })).toBeVisible();
  await expect(gestor.getByTestId('empresa-balanceado')).toHaveText('R$ 90.000,00');
  await gestor.context().close();
});

test('busca, paginação e tela sem violações graves do axe a 390 px', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page, 'ana');
  for (let i = 1; i <= 15; i++) {
    const nome = `Lote ${String(i).padStart(2, '0')}`;
    expect((await page.request.post('/api/empresas', { data: { nome } })).status()).toBe(201);
  }
  await page.goto('/empresas');
  const linhas = page.getByTestId('linha-empresa');
  const paginacao = page.getByTestId('paginacao');
  await expect(paginacao).toHaveText('Página 1 de 2 · 25 empresas');
  await expect(linhas).toHaveCount(20);
  await page.getByRole('button', { name: 'Próxima' }).click();
  await expect(paginacao).toHaveText('Página 2 de 2 · 25 empresas');
  await expect(linhas).toHaveCount(5);

  await page.getByLabel('Buscar por nome').fill('lote 1');
  await expect(paginacao).toHaveText('Página 1 de 1 · 6 empresas');
  await page.getByLabel('Buscar por nome').fill('não existe');
  await expect(page.getByTestId('vazio')).toBeVisible();
  await page.getByLabel('Buscar por nome').fill('');
  await expect(linhas).toHaveCount(20);

  const semViolacoes = async () => {
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([]);
  };
  await semViolacoes();
  await page.goto(PRIME);
  await expect(page.getByTestId('vazio')).toBeVisible(); // contatos
  await semViolacoes();
});
