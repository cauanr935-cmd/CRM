/** T4.4: formulário e detalhe da oportunidade. */
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import type { OportunidadesResposta } from '../../src/contracts/api';
import { login, ressemear } from './helpers';

test.beforeEach(() => ressemear());

/** `formatBRL` usa espaço não separável; `toHaveText` normaliza os espaços. */
const reais = (v: string) => `R$ ${v}`;

async function listar(page: Page, q: string): Promise<OportunidadesResposta['itens']> {
  const resposta = await page.request.get(`/api/oportunidades?q=${encodeURIComponent(q)}`);
  return ((await resposta.json()) as OportunidadesResposta).itens;
}

async function abrir(page: Page, empresa: string): Promise<string> {
  const [o] = await listar(page, empresa);
  await page.goto(`/oportunidades/${o.id}`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(o.titulo);
  return o.id;
}

/** "AAAA-MM-DD" de amanhã em São Paulo. */
const amanha = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date(Date.now() + 86_400_000));

async function violacoesGraves(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  return violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.help}`);
}

async function preencherNova(page: Page, titulo: string) {
  await page.goto('/oportunidades/nova');
  await page.getByLabel('Título').fill(titulo);
  await page.getByLabel('Valor').fill('50000');
  await page.getByLabel('Fase').selectOption('REUNIAO');
}

test('AC-4.4-a: criar R$ 50.000 em Reunião, com empresa nova, dá ponderado R$ 5.000,00', async ({ page }) => {
  await login(page, 'ana');
  await preencherNova(page, 'Contrato anual');

  // Sem empresa escolhida, o envio para no campo.
  await page.getByRole('button', { name: 'Criar oportunidade' }).click();
  await expect(page.locator('#op-empresa-erro')).toBeVisible();

  await page.getByRole('combobox', { name: 'Empresa', exact: true }).fill('Zeta Logística');
  await page.getByRole('option', { name: 'Criar empresa “Zeta Logística”' }).click();
  await page.getByRole('button', { name: 'Criar oportunidade' }).click();

  await expect(page).toHaveURL(/\/oportunidades\/(?!nova)[^/]+$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Contrato anual');
  await expect(page.getByTestId('detalhe-fase')).toHaveText('Reunião · 10%');
  await expect(page.getByTestId('detalhe-valor')).toHaveText(reais('50.000,00'));
  await expect(page.getByTestId('detalhe-ponderado')).toHaveText(reais('5.000,00'));
  await expect(page.getByTestId('linha-do-tempo')).toContainText('Oportunidade criada em Reunião');

  const [criada] = await listar(page, 'Zeta');
  expect(criada).toMatchObject({ fase: 'REUNIAO', valorCentavos: 5_000_000, ponderadoCentavos: 500_000 });
});

test('empresa existente pelo teclado, indicação, próxima ação à meia-noite e edição', async ({ page }) => {
  await login(page, 'ana');
  await preencherNova(page, 'Expansão');
  const empresa = page.getByRole('combobox', { name: 'Empresa', exact: true });
  await empresa.fill('beta');
  await expect(page.getByRole('option', { name: 'Empresa Beta' })).toBeVisible();
  await empresa.press('Enter');
  await expect(empresa).toHaveValue('Empresa Beta');
  await page.getByLabel('Origem').selectOption('INDICACAO');
  await page.getByRole('combobox', { name: 'Indicada por (opcional)' }).fill('alpha');
  await page.getByRole('option', { name: 'Empresa Alpha' }).click();
  await page.getByLabel('Próxima ação', { exact: true }).fill('Enviar resumo');
  await page.getByLabel('Data da próxima ação').fill(amanha());
  await page.getByRole('button', { name: 'Criar oportunidade' }).click();

  await expect(page.getByTestId('detalhe-proxima-acao')).toHaveText('Enviar resumo');
  await expect(page.getByTestId('alerta-SEM_PROXIMO_PASSO')).toHaveCount(0);
  const [criada] = (await listar(page, 'Expansão')).filter((o) => o.titulo === 'Expansão');
  expect(criada).toMatchObject({ empresaNome: 'Empresa Beta', indicadaPorEmpresaNome: 'Empresa Alpha' });
  expect(criada.proximaAcaoEm).toBe(`${amanha()}T03:00:00.000Z`);

  await page.getByRole('button', { name: 'Editar' }).click();
  const dialogo = page.getByTestId('dialogo-editar');
  await dialogo.getByLabel('Valor').fill('80.000,00');
  await dialogo.getByRole('button', { name: 'Salvar alterações' }).click();
  await expect(dialogo).toBeHidden();
  await expect(page.getByTestId('detalhe-ponderado')).toHaveText(reais('8.000,00'));
});

test('AC-4.4-b: ganhar fora de Fechamento pede confirmação e depois lembra das indicações', async ({ page }) => {
  await login(page, 'ana');
  await abrir(page, 'Gama');

  await page.getByRole('button', { name: 'Ganhar' }).click();
  const dialogo = page.getByTestId('dialogo-ganhar');
  await expect(dialogo).toContainText('Ganhar antes do Fechamento?');
  await dialogo.getByRole('button', { name: 'Cancelar' }).click();
  await expect(page.getByTestId('detalhe-status')).toHaveText('Aberta');

  await page.getByRole('button', { name: 'Ganhar' }).click();
  await dialogo.getByRole('button', { name: 'Confirmar ganho' }).click();
  await expect(page.getByTestId('detalhe-status')).toHaveText('Ganha');
  await expect(page.getByTestId('lembrete-indicacoes')).toContainText('Peça indicações');

  await page.getByRole('button', { name: 'Reabrir' }).click();
  await expect(page.getByTestId('detalhe-status')).toHaveText('Aberta');
  await expect(page.getByTestId('detalhe-fase')).toHaveText('Negociação · 50%');
  await expect(page.getByTestId('lembrete-indicacoes')).toHaveCount(0);
});

test('AC-4.4-c: perder por "Outro" sem detalhe bloqueia o envio e mostra o erro no campo', async ({ page }) => {
  await login(page, 'ana');
  const id = await abrir(page, 'Delta');
  const envios: string[] = [];
  page.on('request', (r) => {
    if (r.url().endsWith(`/${id}/perder`)) envios.push(r.url());
  });

  await page.getByRole('button', { name: 'Perder' }).click();
  const dialogo = page.getByTestId('dialogo-perder');
  await dialogo.getByLabel('Motivo da perda').selectOption('OUTRO');
  await dialogo.getByRole('button', { name: 'Confirmar perda' }).click();
  const detalhe = dialogo.getByLabel('Detalhe (obrigatório)');
  await expect(detalhe).toHaveAttribute('aria-invalid', 'true');
  await expect(dialogo.locator('#perda-detalhe-erro')).toHaveText('Descreva o motivo da perda');
  expect(envios).toEqual([]);

  await detalhe.fill('Mudança de diretoria');
  await dialogo.getByRole('button', { name: 'Confirmar perda' }).click();
  await expect(page.getByTestId('detalhe-status')).toHaveText('Perdida');
  expect(envios).toHaveLength(1);
});

test('AC-4.4-d: atividade com próxima ação para amanhã remove "Sem próximo passo"', async ({ page }) => {
  await login(page, 'ana');
  await preencherNova(page, 'Sem agenda');
  await page.getByRole('combobox', { name: 'Empresa', exact: true }).fill('omega');
  await page.getByRole('option', { name: 'Empresa Omega' }).click();
  await page.getByRole('button', { name: 'Criar oportunidade' }).click();

  const alerta = page.getByTestId('alerta-SEM_PROXIMO_PASSO');
  await expect(alerta).toContainText('Sem próximo passo');

  await page.getByLabel('O que aconteceu').fill('Conversa sobre o escopo');
  await page.getByLabel('Próxima ação', { exact: true }).fill('Enviar proposta');
  await page.getByLabel('Data da próxima ação').fill(amanha());
  await page.getByRole('button', { name: 'Registrar atividade' }).click();

  await expect(alerta).toHaveCount(0);
  await expect(page.getByTestId('linha-do-tempo')).toContainText('Conversa sobre o escopo');
  await expect(page.getByTestId('detalhe-proxima-acao')).toHaveText('Enviar proposta');
  const [o] = await listar(page, 'Sem agenda');
  expect(o.alertas.map((a) => a.codigo)).not.toContain('SEM_PROXIMO_PASSO');
});

test('avançar fase, id inexistente, 390 px sem rolagem lateral e axe', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page, 'ana');
  await abrir(page, 'Beta');
  await page.getByRole('button', { name: 'Avançar fase' }).click();
  await expect(page.getByTestId('detalhe-fase')).toHaveText('Proposta · 25%');
  await expect(page.getByTestId('linha-do-tempo')).toContainText('Fase: Reunião → Proposta');
  await expect(page.getByTestId('toast')).toHaveCount(0, { timeout: 10_000 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  expect(await violacoesGraves(page)).toEqual([]);

  await page.goto('/oportunidades/nova');
  await expect(page.getByTestId('form-oportunidade')).toBeVisible();
  expect(await violacoesGraves(page)).toEqual([]);

  await page.goto('/oportunidades/nao-existe');
  await expect(page.getByTestId('vazio')).toContainText('Oportunidade não encontrada');
});
