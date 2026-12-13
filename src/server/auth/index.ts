/** API de autenticação para route handlers, server components e serviços. */
import 'server-only';
import { criarGuardas } from './guardas';
import { auth } from './nextauth';
import { buscarUsuarioPorId } from './usuarios';

export const { requireUser, requireGestor } = criarGuardas({
  obterSessao: () => auth(),
  buscarPorId: buscarUsuarioPorId,
});

export { auth, signIn, signOut } from './nextauth';
export { ErroAuth, comErrosDeAuth, respostaDeErroAuth, respostaErro } from './erros';
export { gerarHashSenha, CUSTO_BCRYPT } from './credenciais';
export type { Role, UsuarioSessao } from './tipos';
