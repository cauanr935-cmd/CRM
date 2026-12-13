'use client';

import { useActionState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { entrar } from './actions';

export function FormLogin({ callbackUrl }: { callbackUrl: string }) {
  const [estado, acao, enviando] = useActionState(entrar, { erro: null, email: '' });
  return (
    <form action={acao} noValidate className="flex flex-col gap-4">
      {estado.erro && (
        <Alert variant="erro" data-testid="erro-login">
          {estado.erro}
        </Alert>
      )}
      <input type="hidden" name="callbackUrl" value={callbackUrl} />
      <Field id="email" label="E-mail">
        <Input type="email" name="email" autoComplete="username" required defaultValue={estado.email} />
      </Field>
      <Field id="senha" label="Senha">
        <Input type="password" name="senha" autoComplete="current-password" required />
      </Field>
      <Button type="submit" carregando={enviando}>
        Entrar
      </Button>
    </form>
  );
}
