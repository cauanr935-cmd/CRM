/** Recebe o multipart da importação (campo `arquivo`) e devolve os registros do CSV. */
import 'server-only';
import { CSV_TAMANHO_MAXIMO_BYTES, importarSchema } from '../../contracts/api';
import { ErroServico } from '../services/erros';
import { validar } from '../services/http';
import type { LinhaCsv } from '../services/importExport';
import { decodificar, lerCsv } from './parser';

/** Folga para os delimitadores e cabeçalhos do multipart. */
const CORPO_MAXIMO = CSV_TAMANHO_MAXIMO_BYTES + 64 * 1024;

const grandeDemais = () =>
  new ErroServico(
    'ARQUIVO_INVALIDO',
    `O arquivo passa de ${CSV_TAMANHO_MAXIMO_BYTES / 1024 / 1024} MB. Divida-o e importe em partes.`,
  );

const semArquivo = () =>
  new ErroServico('VALIDACAO', 'Envie o arquivo CSV no campo `arquivo` (multipart/form-data).');

/** Lê o corpo até o limite, sem confiar no `Content-Length`, que pode faltar. */
async function lerCorpoLimitado(request: Request): Promise<Uint8Array<ArrayBuffer>> {
  // Recusa antes de ler: acima do limite do proxy do Next o corpo já chega cortado.
  if (Number(request.headers.get('content-length')) > CORPO_MAXIMO) throw grandeDemais();
  const partes: Uint8Array[] = [];
  let tamanho = 0;
  const leitor = request.body?.getReader();
  while (leitor) {
    const { done, value } = await leitor.read();
    if (done) break;
    tamanho += value.byteLength;
    if (tamanho > CORPO_MAXIMO) throw grandeDemais();
    partes.push(value);
  }
  return new Uint8Array(Buffer.concat(partes));
}

async function lerArquivo(request: Request): Promise<File> {
  const corpo = await lerCorpoLimitado(request);
  const tipo = request.headers.get('content-type') ?? '';
  let formulario: FormData;
  try {
    formulario = await new Response(corpo, { headers: { 'content-type': tipo } }).formData();
  } catch {
    throw semArquivo();
  }
  const arquivo = formulario.get('arquivo');
  if (!(arquivo instanceof File)) throw semArquivo();
  if (arquivo.size > CSV_TAMANHO_MAXIMO_BYTES) throw grandeDemais();
  return validar(importarSchema, { arquivo }).arquivo;
}

export async function lerRegistrosDoUpload(request: Request): Promise<LinhaCsv[]> {
  const arquivo = await lerArquivo(request);
  return lerCsv(decodificar(await arquivo.bytes()));
}
