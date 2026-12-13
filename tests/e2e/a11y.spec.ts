/** AC-5.2-a: axe sem violação séria ou crítica em todas as telas do MVP, inclusive com diálogos abertos. */
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { login, ressemear } from './helpers';

test.beforeAll(() => ressemear());

async function pronta(page: Page) {
  await expect(page.getByTestId('carregando')).toHaveCount(0);
}

/** Analisa a tela como está; `onde` identifica o estado na falha. */
async function semViolacoes(page: Page, onde: string) {
  await pronta(page);
  const { violations } = await new AxeBuilder({ page }).analyze();
  const graves = violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map((v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => `${n.target.join(' ')} [${n.failureSummary}]`).join(' | ')}`);
  expect.soft(graves, onde).toEqual([]);
}

async function abrir(page: Page, caminho: string, titulo: string | RegExp) {
  await page.goto(caminho);
  await expect(page.getByRole('heading', { level: 1, name: titulo })).toBeVisible();
  await pronta(page);
}

/** Abre um diálogo pelo botão, analisa e fecha com Esc. */
async function dialogo(page: Page, botao: string | RegExp, nome: string | RegExp) {
  await page.getByRole('button', { name: botao }).first().click();
  const caixa = page.getByRole('dialog', { name: nome });
  await expect(caixa).toBeVisible();
  await semViolacoes(page, `diálogo ${nome}`);
  await page.keyboard.press('Escape');
  await expect(caixa).toBeHidden();
}

async function primeiroId(page: Page, recurso: 'empresas' | 'oportunidades?status=ABERTA', filtro?: string) {
  const { itens } = (await (await page.request.get(`/api/${recurso}`)).json()) as {
    itens: Array<{ id: string; fase?: string }>;
  };
  return (itens.find((i) => i.fase === filtro) ?? itens[0]).id;
}

test('login, com e sem erro', async ({ page }) => {
  await abrir(page, '/login', 'Pipeline 3C');
  await semViolacoes(page, 'login');
  await page.getByLabel('E-mail').fill('ninguem@demo.local');
  await page.getByLabel('Senha').fill('errada');
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page.getByTestId('erro-login')).toBeVisible();
  await semViolacoes(page, 'login com erro');
});

test('pipeline e kanban', async ({ page }) => {
  await login(page, 'ana');
  await abrir(page, '/pipeline', 'Pipeline');
  await semViolacoes(page, 'pipeline');
  await dialogo(page, 'Importar CSV', 'Importar CSV');

  // Pular fases pede confirmação; Esc desfaz sem gravar.
  await page.getByRole('combobox', { name: /^Fase de / }).first().selectOption('FECHAMENTO');
  await expect(page.getByRole('dialog', { name: 'Pular fases' })).toBeVisible();
  await semViolacoes(page, 'diálogo de pulo no pipeline');
  await page.keyboard.press('Escape');

  await abrir(page, '/kanban', 'Kanban');
  await semViolacoes(page, 'kanban');
});

test('dashboard e meta reversa', async ({ page }) => {
  await login(page, 'ana');
  await abrir(page, '/dashboard', 'Dashboard');
  await semViolacoes(page, 'dashboard');
  for (const resumo of await page.getByText('Ver em tabela').all()) await resumo.click();
  await semViolacoes(page, 'dashboard com tabelas abertas');

  await abrir(page, '/meta-reversa', 'Meta Reversa');
  await semViolacoes(page, 'meta reversa');
  await page.getByRole('button', { name: 'Calcular' }).click();
  await semViolacoes(page, 'meta reversa com erros');
  await page.getByLabel('Meta do mês').fill('100.000,00');
  await page.getByLabel('Ticket médio').fill('10.000,00');
  await page.getByRole('button', { name: 'Calcular' }).click();
  await expect(page.getByTestId('funil')).toBeVisible();
  await semViolacoes(page, 'meta reversa calculada');
});

test('empresas: lista, detalhe e diálogos', async ({ page }) => {
  await login(page, 'gestor');
  await abrir(page, '/empresas', 'Empresas');
  await semViolacoes(page, 'empresas');
  await dialogo(page, 'Nova empresa', 'Nova empresa');

  await page.goto(`/empresas/${await primeiroId(page, 'empresas')}`);
  await expect(page.getByRole('button', { name: 'Editar empresa' })).toBeVisible();
  await semViolacoes(page, 'detalhe da empresa');
  await dialogo(page, 'Editar empresa', 'Editar empresa');
  await dialogo(page, 'Excluir empresa', 'Excluir empresa');
  await dialogo(page, 'Novo contato', 'Novo contato');
});

test('oportunidade nova e detalhe, com diálogos', async ({ page }) => {
  await login(page, 'ana');
  await abrir(page, '/oportunidades/nova', 'Nova oportunidade');
  await semViolacoes(page, 'oportunidade nova');
  await page.getByRole('button', { name: 'Criar oportunidade' }).click();
  await semViolacoes(page, 'oportunidade nova com erros');
  await page.getByRole('combobox', { name: 'Empresa', exact: true }).fill('zz');
  await expect(page.getByRole('option', { name: 'Criar empresa “zz”' })).toBeVisible();
  await semViolacoes(page, 'oportunidade nova com a lista de empresas aberta');

  await page.goto(`/oportunidades/${await primeiroId(page, 'oportunidades?status=ABERTA')}`);
  await expect(page.getByTestId('detalhe-valor')).toBeVisible();
  await semViolacoes(page, 'detalhe da oportunidade');
  await dialogo(page, 'Ganhar', 'Marcar como ganha');
  await dialogo(page, 'Perder', 'Marcar como perdida');
  await dialogo(page, 'Editar', 'Editar oportunidade');
});

test('time (gestor) e diálogo de meta', async ({ page }) => {
  await login(page, 'gestor');
  await abrir(page, '/time', 'Time');
  await expect(page.getByTestId('tabela-time')).toBeVisible();
  await semViolacoes(page, 'time');
  await dialogo(page, /^Editar meta de /, /^Meta de /);
});

test('404 e recurso inexistente', async ({ page }) => {
  await login(page, 'ana');
  await abrir(page, '/nao-existe', 'Página não encontrada');
  await semViolacoes(page, '404');
  await page.goto('/oportunidades/nao-existe');
  await expect(page.getByText('Oportunidade não encontrada')).toBeVisible();
  await semViolacoes(page, 'oportunidade inexistente');
});
