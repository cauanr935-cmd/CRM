/** Falha no boot, com mensagem clara, se faltar configuração obrigatória (AC-2.4-d). */
export async function register() {
  // `next build` não precisa do segredo.
  if (process.env.NEXT_PHASE === 'phase-production-build') return;
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { verificarNoBoot } = await import('./server/auth/boot');
    verificarNoBoot();
  }
}
