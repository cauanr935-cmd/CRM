'use client';

import { LogOut } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Suspense, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { LoadingState } from '@/components/ui/states';
import { cn } from '@/lib/cn';
import { PRODUTO, ROTULO_ROLE } from '@/lib/formatos';
import { sair } from './actions';
import { useSessao } from './sessao';
import { useOwnerFiltro } from './use-owner-filtro';

const MENU = [
  { href: '/pipeline', rotulo: 'Pipeline' },
  { href: '/kanban', rotulo: 'Kanban' },
  { href: '/dashboard', rotulo: 'Dashboard' },
  { href: '/meta-reversa', rotulo: 'Meta Reversa' },
  { href: '/empresas', rotulo: 'Empresas' },
  { href: '/time', rotulo: 'Time', soGestor: true },
];

/** Telas cujos dados mudam com o vendedor escolhido. */
const COM_SELETOR = ['/pipeline', '/kanban', '/dashboard', '/meta-reversa'];

function Menu() {
  const pathname = usePathname();
  const { isGestor } = useSessao();
  const { href } = useOwnerFiltro();
  return (
    <nav aria-label="Principal">
      <ul className="flex flex-wrap gap-1">
        {MENU.filter((item) => isGestor || !item.soGestor).map((item) => {
          const ativo = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <li key={item.href}>
              <Link
                href={href(item.href)}
                aria-current={ativo ? 'page' : undefined}
                className={cn(
                  'block rounded-md px-3 py-2 text-sm font-medium',
                  ativo ? 'bg-indigo-100 text-indigo-900' : 'text-slate-700 hover:bg-slate-100',
                )}
              >
                {item.rotulo}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function SeletorVendedor() {
  const pathname = usePathname();
  const { ownerId, setOwnerId, usuarios, isGestor } = useOwnerFiltro();
  if (!isGestor || !COM_SELETOR.includes(pathname)) return null;
  return (
    <div className="mb-4 flex flex-wrap items-center gap-2">
      <Label htmlFor="seletor-vendedor">Vendedor</Label>
      <Select
        id="seletor-vendedor"
        data-testid="seletor-vendedor"
        className="w-56"
        value={ownerId ?? ''}
        onChange={(e) => setOwnerId(e.target.value || undefined)}
      >
        <option value="">Time inteiro</option>
        {usuarios.map((u) => (
          <option key={u.id} value={u.id}>
            {u.nome}
          </option>
        ))}
      </Select>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { usuario } = useSessao();
  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:p-2">
        Pular para o conteúdo
      </a>
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <span className="text-lg font-bold text-indigo-800">{PRODUTO}</span>
          <div className="order-3 w-full md:order-2 md:w-auto md:flex-1">
            <Suspense>
              <Menu />
            </Suspense>
          </div>
          <div className="order-2 ml-auto flex items-center gap-3 md:order-3">
            <span data-testid="usuario-logado" className="text-sm text-slate-700">
              {usuario.nome}
              <span className="sr-only">, {ROTULO_ROLE[usuario.role]}</span>
            </span>
            <form action={sair}>
              <Button type="submit" variant="outline" size="sm">
                <LogOut aria-hidden className="size-4" />
                Sair
              </Button>
            </form>
          </div>
        </div>
      </header>
      <main id="conteudo" className="mx-auto w-full max-w-7xl min-w-0 flex-1 px-4 py-6">
        {/* useSearchParams exige um limite de Suspense. */}
        <Suspense fallback={<LoadingState />}>
          <SeletorVendedor />
          {children}
        </Suspense>
      </main>
    </div>
  );
}
