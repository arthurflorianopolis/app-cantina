import { inflateRawSync } from "node:zlib";
import Papa from "papaparse";

function normalizarCabecalho(valor: string) {
  return valor
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

export type LinhaMatricula = {
  matricula: string;
  email: string;
  nome: string;
};

function separadorCsv(texto: string) {
  const linha = texto.split(/\r?\n/, 1)[0] ?? "";
  const virgulas = linha.split(",").length;
  const pontoEVirgula = linha.split(";").length;
  return pontoEVirgula > virgulas ? ";" : ",";
}

export function parseMatriculasCsv(texto: string): LinhaMatricula[] {
  const parsed = Papa.parse<Record<string, string>>(texto, {
    header: true,
    skipEmptyLines: true,
    delimiter: separadorCsv(texto),
  });

  const linhas: LinhaMatricula[] = [];

  for (const row of parsed.data) {
    const mapa: Record<string, string> = {};
    for (const [chave, valor] of Object.entries(row)) {
      mapa[normalizarCabecalho(chave)] = String(valor ?? "").trim();
    }

    const matricula = mapa.matricula || mapa.prontuario || "";
    const email = (mapa.email || mapa.mail || "").toLowerCase();
    const nome = mapa.nome || mapa.nomecompleto || mapa.name || "";

    if (!matricula || !email || !nome) continue;
    linhas.push({
      matricula: limparMatricula(matricula),
      email,
      nome,
    });
  }

  return linhas;
}

function limparMatricula(valor: string) {
  const texto = valor.trim();
  if (/^\d+\.0+$/.test(texto)) return texto.replace(/\.0+$/, "");
  return texto;
}

function extrairDoZip(buffer: Buffer, nome: string) {
  const fim = buffer.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (fim < 0) return null;
  const quantidade = buffer.readUInt16LE(fim + 10);
  let cursor = buffer.readUInt32LE(fim + 16);
  for (let i = 0; i < quantidade; i++) {
    if (buffer.readUInt32LE(cursor) !== 0x02014b50) return null;
    const metodo = buffer.readUInt16LE(cursor + 10);
    const tamanho = buffer.readUInt32LE(cursor + 20);
    const nomeTamanho = buffer.readUInt16LE(cursor + 28);
    const extraTamanho = buffer.readUInt16LE(cursor + 30);
    const comentarioTamanho = buffer.readUInt16LE(cursor + 32);
    const inicioLocal = buffer.readUInt32LE(cursor + 42);
    const nomeArquivo = buffer.subarray(cursor + 46, cursor + 46 + nomeTamanho).toString("utf8");
    if (nomeArquivo === nome) {
      const nomeLocal = buffer.readUInt16LE(inicioLocal + 26);
      const extraLocal = buffer.readUInt16LE(inicioLocal + 28);
      const dadosInicio = inicioLocal + 30 + nomeLocal + extraLocal;
      const dados = buffer.subarray(dadosInicio, dadosInicio + tamanho);
      if (metodo === 0) return dados;
      if (metodo === 8) return inflateRawSync(dados);
      return null;
    }
    cursor += 46 + nomeTamanho + extraTamanho + comentarioTamanho;
  }
  return null;
}

function atributo(tag: string, nome: string) {
  const achado = tag.match(new RegExp(`${nome}="([^"]*)"`));
  return achado?.[1] ?? "";
}

function textoXml(valor: string) {
  return valor
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .trim();
}

function celulasDaLinha(linha: string) {
  const celulas: string[] = [];
  const tags = linha.matchAll(/<table:(?:covered-)?table-cell\b([^>]*?)(?:\/>|>([\s\S]*?)<\/table:table-cell>)/g);
  for (const tag of tags) {
    const abertura = tag[1] ?? "";
    const miolo = tag[2] ?? "";
    const repetidas = Number(atributo(abertura, "table:number-columns-repeated") || "1");
    const tipo = atributo(abertura, "office:value-type");
    const valor = atributo(abertura, "office:value");
    let texto = "";
    if ((tipo === "float" || tipo === "currency") && valor) {
      texto = limparMatricula(valor);
    } else {
      texto = [...miolo.matchAll(/<text:p[^>]*>([\s\S]*?)<\/text:p>/g)]
        .map((parte) => textoXml(parte[1] ?? ""))
        .filter(Boolean)
        .join(" ");
    }
    const vezes = texto ? Math.min(repetidas, 5) : 0;
    if (!texto && repetidas > 20) continue;
    for (let i = 0; i < (texto ? vezes : Math.min(repetidas, 8)); i++) {
      celulas.push(texto);
    }
  }
  return celulas;
}

export function parseMatriculasOds(dados: Buffer): LinhaMatricula[] {
  const xml = extrairDoZip(dados, "content.xml");
  if (!xml) return [];
  const texto = xml.toString("utf8");
  const linhasXml = [...texto.matchAll(/<table:table-row\b[\s\S]*?<\/table:table-row>/g)].map(
    (linha) => linha[0],
  );
  if (linhasXml.length === 0) return [];

  const cabecalho = celulasDaLinha(linhasXml[0]).map(normalizarCabecalho);
  const indice = (nomes: string[]) => cabecalho.findIndex((coluna) => nomes.includes(coluna));
  const colunaMatricula = indice(["matricula", "prontuario"]);
  const colunaEmail = indice(["email", "mail"]);
  const colunaNome = indice(["nome", "nomecompleto", "name"]);
  if (colunaMatricula < 0 || colunaEmail < 0 || colunaNome < 0) return [];

  const linhas: LinhaMatricula[] = [];
  for (const linhaXml of linhasXml.slice(1)) {
    const celulas = celulasDaLinha(linhaXml);
    const matricula = limparMatricula(celulas[colunaMatricula] ?? "");
    const email = (celulas[colunaEmail] ?? "").trim().toLowerCase();
    const nome = (celulas[colunaNome] ?? "").trim();
    if (!matricula || !email || !nome) continue;
    linhas.push({ matricula, email, nome });
  }
  return linhas;
}

export function lerMatriculas(nome: string, dados: Buffer): LinhaMatricula[] | { erro: string } {
  const arquivo = nome.toLowerCase();
  if (arquivo.endsWith(".xlsx") || arquivo.endsWith(".xls")) {
    return {
      erro: "Esse arquivo é do Excel. Salve como planilha ODS ou como CSV com as colunas matricula, email e nome.",
    };
  }
  if (arquivo.endsWith(".ods")) {
    const linhas = parseMatriculasOds(dados);
    if (linhas.length === 0) {
      return {
        erro: "Nenhuma linha válida na planilha. A primeira linha precisa ter matricula, email e nome.",
      };
    }
    return linhas;
  }
  return parseMatriculasCsv(dados.toString("utf8"));
}
