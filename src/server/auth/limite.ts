/**
 * Limite de tentativas de login, em memória (some ao reiniciar e não é dividido entre instâncias).
 * Só as falhas contam. A tentativa é reservada antes de conferir a senha, para que pedidos
 * simultâneos não passem do limite, e devolvida quando o login dá certo.
 */
import { autorizarCredenciais, type UsuarioAutorizado } from './credenciais';
import type { UsuarioAuth } from './tipos';

export const JANELA_MS = 15 * 60 * 1000;
export const MAX_FALHAS_POR_EMAIL = 10;
export const MAX_FALHAS_POR_IP = 30;
const MAX_CHAVES = 10_000;

interface Contagem {
  falhas: number;
  expiraEm: number;
}

export function criarLimitador(agora: () => number = Date.now) {
  const contagens = new Map<string, Contagem>();

  function ler(chave: string): Contagem | undefined {
    const c = contagens.get(chave);
    if (c && c.expiraEm > agora()) return c;
    contagens.delete(chave);
    return undefined;
  }

  function somar(chave: string): void {
    const c = ler(chave);
    if (c) {
      c.falhas++;
      return;
    }
    // Teto de memória: descarta a chave mais antiga.
    if (contagens.size >= MAX_CHAVES) contagens.delete(contagens.keys().next().value!);
    contagens.set(chave, { falhas: 1, expiraEm: agora() + JANELA_MS });
  }

  return {
    /** `false` se o e-mail ou o IP já estourou; senão conta a tentativa como falha até `acertou`. */
    reservar(email: string, ip: string | null): boolean {
      if ((ler(`email:${email}`)?.falhas ?? 0) >= MAX_FALHAS_POR_EMAIL) return false;
      if (ip && (ler(`ip:${ip}`)?.falhas ?? 0) >= MAX_FALHAS_POR_IP) return false;
      somar(`email:${email}`);
      if (ip) somar(`ip:${ip}`);
      return true;
    },
    /** Zera o e-mail; no IP só devolve a reserva, para uma conta própria não apagar as falhas dele. */
    acertou(email: string, ip: string | null): void {
      contagens.delete(`email:${email}`);
      const c = ip ? ler(`ip:${ip}`) : undefined;
      if (c) c.falhas--;
    },
    limpar: () => contagens.clear(),
  };
}

export type Limitador = ReturnType<typeof criarLimitador>;

// No `globalThis`: a server action e o route handler podem carregar cópias separadas do módulo.
const global = globalThis as typeof globalThis & { limitadorDeLogin?: Limitador };
export const limitadorDeLogin = (global.limitadorDeLogin ??= criarLimitador());

/**
 * Último valor de `x-forwarded-for`: é o que o proxy reverso mais próximo acrescentou. Sem proxy
 * reverso o cliente pode forjar o cabeçalho, e aí só o limite por e-mail vale.
 */
export function ipDe(headers: Headers): string | null {
  return headers.get('x-forwarded-for')?.split(',').at(-1)?.trim() || null;
}

/** `autorizarCredenciais` com o limite. Bloqueado responde `null`, igual a senha errada. */
export async function autorizarComLimite(
  credenciais: unknown,
  headers: Headers,
  buscarPorEmail: (email: string) => Promise<UsuarioAuth | null>,
  limitador: Limitador = limitadorDeLogin,
): Promise<UsuarioAutorizado | null> {
  const informado = (credenciais as { email?: unknown } | null)?.email;
  // Mesma normalização da verificação de credenciais; o corte limita o tamanho da chave.
  const email = typeof informado === 'string' ? informado.trim().toLowerCase().slice(0, 320) : '';
  const ip = ipDe(headers);
  if (!limitador.reservar(email, ip)) return null;

  const usuario = await autorizarCredenciais(credenciais, buscarPorEmail);
  if (usuario) limitador.acertou(email, ip);
  return usuario;
}
