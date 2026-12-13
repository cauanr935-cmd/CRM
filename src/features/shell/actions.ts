'use server';

import { signOut } from '@/server/auth';

export async function sair(): Promise<void> {
  await signOut({ redirectTo: '/login' });
}
