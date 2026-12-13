import type { NextRequest } from 'next/server';
import { credencialRecusadaComo401 } from '@/server/auth/login401';
import { handlers } from '@/server/auth/nextauth';

export const GET = handlers.GET;

export async function POST(request: NextRequest) {
  return credencialRecusadaComo401(await handlers.POST(request));
}
