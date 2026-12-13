import type { Metadata } from 'next';
import { Card, CardContent } from '@/components/ui/card';
import { PRODUTO } from '@/lib/formatos';
import { FormLogin } from './form';

export const metadata: Metadata = { title: `Entrar · ${PRODUTO}` };

export default async function PaginaLogin({ searchParams }: { searchParams: Promise<{ callbackUrl?: string | string[] }> }) {
  const { callbackUrl } = await searchParams;
  return (
    <main className="flex min-h-dvh items-center justify-center p-4">
      <Card className="w-full max-w-sm">
        <CardContent className="flex flex-col gap-5 p-6">
          <div>
            <h1 className="text-2xl font-bold text-indigo-800">{PRODUTO}</h1>
            <p className="text-sm text-slate-600">Entre para acompanhar o seu funil de vendas.</p>
          </div>
          <FormLogin callbackUrl={typeof callbackUrl === 'string' ? callbackUrl : ''} />
        </CardContent>
      </Card>
    </main>
  );
}
