# Segurança (T5.3)

Revisão do MVP. Testes: `tests/integration/seguranca.test.ts` (`pnpm test:int`).

## Acesso (AC-5.3-a)
- Toda rota de `ROTAS` responde 401 sem sessão, no handler (`requireUser`) e no `src/proxy.ts`.
- Recurso de outro dono responde 404 (RN-33). Listas, indicadores e exportação ignoram o `ownerId` pedido por vendedor.
- Sem caso "outro dono", por serem dados compartilhados para leitura (RN-31): fases, listagem e criação de empresas e
  leitura de contatos.
- Os casos saem de `ROTAS`: uma rota nova sem caso quebra o typecheck e o teste.

## Dependências (AC-5.3-b)
`pnpm audit --prod` em 2026-12-13: nenhuma vulnerabilidade conhecida. Repetir antes de cada publicação.

## Cabeçalhos (AC-5.3-c)
Postos pelo `src/proxy.ts` em páginas e API (arquivos estáticos ficam de fora):

| Cabeçalho | Valor |
|---|---|
| `Content-Security-Policy` | scripts só com o nonce da requisição (`strict-dynamic`); sem origem externa; `frame-ancestors 'none'` |
| `X-Frame-Options` | `DENY` |
| `Referrer-Policy` | `strict-origin-when-cross-origin` |
| `X-Content-Type-Options` | `nosniff` |

- `style-src` aceita `'unsafe-inline'` (atributos `style` dos gráficos e do kanban).
- `'unsafe-eval'` só existe no `pnpm dev`.
- Página nova precisa ser renderizada a cada requisição. Página estática não recebe o nonce e seus scripts são
  bloqueados. Hoje isso atinge só a 404 de endereço inexistente: o texto e o link funcionam, mas o console acusa
  violações. Correção: `await connection()` em `src/app/not-found.tsx`.

## Escritas em /api
Método diferente de GET, HEAD e OPTIONS com `Origin` de outro host (ou `null`) recebe 400. Sem `Origin` passa: clientes
que não são navegador ainda precisam da sessão, e o cookie `SameSite=Lax` não vai em POST entre sites. As Server Actions
têm a checagem de origem do próprio Next. O `Content-Type` não é verificado.

Atrás de proxy reverso, ele precisa mandar `X-Forwarded-Host` (ou preservar o `Host`).

## Limite de tentativas de login
`src/server/auth/limite.ts`: em 15 minutos, 10 falhas por e-mail ou 30 por IP. Vale para a tela e para
`/api/auth/callback/credentials`. Só falhas contam; login certo zera o contador do e-mail. Bloqueado, a resposta é a
mesma de senha errada.

Limitações:
- Em memória: reiniciar o app zera, e cada instância conta separado.
- O IP vem de `X-Forwarded-For`. Sem um proxy reverso confiável o cliente pode forjá-lo, e só o limite por e-mail segura.
- Quem souber um e-mail consegue bloquear essa conta por 15 minutos.
- Guarda até 10.000 chaves; passando disso, a mais antiga é descartada.

## Antes de expor na internet (Etapa 8)
- HTTPS com `Strict-Transport-Security` no proxy reverso (não é posto pelo app, que também roda em http local).
- `AUTH_SECRET` novo e exclusivo; trocar as senhas do seed.
- Proxy reverso que escreva `X-Forwarded-For`.
- Sessão JWT de 12 h: sair não invalida um cookie copiado; desativar o usuário invalida.
