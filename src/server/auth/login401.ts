/**
 * O Auth.js responde credencial recusada com redirect (ou 200 + `url`). O AC-2.4-a pede 401.
 * O corpo mantém `url` porque o `signIn()` de `next-auth/react` lê o erro dela.
 */
import { corpoErro } from './erros';

async function urlDeDestino(resposta: Response): Promise<string | null> {
  const location = resposta.headers.get('location');
  if (location) return location;
  if (!resposta.headers.get('content-type')?.includes('application/json')) return null;
  const corpo = (await resposta.clone().json()) as { url?: unknown } | null;
  return typeof corpo?.url === 'string' ? corpo.url : null;
}

export async function credencialRecusadaComo401(resposta: Response): Promise<Response> {
  const url = await urlDeDestino(resposta);
  if (!url || new URL(url, 'http://local').searchParams.get('error') !== 'CredentialsSignin') return resposta;

  const headers = new Headers();
  for (const cookie of resposta.headers.getSetCookie()) headers.append('set-cookie', cookie);
  return Response.json(
    { ...corpoErro('NAO_AUTENTICADO', 'E-mail ou senha inválidos.'), url },
    { status: 401, headers },
  );
}
