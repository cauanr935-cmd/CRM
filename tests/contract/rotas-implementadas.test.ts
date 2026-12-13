/**
 * AC-3.7-a: toda rota de `ROTAS` tem handler em `src/app/api` e todo handler está em `ROTAS`.
 * Só analisa os arquivos (sem importar os handlers), então não precisa de banco nem de next-auth.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { ROTAS } from '../../src/contracts/api';

const RAIZ = fileURLToPath(new URL('../../src/app/api', import.meta.url));
const METODOS = new Set(['GET', 'HEAD', 'OPTIONS', 'POST', 'PUT', 'PATCH', 'DELETE']);
/** Rotas de infraestrutura, fora do contrato. */
const FORA_DO_CONTRATO = /^\/api\/(auth|health)(\/|$)/;

/** `.../empresas/[id]/route.ts` -> `/api/empresas/:id`. Grupos `(x)` não entram na URL. */
function caminhoDaRota(arquivo: string): string {
  const partes = relative(RAIZ, arquivo)
    .split(sep)
    .slice(0, -1)
    .filter((p) => !/^\(.*\)$/.test(p))
    .map((p) => p.replace(/^\[(.+)\]$/, ':$1'));
  return ['/api', ...partes].join('/');
}

/** Nomes exportados pelo módulo: `export const|function X`, `export const { X }` e `export { X }`. */
function exportados(codigo: string): string[] {
  const fonte = ts.createSourceFile('route.ts', codigo, ts.ScriptTarget.Latest);
  const nomes: string[] = [];
  const coletar = (nome: ts.BindingName) => {
    if (ts.isIdentifier(nome)) nomes.push(nome.text);
    else for (const e of nome.elements) if (ts.isBindingElement(e)) coletar(e.name);
  };
  for (const no of fonte.statements) {
    if (ts.isExportDeclaration(no)) {
      if (!no.isTypeOnly && no.exportClause && ts.isNamedExports(no.exportClause)) {
        for (const e of no.exportClause.elements) if (!e.isTypeOnly) nomes.push(e.name.text);
      }
      continue;
    }
    if (!ts.canHaveModifiers(no)) continue;
    if (!ts.getModifiers(no)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)) continue;
    if (ts.isVariableStatement(no)) for (const d of no.declarationList.declarations) coletar(d.name);
    else if (ts.isFunctionDeclaration(no) && no.name) nomes.push(no.name.text);
  }
  return nomes;
}

const handlers = readdirSync(RAIZ, { recursive: true, withFileTypes: true })
  .filter((e) => e.isFile() && /^route\.(ts|tsx|js|jsx)$/.test(e.name))
  .flatMap((e) => {
    const arquivo = join(e.parentPath, e.name);
    const rota = caminhoDaRota(arquivo);
    if (FORA_DO_CONTRATO.test(rota)) return [];
    return exportados(readFileSync(arquivo, 'utf8'))
      .filter((nome) => METODOS.has(nome))
      .map((metodo) => `${metodo} ${rota}`);
  });

const contrato = Object.values(ROTAS).map((r) => `${r.metodo} ${r.rota}`);

describe('AC-3.7-a: contrato e handlers', () => {
  it('toda rota de ROTAS tem um handler com o método em src/app/api', () => {
    expect(contrato.filter((r) => !handlers.includes(r))).toEqual([]);
  });

  it('todo handler de src/app/api está em ROTAS', () => {
    expect(handlers.filter((h) => !contrato.includes(h))).toEqual([]);
  });
});
