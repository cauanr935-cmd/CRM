export const MENSAGEM_SEM_AUTH_SECRET =
  'AUTH_SECRET não está definido: o app não pode iniciar. ' +
  'Gere um valor com `openssl rand -base64 32` e grave no arquivo .env como AUTH_SECRET=... (ver .env.example).';

export function exigirAuthSecret(env: Record<string, string | undefined>): void {
  if (!env.AUTH_SECRET?.trim()) throw new Error(MENSAGEM_SEM_AUTH_SECRET);
}
