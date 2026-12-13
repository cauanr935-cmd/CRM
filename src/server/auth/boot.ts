/** Só Node: separado do `instrumentation.ts` para o build do Edge não analisar o `process.exit`. */
import { exigirAuthSecret } from './segredo';

export function verificarNoBoot(): void {
  try {
    exigirAuthSecret(process.env);
  } catch (erro) {
    // Só lançar não basta: o Next registra o erro e segue de pé, respondendo 500.
    console.error((erro as Error).message);
    process.exit(1);
  }
}
