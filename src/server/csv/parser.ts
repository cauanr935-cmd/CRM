/**
 * Leitura do CSV da SPEC §6.5: separador `;`, campos entre aspas (com `""`, `;` e quebra de linha) e
 * fim de linha CRLF, LF ou CR. Só separa em registros; o significado das colunas é de `importExport`.
 */
import 'server-only';
import { ErroServico } from '../services/erros';
import type { LinhaCsv } from '../services/importExport';

const SEPARADOR = ';';

function invalido(mensagem: string): ErroServico {
  return new ErroServico('ARQUIVO_INVALIDO', mensagem);
}

/** O BOM é opcional e sai na decodificação. */
export function decodificar(bytes: Uint8Array): string {
  let texto: string;
  try {
    texto = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    throw invalido('O arquivo não está em UTF-8. No Excel, salve como "CSV UTF-8".');
  }
  // O Postgres não grava o caractere nulo; ele só aparece em arquivo que não é texto.
  if (texto.includes('\0')) throw invalido('O arquivo não é um CSV de texto.');
  return texto;
}

/**
 * Devolve todos os registros, inclusive os vazios; `linha` é onde o registro começa no arquivo
 * (a primeira é 1). Aspas só são especiais no começo do campo.
 */
export function lerCsv(texto: string): LinhaCsv[] {
  const registros: LinhaCsv[] = [];
  let celulas: string[] = [];
  let campo = '';
  let linha = 1;
  let inicio = 1;
  let entreAspas = false;
  let inicioDoCampo = true;

  const fecharCampo = () => {
    celulas.push(campo);
    campo = '';
    inicioDoCampo = true;
  };
  const fecharRegistro = () => {
    fecharCampo();
    registros.push({ linha: inicio, celulas });
    celulas = [];
  };

  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    const quebra = c === '\n' || (c === '\r' && texto[i + 1] !== '\n');
    if (entreAspas) {
      if (c !== '"') {
        campo += c;
        if (quebra) linha += 1;
      } else if (texto[i + 1] === '"') {
        campo += '"';
        i += 1;
      } else {
        entreAspas = false;
      }
    } else if (c === '"' && inicioDoCampo) {
      entreAspas = true;
      inicioDoCampo = false;
    } else if (c === SEPARADOR) {
      fecharCampo();
    } else if (quebra) {
      fecharRegistro();
      linha += 1;
      inicio = linha;
    } else if (c !== '\r') {
      campo += c;
      inicioDoCampo = false;
    }
  }

  if (entreAspas) throw invalido(`Aspas não fechadas no registro que começa na linha ${inicio}.`);
  // Sem quebra no fim do arquivo, o último registro ainda está aberto.
  if (!inicioDoCampo || celulas.length > 0) fecharRegistro();
  return registros;
}
