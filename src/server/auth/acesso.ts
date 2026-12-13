/** Decisão do `proxy`: o que fazer com uma requisição, dado o caminho e se há sessão. */
export type Decisao = 'liberar' | 'nao_autenticado' | 'ir_para_login';

const dentroDe = (caminho: string, base: string) => caminho === base || caminho.startsWith(`${base}/`);

const PUBLICOS = ['/api/auth', '/api/health', '/login'];

export function decidirAcesso(caminho: string, temSessao: boolean): Decisao {
  if (temSessao || PUBLICOS.some((base) => dentroDe(caminho, base))) return 'liberar';
  return dentroDe(caminho, '/api') ? 'nao_autenticado' : 'ir_para_login';
}
