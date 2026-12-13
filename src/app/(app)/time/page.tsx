import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { Time } from '@/features/time/time';
import { ErroAuth, requireGestor } from '@/server/auth';

export const metadata: Metadata = { title: 'Time' };

export default async function PaginaTime() {
  // Conferido no servidor: para o vendedor a tela não existe (RN-33).
  await requireGestor().catch((erro) => {
    if (!(erro instanceof ErroAuth)) throw erro;
    if (erro.codigo === 'NAO_ENCONTRADO') notFound();
    redirect('/login');
  });
  return <Time />;
}
