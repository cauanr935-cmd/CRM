import Link from 'next/link';
import { connection } from 'next/server';

// Dinâmica para os scripts receberem o nonce da CSP.
export default async function NaoEncontrado() {
  await connection();
  return (
    <main className="mx-auto max-w-md space-y-3 p-8 text-center">
      <h1 className="text-2xl font-semibold">Página não encontrada</h1>
      <p>Ela não existe ou você não tem acesso a ela.</p>
      <Link href="/pipeline" className="underline">
        Voltar ao pipeline
      </Link>
    </main>
  );
}
