/** Qual banco o E2E usa. Só um nome terminado em `_test` é aceito, porque ele é apagado. */
export function urlBancoE2E(): string {
  const url = process.env.DATABASE_URL_TEST || 'postgresql://crm:crm@localhost:5434/crm_test';
  const nome = new URL(url).pathname.slice(1);
  if (!/^[a-z0-9_]+_test$/.test(nome)) {
    // A mensagem não inclui a URL, que tem a senha do banco.
    throw new Error(`E2E recusado: DATABASE_URL_TEST aponta para "${nome}"; o nome deve terminar em _test (minúsculas).`);
  }
  return url;
}
