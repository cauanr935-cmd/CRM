import Link from 'next/link';

export default function NaoEncontrado() {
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
