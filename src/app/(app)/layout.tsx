import { redirect } from 'next/navigation';
import { ToastProvider } from '@/components/ui/toast';
import { AppShell } from '@/features/shell/app-shell';
import { SessaoProvider } from '@/features/shell/sessao';
import { ErroAuth, requireUser } from '@/server/auth';
import { listarUsuarios } from '@/server/services/usuarios';

export default async function LayoutApp({ children }: { children: React.ReactNode }) {
  // O proxy só olha o JWT; aqui o banco confirma que o usuário continua ativo.
  const usuario = await requireUser().catch((erro) => {
    if (erro instanceof ErroAuth) redirect('/login');
    throw erro;
  });
  const usuarios = usuario.role === 'GESTOR' ? (await listarUsuarios(usuario)).itens.filter((u) => u.ativo) : [];

  return (
    <SessaoProvider usuario={usuario} usuarios={usuarios}>
      <ToastProvider>
        <AppShell>{children}</AppShell>
      </ToastProvider>
    </SessaoProvider>
  );
}
