/** Proteções que o `proxy` aplica a toda resposta: cabeçalhos de segurança e origem das escritas. */

/**
 * Scripts só com o nonce da requisição (o Next lê a CSP do cabeçalho da requisição e o aplica).
 * `style-src` precisa de 'unsafe-inline': os gráficos e o arrastar do kanban usam atributos `style`,
 * que nonce não cobre. Sem `upgrade-insecure-requests`, para o uso local em http continuar valendo.
 */
export function politicaCsp(nonce: string, desenvolvimento = process.env.NODE_ENV === 'development'): string {
  return [
    "default-src 'self'",
    // O React só usa `eval` em desenvolvimento.
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${desenvolvimento ? " 'unsafe-eval'" : ''}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data:",
    "font-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ');
}

export const novoNonce = () => btoa(crypto.randomUUID());

export function comCabecalhos(resposta: Response, csp: string): Response {
  resposta.headers.set('Content-Security-Policy', csp);
  resposta.headers.set('X-Frame-Options', 'DENY');
  // Não usar `no-referrer`: faria o navegador mandar `Origin: null` nos envios do próprio site.
  resposta.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  resposta.headers.set('X-Content-Type-Options', 'nosniff');
  return resposta;
}

const METODOS_DE_LEITURA = new Set(['GET', 'HEAD', 'OPTIONS']);

function hostDe(origem: string): string | null {
  try {
    return new URL(origem).host;
  } catch {
    return null; // inclui `Origin: null`
  }
}

/**
 * Escrita em /api vinda de página de outro host. Sem `Origin` (curl, servidor a servidor) passa:
 * quem protege esse caso é a sessão. Navegadores sempre mandam `Origin` em escritas entre sites.
 */
export function origemRecusada(metodo: string, url: URL, headers: Headers): boolean {
  if (METODOS_DE_LEITURA.has(metodo) || !(url.pathname === '/api' || url.pathname.startsWith('/api/'))) return false;
  const origem = headers.get('origin');
  if (origem === null) return false;
  // Atrás de proxy reverso o host público vem em `x-forwarded-host`; uma página não consegue forjá-lo.
  const host = headers.get('x-forwarded-host')?.split(',')[0].trim() || headers.get('host') || url.host;
  return hostDe(origem) !== host.toLowerCase();
}
