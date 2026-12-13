/** Gera docs/API.md a partir de src/contracts/api.ts. Uso: pnpm tsx scripts/gen-api-doc.ts */
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { format, resolveConfig } from 'prettier';
import { z } from 'zod';
import * as contrato from '../src/contracts/api';

const DESTINO = resolve(__dirname, '../docs/API.md');

/** Schemas que viram seção própria em "Modelos" e são citados pelo nome. */
const MODELOS: Record<string, z.ZodType> = {
  Fase: contrato.faseSchema,
  Status: contrato.statusSchema,
  Role: contrato.roleSchema,
  Origem: contrato.origemSchema,
  TipoAtividade: contrato.tipoAtividadeSchema,
  PapelContato: contrato.papelContatoSchema,
  MotivoPerda: contrato.motivoPerdaSchema,
  CodigoAlerta: contrato.codigoAlertaSchema,
  CodigoErro: contrato.codigoErroSchema,
  Erro: contrato.erroSchema,
  Resumo: contrato.resumoSchema,
  TotalFase: contrato.totalFaseSchema,
  TotalMes: contrato.totalMesSchema,
  Forecast: contrato.forecastSchema,
  Alerta: contrato.alertaSchema,
  FaseInfo: contrato.faseInfoSchema,
  Usuario: contrato.usuarioSchema,
  Contato: contrato.contatoSchema,
  Empresa: contrato.empresaSchema,
  EmpresaDetalhe: contrato.empresaDetalheSchema,
  Oportunidade: contrato.oportunidadeSchema,
  Historico: contrato.historicoSchema,
  Atividade: contrato.atividadeSchema,
  Meta: contrato.metaSchema,
  LinhaVendedor: contrato.linhaVendedorSchema,
};

const registro = z.registry<{ id: string }>();
for (const [nome, schema] of Object.entries(MODELOS)) registro.add(schema, { id: nome });

type Json = z.core.JSONSchema.BaseSchema;
type Modo = 'input' | 'output';

function paraJson(schema: z.ZodType, io: Modo): Json {
  return z.toJSONSchema(schema, { io, metadata: registro, unrepresentable: 'any' }) as Json;
}

function tipo(s: Json): string {
  if (s.$ref) return s.$ref.split('/').pop()!;
  const alternativas = (s.anyOf ?? s.oneOf) as Json[] | undefined;
  if (alternativas) return alternativas.map(tipo).join(' | ');
  if (s.enum) return s.enum.map((v) => JSON.stringify(v)).join(' | ');
  // O zod compacta `string | null` em `type: ['string', 'null']`.
  if (Array.isArray(s.type)) return s.type.map((t) => tipo({ ...s, type: t } as Json)).join(' | ');
  if (s.type === 'array') {
    const item = tipo(s.items as Json);
    return item.includes(' | ') ? `(${item})[]` : `${item}[]`;
  }
  if (s.type === 'object') return objeto(s, '');
  if (s.format === 'binary') return 'File';
  if (s.format === 'date-time') return 'DataIso';
  if (s.type === 'integer') return 'int';
  return typeof s.type === 'string' ? s.type : 'unknown';
}

/** Objeto em várias linhas quando é a raiz (recuo ''), em uma linha quando aninhado. */
function objeto(s: Json, quebra: '' | '\n'): string {
  const obrigatorios = new Set(s.required ?? []);
  const campos = Object.entries(s.properties ?? {}).map(
    ([nome, valor]) => `${nome}${obrigatorios.has(nome) ? '' : '?'}: ${tipo(valor as Json)}`,
  );
  if (campos.length === 0) return '{}';
  return quebra ? `{\n${campos.map((c) => `  ${c};`).join('\n')}\n}` : `{ ${campos.join('; ')} }`;
}

function descrever(schema: z.ZodType, io: Modo): string {
  const nome = registro.get(schema)?.id;
  if (nome) return nome;
  const json = paraJson(schema, io);
  return json.type === 'object' ? objeto(json, '\n') : tipo(json);
}

function definicao(nome: string, schema: z.ZodType): string {
  // Sem o próprio nome no registro, para expandir o modelo em vez de citá-lo.
  const semEle = z.registry<{ id: string }>();
  for (const [outro, s] of Object.entries(MODELOS)) if (outro !== nome) semEle.add(s, { id: outro });
  const json = z.toJSONSchema(schema, { metadata: semEle, unrepresentable: 'any' }) as Json;
  return `type ${nome} = ${json.type === 'object' ? objeto(json, '\n') : tipo(json)}`;
}

function bloco(titulo: string, conteudo: string): string[] {
  return [`**${titulo}**`, '', '```ts', conteudo, '```', ''];
}

export async function gerarApiDoc(): Promise<string> {
  const linhas = [
    '# API do Pipeline 3C',
    '',
    'Arquivo gerado por `pnpm tsx scripts/gen-api-doc.ts` a partir de `src/contracts/api.ts`. Não edite à mão.',
    '',
    'Todas as rotas exigem sessão. Valores monetários são inteiros em centavos. `DataIso` é uma data e hora',
    'ISO 8601 em string; `int` é um número inteiro. Meses usam o formato `AAAA-MM`. Corpos JSON rejeitam campos desconhecidos.',
    '',
    '## Erros',
    '',
    'Formato: `{ "error": { "code", "message", "details"? } }`.',
    '',
    '| Código | HTTP |',
    '| --- | --- |',
    ...Object.entries(contrato.ERROS).map(([codigo, status]) => `| \`${codigo}\` | ${status} |`),
    '',
    '## Rotas',
    '',
  ];

  for (const [chave, r] of Object.entries(contrato.ROTAS) as [string, contrato.DefRota][]) {
    linhas.push(`### ${chave}`, '', r.descricao, '');
    const temEntrada = r.params || r.query || r.body;
    const erros = [
      ...(temEntrada ? (['VALIDACAO'] as const) : []),
      'NAO_AUTENTICADO' as const,
      ...(r.erros ?? []),
      'ERRO_INTERNO' as const,
    ];
    linhas.push(`Sucesso: ${r.status}. Erros: ${erros.map((e) => `\`${e}\``).join(', ')}.`, '');
    if (r.params) linhas.push(...bloco('Parâmetros', descrever(r.params, 'input')));
    if (r.query) linhas.push(...bloco('Query', descrever(r.query, 'input')));
    if (r.body) {
      const titulo = r.corpo === 'multipart' ? 'Corpo (multipart/form-data)' : 'Corpo';
      linhas.push(...bloco(titulo, descrever(r.body, 'input')));
    }
    if (r.status !== 204) {
      const titulo = r.tipoResposta ? `Resposta (${r.tipoResposta})` : 'Resposta';
      linhas.push(...bloco(titulo, descrever(r.response, 'output')));
    }
  }

  linhas.push('## Modelos', '', '```ts');
  linhas.push(
    Object.entries(MODELOS)
      .map(([nome, schema]) => definicao(nome, schema))
      .join('\n\n'),
  );
  linhas.push('```', '');
  // Passa pelo Prettier para que `prettier --write` nunca gere diff (AC-0.6-d).
  return format(linhas.join('\n'), { ...(await resolveConfig(DESTINO)), parser: 'markdown' });
}

if (process.argv[1]?.endsWith('gen-api-doc.ts')) {
  void gerarApiDoc().then((doc) => writeFileSync(DESTINO, doc));
}
