import { prisma } from "@/lib/prisma";

export type PessoaBusca = {
  matricula: string;
  nome: string;
  vinculo: "ALUNO" | "SERVIDOR";
};

export function normalizarBusca(valor: string) {
  return valor
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export async function buscarPessoas(
  termo: string,
  opcoes?: { vinculo?: "ALUNO" | "SERVIDOR"; limite?: number },
): Promise<PessoaBusca[]> {
  const busca = normalizarBusca(termo);
  if (busca.length < 2) return [];

  const pessoas = await prisma.matricula.findMany({
    where: {
      ativa: true,
      ...(opcoes?.vinculo ? { vinculo: opcoes.vinculo } : {}),
    },
    select: { matricula: true, nome: true, vinculo: true },
    orderBy: { nome: "asc" },
  });

  const limite = opcoes?.limite ?? 8;
  const achados: PessoaBusca[] = [];
  for (const pessoa of pessoas) {
    const nome = normalizarBusca(pessoa.nome);
    const matricula = normalizarBusca(pessoa.matricula);
    if (!nome.includes(busca) && !matricula.includes(busca)) continue;
    achados.push(pessoa);
    if (achados.length >= limite) break;
  }
  return achados;
}
