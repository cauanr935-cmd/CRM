import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const script = fileURLToPath(new URL('../check-ownership.sh', import.meta.url));
// Isola o repositório temporário de variáveis GIT_* (ex.: quando o teste roda dentro de um hook).
const env = Object.fromEntries(
  Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_') && k !== 'BASE_REF'),
);

let repo: string;
const git = (...args: string[]) => execFileSync('git', args, { cwd: repo, env: env as NodeJS.ProcessEnv });
const escrever = (arquivo: string, conteudo = 'x') => {
  mkdirSync(dirname(join(repo, arquivo)), { recursive: true });
  writeFileSync(join(repo, arquivo), conteudo);
};
const commitar = () => {
  git('add', '-A');
  git('commit', '-qm', 'mudança');
};
const checar = (...posse: string[]) =>
  spawnSync('bash', [script, 'T9.9', ...posse], {
    cwd: repo,
    env: env as NodeJS.ProcessEnv,
    encoding: 'utf8',
  });

beforeEach(() => {
  repo = mkdtempSync(join(tmpdir(), 'posse-'));
  git('init', '-q', '-b', 'main');
  git('config', 'user.email', 'teste@example.com');
  git('config', 'user.name', 'Teste');
  git('config', 'commit.gpgsign', 'false');
  escrever('base.txt');
  commitar();
  git('checkout', '-qb', 'task/T9.9');
});

afterEach(() => rmSync(repo, { recursive: true, force: true }));

describe('@etapa0 AC-0.3-d check-ownership', () => {
  it('passa quando o diff está dentro da posse', () => {
    escrever('src/a.ts');
    commitar();
    expect(checar('src/a.ts').status).toBe(0);
  });

  it('falha com arquivo commitado fora da posse e diz qual é', () => {
    escrever('src/a.ts');
    escrever('package.json');
    commitar();
    const r = checar('src/a.ts');
    expect(r.status).toBe(1);
    expect(r.stdout).toContain('package.json');
  });

  it.each([
    ['não rastreado', () => escrever('fora.ts')],
    ['modificado sem commit', () => escrever('base.txt', 'outro')],
    [
      'no index',
      () => {
        escrever('fora.ts');
        git('add', 'fora.ts');
      },
    ],
  ])('falha com mudança fora da posse: %s', (_, mudar) => {
    mudar();
    expect(checar('src/').status).toBe(1);
  });

  it('conta a origem de um arquivo movido para dentro da posse', () => {
    mkdirSync(join(repo, 'src'));
    renameSync(join(repo, 'base.txt'), join(repo, 'src/base.txt'));
    commitar();
    expect(checar('src/').status).toBe(1);
  });

  it('entende pasta, curingas, chaves e nomes de rota do Next', () => {
    escrever('tests/e2e/x/y.spec.ts');
    escrever('src/domain/calculos.ts');
    escrever('src/domain/money.ts');
    escrever('src/app/(app)/oportunidades/[id]/page.tsx');
    escrever('docs/gates/G0-auto.txt');
    commitar();
    const posse = 'tests/e2e/**, `src/domain/{calculos,money}.ts`, src/app/(app)/oportunidades/[id]/*.tsx';
    expect(checar(posse).status).toBe(0);
  });

  it('um * não atravessa pastas e [id] é literal', () => {
    escrever('src/sub/a.ts');
    expect(checar('src/*.ts').status).toBe(1);
    rmSync(join(repo, 'src'), { recursive: true });
    escrever('rota/i/page.tsx');
    expect(checar('rota/[id]/page.tsx').status).toBe(1);
  });

  it('sem a lista de posse é erro de uso', () => {
    expect(checar().status).toBe(2);
  });
});
