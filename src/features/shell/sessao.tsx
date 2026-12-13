'use client';

import { createContext, useContext, type ReactNode } from 'react';
import type { UsuarioDTO } from '@/contracts/api';

export type UsuarioLogado = Pick<UsuarioDTO, 'id' | 'nome' | 'email' | 'role'>;

export interface Sessao {
  usuario: UsuarioLogado;
  isGestor: boolean;
  /** Usuários ativos, para o seletor e para nomes. Vazio para vendedor. */
  usuarios: UsuarioDTO[];
}

const Contexto = createContext<Sessao | null>(null);

export function SessaoProvider({ children, usuario, usuarios }: { children: ReactNode; usuario: UsuarioLogado; usuarios: UsuarioDTO[] }) {
  return <Contexto.Provider value={{ usuario, usuarios, isGestor: usuario.role === 'GESTOR' }}>{children}</Contexto.Provider>;
}

/** Usuário logado, em qualquer componente cliente dentro de `(app)`. */
export function useSessao(): Sessao {
  const sessao = useContext(Contexto);
  if (!sessao) throw new Error('useSessao exige o layout (app).');
  return sessao;
}
