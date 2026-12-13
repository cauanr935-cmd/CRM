/**
 * Teste de pendências humanas (SPEC §8.3, §8.4, §11.1).
 * Rode com `pnpm pendencias`. Falha enquanto houver algo que só o humano resolve e que bloqueia o MVP.
 * Nunca imprime valores de segredos.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const pendencias = readFileSync('PENDENCIAS.md', 'utf8');
const env = existsSync('.env') ? readFileSync('.env', 'utf8') : '';
const envVar = (nome: string) => env.match(new RegExp(`^${nome}=["']?([^"'\\r\\n]*)`, 'm'))?.[1] ?? '';

describe('Pendências humanas que bloqueiam o MVP', () => {
  it('PEND-H01: o container db deste projeto está healthy', () => {
    const saida = execFileSync('docker', ['compose', 'ps', '--format', '{{.Service}}={{.Health}}', 'db'], {
      encoding: 'utf8',
    });
    expect(saida, 'Como resolver: abra o Docker e rode `docker compose up -d db`').toContain('db=healthy');
  });

  it('PEND-H02: AUTH_SECRET definido no .env (32+ caracteres)', () => {
    expect(
      envVar('AUTH_SECRET').length >= 32,
      'Como resolver: rode `openssl rand -base64 32` e grave em .env como AUTH_SECRET',
    ).toBe(true);
  });

  it('nenhuma decisão 🔴 sem "Como resolver"', () => {
    const blocos = pendencias.split(/^### /m).slice(1);
    const semPasso = blocos.filter((b) => b.split('\n')[0].includes('🔴') && !b.includes('Como resolver') && !b.includes('Opções'));
    expect(semPasso.map((b) => b.split('\n')[0])).toEqual([]);
  });
});

describe('Pendências que não bloqueiam o MVP', () => {
  const resposta = (id: string) => new RegExp(`^${id}:\\s*\\S+`, 'm').test(pendencias.split('## 🔴')[1] ?? '');

  it('PEND-H03: destino de deploy respondido (só Etapa 8)', (ctx) => {
    if (!resposta('PEND-H03')) ctx.skip('aguardando o humano: A) Vercel+Neon, B) VPS, C) só local');
  });

  it('PEND-H04: planilha do exercício enviada (opcional)', (ctx) => {
    if (!existsSync('fixtures/livro-exercicio.json')) ctx.skip('opcional: aguardando a planilha do curso');
  });
});
