/**
 * Apoio comum dos specs de tela.
 *
 *   import { expect, test } from '@playwright/test';
 *   import { login, ressemear } from './helpers';
 *   test.beforeEach(() => ressemear());             // se o spec grava dados
 *   test('...', async ({ page }) => { await login(page, 'ana'); ... });
 *
 * `page.request` usa a mesma sessão do navegador (serve para montar cenário pela API).
 */
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { expect, type Page } from '@playwright/test';

export const USUARIOS = {
  ana: { id: 'seed-user-ana', nome: 'Ana', email: 'ana@demo.local' },
  bruno: { id: 'seed-user-bruno', nome: 'Bruno', email: 'bruno@demo.local' },
  gestor: { id: 'seed-user-gestor', nome: 'Gestor Demo', email: 'gestor@demo.local' },
} as const;

export type Quem = keyof typeof USUARIOS;

export const senhaDoSeed = () => process.env.SEED_PASSWORD || 'demo1234';

/** Entra pela tela de login e espera chegar em /pipeline. Para trocar de usuário, use `logout` antes. */
export async function login(page: Page, quem: Quem): Promise<void> {
  await page.goto('/login');
  await page.getByLabel('E-mail').fill(USUARIOS[quem].email);
  await page.getByLabel('Senha').fill(senhaDoSeed());
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page).toHaveURL(/\/pipeline/);
}

export async function logout(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Sair' }).click();
  await expect(page).toHaveURL(/\/login/);
}

function rodar(...args: string[]): void {
  execFileSync('pnpm', ['exec', 'tsx', join(__dirname, 'preparar-banco.ts'), ...args], {
    stdio: ['ignore', 'inherit', 'inherit'],
  });
}

/** Recria o banco, migra e semeia. O global setup já chama; specs normalmente não precisam. */
export const prepararBanco = () => rodar();

/** Volta o banco ao estado do seed (datas relativas a hoje). As sessões abertas continuam valendo. */
export const ressemear = () => rodar('--so-dados');
